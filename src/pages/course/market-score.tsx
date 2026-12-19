/**
 * Wave 17.6.14 · Header stacked vertically + shim nuke + readable tabs
 *
 * Changes vs. 17.6.13:
 *   • Title + subtitle on TOP, tabs + back button on the BOTTOM row
 *     (centered, below the title). This is what Lou wants — title
 *     dominant up top, nav cards below.
 *   • Inactive tabs get a NAVY-filled background so WHITE text pops
 *     — readable on any backdrop.
 *   • Dedicated <style> block force-hides the artifact shim buttons
 *     (display:none + visibility:hidden + size:0 + opacity:0).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

const SHIM_HIDE_CSS = `
  #nv-report, #nv-rank, #nv-method {
    display: none !important;
    visibility: hidden !important;
    position: absolute !important;
    left: -99999px !important;
    top: -99999px !important;
    width: 1px !important;
    height: 1px !important;
    overflow: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
`;

export default function MarketScorePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { status: billing, loading: billingLoading } = useBilling({ enabled: !!user });

  const [data, setData] = useState<MarketRecord[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('report');
  const [portalReady, setPortalReady] = useState(false);
  const mountedRef = useRef(false);

  const watermarkText = useMemo(() => {
    if (!user) return '';
    const label = user.name?.trim() || user.email;
    return `Licensed to ${label} · ${user.email}`;
  }, [user]);

  useEffect(() => { if (!authLoading && !user) router.replace('/login'); }, [authLoading, user, router]);
  useEffect(() => { setPortalReady(true); }, []);

  useEffect(() => {
    if (!user) return;
    if (!billing?.hasAccess) return;
    let cancelled = false;
    api<MarketRecord[]>('/api/market-score/data')
      .then((rows) => { if (cancelled) return; setData(rows); })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) { router.replace('/login'); return; }
        if (err instanceof ApiError && err.status === 403) { setDataError('Your Mastery access has ended. Renew to restore the Market Score.'); return; }
        if (err instanceof ApiError && err.status === 429) { setRateLimited('You have hit the hourly rate limit for the Market Score. Try again in a bit.'); return; }
        setDataError(err instanceof Error ? err.message : 'Unable to load Market Score');
      });
    return () => { cancelled = true; };
  }, [user, billing?.hasAccess, router]);

  useEffect(() => {
    if (!data) return;
    if (mountedRef.current) return;
    if (typeof window === 'undefined') return;
    window.__MARKET_SCORE_DATA__ = data;
    if (!window.__MARKET_SCORE_BOOTED__) {
      const mut = document.createElement('script');
      mut.textContent = SHELL_MUTATION_OBSERVER_SCRIPT.replace(/^<script>/, '').replace(/<\/script>$/, '');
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
  if (!billing?.hasAccess) return <AccessEnded onRenew={() => router.push('/pricing')} onDashboard={() => router.push('/dashboard')} />;
  if (rateLimited) return <FullPageMessage title="Market Score" body={rateLimited} />;
  if (dataError) return <FullPageMessage title="Market Score" body={dataError} />;
  if (!data) return <FullPageMessage title="Market Score" body="Loading market data…" />;

  const watermarkRows = Array.from({ length: 12 }, (_, i) => (
    <div key={i} className="ms-wm-row" style={{ top: `${i * 90 - 60}px` }} aria-hidden="true">
      {Array.from({ length: 3 }, (_, j) => (<span key={j}>{watermarkText}</span>))}
    </div>
  ));

  return (
    <>
      <Head>
        <title>Market Score · Rescia Mastery</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta httpEquiv="Content-Security-Policy" content="frame-ancestors 'none'" />
      </Head>

      <style id="ms-shim-hide" dangerouslySetInnerHTML={{ __html: SHIM_HIDE_CSS }} />

      <Navigation />

      {portalReady && typeof document !== 'undefined' &&
        createPortal(<PortalHeader active={activeTab} onTab={handleTab} />, document.body)
      }

      <style id="market-score-styles" dangerouslySetInnerHTML={{ __html: SHELL_STYLES }} />

      <div id="market-score-app" dangerouslySetInnerHTML={{ __html: SHELL_MARKUP }} />

      <div id="market-score-watermark" aria-hidden="true">{watermarkRows}</div>
    </>
  );
}

// -----------------------------------------------------------------------
// Portal-rendered header — VERTICAL STACK: title row on top, tabs below
// -----------------------------------------------------------------------
function PortalHeader({ active, onTab }: { active: TabKey; onTab: (k: TabKey) => void }) {
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'report', label: 'Market report' },
    { key: 'rank', label: 'Rankings' },
    { key: 'method', label: 'Method' },
  ];

  // Inactive tabs get NAVY-filled background with WHITE text + gold border
  // so they pop regardless of what parent paints behind them.
  const btnStyle = (isActive: boolean): React.CSSProperties => ({
    background: isActive ? '#b8945a' : '#1a2d52',
    color: isActive ? '#0f1e3d' : '#ffffff',
    border: `1.5px solid #b8945a`,
    borderRadius: 5,
    padding: '10px 18px',
    fontFamily: '"Inter", Arial, sans-serif',
    fontWeight: 700,
    fontSize: 13,
    cursor: 'pointer',
    minHeight: 42,
    letterSpacing: '.4px',
    textTransform: 'uppercase',
  });

  return (
    <div
      data-ms-portal="17.6.14"
      style={{
        background: '#0f1e3d',
        color: '#ffffff',
        borderBottom: '3px solid #b8945a',
        padding: '22px 0 18px',
        position: 'relative',
        zIndex: 999,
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
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* TOP ROW — title + subtitle */}
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontFamily: '"Inter", Arial, sans-serif',
              fontWeight: 800,
              fontSize: 28,
              lineHeight: 1.1,
              color: '#ffffff',
              margin: 0,
              letterSpacing: '.3px',
            }}
          >
            Rescia Market Score
          </div>
          <div
            style={{
              fontFamily: '"Inter", Arial, sans-serif',
              fontWeight: 400,
              fontSize: 14,
              lineHeight: 1.4,
              color: '#cdb988',
              marginTop: 6,
              letterSpacing: '.2px',
            }}
          >
            Every U.S. metro graded on one 0 to 100 scale, from public data
          </div>
        </div>

        {/* BOTTOM ROW — tabs centered */}
        <nav
          style={{
            display: 'flex',
            gap: 10,
            justifyContent: 'center',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => onTab(t.key)} style={btnStyle(active === t.key)}>
              {t.label}
            </button>
          ))}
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
      <main style={{ maxWidth: 560, margin: '96px auto', padding: '0 18px', textAlign: 'center', fontFamily: 'Inter, Arial, sans-serif', color: '#1a1a1a' }}>
        <h1 style={{ fontSize: 24, margin: '0 0 8px', fontWeight: 700 }}>{title}</h1>
        <p style={{ margin: 0, color: '#4a4a52', fontSize: 15 }}>{body}</p>
      </main>
    </>
  );
}

