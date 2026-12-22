import Head from 'next/head';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/hooks/useAuth';
import { api, ApiError } from '@/lib/api';
import Navigation from '@/components/Navigation';

interface CourseProgress {
  courseId: string;
  title: string;
  completed: number;
  total: number;
  percent: number;
}
interface StudentRow {
  id: string;
  email: string;
  name: string;
  plan: string | null;
  subscriptionStatus: string;
  lifetime: boolean;
  hasAccess: boolean;
  createdAt: string;
  lastActive: string | null;
  overallPercent: number;
  completedModules: number;
  totalModules: number;
  courses: CourseProgress[];
}
interface Summary {
  totalStudents: number;
  avgCompletionPercent: number;
  activeLast7Days: number;
}
interface ApiResp {
  rows: StudentRow[];
  summary: Summary;
  courses: Array<{ id: string; title: string; moduleCount: number }>;
}

type Filter = 'all' | 'active' | 'stuck' | 'new' | 'complete';

export default function StudentProgressAdmin() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<ApiResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<StudentRow | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/login'); return; }
    api<ApiResp>('/api/admin/student-progress')
      .then((d) => { setData(d); setLoading(false); })
      .catch((e: ApiError) => {
        if (e.status === 403) setErr('Forbidden — admin only.');
        else setErr(e.message || 'Load failed');
        setLoading(false);
      });
  }, [user, authLoading, router]);

  const rows = useMemo(() => {
    if (!data) return [];
    let list = data.rows;
    const q = query.trim().toLowerCase();
    if (q) list = list.filter(r =>
      r.email.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)
    );
    const now = Date.now();
    const d7  = now - 7  * 86400000;
    const d14 = now - 14 * 86400000;
    const d30 = now - 30 * 86400000;
    switch (filter) {
      case 'active':   list = list.filter(r => r.lastActive && new Date(r.lastActive).getTime() >= d7); break;
      case 'stuck':    list = list.filter(r => !r.lastActive || (new Date(r.lastActive).getTime() < d14 && r.overallPercent > 0 && r.overallPercent < 100)); break;
      case 'new':      list = list.filter(r => new Date(r.createdAt).getTime() >= d30); break;
      case 'complete': list = list.filter(r => r.overallPercent === 100); break;
    }
    return list;
  }, [data, filter, query]);

  const exportCsv = () => {
    if (!data) return;
    const header = ['Name', 'Email', 'Plan', 'Access', 'Overall %', 'Modules Complete', 'Total Modules', 'Last Active', 'Enrolled'];
    const lines = [header.join(',')];
    for (const r of rows) {
      const safe = (s: string) => `"${(s || '').replace(/"/g, '""')}"`;
      lines.push([
        safe(r.name), safe(r.email), safe(r.plan || ''), r.hasAccess ? 'Yes' : 'No',
        r.overallPercent, r.completedModules, r.totalModules,
        safe(r.lastActive || ''), safe(r.createdAt),
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-progress-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmtDate = (s: string | null) => {
    if (!s) return 'Never';
    const d = new Date(s);
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    const abs = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    if (days === 0) return `Today · ${abs}`;
    if (days === 1) return `Yesterday · ${abs}`;
    if (days < 30) return `${days}d ago · ${abs}`;
    if (days < 365) return `${Math.floor(days/30)}mo ago · ${abs}`;
    return abs;
  };

  if (authLoading || loading) {
    return (
      <>
        <Head><title>Student Progress · Rescia Mastery</title></Head>
        <Navigation />
      <div
        style={{
          background: '#081634',
          borderBottom: '1px solid rgba(201, 167, 106, 0.22)',
          padding: '14px 32px',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
        }}
      >
        <a
          href="/dashboard#admin-tools"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: 'Inter, sans-serif',
            fontSize: 10,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'rgba(250,247,242,0.72)',
            fontWeight: 600,
            textDecoration: 'none',
            paddingRight: 20,
            borderRight: '1px solid rgba(201,167,106,0.2)',
          }}
        >
          <span>&larr;</span> Admin tools
        </a>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <a href="/admin/deals" style={{ padding: '8px 14px', borderRadius: 2, textDecoration: 'none', fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 600, background: 'transparent', color: 'rgba(250,247,242,0.72)', border: '1px solid rgba(201,167,106,0.3)' }}>Deals queue</a>
          <a href="/admin/members" style={{ padding: '8px 14px', borderRadius: 2, textDecoration: 'none', fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 600, background: 'transparent', color: 'rgba(250,247,242,0.72)', border: '1px solid rgba(201,167,106,0.3)' }}>Members</a>
          <a href="/admin/student-progress" style={{ padding: '8px 14px', borderRadius: 2, textDecoration: 'none', fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 600, background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)', color: '#081634', border: 'none' }}>Student progress</a>
          <a href="/admin/weekly-reads" style={{ padding: '8px 14px', borderRadius: 2, textDecoration: 'none', fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 600, background: 'transparent', color: 'rgba(250,247,242,0.72)', border: '1px solid rgba(201,167,106,0.3)' }}>Weekly reads</a>
        </div>
      </div>
<div style={{ textAlign: 'center', padding: 80, fontFamily: 'Inter, sans-serif', color: '#8a8a92' }}>Loading student progress…</div>
      </>
    );
  }
  if (err) {
    return (
      <>
        <Head><title>Student Progress · Rescia Mastery</title></Head>
        <Navigation />
        <div style={{ textAlign: 'center', padding: 80, fontFamily: 'Inter, sans-serif', color: '#b8623a' }}>{err}</div>
      </>
    );
  }

  const summary = data!.summary;

  return (
    <>
      <Head><title>Student Progress · Rescia Mastery</title></Head>
      <Navigation />

      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #081634 0%, #0e2244 50%, #1f3d78 100%)',
        padding: '44px 32px 24px', textAlign: 'center', color: '#faf7f2',
      }}>
        <div style={{
          fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '0.3em',
          textTransform: 'uppercase', color: '#d8b575', fontWeight: 600, marginBottom: 14,
        }}>MASTERY ADMIN · ROSTER</div>
        <h1 style={{
          fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 36, fontWeight: 500,
          margin: 0, letterSpacing: '-0.005em',
          color: 'transparent', background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)',
          WebkitBackgroundClip: 'text', backgroundClip: 'text',
        }}>Student Progress</h1>
        <div style={{
          fontFamily: '"Libre Caslon Text", Georgia, serif', fontStyle: 'italic', fontSize: 13,
          color: '#e4c687', marginTop: 10,
        }}>Every member, every module — where they are, where they&apos;ve stalled.</div>
      </div>

      {/* Stat cards */}
      <div style={{ background: '#faf7f2', padding: '32px 32px 0', maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          <StatCard label="Total members" value={summary.totalStudents.toLocaleString()} />
          <StatCard label="Average completion" value={`${summary.avgCompletionPercent}%`} />
          <StatCard label="Active last 7 days" value={summary.activeLast7Days.toLocaleString()} />
        </div>
      </div>

      {/* Filter + search bar */}
      <div style={{ background: '#faf7f2', padding: '24px 32px 16px', maxWidth: 1240, margin: '0 auto', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        {(['all','active','stuck','new','complete'] as Filter[]).map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: '8px 14px', borderRadius: 2,
            border: filter === f ? '1px solid #c9a76a' : '1px solid #e6dfd2',
            background: filter === f ? 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)' : 'transparent',
            color: filter === f ? '#081634' : '#4a4a52',
            fontFamily: 'Inter, sans-serif', fontSize: 11, fontWeight: 600, letterSpacing: '0.15em',
            textTransform: 'uppercase', cursor: 'pointer',
          }}>{f === 'all' ? 'All' : f === 'active' ? 'Active (7d)' : f === 'stuck' ? 'Stuck (14d)' : f === 'new' ? 'New (30d)' : 'Complete'}</button>
        ))}
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name or email"
          style={{
            flex: '1 1 260px', minWidth: 200, padding: '10px 14px', borderRadius: 2,
            border: '1px solid #e6dfd2', fontFamily: 'Inter, sans-serif', fontSize: 14,
            color: '#1a1a1a', background: '#fff',
          }} />
        <button onClick={exportCsv} style={{
          padding: '10px 18px', background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)',
          color: '#081634', border: 'none', borderRadius: 2,
          fontFamily: 'Inter, sans-serif', fontSize: 11, fontWeight: 600, letterSpacing: '0.15em',
          textTransform: 'uppercase', cursor: 'pointer',
        }}>Export CSV</button>
      </div>

      {/* Roster table */}
      <div style={{ background: '#faf7f2', padding: '0 32px 60px', maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ background: '#fbf7ec', border: '1px solid #e6dfd2', borderRadius: 2 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Inter, sans-serif', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#0e2244', color: '#faf7f2' }}>
                <Th>Member</Th><Th>Plan</Th><Th align="right">Overall</Th><Th align="right">Modules</Th><Th>Last active</Th><Th>Enrolled</Th><Th></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid #e6dfd2', background: i % 2 ? 'rgba(201,167,106,0.04)' : undefined }}>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 14, color: '#0e2244', fontWeight: 400 }}>{r.name || 'Unnamed'}</div>
                    <div style={{ fontSize: 11, color: '#8a8a92', marginTop: 2 }}>{r.email}</div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 11, color: '#4a4a52' }}>
                    <span style={{
                      display: 'inline-block', padding: '2px 8px', borderRadius: 2,
                      background: r.hasAccess ? 'rgba(31,122,77,0.15)' : 'rgba(184,98,58,0.15)',
                      color: r.hasAccess ? '#1F7A4D' : '#B8623A',
                      fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', fontSize: 10,
                    }}>{r.lifetime ? 'Lifetime' : (r.plan || r.subscriptionStatus || 'none')}</span>
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: '"Libre Caslon Text", Georgia, serif',
                      fontSize: 15, fontWeight: 400, color: '#0e2244',
                    }}>
                      <div style={{ width: 60, height: 6, background: '#e6dfd2', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${r.overallPercent}%`, background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)' }} />
                      </div>
                      <span style={{ minWidth: 38 }}>{r.overallPercent}%</span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', fontFamily: '"Libre Caslon Text", Georgia, serif', fontVariantNumeric: 'tabular-nums', color: '#0e2244' }}>
                    {r.completedModules}<span style={{ color: '#8a8a92', fontSize: 11 }}> / {r.totalModules}</span>
                  </td>
                  <td style={{ padding: '12px 14px', color: '#4a4a52', fontSize: 12 }}>{fmtDate(r.lastActive)}</td>
                  <td style={{ padding: '12px 14px', color: '#4a4a52', fontSize: 12 }}>{fmtDate(r.createdAt)}</td>
                  <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                    <button onClick={() => setSelected(r)} style={{
                      fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase',
                      fontWeight: 600, padding: '6px 12px', border: '1px solid #c9a76a',
                      background: 'transparent', color: '#8a6f3f', borderRadius: 2, cursor: 'pointer',
                    }}>Details</button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: '#8a8a92', fontFamily: '"Libre Caslon Text", Georgia, serif', fontStyle: 'italic' }}>No members match the current filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drill-down modal */}
      {selected && (
        <div onClick={() => setSelected(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(14,34,68,0.5)', zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#faf7f2', borderRadius: 2, maxWidth: 680, width: '100%',
            maxHeight: '80vh', overflow: 'auto', padding: 36,
            borderTop: '2px solid #c9a76a',
          }}>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#8a6f3f', fontWeight: 600 }}>MEMBER DETAIL</div>
            <h2 style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 34, fontWeight: 500,
              color: '#0e2244', margin: '6px 0 2px', letterSpacing: '-0.005em',
            }}>{selected.name || 'Unnamed'}</h2>
            <div style={{ color: '#4a4a52', fontSize: 13, marginBottom: 20 }}>{selected.email}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
              <MiniStat label="Overall" value={`${selected.overallPercent}%`} />
              <MiniStat label="Modules" value={`${selected.completedModules}/${selected.totalModules}`} />
              <MiniStat label="Last active" value={fmtDate(selected.lastActive)} />
            </div>
            <div style={{ fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 16, color: '#0e2244', marginBottom: 10 }}>By course</div>
            {selected.courses.map(c => (
              <div key={c.courseId} style={{ padding: '12px 14px', border: '1px solid #e6dfd2', borderRadius: 2, marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 14, color: '#0e2244' }}>{c.title}</div>
                  <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: '#4a4a52' }}>{c.completed}/{c.total} · {c.percent}%</div>
                </div>
                <div style={{ marginTop: 6, height: 5, background: '#e6dfd2', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${c.percent}%`, background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)' }} />
                </div>
              </div>
            ))}
            <div style={{ textAlign: 'right', marginTop: 20 }}>
              <button onClick={() => setSelected(null)} style={{
                fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase',
                fontWeight: 600, padding: '10px 20px', background: '#0e2244', color: '#faf7f2',
                border: 'none', borderRadius: 2, cursor: 'pointer',
              }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      background: '#fbf7ec', border: '1px solid #e6dfd2', borderRadius: 2,
      padding: '20px 22px',
    }}>
      <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#8a6f3f', fontWeight: 600, marginBottom: 8 }}>{label}</div>
      <div style={{
        fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 40, fontWeight: 500,
        lineHeight: 1, color: 'transparent',
        background: 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)',
        WebkitBackgroundClip: 'text', backgroundClip: 'text',
        fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.015em',
      }}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: '#fbf7ec', border: '1px solid #e6dfd2', padding: '12px 14px', borderRadius: 2 }}>
      <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#8a6f3f', fontWeight: 600 }}>{label}</div>
      <div style={{
        fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 20, fontWeight: 400,
        color: '#0e2244', marginTop: 4, fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
    </div>
  );
}

function Th({ children, align = 'left' }: { children?: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <th style={{
      padding: '12px 14px', textAlign: align, fontFamily: 'Inter, sans-serif',
      fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 600,
    }}>{children}</th>
  );
}
