/**
 * /admin/deleted · Wave 17.8
 *
 * Lists users who were soft-deleted via /admin/members. Each row shows
 * when they were deleted, who deleted them, and how many days remain
 * until the scheduled daily purge hard-deletes them.
 *
 * Admin-only. Includes a Restore button per row that reverses the
 * soft-delete. Also includes a dashboard summary at the top.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { useAuth } from '@/hooks/useAuth';
import { api, ApiError } from '@/lib/api';

interface DeletedRow {
  id: string;
  email: string;
  name: string;
  deletedAt: string;
  deletedBy: string | null;
  daysRemaining: number;
  purgeAt: string;
}

interface ListResponse {
  ok: boolean;
  rows: DeletedRow[];
  purgeWindowDays: number;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function urgencyColor(daysRemaining: number): string {
  if (daysRemaining <= 3) return '#b3261e'; // red
  if (daysRemaining <= 7) return '#b8945a'; // gold
  return 'var(--ink-dim)';
}

export default function AdminDeletedPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<DeletedRow[] | null>(null);
  const [purgeWindow, setPurgeWindow] = useState<number>(30);
  const [err, setErr] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const res = await api<ListResponse>('/api/admin/list-deleted');
      setRows(res.rows);
      setPurgeWindow(res.purgeWindowDays);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace('/login');
        return;
      }
      setErr(e instanceof Error ? e.message : 'Unable to load deleted users');
    }
  }, [router]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!user.isAdmin) {
      router.replace('/dashboard');
      return;
    }
    load();
  }, [authLoading, user, router, load]);

  const handleRestore = async (email: string) => {
    setBusyEmail(email);
    setErr(null);
    try {
      await api('/api/admin/restore-user', {
        method: 'POST',
        body: { email },
      });
      setToast(`Restored ${email}`);
      await load();
      setTimeout(() => setToast(null), 4000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Restore failed');
    } finally {
      setBusyEmail(null);
    }
  };

  const summary = useMemo(() => {
    if (!rows) return null;
    const expiringSoon = rows.filter((r) => r.daysRemaining <= 7).length;
    return { total: rows.length, expiringSoon };
  }, [rows]);

  if (authLoading || !user || !user.isAdmin) {
    return null;
  }

  return (
    <div style={{ maxWidth: 1100, margin: '32px auto', padding: '0 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--navy)' }}>
          Deleted members
        </h1>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
          <Link
            href="/admin/members"
            style={{
              color: 'var(--navy)',
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 500,
              padding: '8px 14px',
              border: '1px solid var(--line)',
              borderRadius: 4,
            }}
          >
            ← Active members
          </Link>
        </div>
      </div>

      <p style={{ color: 'var(--ink-dim)', margin: '0 0 20px', fontSize: 14, lineHeight: 1.5 }}>
        Users soft-deleted via the bulk delete action. They cannot log in. A scheduled job
        permanently removes each record {purgeWindow} days after the deletion timestamp. Click
        Restore to reverse the delete — their account will re-appear in the active members list.
      </p>

      {summary && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          <Card>
            <div style={{ padding: '12px 16px', minWidth: 160 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-dim)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                In recovery
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--navy)', marginTop: 4 }}>
                {summary.total}
              </div>
            </div>
          </Card>
          <Card>
            <div style={{ padding: '12px 16px', minWidth: 160 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-dim)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Expiring ≤ 7 days
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: summary.expiringSoon > 0 ? '#b8945a' : 'var(--navy)',
                  marginTop: 4,
                }}
              >
                {summary.expiringSoon}
              </div>
            </div>
          </Card>
        </div>
      )}

      {err && (
        <div
          style={{
            background: '#fdecea',
            color: '#b3261e',
            border: '1px solid #b3261e',
            borderRadius: 4,
            padding: '10px 14px',
            marginBottom: 16,
            fontSize: 14,
          }}
        >
          {err}
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--ink-dim)', borderBottom: '1px solid var(--line)' }}>
                <Th>Member</Th>
                <Th>Deleted</Th>
                <Th>Deleted by</Th>
                <Th>Days left</Th>
                <Th>Purge on</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {!rows && (
                <tr>
                  <td colSpan={6} style={{ padding: 24, textAlign: 'center', color: 'var(--ink-dim)' }}>
                    Loading…
                  </td>
                </tr>
              )}
              {rows && rows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 24, textAlign: 'center', color: 'var(--ink-dim)' }}>
                    No deleted members. Nothing to recover.
                  </td>
                </tr>
              )}
              {rows?.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <Td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ color: 'var(--navy)', fontWeight: 500 }}>{r.name}</span>
                      <span style={{ color: 'var(--ink-dim)', fontSize: 12 }}>{r.email}</span>
                    </div>
                  </Td>
                  <Td>{formatDate(r.deletedAt)}</Td>
                  <Td>
                    <span style={{ color: 'var(--ink-dim)', fontSize: 13 }}>
                      {r.deletedBy ?? '—'}
                    </span>
                  </Td>
                  <Td>
                    <span style={{ color: urgencyColor(r.daysRemaining), fontWeight: 600 }}>
                      {r.daysRemaining}d
                    </span>
                  </Td>
                  <Td>{formatDate(r.purgeAt)}</Td>
                  <Td align="right">
                    <Button
                      variant="secondary"
                      onClick={() => handleRestore(r.email)}
                      disabled={busyEmail === r.email}
                      style={{
                        borderColor: 'var(--gold)',
                        color: 'var(--navy)',
                      }}
                    >
                      {busyEmail === r.email ? 'Restoring…' : 'Restore'}
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            background: '#ffffff',
            border: '1px solid var(--line)',
            borderLeft: '4px solid #1d7a4a',
            borderRadius: 6,
            padding: '12px 16px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
            fontWeight: 600,
            color: 'var(--navy)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function Th({ children, align }: { children: React.ReactNode; align?: 'right' | 'left' }) {
  return (
    <th
      style={{
        padding: '10px 12px',
        fontWeight: 500,
        fontSize: 12,
        textAlign: align ?? 'left',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      }}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align,
}: {
  children: React.ReactNode;
  align?: 'right' | 'left';
}) {
  return (
    <td style={{ padding: '12px', verticalAlign: 'top', textAlign: align ?? 'left' }}>
      {children}
    </td>
  );
}
