/**
 * Market Score · boxed companion card (Wave 17.6.2)
 *
 * Changes vs. Wave 17.6.1:
 *   • marginTop 8 → 2 (sits essentially flush with the module grid above)
 *   • Type bumped: eyebrow 11 → 12, title 16 → 18, subtitle 13.5 → 14.5
 *   • Subtitle copy expanded for clearer value-at-a-glance
 *
 * Still a boxed card — 2px gold border, 6px radius, navy surface with
 * cream text, gold "OPEN →" CTA on the right.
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
        <h3 style={titleStyle}>Rescia Market Score</h3>
        <p style={subtitleStyle}>
          Score any U.S. metro on eight drivers. Long-term outlook + buy signal + full
          Rescia layers, scored against every other metro in the country.
        </p>
      </div>
      <Link href={href} style={ctaStyle} className="ms-bar-cta">
        {cta}
      </Link>
    </div>
  );
}

// -------- styles -------------------------------------------------------

const containerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 24,
  background: 'var(--navy, #0f1e3d)',
  color: 'var(--cream, #faf7f2)',
  padding: '22px 26px',
  borderRadius: 6,
  border: '2px solid var(--gold, #b8945a)',
  boxShadow: '0 1px 2px rgba(15, 30, 61, 0.14)',
  marginTop: 2,
  flexWrap: 'wrap',
};

const leftWrap: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  flex: '1 1 auto',
  minWidth: 0,
};

const eyebrowStyle: React.CSSProperties = {
  color: 'var(--gold, #b8945a)',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '.9px',
  textTransform: 'uppercase',
};

const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 18,
  fontWeight: 600,
  color: 'var(--cream, #faf7f2)',
  letterSpacing: '.2px',
  lineHeight: 1.3,
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: 'rgba(250, 247, 242, 0.72)',
  fontWeight: 400,
  fontSize: 14.5,
  lineHeight: 1.5,
  maxWidth: 640,
};

const ctaStyle: React.CSSProperties = {
  background: 'var(--gold, #b8945a)',
  color: 'var(--navy, #0f1e3d)',
  padding: '12px 24px',
  borderRadius: 3,
  textDecoration: 'none',
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: '.7px',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};
