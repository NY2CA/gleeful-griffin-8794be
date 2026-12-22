import type { BillingSnapshot } from '@/hooks/useBilling';

export default function PlanBadge({ billing }: { billing: BillingSnapshot | null }) {
  if (!billing) return null;
  let label = 'Active';
  let renewLine = '';
  if (billing.lifetime) {
    label = 'LIFETIME';
  } else if (billing.plan) {
    label = billing.plan.toUpperCase();
  }
  if (billing.currentPeriodEnd && !billing.lifetime) {
    const d = new Date(billing.currentPeriodEnd);
    const mo = d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
    const day = d.getDate();
    renewLine = (billing.cancelAtPeriodEnd ? 'ENDS ' : 'RENEWS ') + mo + ' ' + day;
  }
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      padding: '5px 10px 5px 8px',
      background: 'rgba(201, 167, 106, 0.12)',
      border: '1px solid rgba(201, 167, 106, 0.35)',
      borderRadius: 2,
      fontFamily: 'Inter, sans-serif', fontSize: 10,
      letterSpacing: '0.18em', textTransform: 'uppercase',
      color: '#e4c687', fontWeight: 600, marginBottom: 10,
    }}>
      <span style={{ width: 7, height: 7, background: '#1F7A4D', borderRadius: '50%' }} />
      <span>{label}{renewLine ? ' · ' + renewLine : ''}</span>
    </div>
  );
}
