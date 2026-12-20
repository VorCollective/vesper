/** Shared with the existing NASA/NWS/GDACS route, without changing its event shape. */
export type WeatherProvider = 'NASA EONET' | 'NOAA/NWS' | 'GDACS' | 'MeteoAlarm' | 'Bureau of Meteorology' | 'Hong Kong Observatory' | 'Icelandic Met Office';
export type WeatherEvent = {
  id: string; title: string; category: string; type: string; icon: string;
  severity: 'low' | 'medium' | 'high'; lat: number; lng: number;
  date?: string; expires?: string; area?: string; source: string; provider: WeatherProvider;
  levelText?: string; urgency?: string; certainty?: string; issuer?: string; impact?: string; population?: string;
};
export type WeatherSource = { provider: WeatherProvider; label: string; count: number; ok: boolean; error?: string };
export const WEATHER_EVENT_CAP = 2500;
export const CAP_FETCH_TIMEOUT_MS = 8000;

const EUROPEAN_FEEDS = [
  'andorra', 'austria', 'belgium', 'bosnia-herzegovina', 'bulgaria', 'croatia', 'cyprus',
  'czechia', 'denmark', 'estonia', 'finland', 'france', 'germany', 'greece', 'hungary',
  'iceland', 'ireland', 'israel', 'italy', 'latvia', 'lithuania', 'luxembourg', 'malta',
  'moldova', 'montenegro', 'netherlands', 'norway', 'poland', 'portugal', 'romania',
  'republic-of-north-macedonia', 'serbia', 'slovakia', 'slovenia', 'spain', 'sweden',
  'switzerland', 'ukraine', 'united-kingdom',
];
const CENTROIDS: Record<string, [number, number]> = {
  andorra: [42.55, 1.58], austria: [47.52, 14.55], belgium: [50.64, 4.67], 'bosnia-herzegovina': [44.17, 17.79],
  bulgaria: [42.73, 25.49], croatia: [45.10, 15.20], cyprus: [35.13, 33.43], czechia: [49.82, 15.47],
  denmark: [56.26, 9.50], estonia: [58.60, 25.01], finland: [64.50, 25.75], france: [46.23, 2.21],
  germany: [51.17, 10.45], greece: [39.07, 21.82], hungary: [47.16, 19.50], iceland: [64.96, -19.02],
  ireland: [53.41, -8.24], israel: [31.05, 34.85], italy: [41.87, 12.57], latvia: [56.88, 24.60],
  lithuania: [55.17, 23.88], luxembourg: [49.82, 6.13], malta: [35.94, 14.38], moldova: [47.41, 28.37],
  montenegro: [42.71, 19.37], netherlands: [52.13, 5.29], norway: [60.47, 8.47], poland: [51.92, 19.15],
  portugal: [39.40, -8.22], romania: [45.94, 24.97], 'republic-of-north-macedonia': [41.61, 21.75],
  serbia: [44.02, 21.01], slovakia: [48.67, 19.70], slovenia: [46.15, 14.99], spain: [40.46, -3.75],
  sweden: [60.13, 18.64], switzerland: [46.82, 8.23], ukraine: [48.38, 31.17], 'united-kingdom': [55.38, -3.44],
};

const NEW_PROVIDERS: ReadonlyArray<{ provider: WeatherProvider; label: string; slug?: string; url: string; kind: 'atom' | 'rss' | 'cap'; fallback: [number, number] }> = [
  ...EUROPEAN_FEEDS.map(slug => ({
    provider: 'MeteoAlarm' as const, label: `MeteoAlarm / ${slug.replaceAll('-', ' ')}`, slug,
    url: `https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-${slug}`, kind: 'atom' as const,
    fallback: CENTROIDS[slug] as [number, number],
  })),
  // The BOM's own fwo host blocks automated requests from this sandbox. This
  // is the official BOM CAP feed hosted by WMO's Severe Weather Centre.
  { provider: 'Bureau of Meteorology', label: 'BOM / Australia (WMO CAP)', url: 'https://severeweather.wmo.int/v2/cap-alerts/au-bom-en/rss.xml', kind: 'rss', fallback: [-25.27, 133.78] },
  { provider: 'Hong Kong Observatory', label: 'HKO / Hong Kong', url: 'https://alerts.weather.gov.hk/V1/cap_atom.xml', kind: 'atom', fallback: [22.32, 114.17] },
  { provider: 'Icelandic Met Office', label: 'IMO / Iceland', url: 'https://api.vedur.is/cap/v1/capbroker/active/feed/met', kind: 'rss', fallback: [64.96, -19.02] },
];

