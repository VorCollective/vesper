import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beaufort, describeAqi, describeWmo, formatPointForecast, relativeDirection, type OpenMeteoAir, type OpenMeteoForecast,
} from './weather-point';
import { GET } from '../app/api/weather/point/route';

const columns = (length: number, value: number) => Array.from({ length }, (_, index) => value + index * 0.1);
function fixture(): OpenMeteoForecast {
  return {
    latitude: 9.03, longitude: 38.74, timezone: 'Africa/Addis_Ababa', elevation: 2444,
    current: ({
      time: '2026-12-21T00:30', interval: 900, temperature_2m: 12.2, relative_humidity_2m: 77,
      apparent_temperature: 11.5, is_day: 0, precipitation: 0, rain: 0, showers: 0, snowfall: 0,
      weather_code: 2, cloud_cover: 55, pressure_msl: 1022.7, surface_pressure: 769.3,
      wind_speed_10m: 2.2, wind_direction_10m: 99, wind_gusts_10m: 8.3,
    }) as unknown as Record<string, number>,
    hourly: {
      time: Array.from({ length: 168 }, (_, index) => `2026-12-${String(21 + Math.floor(index / 24)).padStart(2, '0')}T${String(index % 24).padStart(2, '0')}:00`) as unknown as Array<number | null>,
      temperature_2m: columns(168, 12), precipitation_probability: columns(168, 2), precipitation: columns(168, 0),
      weather_code: columns(168, 2), wind_speed_10m: columns(168, 3), uv_index: columns(168, 0), is_day: columns(168, 0),
    },
    daily: {
      time: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'],
      weather_code: [3, 61, 65, 75, 95, 96, 0], temperature_2m_max: [23.6, 22, 20, 18, 19, 21, 23],
      temperature_2m_min: [10.2, 9, 8, 7, 8, 9, 10], sunrise: Array(7).fill('2026-12-21T06:34'),
      sunset: Array(7).fill('2026-12-21T18:10'), precipitation_sum: [0, 2, 8, 4, 3, 2, 0],
      precipitation_probability_max: [2, 50, 85, 80, 70, 55, 0], wind_speed_10m_max: [13.8, 15, 20, 18, 16, 14, 12], uv_index_max: [7.8, 7, 6, 5, 7, 8, 8],
    },
  };
}
const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const airFixture: OpenMeteoAir = { current: { time: '2026-12-21T00:00', european_aqi: 44, us_aqi: 58, pm2_5: 22.7, pm10: 27.8 } as unknown as Record<string, number> };
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => vi.resetModules());

describe('WMO 4677 interpretations', () => {
  it('covers every integer from 0 through 99 with a label, valid icon and tone', () => {
    const icons = new Set(['sun', 'moon', 'cloud', 'cloud-sun', 'cloud-moon', 'cloud-fog', 'fog', 'drizzle', 'rain', 'rain-heavy', 'snow', 'sleet', 'thunder', 'hail', 'tornado']);
    for (let code = 0; code <= 99; code++) {
      const condition = describeWmo(code);
      expect(condition.label, `code ${code}`).toBeTruthy();
      expect(icons.has(condition.icon), `code ${code}`).toBe(true);
      expect(condition.tone).toBeTruthy();
    }
  });
  it('distinguishes nighttime clear and partly cloudy conditions', () => {
    expect(describeWmo(0, false).icon).toBe('moon');
    expect(describeWmo(2, false).icon).toBe('cloud-moon');
    expect(describeWmo(0).icon).toBe('sun');
  });
  it('maps hail, ice pellets, snow grains and unknown codes', () => {
    expect(describeWmo(79).icon).toBe('sleet');
    expect(describeWmo(77).label).toBe('Snow grains');
    expect(describeWmo(96).icon).toBe('hail');
    expect(describeWmo(99).icon).toBe('hail');
    expect(describeWmo(-1).label).toBe('Unknown weather');
    expect(describeWmo(100).label).toBe('Unknown weather');
  });
});

