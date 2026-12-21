/**
 * Admin · submarket ingestion console (Wave 17.13)
 *
 * Simple admin page: trigger ingestion, spot-check a ZIP, view recent
 * refresh log entries. Not polished — a working console for Lou to
 * verify each ingestion run.
 */

import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { zipToCbsa } from '@/data/zip-to-cbsa';
import { submarketForZip } from '@/data/submarkets';

type SubmarketRecord = {
  zip: string;
  cbsa: string;
  name: string;
  as_of: string;
  demand: {
    source: string;
    confidence: 'high' | 'medium' | 'low';
    last_refresh: string;
    population: number | null;
    median_income: number | null;
    median_rent: number | null;
    renter_share: number | null;
    employed: number | null;
  };
  meta: {
    coverage: number;
    data_sources: string[];
    last_full_refresh: string;
  };
};

export default function AdminSubmarket() {
  const { user, loading } = useAuth();
  const [zip, setZip] = useState('78701');
  const [record, setRecord] = useState<SubmarketRecord | null>(null);
  const [found, setFound] = useState<boolean | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [ingestResult, setIngestResult] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [metroMap, setMetroMap] = useState<Record<string, string>>({});
  const [resolvedMetro, setResolvedMetro] = useState<string | null>(null);
  const [log, setLog] = useState<Array<{
    run_id: string;
    source: string;
    started_at: string;
    finished_at: string | null;
    status: string;
    records_written: number;
    errors: string[];
  }> | null>(null);

  useEffect(() => {
    if (!loading && user && !user.isAdmin) {
      location.href = '/dashboard';
    }
  }, [loading, user]);

  // Load the CBSA → metro name map once per page load.
  useEffect(() => {
    if (!user?.isAdmin) return;
    let cancelled = false;
    api<Array<{ cbsa: string; name: string }>>('/api/market-score/data')
      .then((rows) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const r of rows) map[r.cbsa] = r.name;
        setMetroMap(map);
      })
      .catch(() => {
        /* non-fatal */
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const loadLog = async () => {
    try {
      const data = await api<{ entries: typeof log }>(
        '/api/admin/submarket-refresh-log'
      );
      setLog(data.entries);
    } catch (err) {
      console.error('Failed to load refresh log', err);
    }
  };

  useEffect(() => {
    if (user?.isAdmin) loadLog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (loading || !user) return null;
  if (!user.isAdmin) return null;

  const lookup = async () => {
    setLookupError(null);
    setFound(null);
    setRecord(null);
    try {
      const data = await api<{
        zip: string;
        found: boolean;
        record?: SubmarketRecord;
      }>(`/api/admin/submarket-get?zip=${encodeURIComponent(zip)}`);
      setFound(data.found);
      if (data.record) setRecord(data.record);
      // Resolve display name: curated submarket name first, MSA fallback.
      const submarket = submarketForZip(zip);
      if (submarket) {
        setResolvedMetro(submarket);
      } else {
        const cbsa = zipToCbsa(zip);
        setResolvedMetro(cbsa ? metroMap[cbsa] || null : null);
      }
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Unexpected error'
      );
    }
  };

  const ingestCityPermits = async () => {
    if (!confirm('Run city-level permit ingestion (Austin now, Dallas/Miami/Charlotte/Phoenix follow)? ~1-2 minutes.'))
      return;
    setIngesting(true);
    setIngestResult(null);
    try {
      await api(`/api/ingest-city-permits-background`, { method: 'GET' });
      setIngestResult(
        `City permit ingestion started. Check back in ~1-2 minutes and spot-check an Austin ZIP like 78701.`
      );
    } catch (err) {
      setIngestResult(
        err instanceof Error ? err.message : 'City permit ingestion failed'
      );
    } finally {
      setIngesting(false);
      setTimeout(() => void loadLog(), 2000);
    }
  };

  const ingest = async () => {
    if (!confirm('Run Census ACS ingestion for every ZCTA? Runs in background for ~2-5 minutes.'))
      return;
    setIngesting(true);
    setIngestResult(null);
    try {
      const data = await api<{
        run_id: string;
        status: string;
        records_written: number;
      }>(`/api/ingest-census-acs-background`, { method: 'GET' });
      setIngestResult(
        `Ingestion started in background. Check back in ~2 minutes and spot-check a ZIP to confirm it populated.`
      );
    } catch (err) {
      setIngestResult(
        err instanceof Error ? err.message : 'Ingestion failed'
      );
    } finally {
      setIngesting(false);
      // Give the background function a moment to log, then refresh.
      setTimeout(() => void loadLog(), 2000);
    }
  };

  return (
    <>
      <Head>
        <title>Submarket · Admin · Rescia</title>
      </Head>
      <main style={{ padding: 32, maxWidth: 820, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <Link href="/admin">← Admin home</Link>
        </div>
        <h1 style={{ marginBottom: 8 }}>Submarket ingestion console</h1>
        <p style={{ color: '#4a4a52', marginBottom: 32 }}>
          Wave 17.13 · Census ACS 5-year demand data per ZIP. Trigger
          ingestion to populate submarket-scores, then spot-check any ZIP.
        </p>

        <section
          style={{
            border: '1px solid #e6dfd0',
            borderRadius: 12,
            padding: 20,
            marginBottom: 24,
          }}
        >
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Run ingestion</h2>
          <p style={{ color: '#4a4a52', fontSize: 14 }}>
            Pulls ACS 5-year values for ~33,000 ZCTAs in one request,
            caches each raw payload, and merges into submarket-scores.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={ingest}
              disabled={ingesting}
              style={{
                background: '#0f1e3d',
                color: 'white',
                border: 0,
                borderRadius: 8,
                padding: '12px 18px',
                cursor: ingesting ? 'wait' : 'pointer',
                fontWeight: 600,
              }}
            >
              {ingesting ? 'Ingesting…' : 'Run Census ACS ingestion'}
            </button>
            <button
              onClick={ingestCityPermits}
              disabled={ingesting}
              style={{
                background: '#b8945a',
                color: 'white',
                border: 0,
                borderRadius: 8,
                padding: '12px 18px',
                cursor: ingesting ? 'wait' : 'pointer',
                fontWeight: 600,
              }}
            >
              {ingesting ? 'Ingesting…' : 'Run city permit ingestion'}
            </button>
          </div>
          {ingestResult && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                background: '#f3ede0',
                borderRadius: 8,
                fontSize: 14,
                fontFamily: 'monospace',
              }}
            >
              {ingestResult}
            </div>
          )}
        </section>

        <section
          style={{
            border: '1px solid #e6dfd0',
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Spot-check a ZIP</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <input
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              placeholder="5-digit ZIP"
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid #e6dfd0',
                fontSize: 16,
              }}
            />
            <button
              onClick={lookup}
              style={{
                background: '#b8945a',
                color: 'white',
                border: 0,
                borderRadius: 8,
                padding: '10px 20px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Look up
            </button>
          </div>
          {lookupError && (
            <div style={{ color: '#b3261e', fontSize: 14 }}>
              {lookupError}
            </div>
          )}
          {found === false && (
            <div style={{ color: '#4a4a52', fontSize: 14 }}>
              No record yet for ZIP {zip}. Run ingestion first.
            </div>
          )}
          {record && (
            <div>
              <h3 style={{ fontSize: 16, marginBottom: 4 }}>
                ZIP {record.zip}
                {resolvedMetro ? ` · ${resolvedMetro}` : ''} · coverage{' '}
                {record.meta.coverage}%
              </h3>
              <p style={{ color: '#4a4a52', fontSize: 13, marginTop: 0 }}>
                Sources: {record.meta.data_sources.join(', ')} · last
                refresh {new Date(record.meta.last_full_refresh).toLocaleString()}
              </p>
              <h4 style={{ fontSize: 14, marginTop: 20 }}>Demand</h4>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 14,
                }}
              >
                <tbody>
                  <Row label="Source">{record.demand.source}</Row>
                  <Row label="Confidence">{record.demand.confidence}</Row>
                  <Row label="Population">
                    {num(record.demand.population)}
                  </Row>
                  <Row label="Employed">{num(record.demand.employed)}</Row>
                  <Row label="Median income">
                    {record.demand.median_income != null
                      ? `$${record.demand.median_income.toLocaleString()}`
                      : 'n/a'}
                  </Row>
                  <Row label="Median rent">
                    {record.demand.median_rent != null
                      ? `$${record.demand.median_rent.toLocaleString()}`
                      : 'n/a'}
                  </Row>
                  <Row label="Renter share">
                    {record.demand.renter_share != null
                      ? `${(record.demand.renter_share * 100).toFixed(1)}%`
                      : 'n/a'}
                  </Row>
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          style={{
            border: '1px solid #e6dfd0',
            borderRadius: 12,
            padding: 20,
            marginTop: 24,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={{ fontSize: 18, marginTop: 0 }}>Recent ingestion runs</h2>
            <button
              onClick={loadLog}
              style={{
                background: 'transparent',
                border: '1px solid #e6dfd0',
                borderRadius: 6,
                padding: '4px 10px',
                cursor: 'pointer',
                fontSize: 13,
                color: '#4a4a52',
              }}
            >
              Refresh
            </button>
          </div>
          {!log && <div style={{ color: '#4a4a52', fontSize: 14 }}>Loading…</div>}
          {log && log.length === 0 && (
            <div style={{ color: '#4a4a52', fontSize: 14 }}>
              No runs yet. Trigger an ingestion above.
            </div>
          )}
          {log && log.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginTop: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e6dfd0' }}>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>When</th>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>Source</th>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '6px 8px', textAlign: 'right', color: '#4a4a52', fontWeight: 600 }}>Written</th>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: '#4a4a52', fontWeight: 600 }}>Errors</th>
                </tr>
              </thead>
              <tbody>
                {log.map((entry) => (
                  <tr key={entry.run_id} style={{ borderBottom: '1px solid #f3ede0' }}>
                    <td style={{ padding: '6px 8px' }}>
                      {new Date(entry.started_at).toLocaleString()}
                    </td>
                    <td style={{ padding: '6px 8px' }}>{entry.source}</td>
                    <td style={{ padding: '6px 8px' }}>
                      <span style={{
                        color:
                          entry.status === 'success'
                            ? '#1d7a4a'
                            : entry.status === 'failed'
                            ? '#b3261e'
                            : '#b8945a',
                        fontWeight: 600,
                      }}>
                        {entry.status}
                      </span>
                    </td>
                    <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                      {entry.records_written.toLocaleString()}
                    </td>
                    <td style={{ padding: '6px 8px', fontSize: 12, color: '#4a4a52', maxWidth: 400 }}>
                      {entry.errors.length === 0
                        ? '—'
                        : entry.errors.slice(0, 2).join('; ') +
                          (entry.errors.length > 2
                            ? ` …+${entry.errors.length - 2} more`
                            : '')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <td
        style={{
          padding: '6px 8px',
          color: '#4a4a52',
          width: 160,
          borderBottom: '1px solid #f3ede0',
        }}
      >
        {label}
      </td>
      <td
        style={{
          padding: '6px 8px',
          borderBottom: '1px solid #f3ede0',
          fontWeight: 500,
        }}
      >
        {children}
      </td>
    </tr>
  );
}

function num(v: number | null): string {
  return v == null ? 'n/a' : v.toLocaleString();
}
