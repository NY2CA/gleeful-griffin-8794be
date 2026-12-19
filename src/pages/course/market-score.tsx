/**
 * Wave 17.5 · Rescia Market Score · members-only course tool
 *
 * Gated behind the same two checks the dashboard uses:
 *   1. useAuth()                   → signed-out members are bounced to /login
 *   2. useBilling().status.hasAccess → lapsed members see the access-ended message
 *
 * The data file (361 KB) is NOT served from /public — it rides the gated
 * /api/market-score/data endpoint which re-verifies the bearer token and
 * recomputes hasAccess server-side. When a student's subscription ends,
 * this page closes automatically — there is no second access check to
 * forget to maintain.
 *
 * Linked from:
 *   • The member dashboard nav tile ("Market Score")
 *   • Course Module 1 (MSA & Market Selection) as the companion tool to
 *     the MSA Scorecard template
 *
 * Not surfaced on the Self-Study site (mastery-self-study repo). Those
 * students see no reference to it.
 */

import { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAuth } from '@/hooks/useAuth';
import { useBilling } from '@/hooks/useBilling';
import { api, ApiError } from '@/lib/api';
import Navigation from '@/components/Navigation';
import {
  SHELL_STYLES,
  SHELL_MUTATION_OBSERVER_SCRIPT,
  SHELL_MARKUP,
  SHELL_SCRIPT,
} from '@/components/MarketScoreShell';

type MarketRecord = Record<string, unknown>;

/**
 * Shape of the pre-loaded data handed to the artifact JS via the window
 * global. The artifact script already knows the shape and parses it the
 * same way `fetch('data.json').then(r => r.json())` used to return.
 */
declare global {
  interface Window {
    __MARKET_SCORE_DATA__?: MarketRecord[];
    __MARKET_SCORE_BOOTED__?: boolean;
  }
}

export default function MarketScorePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  // Billing fires only once the user is loaded, to avoid a 401 flash.
  const { status: billing, loading: billingLoading } = useBilling({ enabled: !!user });

  const [data, setData] = useState<MarketRecord[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const mountedRef = useRef(false);

  // Signed-out redirect — mirrors the dashboard pattern (dashboard.tsx:74).
  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

  // Gated data fetch. Runs only when authenticated AND hasAccess is true.
  // The endpoint recomputes hasAccess server-side, so a lapsed member
  // calling the API directly also gets refused — this is the belt; the
  // UpsellModal below is the suspenders.
  useEffect(() => {
    if (!user) return;
    if (!billing?.hasAccess) return;
    let cancelled = false;
    api<MarketRecord[]>('/api/market-score/data')
      .then((rows) => {
        if (cancelled) return;
        setData(rows);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          // Token went stale between the billing check and the data fetch —
          // kick back to login.
          router.replace('/login');
          return;
        }
        if (err instanceof ApiError && err.status === 403) {
          // Access ended mid-session. Fall through to the access-ended UI;
          // useBilling will catch up on its next refresh.
          setDataError('Your Mastery access has ended. Renew to restore the Market Score.');
          return;
        }
        setDataError(err instanceof Error ? err.message : 'Unable to load Market Score');
      });
    return () => {
      cancelled = true;
    };
  }, [user, billing?.hasAccess, router]);

  // Mount the artifact once the data is in hand. Markup goes in via
  // dangerouslySetInnerHTML; the artifact's own JS then wires up every
  // element by ID the same way the standalone Claude artifact does.
  useEffect(() => {
    if (!data) return;
    if (mountedRef.current) return;
    if (typeof window === 'undefined') return;

    // Hand the pre-fetched data to the artifact's init path. The artifact
    // script has been patched (see MarketScoreShell.ts) to read from this
    // global instead of fetch('data.json').
    window.__MARKET_SCORE_DATA__ = data;

    // Responsive-table MutationObserver — runs once, globally.
    if (!window.__MARKET_SCORE_BOOTED__) {
      const mut = document.createElement('script');
      mut.textContent = SHELL_MUTATION_OBSERVER_SCRIPT
        .replace(/^<script>/, '')
        .replace(/<\/script>$/, '');
      document.body.appendChild(mut);
    }

    // Main artifact script — defines the init + view handlers and calls
    // the entry point which reads window.__MARKET_SCORE_DATA__.
    const main = document.createElement('script');
    main.textContent = SHELL_SCRIPT;
    document.body.appendChild(main);

    window.__MARKET_SCORE_BOOTED__ = true;
    mountedRef.current = true;
  }, [data]);

  // --- render states ----------------------------------------------------

  if (authLoading) {
    return <FullPageMessage title="Loading" body="Checking your session…" />;
  }
  if (!user) {
    // Redirect in flight; render nothing to avoid a flash of the UI.
    return null;
  }
  if (billingLoading) {
    return <FullPageMessage title="Loading" body="Checking your access…" />;
  }
  if (!billing?.hasAccess) {
    return (
      <AccessEnded
        onRenew={() => router.push('/pricing')}
        onDashboard={() => router.push('/dashboard')}
      />
    );
  }
  if (dataError) {
    return <FullPageMessage title="Market Score" body={dataError} />;
  }
  if (!data) {
    return <FullPageMessage title="Market Score" body="Loading market data…" />;
  }

  return (
    <>
      <Head>
        <title>Market Score · Rescia Mastery</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="googlebot" content="noindex, nofollow" />
        {/* Per PLAN.md: private cache, nothing stays on an intermediary. */}
        <meta httpEquiv="Cache-Control" content="private, no-store" />
      </Head>

      {/* The site's existing member nav. Kept outside the artifact DOM so
          the artifact's #nv-* IDs don't collide with the site's nav IDs. */}
      <Navigation />

      {/* Inline the artifact's own CSS. It is scoped under the IDs and
          class names the artifact defines. The site's own Inter font is
          already loaded by _document.tsx, so no Google Fonts link. */}
      <style
        id="market-score-styles"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: SHELL_STYLES }}
      />

      {/* The artifact body markup. Script is injected separately via the
          effect above so React doesn't try to re-run it on every render. */}
      <div
        id="market-score-app"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: SHELL_MARKUP }}
      />
    </>
  );
}

