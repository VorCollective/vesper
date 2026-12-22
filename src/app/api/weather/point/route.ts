import { NextResponse } from 'next/server';
import { formatPointForecast, type OpenMeteoAir, type OpenMeteoForecast, type PointForecast } from '@/lib/weather-point';

export const dynamic = 'force-dynamic';
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map<string, { data: PointForecast; expiresAt: number }>();
const inflight = new Map<string, Promise<PointForecast>>();

function coordinate(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lat = coordinate(params.get('lat'), -90, 90);
  const lng = coordinate(params.get('lng'), -180, 180);
  if (lat === null || lng === null) {
    return NextResponse.json({ error: 'lat and lng must be finite numbers: latitude -90..90, longitude -180..180' }, { status: 400 });
  }
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached && Date.now() < cached.expiresAt) return NextResponse.json(cached.data);
  let pending = inflight.get(key);
  if (!pending) {
    pending = fetchPointForecast(lat, lng).then(data => {
      cache.delete(key);
      cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
      for (const oldKey of cache.keys()) {
        if (cache.size <= CACHE_MAX_ENTRIES) break;
        cache.delete(oldKey);
      }
      return data;
    }).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  try {
    return NextResponse.json(await pending);
  } catch (error) {
    console.error('Weather point forecast unavailable:', error);
    return NextResponse.json({ error: 'Point weather forecast is temporarily unavailable' }, { status: 502 });
  }
}

async function fetchPointForecast(lat: number, lng: number): Promise<PointForecast> {
  const query = new URLSearchParams({
    latitude: String(lat), longitude: String(lng), timezone: 'auto', forecast_days: '7',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
  });
  const airQuery = new URLSearchParams({ latitude: String(lat), longitude: String(lng), timezone: 'auto', current: 'european_aqi,us_aqi,pm2_5,pm10' });
  const options: RequestInit = { headers: { Accept: 'application/json', 'User-Agent': 'VESPER Weather Point Forecast' }, signal: AbortSignal.timeout(8000), cache: 'no-store' };
  const [weather, air] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${query}`, options),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${airQuery}`, options).catch(() => null),
  ]);
  if (!weather.ok) throw new Error(`Open-Meteo forecast HTTP ${weather.status}`);
  const raw = await weather.json() as OpenMeteoForecast;
  if (!raw.current || !raw.hourly?.time?.length || !raw.daily?.time?.length) throw new Error('Open-Meteo returned an incomplete forecast');
  let airQuality: OpenMeteoAir | undefined;
  if (air?.ok) {
    try {
      const data = await air.json() as OpenMeteoAir;
      if (data.current && Number.isFinite(data.current.european_aqi)) airQuality = data;
    } catch { /* Air quality is optional; never hide a valid forecast. */ }
  }
  return { ...formatPointForecast(raw, airQuality), fetched_at: new Date().toISOString() };
}
