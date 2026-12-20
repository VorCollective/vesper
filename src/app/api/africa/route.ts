import { NextResponse } from 'next/server';
import { filterAfricaCountries, getAfricaOverview } from '@/lib/africa/operations';

export const dynamic = 'force-static';

/** Static Africa regional operations metadata. Live providers are not queried here. */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get('country');
  const subregion = searchParams.get('subregion');
  const overview = getAfricaOverview();
  const countries = country || subregion ? filterAfricaCountries({ country, subregion }) : overview.countries;
  return NextResponse.json({
    ...overview,
    countries,
    query: { country: country || null, subregion: subregion || null, matchedCountries: countries.length },
  }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