const decode = (value: string): string => value
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([\da-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, decimal: string) => String.fromCodePoint(Number(decimal)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[name] ?? '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const tag = (xml: string, name: string): string => {
  const match = xml.match(new RegExp(`<(?:(?:[\\w.-]+):)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?${name}>`, 'i'));
  return decode(match?.[1] ?? '');
};
const tags = (xml: string, name: string): string[] => {
  const matches = xml.matchAll(new RegExp(`<(?:(?:[\\w.-]+):)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?${name}>`, 'gi'));
  return Array.from(matches, match => decode(match[1]));
};
const blocks = (xml: string, name: string): string[] => {
  const matches = xml.matchAll(new RegExp(`<(?:(?:[\\w.-]+):)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?${name}>`, 'gi'));
  return Array.from(matches, match => match[1]);
};

function normalizeSeverity(capSeverity: string, title: string): WeatherEvent['severity'] {
  if (/^\s*(extreme|severe)\s*$/i.test(capSeverity)) return 'high';
  if (/^\s*moderate\s*$/i.test(capSeverity)) return 'medium';
  if (/orange|red|emergency|extreme|severe|very poor|violent|heavy rain/i.test(title)) return 'high';
  if (/yellow|moderate|watch|minor|possible|advisory/i.test(title)) return 'medium';
  return 'low';
}
function eventIcon(event: string): string {
  if (/cyclone|tornado|typhoon|hurricane/i.test(event)) return 'cyclone';
  if (/flood/i.test(event)) return 'flood';
  if (/volcan|ash/i.test(event)) return 'volcano';
  return 'weather';
}
function validDate(value: string): boolean { return !Number.isNaN(Date.parse(value)); }
function isCurrent(date: string, expires: string, now: number): boolean {
  return !expires || !validDate(expires) || Date.parse(expires) > now;
}
function parsePoint(xml: string, fallback: [number, number]): { lat: number; lng: number } {
  const circle = tag(xml, 'circle');
  const polygon = tag(xml, 'polygon');
  const coordinate = circle || polygon.split(/\s+/)[0];
  const [lat, lng] = coordinate.split(',').map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? { lat, lng } : { lat: fallback[0], lng: fallback[1] };
}

/** Parse CAP Atom entries or standalone CAP alerts without adding an XML dependency. */
export function parseCapAlerts(xml: string, provider: WeatherProvider, fallback: [number, number], source: string, now = Date.now()): WeatherEvent[] {
  const entries = blocks(xml, 'entry');
  const alerts = entries.length ? entries : /<(?:[\w.-]+:)?alert\b/i.test(xml) ? [xml] : [];
  const events: WeatherEvent[] = [];
  for (const alert of alerts) {
    const infos = blocks(alert, 'info');
    const info = infos.find(block => /^en(?:[-_]|$)/i.test(tag(block, 'language'))) || infos[0] || alert;
    const msgType = tag(alert, 'msgType') || tag(alert, 'message_type');
    if (/^(cancel|test|exercise)$/i.test(tag(alert, 'status')) || /^cancel$/i.test(msgType)) continue;
    if (/cancel(l(ed|ation))?|terminated/i.test(tag(info, 'headline') || tag(alert, 'title'))) continue;
    const identifier = tag(alert, 'identifier') || tag(alert, 'id');
    if (!identifier) continue;
    const event = tag(info, 'event') || tag(alert, 'title') || 'Weather Alert';
    const date = tag(info, 'onset') || tag(info, 'effective') || tag(info, 'sent') || tag(alert, 'published');
    const expires = tag(info, 'expires');
    if (!isCurrent(date, expires, now)) continue;
    const areas = blocks(info, 'area');
    const areaDetails = areas.length ? areas : [info];
    areaDetails.forEach((area, index) => {
      const title = tag(area, 'headline') || tag(info, 'headline') || tag(alert, 'title') || event;
      const areaName = tag(area, 'areaDesc');
      events.push({
        id: `${provider}-${identifier}${areaDetails.length > 1 ? `-${index}` : ''}`,
        title: areaName && !title.includes(areaName) ? `${title} — ${areaName}` : title,
        category: 'weatherAlerts', type: event, icon: eventIcon(event), severity: normalizeSeverity(tag(info, 'severity'), title),
        ...parsePoint(area, fallback), date: date || undefined, expires: expires || undefined,
        area: areaName || undefined, source,
        provider, levelText: tag(info, 'severity') || undefined,
        urgency: tag(info, 'urgency') || undefined, certainty: tag(info, 'certainty') || undefined,
        issuer: tag(info, 'senderName') || tag(alert, 'sender') || undefined,
      });
    });
  }
  return events;
}

/** RSS is an index of CAP messages, not a promise that an old item is still active. */
export function capLinksFromRss(xml: string, limit = 96): string[] {
  return blocks(xml, 'item').slice(0, limit).flatMap(item => {
    const link = tag(item, 'link').replace(/^http:\/\//, 'https://');
    return /^https:\/\//.test(link) ? [link] : [];
  });
}

async function fetchXml(url: string, signal: AbortSignal): Promise<string> {
  // MeteoAlarm rejects the Atom/XML-specific Accept headers with HTTP 406.
  // Wildcard content negotiation is verified against its public legacy feeds.
  const response = await fetch(url, { headers: { Accept: '*/*', 'User-Agent': 'OSIRIS Severe Weather Layer (public CAP feeds)' }, signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}
async function mapConcurrent<T, R>(values: T[], concurrency: number, callback: (value: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(values.length);
  let cursor = 0;
  async function worker() {
    while (cursor < values.length) {
      const index = cursor++;
      try { results[index] = { status: 'fulfilled', value: await callback(values[index]) }; }
      catch (error) { results[index] = { status: 'rejected', reason: error }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, worker));
  return results;
}

/** All new providers run in parallel; each has its own hard eight-second budget. */
export async function collectGlobalAlerts(): Promise<{ events: WeatherEvent[]; sources: WeatherSource[] }> {
  const now = Date.now();
  const results = await Promise.allSettled(NEW_PROVIDERS.map(async config => {
    const signal = AbortSignal.timeout(CAP_FETCH_TIMEOUT_MS);
    const index = await fetchXml(config.url, signal);
    let events: WeatherEvent[];
    if (config.kind === 'atom') events = parseCapAlerts(index, config.provider, config.fallback, config.url, now);
    else {
      const links = [...new Set(capLinksFromRss(index))];
      const details = await mapConcurrent(links, 16, url => fetchXml(url, signal));
      events = details.flatMap(result => result.status === 'fulfilled' ? parseCapAlerts(result.value, config.provider, config.fallback, config.url, now) : []);
      if (links.length && !events.length && details.every(result => result.status === 'rejected')) throw new Error('CAP detail feed failed');
    }
    const unique = Array.from(new Map(events.map(event => [`${event.provider}:${event.id}`, event])).values());
    // Keep the most serious and most recent warnings first within each feed.
    unique.sort((a, b) => ['high', 'medium', 'low'].indexOf(a.severity) - ['high', 'medium', 'low'].indexOf(b.severity) || (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0));
    return { events: unique.slice(0, 850), source: { provider: config.provider, label: config.label, count: unique.length, ok: true } satisfies WeatherSource };
  }));
  const uniqueEvents = Array.from(new Map(results.flatMap(result => result.status === 'fulfilled' ? result.value.events : []).map(event => [`${event.provider}:${event.id}`, event])).values());
  const counts = new Map<string, number>();
  for (const event of uniqueEvents) counts.set(event.source, (counts.get(event.source) ?? 0) + 1);
  return {
    events: uniqueEvents,
    sources: results.map((result, index) => {
      const config = NEW_PROVIDERS[index];
      return result.status === 'fulfilled' ? { ...result.value.source, count: counts.get(config.url) ?? 0 } : {
        provider: config.provider, label: config.label, count: 0, ok: false, error: 'CAP feed unavailable',
      };
    }),
  };
}
