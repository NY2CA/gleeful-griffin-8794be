import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const SANJOSE_SOURCE =
  'City of San Jose Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchSanJosePermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'data.sanjoseca.gov', id: 'xr7k-7gre', date: 'issue_date' },
    { host: 'data.sanjoseca.gov', id: 'xr7k-7gre', date: 'issued_date' },
    { host: 'data.sanjoseca.gov', id: 'p7h2-6cv7', date: 'issue_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`San Jose: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zip_code', 'zipcode', 'zip'],
    ['permit_type', 'description', 'work_description']
  );

  if (byZip.size === 0) {
    throw new Error(
      `San Jose (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
