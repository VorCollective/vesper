import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { capLinksFromRss, collectGlobalAlerts, parseCapAlerts, WEATHER_EVENT_CAP } from './weather-alerts';

const capFixture = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">
 <entry>
  <cap:identifier>2.49.0.0.250.1.FR.TEST</cap:identifier>
  <cap:sent>2026-12-20T10:31:05+01:00</cap:sent>
  <cap:status>Actual</cap:status><cap:message_type>Alert</cap:message_type>
  <cap:polygon>48.8,2.2 49.0,2.4 48.7,2.5 48.8,2.2</cap:polygon>
  <cap:areaDesc>Paris &amp; Ile-de-France</cap:areaDesc>
  <cap:event>Heavy rain</cap:event><cap:severity>Severe</cap:severity>
  <cap:urgency>Immediate</cap:urgency><cap:certainty>Likely</cap:certainty>
  <cap:onset>2026-12-20T10:00:00Z</cap:onset><cap:expires>2026-12-22T10:00:00Z</cap:expires>
  <atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="https://meteoalarm.org/?region=FR"/>
  <title>Orange rain warning for Paris</title>
 </entry>
 <entry>
  <cap:identifier>CANCEL-1</cap:identifier><cap:status>Actual</cap:status><cap:message_type>Cancel</cap:message_type>
  <cap:event>Wind</cap:event><title>Cancellation of wind warning</title>
 </entry>
 <entry>
  <cap:identifier>EXPIRED-1</cap:identifier><cap:message_type>Alert</cap:message_type>
  <cap:event>Snow</cap:event><cap:expires>2026-12-19T10:00:00Z</cap:expires><title>Yellow snow warning</title>
 </entry>
</feed>`;

const capAlert = `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
 <identifier>HK-1</identifier><sender>cap-alert@hko.gov.hk</sender><status>Actual</status><msgType>Alert</msgType>
 <info><language>zh-HK</language><headline>NOT THE ENGLISH HEADLINE</headline><area><areaDesc>香港</areaDesc></area></info>
 <info><language>en-US</language><headline>Cold Weather Warning</headline><event>Cold Weather Warning</event>
  <severity>Severe</severity><urgency>Expected</urgency><certainty>Likely</certainty><senderName>Hong Kong Observatory</senderName>
  <onset>2026-12-20T10:00:00Z</onset><expires>2026-12-22T10:00:00Z</expires>
  <area><areaDesc>Hong Kong SAR, China</areaDesc><circle>22.32,114.17 25</circle></area>
  <area><areaDesc>Southern Islands</areaDesc><polygon>22.1,113.9 22.3,114.0 22.2,114.2 22.1,113.9</polygon></area>
 </info>