describe('wind and air quality scales', () => {
  it.each([[0, 0], [0.9, 0], [1, 0], [1.1, 1], [5, 1], [5.1, 2], [11, 2], [12, 3], [19, 3], [20, 4], [28, 4], [29, 5], [38, 5], [39, 6], [49, 6], [50, 7], [61, 7], [62, 8], [74, 8], [75, 9], [88, 9], [89, 10], [102, 10], [103, 11], [117, 11], [118, 12], [1000, 12], [-1, 0]])('beaufort(%s) = %s', (speed, expected) => {
    expect(beaufort(speed)).toBe(expected);
  });
  it.each([[0, 'N'], [22.5, 'NNE'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW'], [337.5, 'NNW'], [360, 'N'], [-90, 'W'], [348.6, 'NNW']])('relativeDirection(%s) = %s', (deg, expected) => {
    expect(relativeDirection(deg)).toBe(expected);
  });
  it.each([[0, 'Good'], [20, 'Good'], [20.01, 'Fair'], [40, 'Fair'], [41, 'Moderate'], [60, 'Moderate'], [61, 'Poor'], [80, 'Poor'], [81, 'Very poor'], [100, 'Very poor'], [101, 'Extremely poor'], [500, 'Extremely poor'], [-1, 'Unavailable'], [NaN, 'Unavailable']])('describeAqi(%s) = %s', (aqi, expected) => {
    expect(describeAqi(aqi)).toBe(expected);
  });
});

describe('formatPointForecast', () => {
  it('normalizes current conditions, 48 hourly points, seven days and optional air quality', () => {
    const result = formatPointForecast(fixture(), airFixture);
    expect(result.place).toEqual({ lat: 9.03, lng: 38.74, timezone: 'Africa/Addis_Ababa', elevation: 2444 });
    expect(result.current).toMatchObject({ temperature: 12.2, apparentTemperature: 11.5, humidity: 77, isDay: false, code: 2, icon: 'cloud-moon', windCompass: 'E', beaufort: 1 });
    expect(result.hourly.time).toHaveLength(48);
    expect(result.hourly.temp[47]).toBeCloseTo(16.7);
    expect(result.hourly.precipProb[47]).toBe(6.7);
    expect(result.daily).toHaveLength(7);
    expect(result.daily[3]).toMatchObject({ date: '2026-12-24', code: 75, icon: 'snow', max: 18, min: 7, precipSum: 4, precipProb: 80, uvMax: 5 });
    expect(result.air).toMatchObject({ europeanAqi: 44, usAqi: 58, europeanLabel: 'Moderate', pm2_5: 22.7, pm10: 27.8 });
  });
  it('returns null air quality and zero rather than leaking null values into forecast arrays', () => {
    const raw = fixture();
    raw.hourly!.temperature_2m![0] = null;
    raw.daily!.precipitation_sum![0] = null;
    const result = formatPointForecast(raw);
    expect(result.air).toBeNull();
    expect(result.hourly.temp[0]).toBe(0);
    expect(result.daily[0].precipSum).toBe(0);
  });
  it('handles missing metadata and sparse forecast fields', () => {
    const result = formatPointForecast({});
    expect(result.place.timezone).toBe('UTC');
    expect(result.hourly.time).toEqual([]);
    expect(result.daily).toEqual([]);
    expect(result.air).toBeNull();
  });
});

describe('GET /api/weather/point', () => {
  it.each(['', '?lat=9.03', '?lng=38.74', '?lat=abc&lng=38.74', '?lat=NaN&lng=38.74', '?lat=Infinity&lng=38.74', '?lat=91&lng=0', '?lat=-91&lng=0', '?lat=0&lng=181', '?lat=0&lng=-181', '?lat=&lng=38.74'])('rejects invalid coordinates: %s', async query => {
    const mock = vi.fn();
    vi.stubGlobal('fetch', mock);
    const response = await GET(new Request(`https://test/api/weather/point${query}`));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain('lat and lng');
    expect(mock).not.toHaveBeenCalled();
  });
  it('fetches the forecast and optional air quality with the requested variables', async () => {
    const mock = vi.fn((url: string) => Promise.resolve(jsonResponse(url.includes('air-quality') ? airFixture : fixture())));
    vi.stubGlobal('fetch', mock);
    const response = await GET(new Request('https://test/api/weather/point?lat=9.03&lng=38.74'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.current.temperature).toBe(12.2);
    expect(data.hourly.time).toHaveLength(48);
    expect(data.daily).toHaveLength(7);
    expect(data.air.europeanLabel).toBe('Moderate');
    expect(Date.parse(data.fetched_at)).toBeGreaterThan(0);
    const url = new URL(mock.mock.calls[0][0]);
    expect(url.hostname).toBe('api.open-meteo.com');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('forecast_days')).toBe('7');
    expect(url.searchParams.get('hourly')).toContain('precipitation_probability');
    expect(url.searchParams.get('daily')).toContain('uv_index_max');
  });
  it('uses a ten-minute cache rounded to two coordinate decimals, including concurrent requests', async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(jsonResponse(url.includes('air-quality') ? airFixture : fixture()))));
    const { GET: isolatedGET } = await import('../app/api/weather/point/route');
    const [first, second, third] = await Promise.all([
      isolatedGET(new Request('https://test/api/weather/point?lat=9.03&lng=38.74')),
      isolatedGET(new Request('https://test/api/weather/point?lat=9.034&lng=38.741')),
      isolatedGET(new Request('https://test/api/weather/point?lat=9.031&lng=38.742')),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(200);
    expect((await first.json()).fetched_at).toBe((await third.json()).fetched_at);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('keeps a valid weather forecast if air quality fails', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => url.includes('air-quality') ? Promise.reject(new Error('air down')) : Promise.resolve(jsonResponse(fixture()))));
    const response = await GET(new Request('https://test/api/weather/point?lat=12.1&lng=39.2'));
    expect(response.status).toBe(200);
    expect((await response.json()).air).toBeNull();
  });
  it('returns 502 when the forecast provider fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ error: true }, 503))));
    const response = await GET(new Request('https://test/api/weather/point?lat=1.2&lng=39.2'));
    expect(response.status).toBe(502);
  });
});