/**
 * Small centered state used for the pre-data loading & error screens.
 * Matches the dashboard's muted navy-on-cream chrome.
 */
function FullPageMessage({ title, body }: { title: string; body: string }) {
  return (
    <>
      <Navigation />
      <main
        style={{
          maxWidth: 560,
          margin: '96px auto',
          padding: '0 18px',
          textAlign: 'center',
          fontFamily: 'Inter, Arial, sans-serif',
          color: '#172033',
        }}
      >
        <h1 style={{ fontSize: 24, margin: '0 0 8px', fontWeight: 700 }}>{title}</h1>
        <p style={{ margin: 0, color: '#5a6478', fontSize: 15 }}>{body}</p>
      </main>
    </>
  );
}

/**
 * Access-ended surface. Shown when a member is signed in but
 * useBilling().hasAccess is false (lapsed, canceled, past-due that
 * cleared the grace window, etc.). Routes them back to pricing or
 * dashboard — the site's own paywall surfaces handle the recovery flow.
 */
function AccessEnded({
  onRenew,
  onDashboard,
}: {
  onRenew: () => void;
  onDashboard: () => void;
}) {
  return (
    <>
      <Head>
        <title>Access Ended · Rescia Mastery</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Navigation />
      <main
        style={{
          maxWidth: 560,
          margin: '96px auto',
          padding: '0 18px',
          textAlign: 'center',
          fontFamily: 'Inter, Arial, sans-serif',
          color: '#172033',
        }}
      >
        <h1 style={{ fontSize: 28, margin: '0 0 8px', fontWeight: 800 }}>
          Your Mastery access has ended
        </h1>
        <p style={{ margin: '0 0 24px', color: '#5a6478', fontSize: 15, lineHeight: 1.55 }}>
          The Market Score is a current-student tool. Renew your Mastery access to
          get back in — or head to your dashboard to see where you left off.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={onRenew}
            style={{
              background: '#C0561F',
              color: '#fff',
              border: 0,
              borderRadius: 8,
              padding: '12px 22px',
              font: '700 15px Inter, Arial, sans-serif',
              cursor: 'pointer',
              minHeight: 48,
            }}
          >
            Renew access
          </button>
          <button
            onClick={onDashboard}
            style={{
              background: 'transparent',
              color: '#1F3864',
              border: '1px solid #d5ddea',
              borderRadius: 8,
              padding: '12px 22px',
              font: '600 15px Inter, Arial, sans-serif',
              cursor: 'pointer',
              minHeight: 48,
            }}
          >
            Back to dashboard
          </button>
        </div>
      </main>
    </>
  );
}
