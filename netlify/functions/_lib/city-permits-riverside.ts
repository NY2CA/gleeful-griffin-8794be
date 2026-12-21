import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const RIVERSIDE_SOURCE =
  'City of Riverside Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchRiversidePermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'data.riversideca.gov', id: 'cwxg-7w5t', date: 'issue_date' },
    { host: 'data.riversideca.gov', id: 'cwxg-7w5t', date: 'issued_date' },
    { host: 'data.riversideca.gov', id: 'f4nv-ipbv', date: 'issue_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`Riverside: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zip_code', 'zipcode', 'zip'],
    ['permit_type', 'description', 'work_description']
  );

  if (byZip.size === 0) {
    throw new Error(
      `Riverside (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
