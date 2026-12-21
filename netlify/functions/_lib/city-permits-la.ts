import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const LA_SOURCE =
  'City of Los Angeles Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchLaPermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'data.lacity.org', id: 'nbyu-2ha9', date: 'issue_date' },
    { host: 'data.lacity.org', id: 'nbyu-2ha9', date: 'issued_date' },
    { host: 'data.lacity.org', id: 'yv23-pmwf', date: 'issue_date' },
    { host: 'data.lacity.org', id: 'yv23-pmwf', date: 'issued_date' },
    { host: 'data.lacity.org', id: 'pi9x-tj4u', date: 'issue_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`LA: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zip_code', 'zipcode', 'address_zip', 'permit_zip'],
    ['permit_type', 'permit_sub_type', 'use_description', 'work_description']
  );

  if (byZip.size === 0) {
    throw new Error(
      `LA (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