function AccessEnded({ onRenew, onDashboard }: { onRenew: () => void; onDashboard: () => void }) {
  return (
    <>
      <Head><title>Access Ended · Rescia Mastery</title><meta name="robots" content="noindex, nofollow" /></Head>
      <Navigation />
      <main style={{ maxWidth: 560, margin: '96px auto', padding: '0 18px', textAlign: 'center', fontFamily: 'Inter, Arial, sans-serif', color: '#1a1a1a' }}>
        <h1 style={{ fontSize: 28, margin: '0 0 8px', fontWeight: 800 }}>Your Mastery access has ended</h1>
        <p style={{ margin: '0 0 24px', color: '#4a4a52', fontSize: 15, lineHeight: 1.55 }}>
          The Market Score is a current-student tool. Renew your Mastery access to get back in — or head to your dashboard to see where you left off.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={onRenew} style={{ background: '#b8945a', color: '#0f1e3d', border: 0, borderRadius: 4, padding: '12px 22px', font: '700 14px Inter', cursor: 'pointer', minHeight: 48 }}>Renew access</button>
          <button onClick={onDashboard} style={{ background: 'transparent', color: '#0f1e3d', border: '1px solid #e6dfd0', borderRadius: 4, padding: '12px 22px', font: '600 14px Inter', cursor: 'pointer', minHeight: 48 }}>Back to dashboard</button>
        </div>
      </main>
    </>
  );
}
