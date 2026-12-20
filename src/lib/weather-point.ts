export type WeatherIcon =
  | 'sun' | 'moon' | 'cloud' | 'cloud-sun' | 'cloud-moon' | 'cloud-fog'
  | 'fog' | 'drizzle' | 'rain' | 'rain-heavy' | 'snow' | 'sleet'
  | 'thunder' | 'hail' | 'tornado';

export type WeatherCondition = { label: string; icon: WeatherIcon; tone: 'clear' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog' | 'unknown' };

/** Open-Meteo WMO interpretation codes, including the gaps in its public subset. */
const WMO_CODES: Record<number, [string, WeatherIcon, WeatherCondition['tone']]> = {
  0: ['Clear sky', 'sun', 'clear'],
  1: ['Mainly clear', 'sun', 'clear'],
  2: ['Partly cloudy', 'cloud-sun', 'cloud'],
  3: ['Overcast', 'cloud', 'cloud'],
  5: ['Haze', 'cloud-fog', 'fog'],
  10: ['Mist', 'fog', 'fog'],
  11: ['Patches of fog', 'fog', 'fog'],
  12: ['Continuous fog', 'fog', 'fog'],
  20: ['Recent drizzle', 'drizzle', 'rain'],
  21: ['Recent rain', 'rain', 'rain'],
  22: ['Recent snow', 'snow', 'snow'],
  23: ['Recent sleet', 'sleet', 'snow'],
  24: ['Recent freezing rain', 'sleet', 'rain'],
  25: ['Recent rain showers', 'rain', 'rain'],
  26: ['Recent snow showers', 'snow', 'snow'],
  27: ['Recent hail showers', 'hail', 'storm'],
  28: ['Recent fog', 'fog', 'fog'],
  29: ['Recent thunderstorm', 'thunder', 'storm'],
  30: ['Dust or sand storm', 'cloud-fog', 'fog'],
  31: ['Dust or sand storm', 'cloud-fog', 'fog'],
  32: ['Dust or sand storm', 'cloud-fog', 'fog'],
  33: ['Severe dust or sand storm', 'cloud-fog', 'fog'],
  34: ['Severe dust or sand storm', 'cloud-fog', 'fog'],
  35: ['Severe dust or sand storm', 'cloud-fog', 'fog'],
  36: ['Blowing snow', 'snow', 'snow'],
  37: ['Heavy drifting snow', 'snow', 'snow'],
  38: ['Blowing snow', 'snow', 'snow'],
  39: ['Heavy drifting snow', 'snow', 'snow'],
  40: ['Fog at a distance', 'fog', 'fog'],
  41: ['Fog patches', 'fog', 'fog'],
  42: ['Fog', 'fog', 'fog'],
  43: ['Fog', 'fog', 'fog'],
  44: ['Fog', 'fog', 'fog'],
  45: ['Fog', 'fog', 'fog'],
  46: ['Fog', 'fog', 'fog'],
  47: ['Fog', 'fog', 'fog'],
  48: ['Rime fog', 'fog', 'fog'],
  49: ['Rime fog', 'fog', 'fog'],
  50: ['Light intermittent drizzle', 'drizzle', 'rain'],
  51: ['Light drizzle', 'drizzle', 'rain'],
  52: ['Moderate intermittent drizzle', 'drizzle', 'rain'],
  53: ['Moderate drizzle', 'drizzle', 'rain'],
  54: ['Dense intermittent drizzle', 'drizzle', 'rain'],
  55: ['Dense drizzle', 'drizzle', 'rain'],
  56: ['Light freezing drizzle', 'sleet', 'rain'],
  57: ['Dense freezing drizzle', 'sleet', 'rain'],
  58: ['Light drizzle and rain', 'drizzle', 'rain'],
  59: ['Dense drizzle and rain', 'rain', 'rain'],
  60: ['Light intermittent rain', 'rain', 'rain'],
  61: ['Light rain', 'rain', 'rain'],
  62: ['Moderate intermittent rain', 'rain', 'rain'],
  63: ['Moderate rain', 'rain', 'rain'],
  64: ['Heavy intermittent rain', 'rain-heavy', 'rain'],
  65: ['Heavy rain', 'rain-heavy', 'rain'],
  66: ['Light freezing rain', 'sleet', 'rain'],
  67: ['Heavy freezing rain', 'sleet', 'rain'],
  68: ['Light rain and snow', 'sleet', 'snow'],
  69: ['Heavy rain and snow', 'sleet', 'snow'],
  70: ['Light intermittent snow', 'snow', 'snow'],
  71: ['Light snow', 'snow', 'snow'],
  72: ['Moderate intermittent snow', 'snow', 'snow'],
  73: ['Moderate snow', 'snow', 'snow'],
  74: ['Heavy intermittent snow', 'snow', 'snow'],
  75: ['Heavy snow', 'snow', 'snow'],
  76: ['Diamond dust', 'snow', 'snow'],
  77: ['Snow grains', 'snow', 'snow'],
  78: ['Snow crystals', 'snow', 'snow'],
  79: ['Ice pellets', 'sleet', 'snow'],
  80: ['Light rain showers', 'rain', 'rain'],
  81: ['Moderate rain showers', 'rain', 'rain'],
  82: ['Violent rain showers', 'rain-heavy', 'rain'],
  83: ['Light rain and snow showers', 'sleet', 'snow'],
  84: ['Heavy rain and snow showers', 'sleet', 'snow'],
  85: ['Light snow showers', 'snow', 'snow'],
  86: ['Heavy snow showers', 'snow', 'snow'],
  87: ['Light hail showers', 'hail', 'storm'],
  88: ['Heavy hail showers', 'hail', 'storm'],
  89: ['Light hail showers', 'hail', 'storm'],
  90: ['Heavy hail showers', 'hail', 'storm'],
  91: ['Light rain, recent thunderstorm', 'thunder', 'storm'],
  92: ['Moderate rain, recent thunderstorm', 'thunder', 'storm'],
  93: ['Light snow, recent thunderstorm', 'thunder', 'storm'],
  94: ['Heavy snow, recent thunderstorm', 'thunder', 'storm'],
  95: ['Thunderstorm', 'thunder', 'storm'],
  96: ['Thunderstorm with light hail', 'hail', 'storm'],
  97: ['Heavy thunderstorm', 'thunder', 'storm'],
  98: ['Thunderstorm with hail', 'hail', 'storm'],
  99: ['Thunderstorm with heavy hail', 'hail', 'storm'],
};

export function describeWmo(code: number, isDay = true): WeatherCondition {
  const condition: [string, WeatherIcon, WeatherCondition['tone']] = WMO_CODES[code] ?? ['Unknown weather', 'cloud', 'unknown'];
  const [label, icon, tone] = condition;
  return {
    label,
    icon: icon === 'sun' ? (isDay ? 'sun' : 'moon') : icon === 'cloud-sun' ? (isDay ? 'cloud-sun' : 'cloud-moon') : icon,
    tone,
  };
}

export function describeAqi(aqi: number): string {
  if (!Number.isFinite(aqi) || aqi < 0) return 'Unavailable';
  if (aqi <= 20) return 'Good';
  if (aqi <= 40) return 'Fair';
  if (aqi <= 60) return 'Moderate';
  if (aqi <= 80) return 'Poor';
  if (aqi <= 100) return 'Very poor';
  return 'Extremely poor';
}

export function relativeDirection(deg: number): string {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = Number.isFinite(deg) ? ((deg % 360) + 360) % 360 : 0;
  return directions[Math.round(normalized / 22.5) % 16];
}

export function beaufort(kmh: number): number {
  const speed = Number.isFinite(kmh) && kmh > 0 ? kmh : 0;
  const upperBounds = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
  return upperBounds.filter(limit => speed > limit).length;
}

export interface OpenMeteoForecast {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  elevation?: number;
  utc_offset_seconds?: number;
  current?: Record<string, number>;
  hourly?: Record<string, Array<number | null>>;
  daily?: Record<string, Array<number | string | null>>;
}

export interface OpenMeteoAir {
  current?: Record<string, number>;
}

export interface PointForecast {
  fetched_at?: string;
  place: { lat: number; lng: number; timezone: string; elevation: number };
  current: {
    time: string;
    temperature: number;
    humidity: number;
    apparentTemperature: number;
    isDay: boolean;
    precipitation: number;
    rain: number;
    showers: number;
    snowfall: number;
    code: number;
    label: string;
    icon: WeatherIcon;
    tone: WeatherCondition['tone'];
    cloudCover: number;
    pressureMsl: number;
    surfacePressure: number;
    wind: number;
    windDirection: number;
    windCompass: string;
    gusts: number;
    beaufort: number;
  };
  hourly: { time: string[]; temp: number[]; precipProb: number[]; precip: number[]; code: number[]; wind: number[]; uv: number[] };
  daily: Array<{
    date: string; code: number; label: string; icon: WeatherIcon; max: number; min: number;
    sunrise: string; sunset: string; precipSum: number; precipProb: number; windMax: number; uvMax: number;
  }>;
  air: {
    time: string; europeanAqi: number; usAqi: number; pm2_5: number; pm10: number;
    europeanLabel: string; usLabel: string;
  } | null;
}

const numberAt = (values: Array<number | string | null> | undefined, index: number, fallback = 0) => {
  const value = values?.[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};
const stringAt = (values: Array<number | string | null> | undefined, index: number, fallback = '') => String(values?.[index] ?? fallback);

export function formatPointForecast(raw: OpenMeteoForecast, air?: OpenMeteoAir): PointForecast {
  const current = raw.current ?? {};
  const hourly = raw.hourly ?? {};
  const daily = raw.daily ?? {};
  const code = current.weather_code ?? 0;
  const isDay = current.is_day !== 0;
  const condition = describeWmo(code, isDay);
  const next48 = (hourly.time ?? []).flatMap((time, index) => typeof time === 'string' ? [{ time, index }] : []).slice(0, 48);
  const days = (daily.time ?? []).flatMap((time, index) => typeof time === 'string' ? [{ date: time, index }] : []).slice(0, 7);
  const airCurrent = air?.current;
  const eastAqi = airCurrent?.european_aqi;
  return {
    place: {
      lat: raw.latitude ?? 0, lng: raw.longitude ?? 0,
      timezone: raw.timezone || 'UTC', elevation: raw.elevation ?? 0,
    },
    current: {
      time: typeof current.time === 'string' ? current.time : typeof current.time === 'number' ? new Date(current.time * 1000).toISOString() : 'Not provided',
      temperature: current.temperature_2m ?? 0, humidity: current.relative_humidity_2m ?? 0,
      apparentTemperature: current.apparent_temperature ?? 0, isDay,
      precipitation: current.precipitation ?? 0, rain: current.rain ?? 0,
      showers: current.showers ?? 0, snowfall: current.snowfall ?? 0,
      code, label: condition.label, icon: condition.icon, tone: condition.tone,
      cloudCover: current.cloud_cover ?? 0, pressureMsl: current.pressure_msl ?? 0,
      surfacePressure: current.surface_pressure ?? 0, wind: current.wind_speed_10m ?? 0,
      windDirection: current.wind_direction_10m ?? 0, windCompass: relativeDirection(current.wind_direction_10m),
      gusts: current.wind_gusts_10m ?? 0, beaufort: beaufort(current.wind_speed_10m ?? 0),
    },
    hourly: {
      time: next48.map(({ time }) => time), temp: next48.map(({ index }) => numberAt(hourly.temperature_2m, index)),
      precipProb: next48.map(({ index }) => numberAt(hourly.precipitation_probability, index)),
      precip: next48.map(({ index }) => numberAt(hourly.precipitation, index)),
      code: next48.map(({ index }) => numberAt(hourly.weather_code, index)),
      wind: next48.map(({ index }) => numberAt(hourly.wind_speed_10m, index)),
      uv: next48.map(({ index }) => numberAt(hourly.uv_index, index)),
    },
    daily: days.map(({ date, index }) => {
      const dailyCode = numberAt(daily.weather_code, index);
      const dailyCondition = describeWmo(dailyCode);
      return {
        date, code: dailyCode, label: dailyCondition.label, icon: dailyCondition.icon,
        max: numberAt(daily.temperature_2m_max, index), min: numberAt(daily.temperature_2m_min, index),
        sunrise: stringAt(daily.sunrise, index), sunset: stringAt(daily.sunset, index),
        precipSum: numberAt(daily.precipitation_sum, index), precipProb: numberAt(daily.precipitation_probability_max, index),
        windMax: numberAt(daily.wind_speed_10m_max, index), uvMax: numberAt(daily.uv_index_max, index),
      };
    }),
    air: airCurrent && typeof eastAqi === 'number' && Number.isFinite(eastAqi) ? {
      time: typeof airCurrent.time === 'string' ? airCurrent.time : typeof airCurrent.time === 'number' ? new Date(airCurrent.time * 1000).toISOString() : 'Not provided',
      europeanAqi: eastAqi, usAqi: airCurrent.us_aqi ?? 0, pm2_5: airCurrent.pm2_5 ?? 0, pm10: airCurrent.pm10 ?? 0,
      europeanLabel: describeAqi(eastAqi), usLabel: describeAqi(airCurrent.us_aqi ?? 0),
    } : null,
  };
}
