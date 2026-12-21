import { probeDatasets, aggregateByZip, type CityPermitAggregate } from './city-permits-common';

export const MIAMI_SOURCE =
  'Miami-Dade Open Data · Building Permits (trailing 12mo, multifamily & missing-middle)';

export async function fetchMiamiPermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  const d = new Date(); d.setFullYear(d.getFullYear() - 1);
  const iso = d.toISOString().slice(0, 10);

  const { rows, working, attemptLog } = await probeDatasets([
    { host: 'opendata.miamidade.gov', id: 'w3tv-bazs', date: 'issue_date' },
    { host: 'opendata.miamidade.gov', id: 'w3tv-bazs', date: 'issued_date' },
    { host: 'opendata.miamidade.gov', id: 'u6fp-fp4f', date: 'issue_date' },
    { host: 'opendata.miamidade.gov', id: 'u6fp-fp4f', date: 'issued_date' },
    { host: 'opendata.miamidade.gov', id: '7hpr-nfy7', date: 'issue_date' },
    { host: 'opendata.miamidade.gov', id: '7hpr-nfy7', date: 'issued_date' },
  ], iso);

  if (rows.length === 0) {
    throw new Error(`Miami: no working dataset found. ${attemptLog.join('; ')}`);
  }

  const { byZip, stats } = aggregateByZip(
    rows,
    ['zip_code', 'zipcode', 'property_zip', 'parcel_zip'],
    ['permit_type', 'work_description', 'description', 'application_type']
  );

  if (byZip.size === 0) {
    throw new Error(
      `Miami (${working.id}): 0 ZIPs matched. ${JSON.stringify(stats)}`
    );
  }
  return byZip;
}
