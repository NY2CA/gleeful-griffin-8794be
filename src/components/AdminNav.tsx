import Link from 'next/link';
import { useRouter } from 'next/router';

const TABS = [
  { href: '/admin/deals',             label: 'Deals queue' },
  { href: '/admin/members',           label: 'Members' },
  { href: '/admin/student-progress',  label: 'Student progress' },
  { href: '/admin/weekly-reads',      label: 'Weekly reads' },
];

export default function AdminNav() {
  const { pathname } = useRouter();
  return (
    <div style={{
      background: '#081634',
      borderBottom: '1px solid rgba(201, 167, 106, 0.22)',
      padding: '14px 32px',
      display: 'flex',
      alignItems: 'center',
      gap: 20,
      flexWrap: 'wrap',
    }}>
      <Link href="/dashboard#admin-tools" style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.2em',
        textTransform: 'uppercase', color: 'rgba(250,247,242,0.6)', fontWeight: 600,
        textDecoration: 'none', paddingRight: 20, borderRight: '1px solid rgba(201,167,106,0.2)',
      }}>
        <span>&larr;</span> Admin tools
      </Link>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {TABS.map(t => {
          const active = pathname.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} style={{
              padding: '8px 14px', borderRadius: 2, textDecoration: 'none',
              fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: '0.18em',
              textTransform: 'uppercase', fontWeight: 600,
              background: active ? 'linear-gradient(135deg,#e4c687 0%,#c9a76a 45%,#a88748 100%)' : 'transparent',
              color: active ? '#081634' : 'rgba(250,247,242,0.72)',
              border: active ? 'none' : '1px solid rgba(201,167,106,0.3)',
            }}>{t.label}</Link>
          );
        })}
      </div>
    </div>
  );
}
