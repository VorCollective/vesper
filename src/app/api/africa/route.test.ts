import { describe, expect, it } from 'vitest';
import { GET as getAfrica } from './route';
import { GET as getOverview } from './overview/route';

describe('Africa API', () => {
  it('returns normalized 54-country metadata with explicit coverage and sources', async () => {
    const response = getOverview();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.coverage).toMatchObject({ countries: 54, liveObservationsIncluded: false });
    expect(body.countries).toHaveLength(54);
    expect(body.sources).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'opensky' }), expect.objectContaining({ id: 'ais' }), expect.objectContaining({ id: 'acled' })]));
  });

  it('supports country and subregion query filtering', async () => {
    const response = getAfrica(new Request('http://localhost/api/africa?country=KE'));
    const body = await response.json();
    expect(body.countries).toHaveLength(1);
    expect(body.countries[0]).toMatchObject({ code: 'KE', name: 'Kenya' });
    expect(body.query).toEqual({ country: 'KE', subregion: null, matchedCountries: 1 });

    const western = await (await getAfrica(new Request('http://localhost/api/africa?subregion=Western'))).json();
    expect(western.countries.length).toBe(16);
    expect(western.countries.every((c: { subregion: string }) => c.subregion === 'Western Africa')).toBe(true);
  });
});
