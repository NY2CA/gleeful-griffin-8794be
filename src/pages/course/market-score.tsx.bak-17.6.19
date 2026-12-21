/**
 * Wave 17.6.15 · Shim nuke + clean vertical layout
 *
 * Changes vs. 17.6.14:
 *   • Plain block layout (no flex column) with explicit navy background
 *     on every part of the header. Title row FIRST, tab row BELOW.
 *   • Shim hide uses parent-targeted + child-targeted selectors with
 *     ALL anti-visibility properties — nothing can bring it back.
 *   • If the shim leaks through anyway, DOM-based direct removal via
 *     useEffect kicks in as a backstop.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/hooks/useAuth';
import { useBilling } from '@/hooks/useBilling';
import { api, ApiError } from '@/lib/api';
import { zipToCbsa, isZipCode } from '@/data/zip-to-cbsa';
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

const SHIM_HIDE_CSS = `  /* Wave 17.6.15 · City/link text darkening */
  #market-score-app a {
    color: #0f1e3d !important;
    font-weight: 600 !important;
  }
  #market-score-app a:hover {
    color: #b8945a !important;
    text-decoration: underline !important;
  }
  #market-score-app table a,
  #market-score-app table td a {
    color: #0f1e3d !important;
    font-weight: 700 !important;
  }
  /* Chip buttons — ensure strong white on navy */
  #market-score-app .searchband .chips button,
  #market-score-app .chips button {
    background: #0f1e3d !important;
    color: #ffffff !important;
    font-weight: 600 !important;
    letter-spacing: .2px !important;
  }

  #nv-report, #nv-rank, #nv-method,
  button#nv-report, button#nv-rank, button#nv-method {
    display: none !important;
    visibility: hidden !important;
    position: fixed !important;
    top: -99999px !important;
    left: -99999px !important;
    width: 0 !important;
    height: 0 !important;
    overflow: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
    z-index: -99999 !important;
  }
  /* Also kill any wrapper div that contains those buttons */
  #market-score-app > div[aria-hidden="true"] {
    display: none !important;
    visibility: hidden !important;
    position: fixed !important;
    top: -99999px !important;
    left: -99999px !important;
    width: 0 !important;
    height: 0 !important;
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

  // Wave 17.6.18.6 · ZIP code search support (chip-click strategy).
  // The Market Score artifact uses React synthetic events, so rewriting
  // input.value from DOM doesn't update the React state the search
  // handler reads. Instead, we intercept the search BEFORE it runs,
  // resolve the ZIP to a CBSA, find a matching chip button, and click
  // THAT — the chip dispatches a React-friendly click that triggers
  // the artifact's own display function.
  useEffect(() => {
    if (!data) return;
    if (typeof document === 'undefined') return;

    console.log('[MS-ZIP] hook mounted (chip-click strategy)');

    // Guard to prevent infinite loops when we programmatically click chips.
    let suppressNext = false;

    const findInput = (): HTMLInputElement | null =>
      (document.getElementById('q') as HTMLInputElement | null) ||
      (document.querySelector('#market-score-app input') as HTMLInputElement | null);

    const findMetroByCbsa = (cbsa: string): { name: string } | null => {
      const list = (window as unknown as {
        __MARKET_SCORE_DATA__?: Array<{ cbsa: string; name: string }>;
      }).__MARKET_SCORE_DATA__;
      if (!list) return null;
      return list.find((m) => m.cbsa === cbsa) || null;
    };

    const findChip = (cbsa: string, metroName: string | null): HTMLButtonElement | null => {
      // Prefer data-cb attribute if present on any button.
      const byData = document.querySelector(
        `button[data-cb="${cbsa}"]`
      ) as HTMLButtonElement | null;
      if (byData) return byData;

      // Fall back: match by text content against the chip labels.
      if (!metroName) return null;
      const firstWord = metroName.split(/[-,]/)[0].trim().toLowerCase();
      const buttons = Array.from(
        document.querySelectorAll('button')
      ) as HTMLButtonElement[];
      return (
        buttons.find((b) => {
          const t = (b.textContent || '').trim().toLowerCase();
          // Chip buttons are short labels — skip header buttons etc.
          if (t.length === 0 || t.length > 40) return false;
          if (t.includes('score this market')) return false;
          if (t.includes('market report')) return false;
          if (t.includes('rankings')) return false;
          if (t.includes('method')) return false;
          if (t.includes('back to dashboard')) return false;
          return t.startsWith(firstWord) || t.includes(firstWord);
        }) || null
      );
    };

    const handleZipAttempt = (ev: Event): boolean => {
      if (suppressNext) return false;
      const input = findInput();
      if (!input) return false;
      const raw = (input.value || '').trim();
      if (!raw) return false;
      if (!isZipCode(raw)) return false;

      const cbsa = zipToCbsa(raw);
      console.log(`[MS-ZIP] ZIP="${raw}" → CBSA=${cbsa ?? 'null'}`);

      // Block the artifact's search either way — we handle this.
      ev.preventDefault();
      ev.stopImmediatePropagation();

      if (!cbsa) {
        // eslint-disable-next-line no-alert
        alert(
          `We don't have a market scored for ZIP ${raw} yet. Try the city name, or a nearby ZIP.`
        );
        return true;
      }

      const metro = findMetroByCbsa(cbsa);
      const chip = findChip(cbsa, metro ? metro.name : null);
      if (chip) {
        console.log(`[MS-ZIP] clicking chip for ${metro ? metro.name : cbsa}`);
        suppressNext = true;
        // Clear input first so the chip's click sees a clean state.
        try {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        } catch {
          /* no-op */
        }
        chip.click();
        setTimeout(() => {
          suppressNext = false;
        }, 500);
        return true;
      }

      // No chip for this metro — tell the student the name.
      const name = metro ? metro.name : `CBSA ${cbsa}`;
      console.log(`[MS-ZIP] no chip for ${name}; asking student to type the name`);
      // eslint-disable-next-line no-alert
      alert(
        `ZIP ${raw} is in ${name}. Not in the quick-list chips — type "${metro ? metro.name.split(/[-,]/)[0].trim() : ''}" in the search box, then click Score this market.`
      );
      return true;
    };

    const onKeydown = (e: Event) => {
      const ke = e as KeyboardEvent;
      if (ke.key !== 'Enter') return;
      handleZipAttempt(e);
    };

    const onClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const btn = target.closest('button');
      if (!btn) return;
      const txt = (btn.textContent || '').toLowerCase();
      if (!txt.includes('score this market')) return;
      handleZipAttempt(e);
    };

    const onSubmit = (e: Event) => {
      handleZipAttempt(e);
    };

    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', onSubmit, true);

    // Placeholder updater
    let attempts = 0;
    const placeholderTimer = setInterval(() => {
      attempts += 1;
      const input = findInput();
      if (input) {
        input.setAttribute(
          'placeholder',
          'Search a metro or ZIP code, e.g. Austin, 78701, Charlotte'
        );
        clearInterval(placeholderTimer);
      } else if (attempts > 40) {
        clearInterval(placeholderTimer);
      }
    }, 150);

    return () => {
      document.removeEventListener('keydown', onKeydown, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('submit', onSubmit, true);
      clearInterval(placeholderTimer);
    };
  }, [data]);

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

    // DOM-level backstop: actually REMOVE the shim after the artifact wires it up.
    // The artifact binds click handlers in a block scope, but __MS_showView__
    // fires those handlers via a different path, so we can delete the elements.
    setTimeout(() => {
      ['nv-report', 'nv-rank', 'nv-method'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
          el.style.setProperty('position', 'fixed', 'important');
          el.style.setProperty('top', '-99999px', 'important');
          el.style.setProperty('left', '-99999px', 'important');
          if (el.parentElement) {
            el.parentElement.style.setProperty('display', 'none', 'important');
          }
        }
      });
    }, 150);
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


      {portalReady && typeof document !== 'undefined' &&
        createPortal(<PortalHeader active={activeTab} onTab={handleTab} />, document.body)
      }

      <style id="market-score-styles" dangerouslySetInnerHTML={{ __html: SHELL_STYLES }} />

      <div style={{ height: 160 }} aria-hidden="true" />
      <div id="market-score-app" dangerouslySetInnerHTML={{ __html: SHELL_MARKUP }} />

      <div id="market-score-watermark" aria-hidden="true">{watermarkRows}</div>
    </>
  );
}

function PortalHeader({ active, onTab }: { active: TabKey; onTab: (k: TabKey) => void }) {
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'report', label: 'Market report' },
    { key: 'rank', label: 'Rankings' },
    { key: 'method', label: 'Method' },
  ];

  const btnStyle = (isActive: boolean): React.CSSProperties => ({
    background: isActive ? '#b8945a' : '#1a2d52',
    color: isActive ? '#0f1e3d' : '#ffffff',
    border: `1.5px solid #b8945a`,
    borderRadius: 5,
    padding: '10px 20px',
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
      data-ms-portal="17.6.17"
      style={{
        background: '#0f1e3d',
        color: '#ffffff',
        borderBottom: '3px solid #b8945a',
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 999999,
        width: '100%',
        boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
        boxSizing: 'border-box',
      }}
    >
      {/* TITLE ROW — plain block, centered */}
      <div
        style={{
          background: '#0f1e3d',
          padding: '22px 20px 10px',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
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

      {/* TAB ROW — plain block, centered */}
      <div
        style={{
          background: '#0f1e3d',
          padding: '8px 20px 18px',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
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
              padding: '10px 20px',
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
        </div>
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
