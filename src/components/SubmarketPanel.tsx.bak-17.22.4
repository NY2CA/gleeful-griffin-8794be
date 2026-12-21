/**
 * Submarket drill-down panel · Wave 17.17.1 (dual-period growth)
 *
 * Adds 2-year CAGR alongside 5-year CAGR under each growth metric,
 * so students see both the long arc and the recent pulse.
 */

import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { submarketForZip } from '@/data/submarkets';

interface SourcedMetric {
  source: string;
  confidence: 'high' | 'medium' | 'low';
  last_refresh: string;
}

interface Pipeline extends SourcedMetric {
  permits_12mo: number | null;
  under_construction: number | null;
  delivered_12mo: number | null;
  delivered_60mo: number | null;
  delivered_60mo_pct: number | null;
}
interface Demand extends SourcedMetric {
  population: number | null;
  pop_growth_5y: number | null;
  pop_growth_5y_total: number | null;
  pop_growth_2y: number | null;
  employed: number | null;
  labor_force: number | null;
  emp_growth_5y: number | null;
  emp_growth_2y: number | null;
  median_income: number | null;
  income_growth_5y: number | null;
  income_growth_2y: number | null;
  per_capita_income: number | null;
  median_rent: number | null;
  rent_growth_5y: number | null;
  rent_growth_2y: number | null;
  renter_share: number | null;
  rent_burden_median: number | null;
  rent_burden_50_plus_share: number | null;
}
interface Supply extends SourcedMetric {
  existing_units: number | null;
  rental_vacancy_rate: number | null;
  overall_vacancy_rate: number | null;
  vacant_for_rent: number | null;
  active_listings: number | null;
}
interface Character extends SourcedMetric {
  median_home_value: number | null;
  value_growth_5y: number | null;
  value_growth_2y: number | null;
  median_year_built: number | null;
  price_to_rent: number | null;
  owner_share: number | null;
}
interface RankingsData {
  zip: string;
  found: boolean;
  tiers?: {
    metro:    { scope_label: string; peer_count: number };
    state:    { scope_label: string; peer_count: number };
    national: { scope_label: string; peer_count: number };
  };
  rankings?: Array<{
    metric: string;
    label: string;
    value: number | null;
    higher_is_better: boolean;
    metro:    { rank: number | null; total: number; percentile: number | null };
    state:    { rank: number | null; total: number; percentile: number | null };
    national: { rank: number | null; total: number; percentile: number | null };
  }>;
}

