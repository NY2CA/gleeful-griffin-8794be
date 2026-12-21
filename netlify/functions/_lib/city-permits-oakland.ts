import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const OAKLAND_SOURCE =
  'City of Oakland Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchOaklandPermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'data.oaklandca.gov', id: 'w9st-7n4f', date: 'issue_date' },
    { host: 'data.oaklandca.gov', id: 'w9st-7n4f', date: 'issued_date' },
    { host: 'data.oaklandca.gov', id: 'qisj-q2dt', date: 'issue_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`Oakland: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zip', 'zip_code', 'zipcode'],
    ['permit_type', 'description', 'work_description']
  );

  if (byZip.size === 0) {
    throw new Error(
      `Oakland (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