</alert>`;
const now = Date.parse('2026-12-21T00:00:00Z');
afterEach(() => vi.unstubAllGlobals());

describe('CAP alert normalization', () => {
  it('parses namespaced Atom CAP, decodes HTML entities, maps severity and uses the first polygon point', () => {
    const events = parseCapAlerts(capFixture, 'MeteoAlarm', [46.23, 2.21], 'https://feeds.meteoalarm.org/test', now);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: 'MeteoAlarm-2.49.0.0.250.1.FR.TEST', title: 'Orange rain warning for Paris — Paris & Ile-de-France',
      provider: 'MeteoAlarm', category: 'weatherAlerts', type: 'Heavy rain', icon: 'weather',
      severity: 'high', lat: 48.8, lng: 2.2, area: 'Paris & Ile-de-France',
      levelText: 'Severe', urgency: 'Immediate', certainty: 'Likely',
      date: '2026-12-20T10:00:00Z', expires: '2026-12-22T10:00:00Z',
    });
  });
  it('selects English CAP info and preserves every georeferenced area', () => {
    const events = parseCapAlerts(capAlert, 'Hong Kong Observatory', [22.32, 114.17], 'https://alerts.weather.gov.hk/test', now);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ title: 'Cold Weather Warning — Hong Kong SAR, China', lat: 22.32, lng: 114.17, issuer: 'Hong Kong Observatory', urgency: 'Expected' });
    expect(events[1]).toMatchObject({ title: 'Cold Weather Warning — Southern Islands', lat: 22.1, lng: 113.9 });
    expect(events[0].id).not.toBe(events[1].id);
  });
  it('maps CAP severity including numeric HTML entities and urgency without overriding CAP severity', () => {
    const events = parseCapAlerts(capAlert.replace('<severity>Severe</severity>', '<severity>Moderate</severity><urgency>Immediate</urgency>'), 'Hong Kong Observatory', [22.32, 114.17], 'https://test', now);
    expect(events[0].severity).toBe('medium');
    expect(events[0].urgency).toBe('Immediate');
    const entities = parseCapAlerts(capFixture.replace('&amp;', '&#38; &#x2014;'), 'MeteoAlarm', [46.23, 2.21], 'https://test', now);
    expect(entities[0].area).toBe('Paris & — Ile-de-France');
  });
  it('uses a country centroid when both polygon and circle are absent', () => {
    const events = parseCapAlerts(capFixture.replace(/<cap:polygon>[\s\S]*?<\/cap:polygon>/, ''), 'MeteoAlarm', [46.23, 2.21], 'https://test', now);
    expect(events[0]).toMatchObject({ lat: 46.23, lng: 2.21 });
  });
  it('rejects expired alerts, cancellation messages and unsafe geometry', () => {
    expect(parseCapAlerts(capFixture, 'MeteoAlarm', [46.23, 2.21], 'https://test', now)).toHaveLength(1);
    const invalid = parseCapAlerts(capAlert.replace('22.32,114.17 25', '100,500 25'), 'Hong Kong Observatory', [22.32, 114.17], 'https://test', now);
    expect(invalid[0]).toMatchObject({ lat: 22.32, lng: 114.17 });
  });
  it('tolerates arbitrary numeric WMO-like feed items without pretending they are active alerts', () => {
    expect(parseCapAlerts('<rss><item><title>Old report</title></item></rss>', 'Bureau of Meteorology', [-25.27, 133.78], 'https://test')).toEqual([]);
  });
  it('extracts only HTTPS CAP detail links from an RSS index', () => {
    const links = capLinksFromRss('<rss><item><link>http://www.weathersa.co.za/cap.xml</link></item><item><link><![CDATA[https://alerts.weather.gov.hk/cap.xml]]></link></item></channel>');
    expect(links).toEqual(['https://www.weathersa.co.za/cap.xml', 'https://alerts.weather.gov.hk/cap.xml']);
  });
});

describe('global provider collection', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
  });

  afterEach(() => vi.useRealTimers());

  it('fetches providers in parallel, counts accepted alerts and isolates failed feeds', async () => {
    const mock = vi.fn((url: string, _init?: RequestInit) => Promise.resolve(url.includes('-ukraine')
      ? new Response('Unavailable', { status: 503 })
      : new Response(capFixture, { headers: { 'Content-Type': 'application/atom+xml' } })));
    vi.stubGlobal('fetch', mock);
    const { events, sources } = await collectGlobalAlerts();
    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThanOrEqual(WEATHER_EVENT_CAP);
    expect(sources).toHaveLength(42);
    expect(sources.find(source => source.label.includes('ukraine'))).toMatchObject({ count: 0, ok: false, error: 'CAP feed unavailable' });
    expect(sources.find(source => source.label.includes('france'))?.ok).toBe(true);
    expect(new Set(events.map(event => `${event.provider}:${event.id}`)).size).toBe(events.length);
    expect(mock.mock.calls.every(call => { const [url, init] = call as [string, RequestInit]; return typeof url === 'string' && Boolean(init.signal); })).toBe(true);
  });
  it('fetches RSS CAP detail documents and deduplicates the same identifier from each provider', async () => {
    const rss = '<rss><item><link>https://example.org/cap-1.xml</link></item><item><link>https://example.org/cap-2.xml</link></item></rss>';
    const duplicated = capAlert.replaceAll('HK-1', 'HK-DUPLICATE');
    const mock = vi.fn((url: string, _init?: RequestInit) => Promise.resolve(new Response(url.includes('rss') ? rss : duplicated)));
    vi.stubGlobal('fetch', mock);
    const { events, sources } = await collectGlobalAlerts();
    const hko = events.filter(event => event.provider === 'Hong Kong Observatory');
    expect(hko).toHaveLength(2);
    expect(sources.find(source => source.provider === 'Hong Kong Observatory')).toMatchObject({ count: 2, ok: true });
    expect(sources.find(source => source.provider === 'Bureau of Meteorology')?.ok).toBe(true);
  });
  it('never rejects when all global upstreams fail', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const { events, sources } = await collectGlobalAlerts();
    expect(events).toEqual([]);
    expect(sources.every(source => !source.ok && source.count === 0)).toBe(true);
  });
});
