import { useState } from 'react';
import Link from 'next/link';
import { isToolkitUnlocked, toolkitStatus } from '@/lib/toolkit-gate';

interface Props {
  progress: Record<string, Record<string, boolean>>;
}

export default function ToolkitAccess({ progress }: Props) {
  const [open, setOpen] = useState(false);
  const unlocked = isToolkitUnlocked(progress);
  const items = toolkitStatus(progress);
  const remaining = items.filter(i => !i.bothDone).length;

  if (unlocked) {
    return (
      <Link href="/toolkit" className="btn-primary" style={{ background: 'var(--gold)', borderColor: 'var(--gold)', color: 'var(--navy)' }}>
        Open toolkit
      </Link>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-primary"
        style={{
          background: 'transparent',
          border: '1px solid rgba(201,167,106,0.45)',
          color: 'rgba(250,247,242,0.72)',
          display: 'inline-flex', alignItems: 'center', gap: 8,
          cursor: 'pointer',
        }}
      >
        <span style={{ fontSize: 14, color: 'var(--gold)' }}>&#128274;</span>
        <span>Locked · {remaining} of 4 remaining</span>
      </button>
      {open && (
        <div onClick={() => setOpen(false)} style={{
          position: 'fixed', inset: 0, background: 'rgba(14,34,68,0.65)', zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: '#faf7f2', borderRadius: 2, maxWidth: 580, width: '100%',
            padding: 36, borderTop: '2px solid #c9a76a',
          }}>
            <div style={{
              fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.3em',
              textTransform: 'uppercase', color: '#8a6f3f', fontWeight: 600,
            }}>MODELS & TEMPLATES · LOCKED</div>
            <h2 style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 32, fontWeight: 500,
              color: '#0e2244', margin: '6px 0 10px', letterSpacing: '-0.005em',
            }}>Work through the methodology first.</h2>
            <p style={{ fontFamily: '"Libre Caslon Text", Georgia, serif', color: '#4a4a52', fontSize: 15, lineHeight: 1.6, marginBottom: 20 }}>
              The Models &amp; Templates library unlocks once you&rsquo;ve completed the four methodology modules and attempted each of their quizzes. Pass or fail doesn&rsquo;t matter — we just want you to engage the material before downloading the tools.
            </p>
            <div style={{ borderTop: '1px solid #e6dfd2', paddingTop: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 110px', gap: 10, fontFamily: 'Inter, sans-serif', fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#8a8a92', fontWeight: 700, paddingBottom: 8 }}>
                <div>MODULE</div>
                <div style={{ textAlign: 'center' }}>COMPLETED</div>
                <div style={{ textAlign: 'center' }}>QUIZ TAKEN</div>
              </div>
              {items.map(it => (
                <div key={it.id} style={{
                  display: 'grid', gridTemplateColumns: '1fr 110px 110px', gap: 10,
                  alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1ecde',
                }}>
                  <span style={{
                    fontFamily: '"Libre Caslon Text", Georgia, serif', fontSize: 14,
                    color: it.bothDone ? '#8a8a92' : '#0e2244',
                  }}>{it.label}</span>
                  <div style={{ textAlign: 'center' }}>
                    <CheckDot done={it.moduleDone} />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <CheckDot done={it.quizAttempted} />
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }}>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#8a6f3f', fontWeight: 600 }}>
                {items.filter(i=>i.bothDone).length} of {items.length} unlocked
              </div>
              <button onClick={() => setOpen(false)} style={{
                fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase',
                fontWeight: 600, padding: '10px 20px', background: '#0e2244', color: '#faf7f2',
                border: 'none', borderRadius: 2, cursor: 'pointer',
              }}>Back to curriculum</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CheckDot({ done }: { done: boolean }) {
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 22, height: 22, borderRadius: 2,
      border: '1px solid ' + (done ? '#1F7A4D' : '#c9a76a'),
      background: done ? '#1F7A4D' : 'transparent',
      color: 'white', fontSize: 12, fontWeight: 700,
    }}>{done ? '✓' : ''}</div>
  );
}
