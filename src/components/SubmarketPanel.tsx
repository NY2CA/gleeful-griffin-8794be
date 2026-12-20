/**
 * Submarket drill-down panel · Wave 17.15
 *
 * Renders below the Market Score artifact when the student searches a ZIP.
 * Mirrors the Market Score visual language (navy ground, gold accents,
 * card rhythm, two-column hero layout) and shows:
 *   • Submarket name + metadata (population, coverage)
 *   • Demand metrics (populated from Census ACS 5-year ingestion)
 *   • Pipeline, Supply, Absorption placeholder cards with an honest
 *     "data in progress — ships Wave N" message, naming the source
 *     we're building toward
 *
 * For now this uses inline styles so the artifact's SHELL_STYLES don't
 * bleed in and so it reads intentionally on the Mastery dashboard without
 * depending on globals.css semantics.
 */

import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { submarketForZip } from '@/data/submarkets';

interface SourcedMetric {
  source: string;
  confidence: 'high' | 'medium' | 'low';
  last_refresh: string;
}

interface SubmarketDemand extends SourcedMetric {
  population: number | null;
  pop_growth_1y: number | null;
  employed: number | null;
  emp_growth_1y: number | null;
  median_income: number | null;
  median_rent: number | null;
  renter_share: number | null;
}

interface SubmarketRecord {
  zip: string;
  cbsa: string;
  name: string;
  as_of: string;
  demand: SubmarketDemand;
  meta: {
    coverage: number;
    data_sources: string[];
    last_full_refresh: string;
  };
}

interface Props {
  zip: string | null;
  metroName?: string | null;
}

export default function SubmarketPanel({ zip, metroName }: Props) {
  const [record, setRecord] = useState<SubmarketRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!zip) {
      setRecord(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api<{ zip: string; found: boolean; record: SubmarketRecord | null }>(
      `/api/submarket-score?zip=${encodeURIComponent(zip)}`
    )
      .then((data) => {
        if (cancelled) return;
        if (!data.found || !data.record) {
          setRecord(null);
          setError(`No submarket data yet for ZIP ${zip}.`);
        } else {
          setRecord(data.record);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setError('Sign in to view submarket data.');
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load submarket');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [zip]);

  if (!zip) return null;

  const submarketName = submarketForZip(zip) || `ZIP ${zip}`;

  return (
    <section
      style={{
        maxWidth: 1100,
        margin: '32px auto 48px',
        padding: '0 20px',
        fontFamily: '"Inter", Arial, sans-serif',
        color: '#1a1a1a',
      }}
    >
      {/* Banner */}
      <div
        style={{
          background: '#0f1e3d',
          color: '#f3ede0',
          borderRadius: 4,
          padding: '20px 24px',
          borderLeft: '5px solid #b8945a',
          marginBottom: 20,
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#b8945a',
            fontWeight: 600,
          }}
        >
          Submarket drill-down
        </div>
        <h2
          style={{
            fontFamily: '"Libre Caslon Text", Georgia, serif',
            fontSize: 28,
            margin: '4px 0 2px',
            color: '#f3ede0',
            fontWeight: 400,
          }}
        >
          {submarketName}
        </h2>
        {metroName && (
          <div style={{ fontSize: 13, color: 'rgba(243,237,224,0.65)' }}>
            Part of {metroName} · ZIP {zip}
          </div>
        )}
      </div>

      {loading && (
        <div style={{ color: '#4a4a52', fontSize: 14, padding: 20 }}>
          Loading submarket data…
        </div>
      )}

      {error && !loading && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e6dfd0',
            borderRadius: 4,
            padding: 16,
            color: '#4a4a52',
            fontSize: 14,
          }}
        >
          {error}
        </div>
      )}

      {record && !loading && (
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Metadata strip */}
          <div
            style={{
              fontSize: 12,
              color: '#4a4a52',
              borderBottom: '1px solid #e6dfd0',
              paddingBottom: 10,
            }}
          >
            Coverage {record.meta.coverage}% · sources:{' '}
            {record.meta.data_sources.join(', ')} · last refresh{' '}
            {new Date(record.meta.last_full_refresh).toLocaleDateString()}
          </div>

          {/* DEMAND — populated */}
          <DataCard
            title="Demand"
            status="live"
            source={record.demand.source}
            confidence={record.demand.confidence}
            lastRefresh={record.demand.last_refresh}
          >
            <MetricGrid
              rows={[
                ['Population', num(record.demand.population)],
                ['Employed', num(record.demand.employed)],
                [
                  'Median household income',
                  record.demand.median_income != null
                    ? `$${record.demand.median_income.toLocaleString()}`
                    : 'n/a',
                ],
                [
                  'Median gross rent',
                  record.demand.median_rent != null
                    ? `$${record.demand.median_rent.toLocaleString()}`
                    : 'n/a',
                ],
                [
                  'Renter share',
                  record.demand.renter_share != null
                    ? `${(record.demand.renter_share * 100).toFixed(1)}%`
                    : 'n/a',
                ],
              ]}
            />
          </DataCard>

          {/* PIPELINE — placeholder */}
          <DataCard
            title="Pipeline"
            status="in-progress"
            source="HUD SOCDS + Census Building Permits Survey"
            shipsIn="Wave 17.16"
          >
            <p style={{ margin: 0, color: '#4a4a52', fontSize: 14, lineHeight: 1.55 }}>
              Permits issued (trailing 12 months), units under construction, and
              units delivered (12/24 months). Pulled from public permit sources
              nationally, augmented by city open-data feeds for Riverside / IE,
              Dallas, Miami, Charlotte, and Phoenix.
            </p>
          </DataCard>

          {/* SUPPLY — placeholder */}
          <DataCard
            title="Supply"
            status="in-progress"
            source="Yardi Matrix quarterly reports + Zumper listings"
            shipsIn="Wave 17.17–17.18"
          >
            <p style={{ margin: 0, color: '#4a4a52', fontSize: 14, lineHeight: 1.55 }}>
              Existing multifamily inventory, submarket vacancy rate, and active
              listings as a current-supply proxy. Honest methodology: Yardi's free
              quarterly matrix reports provide the inventory anchor; scraped
              listing counts fill the weekly pulse.
            </p>
          </DataCard>

          {/* ABSORPTION — placeholder */}
          <DataCard
            title="Absorption"
            status="in-progress"
            source="Yardi Matrix + vacancy-trend inference"
            shipsIn="Wave 17.17"
          >
            <p style={{ margin: 0, color: '#4a4a52', fontSize: 14, lineHeight: 1.55 }}>
              Units leased per month (trailing 12-month average), months to
              stabilize at current pace, and direction (accelerating / steady /
              decelerating). Core to reading submarket health in real time.
            </p>
          </DataCard>
        </div>
      )}
    </section>
  );
}

