/**
 * Market Score · boxed companion card (Wave 17.6.1)
 *
 * Replaces the Wave 17.6 thin strip. Reads as a defined card that sits
 * tight against the module grid above it (reduced top margin), with a
 * clear gold border and a navy surface so it echoes the Mastery
 * curriculum module cards without pretending to be a 13th module.
 *
 * Changes vs. Wave 17.6:
 *   • Border added (2px gold); rounded corners
 *   • marginTop 20 → 8 (sits immediately under the module grid)
 *   • Padding bumped so the card has presence
 *   • Subtle inner shadow for depth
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

const containerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 20,
  background: 'var(--navy, #0f1e3d)',
  color: 'var(--cream, #faf7f2)',
  padding: '20px 24px',
  borderRadius: 6,
  border: '2px solid var(--gold, #b8945a)',
  boxShadow: '0 1px 2px rgba(15, 30, 61, 0.14)',
  marginTop: 8,
  flexWrap: 'wrap',
};

const leftWrap: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  flex: '1 1 auto',
  minWidth: 0,
};

const eyebrowStyle: React.CSSProperties = {
  color: 'var(--gold, #b8945a)',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '.9px',
  textTransform: 'uppercase',
};

const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 16,
  fontWeight: 600,
  color: 'var(--cream, #faf7f2)',
  letterSpacing: '.2px',
  lineHeight: 1.4,
  display: 'flex',
  alignItems: 'baseline',
  gap: 10,
  flexWrap: 'wrap',
};

const separatorDot: React.CSSProperties = {
  color: 'rgba(184, 148, 90, 0.55)',
  fontWeight: 400,
};

const subtitleStyle: React.CSSProperties = {
  color: 'rgba(250, 247, 242, 0.7)',
  fontWeight: 400,
  fontSize: 13.5,
};

const ctaStyle: React.CSSProperties = {
  background: 'var(--gold, #b8945a)',
  color: 'var(--navy, #0f1e3d)',
  padding: '10px 20px',
  borderRadius: 3,
  textDecoration: 'none',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '.7px',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};
