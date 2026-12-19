/**
 * Wave 17.6.8 · Market Score · with impossible-to-miss DEBUG BAND
 *
 * A bright red band renders at the very top of the page. If this band
 * does NOT appear after deploy + hard refresh, the React component is
 * not rendering at all and we have a build/caching problem rather than
 * a style problem. If the band DOES appear but the navy header below
 * still looks cream, we know it's a style override issue and can
 * target the fix precisely.
 *
 * The navy header is rendered inside a SHADOW DOM — the only mechanism
 * that truly isolates CSS. Nothing outside the shadow boundary can
 * touch the styles inside.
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
        if (err instanceof ApiError && err.status === 401) { router.replace('/login'); return; }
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
    // eslint-disable-next-line no-console
    console.log('[Wave 17.6.8] Market Score mounted', new Date().toISOString());
  }, [data]);

  const handleTab = (key: TabKey) => {
    setActiveTab(key);
    window.__MS_showView__?.(key);
  };

  if (authLoading) return <FullPageMessage title="Loading" body="Checking your session…" />;
  if (!user) return null;
  if (billingLoading) return <FullPageMessage title="Loading" body="Checking your access…" />;
  if (!billing?.hasAccess) {
    return <AccessEnded onRenew={() => router.push('/pricing')} onDashboard={() => router.push('/dashboard')} />;
  }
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

      {/* ───────────── BRIGHT RED DEBUG BAND — Wave 17.6.8 ─────────────
          If you see this red band, the React page component rendered.
          If you don't, the component isn't rendering at all. */}
      <div
        style={{
          background: '#ff0000',
          color: '#ffffff',
          padding: '8px 20px',
          font: '700 14px "Inter", Arial, sans-serif',
          textAlign: 'center',
          letterSpacing: '.5px',
        }}
      >
        🚨 WAVE 17.6.8 RENDERED · {new Date().toISOString()} 🚨
      </div>

      <Navigation />

      <ShadowHeader active={activeTab} onTab={handleTab} />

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
// Wave 17.6.8 · ShadowHeader — renders the navy strip inside Shadow DOM.
// Nothing outside the shadow root can reach the styles inside it.
// -----------------------------------------------------------------------
function ShadowHeader({ active, onTab }: { active: TabKey; onTab: (k: TabKey) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Shadow root — closed-off style scope.
    let root = host.shadowRoot;
    if (!root) {
      root = host.attachShadow({ mode: 'open' });
    }

    const html = `
      <style>
        :host {
          display: block;
          width: 100%;
          background: #0f1e3d;
          color: #ffffff;
          border-bottom: 3px solid #b8945a;
          padding: 18px 0;
          box-sizing: border-box;
          font: 15px/1.55 "Inter", Arial, sans-serif;
        }
        .wrap {
          max-width: 1100px;
          margin: 0 auto;
          padding: 0 20px;
          display: flex;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          box-sizing: border-box;
        }
        img { height: 52px; width: auto; display: block; flex-shrink: 0; }
        .copy { min-width: 0; flex: 0 1 auto; }
        .title {
          font: 800 24px/1.15 "Inter", Arial, sans-serif;
          color: #ffffff;
          letter-spacing: .2px;
          margin: 0;
        }
        .sub {
          font: 400 14px/1.4 "Inter", Arial, sans-serif;
          color: #cdb988;
          letter-spacing: .2px;
          margin: 3px 0 0;
        }
        nav { display: flex; gap: 8px; margin-left: auto; flex-wrap: wrap; align-items: center; }
        button {
          background: transparent; color: #ffffff;
          border: 1.5px solid rgba(184,148,90,.55);
          border-radius: 5px; padding: 10px 16px;
          font: 700 13px "Inter", Arial, sans-serif;
          cursor: pointer; min-height: 42px;
          letter-spacing: .4px; text-transform: uppercase;
        }
        button.active { background: #b8945a; border-color: #b8945a; color: #0f1e3d; }
        button:hover { background: rgba(184,148,90,.15); }
        button.active:hover { background: #a37d44; }
        a.back {
          display: inline-flex; align-items: center;
          background: #b8945a; color: #0f1e3d;
          border: 1.5px solid #b8945a;
          border-radius: 5px; padding: 10px 18px;
          font: 700 13px "Inter", Arial, sans-serif;
          text-decoration: none; min-height: 42px;
          letter-spacing: .4px; text-transform: uppercase;
          margin-left: 8px;
        }
        a.back:hover { background: #a37d44; }
        @media (max-width: 860px) {
          .wrap { gap: 10px; }
          .title { font-size: 20px; }
          a.back { margin-left: 0; width: 100%; justify-content: center; margin-top: 6px; }
        }
      </style>
      <div class="wrap">
        <img src="/market-score-logo.png" alt="Rescia Properties" />
        <div class="copy">
          <div class="title">Rescia Market Score</div>
          <div class="sub">Every U.S. metro graded on one 0 to 100 scale, from public data</div>
        </div>
        <nav>
          <button data-tab="report" class="${active === 'report' ? 'active' : ''}">Market report</button>
          <button data-tab="rank" class="${active === 'rank' ? 'active' : ''}">Rankings</button>
          <button data-tab="method" class="${active === 'method' ? 'active' : ''}">Method</button>
          <a href="/dashboard" class="back">← Back to dashboard</a>
        </nav>
      </div>
    `;

    root.innerHTML = html;
    // eslint-disable-next-line no-console
    console.log('[Wave 17.6.8] ShadowHeader mounted. shadowRoot:', !!host.shadowRoot);

    // Wire up tab clicks inside shadow.
    const buttons = root.querySelectorAll('button[data-tab]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = (btn as HTMLButtonElement).dataset.tab as TabKey;
        onTab(tab);
      });
    });

    setRendered(true);
  }, [active, onTab]);

  return <div ref={hostRef} data-ms-shadow-host="1" />;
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