// ─── building blocks ──────────────────────────────────────────────────

function DataCard({
  title,
  status,
  source,
  confidence,
  lastRefresh,
  shipsIn,
  children,
}: {
  title: string;
  status: 'live' | 'in-progress';
  source: string;
  confidence?: 'high' | 'medium' | 'low';
  lastRefresh?: string;
  shipsIn?: string;
  children: React.ReactNode;
}) {
  const isLive = status === 'live';
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #e6dfd0',
        borderRadius: 4,
        padding: '18px 20px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottom: '1px solid #f3ede0',
          paddingBottom: 10,
          marginBottom: 14,
        }}
      >
        <h3
          style={{
            fontFamily: '"Libre Caslon Text", Georgia, serif',
            fontSize: 20,
            fontWeight: 400,
            color: '#0f1e3d',
            margin: 0,
            letterSpacing: '-0.005em',
          }}
        >
          {title}
        </h3>
        <StatusChip status={status} shipsIn={shipsIn} />
      </div>
      {children}
      <div
        style={{
          fontSize: 11,
          color: '#4a4a52',
          marginTop: 12,
          paddingTop: 10,
          borderTop: '1px solid #f3ede0',
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <span>
          <strong style={{ color: '#1a1a1a', fontWeight: 600 }}>Source:</strong>{' '}
          {source}
        </span>
        {isLive && confidence && (
          <span>
            <strong style={{ color: '#1a1a1a', fontWeight: 600 }}>
              Confidence:
            </strong>{' '}
            <span
              style={{
                textTransform: 'uppercase',
                fontSize: 10,
                letterSpacing: '0.08em',
                background:
                  confidence === 'high'
                    ? '#1d7a4a'
                    : confidence === 'medium'
                    ? '#b8945a'
                    : '#b3261e',
                color: '#fff',
                padding: '1px 8px',
                borderRadius: 999,
                fontWeight: 600,
              }}
            >
              {confidence}
            </span>
          </span>
        )}
        {isLive && lastRefresh && (
          <span>
            <strong style={{ color: '#1a1a1a', fontWeight: 600 }}>
              Last refresh:
            </strong>{' '}
            {new Date(lastRefresh).toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  );
}

function StatusChip({
  status,
  shipsIn,
}: {
  status: 'live' | 'in-progress';
  shipsIn?: string;
}) {
  if (status === 'live') {
    return (
      <span
        style={{
          fontSize: 10,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          background: '#1d7a4a',
          color: '#fff',
          padding: '3px 10px',
          borderRadius: 999,
          fontWeight: 600,
        }}
      >
        Live
      </span>
    );
  }
  return (
    <span
      style={{
        fontSize: 10,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        background: '#f3ede0',
        color: '#8f703a',
        padding: '3px 10px',
        borderRadius: 999,
        fontWeight: 600,
        border: '1px solid #e6dfd0',
      }}
    >
      In progress{shipsIn ? ` · ${shipsIn}` : ''}
    </span>
  );
}

function MetricGrid({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
        gap: 12,
      }}
    >
      {rows.map(([label, value]) => (
        <div
          key={label}
          style={{
            background: '#f3ede0',
            borderRadius: 4,
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: 11, color: '#4a4a52', marginBottom: 2 }}>
            {label}
          </div>
          <div
            style={{
              fontFamily: '"Libre Caslon Text", Georgia, serif',
              fontSize: 20,
              color: '#0f1e3d',
              fontVariantNumeric: 'tabular-nums lining-nums',
            }}
          >
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

function num(v: number | null): string {
  if (v == null) return 'n/a';
  return v.toLocaleString();
}
