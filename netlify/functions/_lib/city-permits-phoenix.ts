import type { CityPermitAggregate } from './city-permits-common';

export const PHOENIX_SOURCE =
  'City of Phoenix · building permits (adapter pending — Phoenix uses a non-Socrata portal)';

export async function fetchPhoenixPermitsByZip(): Promise<Map<string, CityPermitAggregate>> {
  // Phoenix uses phoenixopendata.com which is an ArcGIS Hub, not Socrata.
  // Requires a different HTTP client and query model. Deferred to a
  // follow-up wave.
  throw new Error(
    'Phoenix adapter not yet implemented — portal is ArcGIS Hub, not Socrata. Follow-up wave needed.'
  );
}
