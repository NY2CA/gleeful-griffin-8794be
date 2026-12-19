/**
 * Wave 17.6.7 · Market Score · ref-based inline style setter
 *
 * After six waves of CSS fighting, 17.6.7 goes straight to the DOM.
 * The header is rendered in JSX, and on mount a useEffect calls
 * `element.style.setProperty(prop, value, 'important')` on every
 * critical visual. That's the ONLY way inline styles beat site CSS —
 * React's style prop renders without `!important`; setProperty with
 * the 'important' flag renders WITH it, outranking every stylesheet
 * rule regardless of specificity.
 *
 * Also logs `[Wave 17.6.7]` to the browser console so we can confirm
 * deploy freshness: if the message appears, the new code is running.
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
          setRateLimited('You have hit the hourly rate limit for the Market Score. Try again in a bit.');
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

    // Confirm the new code is running. If this message does NOT appear
    // in the browser console, the deploy is still serving old cached JS.
    // eslint-disable-next-line no-console
    console.log('[Wave 17.6.7] Market Score mounted', new Date().toISOString());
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
    <div key={i} className="ms-wm-row" style={{ top: `${i * 90 - 60}px` }} aria-hidden="true">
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
// Wave 17.6.7 · header with DOM-level setProperty(..., 'important')
// -----------------------------------------------------------------------

function MarketScoreHeader({
  active,
  onTab,
}: {
  active: TabKey;
  onTab: (key: TabKey) => void;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);

  // Force every critical visual via setProperty with !important on mount.
  // This is the ONLY way to beat stylesheet rules with !important —
  // setProperty with the 'important' flag renders inline !important,
  // which outranks every other declaration.
  useEffect(() => {
    const strip = stripRef.current;
    if (strip) {
      strip.style.setProperty('background', '#0f1e3d', 'important');
      strip.style.setProperty('background-color', '#0f1e3d', 'important');
      strip.style.setProperty('color', '#ffffff', 'important');
      strip.style.setProperty('border-bottom', '3px solid #b8945a', 'important');
      strip.style.setProperty('padding', '18px 0', 'important');
      strip.style.setProperty('display', 'block', 'important');
      strip.style.setProperty('position', 'static', 'important');
      strip.style.setProperty('width', '100%', 'important');
      strip.style.setProperty('box-sizing', 'border-box', 'important');
      strip.style.setProperty('min-height', '92px', 'important');
      strip.style.setProperty('overflow', 'visible', 'important');
      // eslint-disable-next-line no-console
      console.log('[Wave 17.6.7] Header strip styled:', strip.style.cssText);
    }
    if (titleRef.current) {
      titleRef.current.style.setProperty('color', '#ffffff', 'important');
      titleRef.current.style.setProperty('font-size', '24px', 'important');
      titleRef.current.style.setProperty('font-weight', '800', 'important');
      titleRef.current.style.setProperty('display', 'block', 'important');
    }
    if (subtitleRef.current) {
      subtitleRef.current.style.setProperty('color', '#cdb988', 'important');
      subtitleRef.current.style.setProperty('font-size', '14px', 'important');
      subtitleRef.current.style.setProperty('display', 'block', 'important');
    }
    if (logoRef.current) {
      logoRef.current.style.setProperty('height', '52px', 'important');
      logoRef.current.style.setProperty('width', 'auto', 'important');
      logoRef.current.style.setProperty('display', 'block', 'important');
    }
  }, []);

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'report', label: 'Market report' },
    { key: 'rank', label: 'Rankings' },
    { key: 'method', label: 'Method' },
  ];

  return (
    <div
      ref={stripRef}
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
      data-ms-wave="17.6.7"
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
          ref={logoRef}
          src="/market-score-logo.png"
          alt="Rescia Properties"
          style={{ height: 52, width: 'auto', display: 'block', flexShrink: 0 }}
        />
        <div style={{ minWidth: 0, flex: '0 1 auto' }}>
          <div
            ref={titleRef}
            style={{
              fontFamily: '"Inter", Arial, sans-serif',
              fontWeight: 800,
              fontSize: 24,
              lineHeight: 1.15,
              color: '#ffffff',
              letterSpacing: '.2px',
              margin: 0,
            }}
          >
            Rescia Market Score
          </div>
          <div
            ref={subtitleRef}
            style={{
              fontFamily: '"Inter", Arial, sans-serif',
              fontWeight: 400,
              fontSize: 14,
              lineHeight: 1.4,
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
                  fontFamily: '"Inter", Arial, sans-serif',
                  fontWeight: 700,
                  fontSize: 13,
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
              fontFamily: '"Inter", Arial, sans-serif',
              fontWeight: 700,
              fontSize: 13,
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
          The Market Score is a current-student tool. Renew your Mastery access to get back in —
          or head to your dashboard to see where you left off.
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