interface SubmarketRecord {
  zip: string;
  cbsa: string;
  name: string;
  as_of: string;
  verdict?: {
    score: number;
    label: string;
    why: string;
  };
  pipeline?: Pipeline;
  demand: Demand;
  supply?: Supply;
  character?: Character;
  meta: {
    coverage: number;
    data_sources: string[];
    last_full_refresh: string;
    baseline_vintage?: string;
    recent_vintage?: string;
    current_vintage?: string;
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
  const [rankings, setRankings] = useState<RankingsData | null>(null);

  useEffect(() => {
    if (!zip) { setRecord(null); setError(null); return; }
    let cancelled = false;
    setLoading(true); setError(null);
    api<{ zip: string; found: boolean; record: SubmarketRecord | null }>(
      `/api/submarket-score?zip=${encodeURIComponent(zip)}`
    )
      .then((data) => {
        if (cancelled) return;
        if (!data.found || !data.record) { setRecord(null); setError(`No submarket data yet for ZIP ${zip}.`); }
        else { setRecord(data.record); }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) setError('Sign in to view submarket data.');
        else setError(err instanceof Error ? err.message : 'Unable to load submarket');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    api<RankingsData>(
      `/api/submarket-rankings?zip=${encodeURIComponent(zip)}`
    )
      .then((data) => {
        if (!cancelled) setRankings(data);
      })
      .catch(() => {
        /* non-fatal */
      });

    return () => { cancelled = true; };
  }, [zip]);

  if (!zip) return null;
  const submarketName = submarketForZip(zip) || `ZIP ${zip}`;
  const hasPipeline = !!record?.pipeline?.delivered_60mo || record?.pipeline?.delivered_12mo != null;
  const hasSupply = !!record?.supply?.existing_units;
  const hasCharacter = !!record?.character?.median_home_value;

  return (
    <section style={{ maxWidth: 1100, margin: '32px auto 48px', padding: '0 20px', fontFamily: '"Inter", Arial, sans-serif', color: '#1a1a1a' }}>
      <div style={{ background: '#0f1e3d', color: '#f3ede0', borderRadius: 4, padding: '20px 24px', borderLeft: '5px solid #b8945a', marginBottom: 20 }}>
        <div style={ribbon}>Submarket drill-down</div>
        <h2 style={heading}>{submarketName}</h2>
        {metroName && (
          <div style={{ fontSize: 13, color: 'rgba(243,237,224,0.65)' }}>
            Part of {metroName} · ZIP {zip}
          </div>
        )}
        {record?.verdict && record.verdict.score > 0 && (
          <div
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid rgba(243,237,224,0.15)',
              display: 'flex',
              gap: 20,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#b8945a', fontWeight: 600 }}>
                Submarket score
              </div>
              <div style={{
                fontFamily: '"Libre Caslon Text", Georgia, serif',
                fontSize: 48,
                color: '#f3ede0',
                fontVariantNumeric: 'tabular-nums lining-nums',
                lineHeight: 1,
              }}>
                {record.verdict.score}<span style={{ fontSize: 20, color: 'rgba(243,237,224,0.6)' }}>/100</span>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#b8945a', fontWeight: 600 }}>
                Verdict
              </div>
              <div style={{
                fontFamily: '"Libre Caslon Text", Georgia, serif',
                fontSize: 22,
                color: '#f3ede0',
                margin: '2px 0 4px',
              }}>
                {record.verdict.label}
              </div>
              <div style={{ fontSize: 13, color: 'rgba(243,237,224,0.75)', lineHeight: 1.5 }}>
                {record.verdict.why}
              </div>
            </div>
          </div>
        )}
      </div>

      {loading && <div style={muted}>Loading submarket data…</div>}
      {error && !loading && <div style={warnCard}>{error}</div>}

      {record && !loading && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={metaStrip}>
            Coverage {record.meta.coverage}% ·{' '}
            {record.meta.baseline_vintage && record.meta.current_vintage
              ? `Growth vs ${record.meta.baseline_vintage} / ${record.meta.recent_vintage ?? '–'} · Current ${record.meta.current_vintage} · `
              : ''}
            last refresh {new Date(record.meta.last_full_refresh).toLocaleDateString()}
          </div>

          {/* DEMAND */}
          <DataCard title="Demand" status="live" source={record.demand.source} confidence={record.demand.confidence} lastRefresh={record.demand.last_refresh}>
            <MetricGrid rows={[
              ['Population', num(record.demand.population), dualGrowth(record.demand.pop_growth_5y, record.demand.pop_growth_2y)],
              ['Employed', num(record.demand.employed), dualGrowth(record.demand.emp_growth_5y, record.demand.emp_growth_2y)],
              ['Labor force', num(record.demand.labor_force), null],
              ['Median household income', money(record.demand.median_income), dualGrowth(record.demand.income_growth_5y, record.demand.income_growth_2y)],
              ['Per capita income', money(record.demand.per_capita_income), null],
              ['Median gross rent', money(record.demand.median_rent), dualGrowth(record.demand.rent_growth_5y, record.demand.rent_growth_2y)],
              ['Renter share', pct(record.demand.renter_share), null],
              ['Rent burden (median)', record.demand.rent_burden_median != null ? `${record.demand.rent_burden_median.toFixed(1)}%` : 'n/a', null],
              ['Severely burdened renters', pct(record.demand.rent_burden_50_plus_share), null],
            ]} />
          </DataCard>

          {/* PIPELINE */}
          {hasPipeline ? (
            <DataCard title="Pipeline" status="live" source={record.pipeline!.source} confidence={record.pipeline!.confidence} lastRefresh={record.pipeline!.last_refresh}
              note="Delivered units derived from Census ACS 5-yr vintage comparison. Forward-looking permits + under-construction counts add in Wave 17.18.">
              <MetricGrid rows={[
                ['New housing units (5-yr total)', num(record.pipeline!.delivered_60mo),
                  record.pipeline!.delivered_60mo_pct != null ? `${(record.pipeline!.delivered_60mo_pct * 100).toFixed(1)}% of 2018 base` : null],
                ['New housing units (annual avg)', num(record.pipeline!.delivered_12mo), 'Averaged across the 5-yr window'],
                ['Multifamily permits (trailing 12mo)', record.pipeline!.permits_12mo != null ? record.pipeline!.permits_12mo.toLocaleString() : 'not yet sourced for this metro', record.pipeline!.permits_12mo != null ? 'City of Austin · last 12mo' : null],
                ['Units proposed on those permits', record.pipeline!.under_construction != null ? record.pipeline!.under_construction.toLocaleString() : 'n/a', 'Total unit count across the permits'],
              ]} />
            </DataCard>
          ) : null}

          {/* SUPPLY */}
          {hasSupply ? (
            <DataCard title="Supply" status="live" source={record.supply!.source} confidence={record.supply!.confidence} lastRefresh={record.supply!.last_refresh}
              note="Current inventory and vacancy from Census ACS 5-year. Active listings + concessions in Wave 17.19.">
              <MetricGrid rows={[
                ['Existing housing units', num(record.supply!.existing_units), null],
                ['Rental vacancy rate', pct(record.supply!.rental_vacancy_rate), null],
                ['Overall vacancy rate', pct(record.supply!.overall_vacancy_rate), null],
                ['Units listed for rent', num(record.supply!.vacant_for_rent), null],
                ['Active listings', 'in progress · 17.19', null],
                ['Concessions tracked', 'in progress · 17.19', null],
              ]} />
            </DataCard>
          ) : null}

          {/* MARKET CHARACTER */}
          {hasCharacter ? (
            <DataCard title="Market character" status="live" source={record.character!.source} confidence={record.character!.confidence} lastRefresh={record.character!.last_refresh}>
              <MetricGrid rows={[
                ['Median home value', money(record.character!.median_home_value),
                  dualGrowth(record.character!.value_growth_5y, record.character!.value_growth_2y)],
                ['Price-to-rent', record.character!.price_to_rent != null ? `${record.character!.price_to_rent.toFixed(1)}x` : 'n/a', null],
                ['Median year built', record.character!.median_year_built != null ? Math.round(record.character!.median_year_built).toString() : 'n/a', null],
                ['Owner-occupied share', pct(record.character!.owner_share), null],
              ]} />
            </DataCard>
          ) : null}

          {/* ABSORPTION */}
          {(record as any).absorption?.units_per_month != null ? (
            <DataCard
              title="Absorption"
              status="live"
              source={(record as any).absorption.source}
              confidence={(record as any).absorption.confidence}
              lastRefresh={(record as any).absorption.last_refresh}
              note="Absorption computed from occupied-unit change across Census ACS vintages. Direction compares 2-yr pace to 5-yr pace. Not a professional lease-up velocity — that would require Yardi Matrix (paid)."
            >
              <MetricGrid rows={[
                ['Units absorbed per month', (record as any).absorption.units_per_month.toLocaleString(), 'Net change in occupied units'],
                ['Months to stabilize', (record as any).absorption.months_to_stabilize != null ? `${(record as any).absorption.months_to_stabilize}` : 'n/a', 'At current absorption pace'],
                ['Direction', (record as any).absorption.direction ?? 'n/a', '2-yr pace vs 5-yr pace'],
              ]} />
            </DataCard>
          ) : (
            <DataCard title="Absorption" status="in-progress" source="Census ACS occupied-unit delta" shipsIn="Next ingestion">
              <p style={placeholderText}>Re-run Census ACS ingestion to populate absorption metrics.</p>
            </DataCard>
          )}

          {/* RANKINGS · Wave 17.21 */}
      {rankings?.found && rankings.rankings && rankings.tiers && (
        <DataCard title="Peer Rankings" status="live" source="Peer sets built from ingested Census ACS and submarket score indices">
          <div style={{ fontSize: 12, color: '#6B6B6B', fontStyle: 'italic', marginBottom: 12 }}>
            How this submarket ranks within its metro, state, and nationally.
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#0F2544', color: '#F5EFE4' }}>
                <th style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' }}>Metric</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' }}>Value</th>
                <th style={{ padding: '8px 10px', textAlign: 'center', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', borderLeft: '1px solid rgba(201,167,106,0.3)' }}>
                  In Metro
                  <div style={{ fontSize: 9, color: '#C9A76A', fontStyle: 'italic', textTransform: 'none', letterSpacing: 0.5, marginTop: 2 }}>
                    {rankings.tiers.metro.scope_label} · {rankings.tiers.metro.peer_count} ZIPs
                  </div>
                </th>
                <th style={{ padding: '8px 10px', textAlign: 'center', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', borderLeft: '1px solid rgba(201,167,106,0.3)' }}>
                  In {rankings.tiers.state.scope_label}
                  <div style={{ fontSize: 9, color: '#C9A76A', fontStyle: 'italic', textTransform: 'none', letterSpacing: 0.5, marginTop: 2 }}>
                    {rankings.tiers.state.peer_count.toLocaleString()} ZIPs
                  </div>
                </th>
                <th style={{ padding: '8px 10px', textAlign: 'center', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', borderLeft: '1px solid rgba(201,167,106,0.3)' }}>
                  Nationally
                  <div style={{ fontSize: 9, color: '#C9A76A', fontStyle: 'italic', textTransform: 'none', letterSpacing: 0.5, marginTop: 2 }}>
                    Top 250 US submarkets
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rankings.rankings.map((row, i) => {
                const fmtVal = (v: number | null) => {
                  if (v == null) return '—';
                  if (Math.abs(v) < 1 && v !== 0) return (v * 100).toFixed(1) + '%';
                  if (Math.abs(v) < 100) return v.toFixed(1);
                  return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
                };
                const pctlColor = (p: number | null) => {
                  if (p == null) return '#AAA';
                  if (p <= 10) return '#1F7A4D';
                  if (p <= 25) return '#B8863A';
                  return '#6B6B6B';
                };
                const pctlLabel = (p: number | null) => p == null ? '— Not in top 250' : `Top ${p}%`;
                const tierCell = (tier: { rank: number | null; total: number; percentile: number | null }) => (
                  <td style={{ padding: '8px 10px', textAlign: 'center', borderLeft: '1px solid #E3DBC8', fontVariantNumeric: 'tabular-nums' }}>
                    {tier.rank != null ? (
                      <>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1A1A1A' }}>#{tier.rank.toLocaleString()} <span style={{ fontSize: 11, color: '#6B6B6B', fontWeight: 400 }}>of {tier.total.toLocaleString()}</span></div>
                        <div style={{ fontSize: 10, color: pctlColor(tier.percentile), fontWeight: tier.percentile != null && tier.percentile <= 10 ? 700 : 500, marginTop: 2 }}>{pctlLabel(tier.percentile)}</div>
                      </>
                    ) : (
                      <div style={{ fontSize: 10, color: '#AAA', fontStyle: 'italic' }}>— Not in top 250</div>
                    )}
                  </td>
                );
                return (
                  <tr key={row.metric} style={{ background: i % 2 ? 'rgba(201,167,106,0.06)' : undefined, borderBottom: '1px solid #E3DBC8' }}>
                    <td style={{ padding: '8px 10px' }}>{row.label}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtVal(row.value)}</td>
                    {tierCell(row.metro)}
                    {tierCell(row.state)}
                    {tierCell(row.national)}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ marginTop: 12, fontSize: 11, color: '#6B6B6B', fontStyle: 'italic' }}>
            Three lenses: Metro = local dominance. State = standing across your state. National = among the top 250 US submarkets by composite score. "Not in top 250" is itself a signal.
          </div>
        </DataCard>
      )}
 > 1 && (
            <DataCard
              title={`Ranked vs ${(rankings.peer_count ?? 1) - 1} peer submarkets`}
              status="live"
              source={`Peer set: ZIPs in ${rankings.metro_name || 'parent MSA'}`}
              confidence="high"
              lastRefresh={new Date().toISOString()}
              note="Rankings compare this submarket against the other ZIPs in its parent MSA. Percentile = top X% among peers. Not all metros have the same submarket count; a 3rd of 42 is different from a 3rd of 5."
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e6dfd0' }}>
                    <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>Metric</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Value</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Rank</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Percentile</th>
                  </tr>
                </thead>
                <tbody>
                  {rankings.rankings.map((r) => (
                    <tr key={r.metric} style={{ borderBottom: '1px solid #f3ede0' }}>
                      <td style={{ padding: '6px 8px' }}>{r.label}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: '"Libre Caslon Text", Georgia, serif', color: '#0f1e3d' }}>
                        {r.value == null ? 'n/a' :
                         r.metric.includes('growth') || r.metric.includes('vacancy') || r.metric.includes('burden')
                           ? `${(r.value * 100).toFixed(1)}${r.metric.includes('burden') ? '%' : '%'}`
                           : r.metric === 'score'
                             ? Math.round(r.value).toString()
                             : r.metric === 'absorption'
                               ? Math.round(r.value).toLocaleString()
                               : r.value.toFixed(1)}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: '"Libre Caslon Text", Georgia, serif' }}>
                        {r.rank == null ? 'n/a' : `#${r.rank} of ${r.total}`}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                        {r.percentile == null ? 'n/a' : (
                          <span style={{
                            fontWeight: 600,
                            color: r.percentile >= 80 ? '#1d7a4a' : r.percentile >= 50 ? '#b8945a' : '#4a4a52',
                          }}>
                            Top {100 - r.percentile}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataCard>
          )}

          {/* RANKINGS · Wave 17.21 */}
> 1 && (
            <DataCard
              title={`Ranked vs ${(rankings.peer_count ?? 1) - 1} peer submarkets`}
              status="live"
              source={`Peer set: ZIPs in ${rankings.metro_name || 'parent MSA'}`}
              confidence="high"
              lastRefresh={new Date().toISOString()}
              note="Rankings compare this submarket against the other ZIPs in its parent MSA. Percentile = top X% among peers. Not all metros have the same submarket count; a 3rd of 42 is different from a 3rd of 5."
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e6dfd0' }}>
                    <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>Metric</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Value</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Rank</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Percentile</th>
                  </tr>
                </thead>
                <tbody>
                  {rankings.rankings.map((r) => (
                    <tr key={r.metric} style={{ borderBottom: '1px solid #f3ede0' }}>
                      <td style={{ padding: '6px 8px' }}>{r.label}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: '"Libre Caslon Text", Georgia, serif', color: '#0f1e3d' }}>
                        {r.value == null ? 'n/a' :
                         r.metric.includes('growth') || r.metric.includes('vacancy') || r.metric.includes('burden')
                           ? `${(r.value * 100).toFixed(1)}${r.metric.includes('burden') ? '%' : '%'}`
                           : r.metric === 'score'
                             ? Math.round(r.value).toString()
                             : r.metric === 'absorption'
                               ? Math.round(r.value).toLocaleString()
                               : r.value.toFixed(1)}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: '"Libre Caslon Text", Georgia, serif' }}>
                        {r.rank == null ? 'n/a' : `#${r.rank} of ${r.total}`}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                        {r.percentile == null ? 'n/a' : (
                          <span style={{
                            fontWeight: 600,
                            color: r.percentile >= 80 ? '#1d7a4a' : r.percentile >= 50 ? '#b8945a' : '#4a4a52',
                          }}>
                            Top {100 - r.percentile}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataCard>
          )}

          {/* CONCESSIONS */}
          <DataCard title="Concessions" status="in-progress" source="Scraped from Apartments.com + Zumper listings" shipsIn="Wave 17.19">
            <p style={placeholderText}>Free-rent weeks, move-in specials, and asking-rent discounts.</p>
          </DataCard>
        </div>
      )}
    </section>
  );
}

// ─── building blocks ──────────────────────────────────────────────────

function DataCard({ title, status, source, confidence, lastRefresh, shipsIn, note, children }: {
  title: string; status: 'live' | 'in-progress'; source: string;
  confidence?: 'high' | 'medium' | 'low'; lastRefresh?: string; shipsIn?: string; note?: string;
  children: React.ReactNode;
}) {
  const isLive = status === 'live';
  return (
    <div style={{ background: '#fff', border: '1px solid #e6dfd0', borderRadius: 4, padding: '18px 20px' }}>
      <div style={cardHead}>
        <h3 style={cardTitle}>{title}</h3>
        <StatusChip status={status} shipsIn={shipsIn} />
      </div>
      {children}
      {note && <div style={noteStyle}>{note}</div>}
      <div style={footerStrip}>
        <span><strong style={labelBold}>Source:</strong> {source}</span>
        {isLive && confidence && (
          <span><strong style={labelBold}>Confidence:</strong> <ConfidenceChip level={confidence} /></span>
        )}
        {isLive && lastRefresh && (
          <span><strong style={labelBold}>Last refresh:</strong> {new Date(lastRefresh).toLocaleDateString()}</span>
        )}
      </div>
    </div>
  );
}

function StatusChip({ status, shipsIn }: { status: 'live' | 'in-progress'; shipsIn?: string }) {
  if (status === 'live') return <span style={liveChip}>Live</span>;
  return <span style={progressChip}>In progress{shipsIn ? ` · ${shipsIn}` : ''}</span>;
}

function ConfidenceChip({ level }: { level: 'high' | 'medium' | 'low' }) {
  return (
    <span style={{
      textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em',
      background: level === 'high' ? '#1d7a4a' : level === 'medium' ? '#b8945a' : '#b3261e',
      color: '#fff', padding: '1px 8px', borderRadius: 999, fontWeight: 600,
    }}>{level}</span>
  );
}

function MetricGrid({ rows }: { rows: Array<[string, string, string | null]> }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
      {rows.map(([label, value, sublabel]) => (
        <div key={label} style={{ background: '#f3ede0', borderRadius: 4, padding: '10px 12px' }}>
          <div style={{ fontSize: 11, color: '#4a4a52', marginBottom: 2 }}>{label}</div>
          <div style={{ fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 19, color: '#0f1e3d', fontVariantNumeric: 'tabular-nums lining-nums' }}>{value}</div>
          {sublabel && <div style={{ fontSize: 11, color: '#4a4a52', marginTop: 4, lineHeight: 1.4, whiteSpace: 'pre-line' }}>{sublabel}</div>}
        </div>
      ))}
    </div>
  );
}

// ─── formatters ──────────────────────────────────────────────────────

function num(v: number | null): string { if (v == null) return 'n/a'; return v.toLocaleString(); }
function money(v: number | null): string { if (v == null) return 'n/a'; return `$${v.toLocaleString()}`; }
function pct(v: number | null): string { if (v == null) return 'n/a'; return `${(v * 100).toFixed(1)}%`; }
function growthFmt(v: number | null): string | null {
  if (v == null) return null;
  const arrow = v > 0 ? '▲' : v < 0 ? '▼' : '—';
  const sign = v > 0 ? '+' : '';
  return `${arrow} ${sign}${(v * 100).toFixed(1)}%/yr`;
}
function dualGrowth(fiveYr: number | null, twoYr: number | null): string | null {
  const a = growthFmt(fiveYr);
  const b = growthFmt(twoYr);
  if (!a && !b) return null;
  const parts: string[] = [];
  if (a) parts.push(`${a} · 5-yr`);
  if (b) parts.push(`${b} · 2-yr`);
  return parts.join('\n');
}

// ─── styles ─────────────────────────────────────────────────────────

const ribbon: React.CSSProperties = { fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#b8945a', fontWeight: 600 };
const heading: React.CSSProperties = { fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 28, margin: '4px 0 2px', color: '#f3ede0', fontWeight: 400 };
const muted: React.CSSProperties = { color: '#4a4a52', fontSize: 14, padding: 20 };
const warnCard: React.CSSProperties = { background: '#fff', border: '1px solid #e6dfd0', borderRadius: 4, padding: 16, color: '#4a4a52', fontSize: 14 };
const metaStrip: React.CSSProperties = { fontSize: 12, color: '#4a4a52', borderBottom: '1px solid #e6dfd0', paddingBottom: 10 };
const cardHead: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid #f3ede0', paddingBottom: 10, marginBottom: 14 };
const cardTitle: React.CSSProperties = { fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 20, fontWeight: 400, color: '#0f1e3d', margin: 0, letterSpacing: '-0.005em' };
const noteStyle: React.CSSProperties = { fontSize: 12, color: '#4a4a52', marginTop: 12, fontStyle: 'italic', lineHeight: 1.5 };
const footerStrip: React.CSSProperties = { fontSize: 11, color: '#4a4a52', marginTop: 12, paddingTop: 10, borderTop: '1px solid #f3ede0', display: 'flex', gap: 12, flexWrap: 'wrap' };
const labelBold: React.CSSProperties = { color: '#1a1a1a', fontWeight: 600 };
const placeholderText: React.CSSProperties = { margin: 0, color: '#4a4a52', fontSize: 14, lineHeight: 1.55 };
const liveChip: React.CSSProperties = { fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', background: '#1d7a4a', color: '#fff', padding: '3px 10px', borderRadius: 999, fontWeight: 600 };
const progressChip: React.CSSProperties = { fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', background: '#f3ede0', color: '#8f703a', padding: '3px 10px', borderRadius: 999, fontWeight: 600, border: '1px solid #e6dfd0' };
