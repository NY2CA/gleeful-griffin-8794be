/**
 * Wave 17.6 · Rescia Market Score · members-only course tool (themed)
 *
 * Carries forward the Wave 17.5 gating pattern and layers on the Mastery
 * theme + three anti-replication defenses:
 *   (B) iframe block        — meta CSP; the data endpoint sends the HTTP
 *                             version in a Netlify Function header.
 *   (C) prevent sharing     — diagonal name/email watermark on-screen,
 *                             per-request logging server-side.
 *   (D) scrape prevention   — 30 req/user/hr rate limit on the data API
 *                             (enforced in the Netlify Function).
 *
 * The watermark is rendered as a fixed-position overlay that does NOT
 * block clicks (`pointer-events: none`). It shows `Licensed to [Name] ·
 * [email]` across a diagonal row — an attempted screenshot carries the
 * student's identity on it, making casual sharing self-incriminating.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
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

declare global {
  interface Window {
    __MARKET_SCORE_DATA__?: MarketRecord[];
    __MARKET_SCORE_BOOTED__?: boolean;
  }
}

export default function MarketScorePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { status: billing, loading: billingLoading } = useBilling({ enabled: !!user });

  const [data, setData] = useState<MarketRecord[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState<string | null>(null);
  const mountedRef = useRef(false);

  // Watermark text — identifies the authenticated student on every copy of
  // the UI they load. Falls back to the email if no name is set.
  const watermarkText = useMemo(() => {
    if (!user) return '';
    const label = user.name?.trim() || user.email;
    return `Licensed to ${label} · ${user.email}`;
  }, [user]);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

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
          router.replace('/login');
          return;
        }
        if (err instanceof ApiError && err.status === 403) {
          setDataError('Your Mastery access has ended. Renew to restore the Market Score.');
          return;
        }
        if (err instanceof ApiError && err.status === 429) {
          setRateLimited(
            'You have hit the hourly rate limit for the Market Score. Try again in a bit.'
          );
          return;
        }
        setDataError(err instanceof Error ? err.message : 'Unable to load Market Score');
      });
    return () => {
      cancelled = true;
    };
  }, [user, billing?.hasAccess, router]);

  // Mount the artifact once data is in hand.
  useEffect(() => {
    if (!data) return;
    if (mountedRef.current) return;
    if (typeof window === 'undefined') return;

    window.__MARKET_SCORE_DATA__ = data;

    if (!window.__MARKET_SCORE_BOOTED__) {
      const mut = document.createElement('script');
      mut.textContent = SHELL_MUTATION_OBSERVER_SCRIPT
        .replace(/^<script>/, '')
        .replace(/<\/script>$/, '');
      document.body.appendChild(mut);
    }

    const main = document.createElement('script');
    main.textContent = SHELL_SCRIPT;
    document.body.appendChild(main);

    window.__MARKET_SCORE_BOOTED__ = true;
    mountedRef.current = true;
  }, [data]);

  // --- render states ----------------------------------------------------

  if (authLoading) return <FullPageMessage title="Loading" body="Checking your session…" />;
  if (!user) return null;
  if (billingLoading) return <FullPageMessage title="Loading" body="Checking your access…" />;

  if (!billing?.hasAccess) {
    return (
      <AccessEnded
        onRenew={() => router.push('/pricing')}
        onDashboard={() => router.push('/dashboard')}
      />
    );
  }
  if (rateLimited) return <FullPageMessage title="Market Score" body={rateLimited} />;
  if (dataError) return <FullPageMessage title="Market Score" body={dataError} />;
  if (!data) return <FullPageMessage title="Market Score" body="Loading market data…" />;

  // Watermark: 12 rows of repeated text, diagonal across the viewport.
  // Rendered as a fixed overlay — `pointer-events: none` so clicks pass
  // through to the UI underneath. CSS is inside MarketScoreShell.ts
  // (#market-score-watermark + .ms-wm-row).
  const watermarkRows = Array.from({ length: 12 }, (_, i) => (
    <div
      key={i}
      className="ms-wm-row"
      style={{ top: `${i * 90 - 60}px` }}
      aria-hidden="true"
    >
      {Array.from({ length: 3 }, (_, j) => (
        <span key={j}>{watermarkText}</span>
      ))}
    </div>
  ));

  return (
    <>
      <Head>
        <title>Market Score · Rescia Mastery</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="googlebot" content="noindex, nofollow" />
        <meta httpEquiv="Cache-Control" content="private, no-store" />
        {/* (B) Content-Security-Policy · frame-ancestors — the modern
             X-Frame-Options. Netlify Function sends the HTTP version for
             the data endpoint; this meta covers the page document. */}
        <meta httpEquiv="Content-Security-Policy" content="frame-ancestors 'none'" />
      </Head>

      <Navigation />

      {/* Artifact CSS — scoped under #market-score-app so nothing leaks. */}
      <style
        id="market-score-styles"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: SHELL_STYLES }}
      />

      {/* Artifact body markup. Script is injected separately in the effect. */}
      <div
        id="market-score-app"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: SHELL_MARKUP }}
      />

      {/* (C) Diagonal watermark. Rendered LAST so it sits above the UI
           in stacking order; `pointer-events: none` keeps the UI clickable. */}
      <div id="market-score-watermark" aria-hidden="true">
        {watermarkRows}
      </div>
    </>
  );
}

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
          color: 'var(--ink, #1a1a1a)',
        }}
      >
        <h1 style={{ fontSize: 24, margin: '0 0 8px', fontWeight: 700 }}>{title}</h1>
        <p style={{ margin: 0, color: 'var(--ink-dim, #4a4a52)', fontSize: 15 }}>{body}</p>
      </main>
    </>
  );
}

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
          color: 'var(--ink, #1a1a1a)',
        }}
      >
        <h1 style={{ fontSize: 28, margin: '0 0 8px', fontWeight: 800 }}>
          Your Mastery access has ended
        </h1>
        <p style={{ margin: '0 0 24px', color: 'var(--ink-dim, #4a4a52)', fontSize: 15, lineHeight: 1.55 }}>
          The Market Score is a current-student tool. Renew your Mastery access to
          get back in — or head to your dashboard to see where you left off.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={onRenew}
            style={{
              background: 'var(--gold, #b8945a)',
              color: 'var(--navy, #0f1e3d)',
              border: 0,
              borderRadius: 4,
              padding: '12px 22px',
              font: '700 14px Inter, Arial, sans-serif',
              cursor: 'pointer',
              minHeight: 48,
              letterSpacing: '.3px',
              textTransform: 'uppercase',
            }}
          >
            Renew access
          </button>
          <button
            onClick={onDashboard}
            style={{
              background: 'transparent',
              color: 'var(--navy, #0f1e3d)',
              border: '1px solid var(--line, #e6dfd0)',
              borderRadius: 4,
              padding: '12px 22px',
              font: '600 14px Inter, Arial, sans-serif',
              cursor: 'pointer',
              minHeight: 48,
              letterSpacing: '.3px',
              textTransform: 'uppercase',
            }}
          >
            Back to dashboard
          </button>
        </div>
      </main>
    </>
  );
}
