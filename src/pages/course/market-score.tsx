/**
 * Wave 17.6.6 · Market Score · members-only course tool
 *
 * The header is now rendered as a React JSX component here, with inline
 * React styles set directly on DOM .style properties. No stylesheet
 * cascade can override inline React styles, so the navy strip is
 * guaranteed to render regardless of any site CSS.
 *
 * View switching (Report/Rankings/Method tabs) drives into the artifact
 * through window.__MS_showView__, exposed by MarketScoreShell.ts.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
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
type TabKey = 'report' | 'rank' | 'method';

declare global {
  interface Window {
    __MARKET_SCORE_DATA__?: MarketRecord[];
    __MARKET_SCORE_BOOTED__?: boolean;
    __MS_showView__?: (which: TabKey) => void;
  }
}

export default function MarketScorePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { status: billing, loading: billingLoading } = useBilling({ enabled: !!user });

  const [data, setData] = useState<MarketRecord[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('report');
  const mountedRef = useRef(false);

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

  const handleTab = (key: TabKey) => {
    setActiveTab(key);
    window.__MS_showView__?.(key);
  };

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
        <meta httpEquiv="Content-Security-Policy" content="frame-ancestors 'none'" />
      </Head>

      <Navigation />

      {/* Wave 17.6.6 · React-owned header. Inline styles = no CSS cascade can touch us. */}
      <MarketScoreHeader active={activeTab} onTab={handleTab} />

      <style
        id="market-score-styles"
        dangerouslySetInnerHTML={{ __html: SHELL_STYLES }}
      />

      <div
        id="market-score-app"
        dangerouslySetInnerHTML={{ __html: SHELL_MARKUP }}
      />

      <div id="market-score-watermark" aria-hidden="true">
        {watermarkRows}
      </div>
    </>
  );
}

// -----------------------------------------------------------------------
// Wave 17.6.6 · React header
// -----------------------------------------------------------------------

function MarketScoreHeader({
  active,
  onTab,
}: {
  active: TabKey;
  onTab: (key: TabKey) => void;
}) {
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'report', label: 'Market report' },
    { key: 'rank', label: 'Rankings' },
    { key: 'method', label: 'Method' },
  ];

  return (
    <div
      style={{
        background: '#0f1e3d',
        color: '#ffffff',
        borderBottom: '3px solid #b8945a',
        padding: '18px 0',
        display: 'block',
        position: 'static',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: '0 auto',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          boxSizing: 'border-box',
        }}
      >
        <img
          src="/market-score-logo.png"
          alt="Rescia Properties"
          style={{ height: 52, width: 'auto', display: 'block', flexShrink: 0 }}
        />
        <div style={{ minWidth: 0, flex: '0 1 auto' }}>
          <div
            style={{
              font: '800 24px/1.15 "Inter", Arial, sans-serif',
              color: '#ffffff',
              letterSpacing: '.2px',
              margin: 0,
            }}
          >
            Rescia Market Score
          </div>
          <div
            style={{
              font: '400 14px/1.4 "Inter", Arial, sans-serif',
              color: '#cdb988',
              letterSpacing: '.2px',
              marginTop: 3,
            }}
          >
            Every U.S. metro graded on one 0 to 100 scale, from public data
          </div>
        </div>
        <nav
          style={{
            display: 'flex',
            gap: 8,
            marginLeft: 'auto',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          {tabs.map((t) => {
            const isActive = active === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onTab(t.key)}
                style={{
                  background: isActive ? '#b8945a' : 'transparent',
                  color: isActive ? '#0f1e3d' : '#ffffff',
                  border: `1.5px solid ${isActive ? '#b8945a' : 'rgba(184,148,90,0.55)'}`,
                  borderRadius: 5,
                  padding: '10px 16px',
                  font: '700 13px "Inter", Arial, sans-serif',
                  cursor: 'pointer',
                  minHeight: 42,
                  letterSpacing: '.4px',
                  textTransform: 'uppercase',
                }}
              >
                {t.label}
              </button>
            );
          })}
          <Link
            href="/dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#b8945a',
              color: '#0f1e3d',
              border: '1.5px solid #b8945a',
              borderRadius: 5,
              padding: '10px 18px',
              font: '700 13px "Inter", Arial, sans-serif',
              textDecoration: 'none',
              minHeight: 42,
              letterSpacing: '.4px',
              textTransform: 'uppercase',
              marginLeft: 8,
            }}
          >
            ← Back to dashboard
          </Link>
        </nav>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------
// shared state screens
// -----------------------------------------------------------------------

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
          color: '#1a1a1a',
        }}
      >
        <h1 style={{ fontSize: 24, margin: '0 0 8px', fontWeight: 700 }}>{title}</h1>
        <p style={{ margin: 0, color: '#4a4a52', fontSize: 15 }}>{body}</p>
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
          color: '#1a1a1a',
        }}
      >
        <h1 style={{ fontSize: 28, margin: '0 0 8px', fontWeight: 800 }}>
          Your Mastery access has ended
        </h1>
        <p style={{ margin: '0 0 24px', color: '#4a4a52', fontSize: 15, lineHeight: 1.55 }}>
          The Market Score is a current-student tool. Renew your Mastery access to
          get back in — or head to your dashboard to see where you left off.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={onRenew}
            style={{
              background: '#b8945a',
              color: '#0f1e3d',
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
              color: '#0f1e3d',
              border: '1px solid #e6dfd0',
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
