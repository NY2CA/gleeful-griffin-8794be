import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const SF_SOURCE =
  'City of San Francisco Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchSfPermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'data.sfgov.org', id: 'i98e-djp9', date: 'issue_date' },
    { host: 'data.sfgov.org', id: 'i98e-djp9', date: 'issued_date' },
    { host: 'data.sfgov.org', id: 'i98e-djp9', date: 'current_status_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`SF: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zipcode', 'zip_code', 'street_number_zip'],
    ['permit_type_definition', 'description', 'proposed_use']
  );

  if (byZip.size === 0) {
    throw new Error(
      `SF (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
