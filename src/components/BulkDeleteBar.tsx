/**
 * BulkDeleteBar · Wave 17.7
 *
 * Floating action bar that appears when 1+ users are selected in the
 * admin members table. Clicking "Delete selected" opens a confirmation
 * modal that requires the admin to type "DELETE" exactly.
 *
 * Props:
 *   selected       — Set<string> of selected user emails
 *   onClear        — callback to clear the selection in parent state
 *   onDeleted      — callback to refresh the member list after success
 *   selfEmail      — the admin's own email (to show the one-liner
 *                    reminder that they can't delete themselves; the
 *                    backend enforces this but surfacing it here keeps
 *                    the UX honest)
 */

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';

interface Props {
  selected: Set<string>;
  onClear: () => void;
  onDeleted: () => void;
  selfEmail?: string;
}

interface DeleteResult {
  ok: boolean;
  deleted: string[];
  skipped: Array<{ email: string; reason: string }>;
  notFound: string[];
}

export default function BulkDeleteBar({ selected, onClear, onDeleted, selfEmail }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DeleteResult | null>(null);

  const count = selected.size;
  if (count === 0 && !result) return null;

  const canConfirm = confirmText === 'DELETE';

  const handleDelete = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api<DeleteResult>('/api/admin/delete-users', {
        method: 'POST',
        body: { emails: Array.from(selected) },
      });
      setResult(res);
      setConfirmOpen(false);
      setConfirmText('');
      onClear();
      onDeleted();
    } catch (err) {
      if (err instanceof ApiError) setErrorMsg(err.message);
      else setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {count > 0 && (
        <div style={barStyle} role="toolbar" aria-label="Bulk actions">
          <span style={{ fontWeight: 600 }}>
            {count} user{count === 1 ? '' : 's'} selected
          </span>
          <div style={{ display: 'flex', gap: 10, marginLeft: 'auto' }}>
            <button onClick={onClear} style={clearBtn} type="button">
              Clear selection
            </button>
            <button onClick={() => setConfirmOpen(true)} style={deleteBtn} type="button">
              Delete selected
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div style={backdrop} role="dialog" aria-modal="true" aria-labelledby="bd-title">
          <div style={modalBody}>
            <h3 id="bd-title" style={modalTitle}>Confirm bulk delete</h3>
            <p style={modalP}>
              You are about to delete <strong>{count}</strong> user{count === 1 ? '' : 's'}.
              This is a <strong>soft delete</strong> — accounts can be restored within 30 days.
              After 30 days they will be purged permanently.
            </p>
            <p style={modalP}>
              Your own account and any other admin accounts will be automatically
              skipped by the server.
            </p>
            <label style={modalLabel} htmlFor="bd-confirm">
              Type <code style={inlineCode}>DELETE</code> to confirm:
            </label>
            <input
              id="bd-confirm"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoFocus
              style={input}
              autoComplete="off"
            />
            {errorMsg && <p style={{ color: '#b3261e', marginTop: 12 }}>{errorMsg}</p>}
            <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  setConfirmText('');
                  setErrorMsg(null);
                }}
                style={cancelBtn}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={!canConfirm || submitting}
                style={canConfirm ? deleteBtn : disabledBtn}
              >
                {submitting ? 'Deleting…' : `Delete ${count}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {result && !confirmOpen && (
        <div style={toastStyle} role="status">
          <div style={{ fontWeight: 600, marginBottom: 6 }}>
            Deleted {result.deleted.length} user{result.deleted.length === 1 ? '' : 's'}
          </div>
          {result.skipped.length > 0 && (
            <div style={{ fontSize: 13, color: '#4a4a52' }}>
              {result.skipped.length} skipped (admin or self-protection)
            </div>
          )}
          {result.notFound.length > 0 && (
            <div style={{ fontSize: 13, color: '#4a4a52' }}>
              {result.notFound.length} not found
            </div>
          )}
          <button
            onClick={() => setResult(null)}
            style={{
              marginTop: 8,
              background: 'transparent',
              border: 'none',
              color: '#b8945a',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Dismiss
          </button>
          {selfEmail && null /* selfEmail currently unused in toast, kept for API symmetry */}
        </div>
      )}
    </>
  );
}

// ------------ styles ------------
const barStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 10,
  display: 'flex',
  alignItems: 'center',
  gap: 16,
  background: '#0f1e3d',
  color: '#ffffff',
  padding: '12px 20px',
  borderRadius: 6,
  marginBottom: 16,
  boxShadow: '0 2px 8px rgba(15,30,61,0.15)',
};

const clearBtn: React.CSSProperties = {
  background: 'transparent',
  color: '#cdb988',
  border: '1.5px solid rgba(184,148,90,0.55)',
  borderRadius: 4,
  padding: '8px 14px',
  fontWeight: 600,
  fontSize: 13,
  letterSpacing: '.3px',
  cursor: 'pointer',
  textTransform: 'uppercase',
};

const deleteBtn: React.CSSProperties = {
  background: '#b3261e',
  color: '#ffffff',
  border: '1.5px solid #b3261e',
  borderRadius: 4,
  padding: '8px 16px',
  fontWeight: 700,
  fontSize: 13,
  letterSpacing: '.3px',
  cursor: 'pointer',
  textTransform: 'uppercase',
};

const disabledBtn: React.CSSProperties = {
  ...deleteBtn,
  background: '#d5ddea',
  color: '#8a8a92',
  border: '1.5px solid #d5ddea',
  cursor: 'not-allowed',
};

const cancelBtn: React.CSSProperties = {
  background: 'transparent',
  color: '#0f1e3d',
  border: '1.5px solid #e6dfd0',
  borderRadius: 4,
  padding: '8px 16px',
  fontWeight: 600,
  fontSize: 13,
  letterSpacing: '.3px',
  cursor: 'pointer',
  textTransform: 'uppercase',
};

const backdrop: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15,30,61,0.55)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10000,
  padding: 20,
};

const modalBody: React.CSSProperties = {
  background: '#ffffff',
  borderRadius: 8,
  maxWidth: 480,
  width: '100%',
  padding: '24px 28px 20px',
  boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
  border: '1px solid #e6dfd0',
};

const modalTitle: React.CSSProperties = {
  margin: '0 0 12px',
  fontSize: 20,
  fontWeight: 700,
  color: '#0f1e3d',
  fontFamily: '"Inter", Arial, sans-serif',
};

const modalP: React.CSSProperties = {
  margin: '0 0 12px',
  color: '#4a4a52',
  fontSize: 14,
  lineHeight: 1.5,
};

const modalLabel: React.CSSProperties = {
  display: 'block',
  marginTop: 16,
  marginBottom: 6,
  fontSize: 13,
  fontWeight: 600,
  color: '#0f1e3d',
};

const inlineCode: React.CSSProperties = {
  background: '#f3ede0',
  padding: '2px 6px',
  borderRadius: 3,
  fontFamily: 'ui-monospace, Menlo, monospace',
  fontSize: 12,
  fontWeight: 700,
  color: '#0f1e3d',
};

const input: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  fontSize: 16,
  fontFamily: '"Inter", Arial, sans-serif',
  borderRadius: 4,
  border: '1.5px solid #e6dfd0',
  background: '#faf7f2',
  color: '#0f1e3d',
  boxSizing: 'border-box',
};

const toastStyle: React.CSSProperties = {
  position: 'fixed',
  bottom: 20,
  right: 20,
  background: '#ffffff',
  border: '1px solid #e6dfd0',
  borderLeft: '4px solid #1d7a4a',
  borderRadius: 6,
  padding: '12px 16px',
  boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
  zIndex: 9999,
  minWidth: 280,
  color: '#0f1e3d',
  fontFamily: '"Inter", Arial, sans-serif',
};
