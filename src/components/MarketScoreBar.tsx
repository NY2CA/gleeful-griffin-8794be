/**
 * Market Score · thin bar for the member dashboard (Wave 17.6)
 *
 * Renders as a single full-width horizontal strip — navy background,
 * gold border accent on the left, gold CTA on the right. Sits directly
 * beneath the 12-module curriculum grid on /dashboard. Matches the
 * Mastery brand chrome (navy #0f1e3d, gold #b8945a) rather than
 * competing with the module cards above it.
 *
 * Behavior:
 *   • hasAccess === true  → "Open" button routes to /course/market-score
 *   • hasAccess === false → "Unlock" button routes to /pricing
 *
 * Deliberately NOT a module card — the module grid is sacred visual
 * real-estate and the Market Score is a companion tool, not a module.
 * A thin bar signals "adjacent capability", not "13th module".
 */

import Link from 'next/link';

interface MarketScoreBarProps {
  hasAccess: boolean;
}

export default function MarketScoreBar({ hasAccess }: MarketScoreBarProps) {
  const href = hasAccess ? '/course/market-score' : '/pricing';
  const cta = hasAccess ? 'Open →' : 'Unlock';

  return (
    <div style={containerStyle}>
      <div style={leftWrap}>
        <span style={eyebrowStyle}>Course companion tool</span>
        <h3 style={titleStyle}>
          Rescia Market Score
          <span style={separatorDot}>·</span>
          <span style={subtitleStyle}>Score any U.S. metro on eight drivers</span>
        </h3>
      </div>
      <Link href={href} style={ctaStyle} className="ms-bar-cta">
        {cta}
      </Link>
    </div>
  );
}

// -------- styles -------------------------------------------------------
// Inline styles match the dashboard's own convention (the dashboard uses
// inline styles heavily). The `className` on the CTA is a hook for the
// site's existing CSS to override hover state if desired.

const containerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 20,
  background: 'var(--navy, #0f1e3d)',
  color: 'var(--cream, #faf7f2)',
  padding: '14px 20px',
  borderRadius: 4,
  borderLeft: '4px solid var(--gold, #b8945a)',
  marginTop: 20,
  flexWrap: 'wrap',
};

const leftWrap: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  flex: '1 1 auto',
  minWidth: 0,
};

const eyebrowStyle: React.CSSProperties = {
  color: 'var(--gold, #b8945a)',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '.8px',
  textTransform: 'uppercase',
};

const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 15,
  fontWeight: 600,
  color: 'var(--cream, #faf7f2)',
  letterSpacing: '.2px',
  lineHeight: 1.4,
  display: 'flex',
  alignItems: 'baseline',
  gap: 8,
  flexWrap: 'wrap',
};

const separatorDot: React.CSSProperties = {
  color: 'rgba(250, 247, 242, 0.4)',
  fontWeight: 400,
};

const subtitleStyle: React.CSSProperties = {
  color: 'rgba(250, 247, 242, 0.68)',
  fontWeight: 400,
  fontSize: 13,
};

const ctaStyle: React.CSSProperties = {
  background: 'var(--gold, #b8945a)',
  color: 'var(--navy, #0f1e3d)',
  padding: '8px 18px',
  borderRadius: 3,
  textDecoration: 'none',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '.6px',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};
