import { describe, expect, it } from 'vitest';
import { AFRICA_COUNTRIES, filterAfricaCountries, getAfricaOverview, providerHealth } from './operations';

describe('Africa operations metadata', () => {
  it('covers exactly the 54 African sovereign states', () => {
    const overview = getAfricaOverview();
    expect(AFRICA_COUNTRIES).toHaveLength(54);
    expect(new Set(AFRICA_COUNTRIES.map((c) => c.code)).size).toBe(54);
    expect(overview.coverage.countries).toBe(54);
    expect(overview.coverage.subregions).toBe(5);
  });

  it('has valid bounding boxes and subregion membership for every country', () => {
    for (const item of AFRICA_COUNTRIES) {
      expect(item.bbox.west).toBeLessThan(item.bbox.east);
      expect(item.bbox.south).toBeLessThan(item.bbox.north);
      expect(item.hubs.every((hub) => hub.id && hub.name && hub.city)).toBe(true);
    }
    expect(getAfricaOverview().subregions.every((item) => item.countries > 0)).toBe(true);
  });

  it('filters by ISO code, name, and subregion without mutating the catalogue', () => {
    expect(filterAfricaCountries({ country: 'NG' }).map((c) => c.name)).toEqual(['Nigeria']);
    expect(filterAfricaCountries({ country: 'south africa' })[0].code).toBe('ZA');
    expect(filterAfricaCountries({ subregion: 'Western' }).every((c) => c.subregion === 'Western Africa')).toBe(true);
    expect(filterAfricaCountries({ country: 'NG', subregion: 'Eastern' })).toEqual([]);
    expect(AFRICA_COUNTRIES).toHaveLength(54);
  });

  it('links aviation hub codes only to the existing local airport catalogue', () => {
    const overview = getAfricaOverview();
    expect(overview.coverage.aviationCatalogueCountries).toBeGreaterThan(35);
    expect(overview.countries.find((c) => c.code === 'ZA')?.aviationAirportCodes).toEqual(['JNB', 'CPT', 'DUR']);
    expect(overview.countries.find((c) => c.code === 'NG')?.aviationAirportCodes).toContain('LOS');
  });

  it('reports credential readiness without asserting live data', () => {
    const sources = providerHealth();
    expect(sources.every((source) => source.liveObservations === false)).toBe(true);
    expect(sources.find((source) => source.id === 'opensky')?.requiresCredentials).toBe(true);
    expect(sources.find((source) => source.id === 'acled')?.credentialEnvironment).toContain('ACLED_ACCESS_TOKEN');
  });
});
