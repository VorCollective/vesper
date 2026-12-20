'use client';

/*
 * Point forecast: the weather where the map was right-clicked.
 *
 * The region dossier already answers "what is this place"; this answers "what
 * is the sky doing there". It reads /api/weather/point, which wraps Open-Meteo's
 * ICON / GFS blend (1–11 km models depending on region, global coverage), so
 * Africa and other regions with thin national meteo services still get hourly
 * numbers. Nothing here is sampled from a map layer: it is a model forecast for
 * one coordinate, and the card says so.
 */

import { useEffect, useState } from 'react';
import {
  Cloud, CloudDrizzle, CloudFog, CloudHail, CloudLightning, CloudMoon, CloudRain,
  CloudRainWind, CloudSnow, CloudSun, Cloudy, Droplets, Moon, Sun, Tornado, Wind,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { describeWmo, type PointForecast, type WeatherIcon } from '@/lib/weather-point';

const ICONS: Record<WeatherIcon, LucideIcon> = {
  sun: Sun, moon: Moon, 'cloud-sun': CloudSun, 'cloud-moon': CloudMoon, cloud: Cloudy,
  'cloud-fog': CloudFog, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain,
  'rain-heavy': CloudRainWind, snow: CloudSnow, sleet: CloudHail, thunder: CloudLightning,
  hail: CloudHail, tornado: Tornado,
};

const TONE: Record<string, string> = {
  clear: 'var(--gold-primary)', cloud: 'var(--text-secondary)', rain: 'var(--cyan-primary)',
  snow: '#ECF6FC', storm: '#FF4F6D', fog: 'var(--text-muted)', unknown: 'var(--text-muted)',
};

const Icon = ({ icon, tone, className = 'w-5 h-5' }: { icon: WeatherIcon; tone: string; className?: string }) => {
  const C = ICONS[icon] ?? Cloud;
  return <C className={className} style={{ color: TONE[tone] ?? TONE.unknown }} aria-hidden />;
};

const clock = (iso: string, tz: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'UTC' });
  } catch {
    return d.toISOString().slice(11, 16);
  }
};

const dayName = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
};

/** A 24 h temperature line with precipitation probability as bars underneath. */
function TempSpark({ fc }: { fc: PointForecast }) {
  const n = Math.min(24, fc.hourly.temp.length);
  const t = fc.hourly.temp.slice(0, n);
  if (n < 2) return null;
  const W = 300, H = 46, P = 6;
  const lo = Math.min(...t), hi = Math.max(...t);
  const span = hi - lo || 1;
  const x = (i: number) => P + (i / (n - 1)) * (W - P * 2);
  const y = (v: number) => H - P - ((v - lo) / span) * (H - P * 2);
  const path = t.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[46px]" role="img" aria-label={`Next ${n} hours, ${Math.round(lo)} to ${Math.round(hi)} degrees`}>
        {fc.hourly.precipProb.slice(0, n).map((p, i) => (
          <rect key={i} x={x(i) - 4} y={H - (Math.max(0, Math.min(100, p)) / 100) * (H - 10)} width="8" height={(Math.max(0, Math.min(100, p)) / 100) * (H - 10)} fill="var(--cyan-primary)" opacity="0.16" />
        ))}
        <path d={path} fill="none" stroke="var(--gold-primary)" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <div className="flex justify-between text-[8px] font-mono text-[var(--text-muted)]">
        <span>{clock(fc.hourly.time[0], fc.place.timezone)}</span>
        <span>{Math.round(lo)}° – {Math.round(hi)}°</span>
        <span>+{n} h</span>
      </div>
    </div>
  );
}

export default function PointForecastCard({ lat, lng }: { lat: number; lng: number }) {
  const [fc, setFc] = useState<PointForecast | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setFc(null); setError(false);
    fetch(`/api/weather/point?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(d => { if (alive) setFc(d); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [lat, lng]);

  if (error) return <div className="text-[9px] font-mono text-[var(--text-muted)]">Forecast unavailable for this point.</div>;
  if (!fc) return (
    <div className="flex items-center gap-2 text-[9px] font-mono text-[var(--text-muted)] tracking-widest">
      <div className="w-3 h-3 border border-[var(--cyan-primary)] border-t-transparent rounded-full animate-spin" /> READING THE SKY...
    </div>
  );

  const c = fc.current;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Icon icon={c.icon} tone={c.tone} className="w-8 h-8" />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold text-[var(--text-primary)] leading-none">{Math.round(c.temperature)}°</span>
            <span className="text-[10px] text-[var(--text-secondary)] truncate">{c.label}</span>
          </div>
          <div className="text-[9px] font-mono text-[var(--text-muted)]">
            Feels {Math.round(c.apparentTemperature)}° · {c.humidity}% RH · cloud {c.cloudCover}%
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[9px] font-mono">
        <div><div className="hud-label mb-0.5">WIND</div><span className="text-[var(--text-primary)]"><Wind className="w-3 h-3 inline mr-1 opacity-60" />{Math.round(c.wind)} km/h {c.windCompass}</span><div className="text-[var(--text-muted)]">gusts {Math.round(c.gusts)} · Bft {c.beaufort}</div></div>
        <div><div className="hud-label mb-0.5">RAIN NOW</div><span className="text-[var(--text-primary)]"><Droplets className="w-3 h-3 inline mr-1 opacity-60" />{c.precipitation.toFixed(1)} mm</span><div className="text-[var(--text-muted)]">{c.snowfall > 0 ? `${c.snowfall.toFixed(1)} cm snow` : `pressure ${Math.round(c.pressureMsl)} hPa`}</div></div>
        <div><div className="hud-label mb-0.5">AIR</div>{fc.air ? (<><span className="text-[var(--text-primary)]">EU AQI {fc.air.europeanAqi}</span><div className="text-[var(--text-muted)]">{fc.air.europeanLabel}</div></>) : <span className="text-[var(--text-muted)]">—</span>}</div>
      </div>
      <div><div className="hud-label mb-1">NEXT 24 H</div><TempSpark fc={fc} /></div>
      <div>
        <div className="hud-label mb-1">7 DAYS</div>
        <div className="space-y-0.5">
          {fc.daily.slice(0, 7).map((d, i) => (
            <div key={d.date} className="flex items-center gap-2 text-[9px] font-mono">
              <span className="w-8 text-[var(--text-muted)]">{i === 0 ? 'Today' : dayName(d.date)}</span>
              <Icon icon={d.icon} tone={describeWmo(d.code).tone} className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="flex-1 truncate text-[var(--text-secondary)]">{d.label}</span>
              <span className="w-10 text-right text-[var(--cyan-primary)]">{d.precipProb}%</span>
              <span className="w-14 text-right text-[var(--text-primary)]">{Math.round(d.max)}° <span className="text-[var(--text-muted)]">{Math.round(d.min)}°</span></span>
            </div>
          ))}
        </div>
      </div>
      <div className="text-[8px] font-mono text-[var(--text-muted)]">
        Open-Meteo (ICON/GFS blend) · {fc.place.timezone} · {Math.round(fc.place.elevation)} m. Model forecast, not an observation.
      </div>
    </div>
  );
}
