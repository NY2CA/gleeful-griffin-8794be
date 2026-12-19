/**
 * Wave 17.6.12 · Final attempt · dangerouslySetInnerHTML for the header
 *
 * Diagnosis from 17.6.11: the inline React styles with setProperty-important
 * STILL rendered cream. The tabs were visible (because gold/navy bg) but the
 * strip background and the title/subtitle (white on invisible-cream) weren't.
 *
 * Fix: render the whole navy strip as raw HTML via dangerouslySetInnerHTML.
 * React doesn't reconcile inline styles inside raw HTML — the browser just
 * honors them directly. Tab click handlers get wired via addEventListener
 * on the DOM nodes after injection.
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

      <Navigation />

      <RawHtmlHeader active={activeTab} onTabChange={setActiveTab} />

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
// Wave 17.6.12 · header rendered as raw HTML via dangerouslySetInnerHTML
// React doesn't reconcile styles inside raw HTML — browser honors them.
// -----------------------------------------------------------------------
function RawHtmlHeader({ active, onTabChange }: { active: TabKey; onTabChange: (k: TabKey) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);

  const tabStyle = (isActive: boolean) =>
    `background:${isActive ? '#b8945a' : 'transparent'} !important; color:${isActive ? '#0f1e3d' : '#ffffff'} !important; border:1.5px solid ${isActive ? '#b8945a' : 'rgba(184,148,90,0.55)'} !important; border-radius:5px !important; padding:10px 16px !important; font:700 13px "Inter",Arial,sans-serif !important; cursor:pointer !important; min-height:42px !important; letter-spacing:.4px !important; text-transform:uppercase !important`;

  const htmlString = `
    <div data-ms-wave="17.6.12" style="background:#0f1e3d !important; color:#ffffff !important; border-bottom:3px solid #b8945a !important; padding:18px 0 !important; display:block !important; position:relative !important; z-index:9999 !important; width:100% !important; box-sizing:border-box !important; min-height:92px !important; overflow:visible !important">
      <div style="max-width:1100px !important; margin:0 auto !important; padding:0 20px !important; display:flex !important; align-items:center !important; gap:16px !important; flex-wrap:wrap !important; box-sizing:border-box !important">
        <div style="flex:1 1 300px !important; min-width:200px !important">
          <div style="font:800 22px/1.2 'Inter',Arial,sans-serif !important; color:#ffffff !important; margin:0 !important; letter-spacing:.2px !important">Rescia Market Score</div>
          <div style="font:400 13px/1.4 'Inter',Arial,sans-serif !important; color:#cdb988 !important; margin:4px 0 0 !important; letter-spacing:.2px !important">Every U.S. metro graded on one 0 to 100 scale, from public data</div>
        </div>
        <nav style="display:flex !important; gap:8px !important; margin-left:auto !important; flex-wrap:wrap !important; align-items:center !important">
          <button type="button" data-tab="report" style="${tabStyle(active === 'report')}">Market report</button>
          <button type="button" data-tab="rank" style="${tabStyle(active === 'rank')}">Rankings</button>
          <button type="button" data-tab="method" style="${tabStyle(active === 'method')}">Method</button>
          <a href="/dashboard" style="display:inline-flex !important; align-items:center !important; background:#b8945a !important; color:#0f1e3d !important; border:1.5px solid #b8945a !important; border-radius:5px !important; padding:10px 18px !important; font:700 13px 'Inter',Arial,sans-serif !important; text-decoration:none !important; min-height:42px !important; letter-spacing:.4px !important; text-transform:uppercase !important; margin-left:8px !important">← Back to dashboard</a>
        </nav>
      </div>
    </div>
  `;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Wire up tab clicks
    const buttons = el.querySelectorAll('button[data-tab]');
    const handlers: Array<[HTMLElement, () => void]> = [];
    buttons.forEach((btn) => {
      const button = btn as HTMLButtonElement;
      const handler = () => {
        const key = button.dataset.tab as TabKey;
        onTabChange(key);
        window.__MS_showView__?.(key);
      };
      button.addEventListener('click', handler);
      handlers.push([button, handler]);
    });
    // eslint-disable-next-line no-console
    console.log('[Wave 17.6.12] RawHtmlHeader mounted. Buttons wired:', buttons.length);
    return () => {
      handlers.forEach(([b, h]) => b.removeEventListener('click', h));
    };
  }, [active, onTabChange]);

  return <div ref={containerRef} dangerouslySetInnerHTML={{ __html: htmlString }} />;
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
