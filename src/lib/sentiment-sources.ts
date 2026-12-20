/**
 * Geographically anchored public Mastodon communities, checked on 2026-12-21.
 *
 * These coordinates describe the community's geographic anchor, NOT the GPS
 * location of individual authors. Many large servers are international even
 * when their operator is in Germany, the UK, or Finland. Authentication-gated
 * instances and DNS failures were deliberately omitted rather than queried
 * fruitlessly every cache window. A temporary outage is skipped at runtime.
 *
 * Recheck `https://HOST/api/v1/timelines/tag/news?limit=40&local=true` before
 * adding a replacement: a running web frontend is not proof of an open timeline.
 */
export interface MastodonSource {
  host: string;
  region: string;
  lat: number;
  lng: number;
}

export const MASTODON_SOURCES = [
  { host: 'mastodon.africa', region: 'Africa · South Africa', lat: -33.9258, lng: 18.4232 },
  { host: 'social.citad.org.ng', region: 'Africa · Nigeria', lat: 6.5244, lng: 3.3792 },
  { host: 'mastodon.mg', region: 'Africa · Madagascar', lat: -18.8792, lng: 47.5079 },
  { host: 'africa.megalopolis.social', region: 'Africa · South Africa', lat: -26.139, lng: 28.21 },
  { host: 'mastodon.re', region: 'Africa · Réunion', lat: -20.92, lng: 55.33 },
  { host: 'kiloduck.com', region: 'Africa · South Africa', lat: -25.86, lng: 28.19 },
  { host: 'truthsocial.co.in', region: 'South Asia · India', lat: 12.9716, lng: 77.5946 },
  { host: 'ro-mastodon.puyo.jp', region: 'East Asia · Japan', lat: 35.6762, lng: 139.6503 },
  { host: 'tablegame.mstdn.cloud', region: 'East Asia · Japan', lat: 34.6937, lng: 135.5023 },
  { host: 'eigadon.net', region: 'East Asia · Japan', lat: 35.6762, lng: 139.6503 },
  { host: 'pawoo.net', region: 'East Asia · Japan', lat: 35.6762, lng: 139.6503 },
  { host: 'mastodon.sg', region: 'Southeast Asia · Singapore', lat: 1.3521, lng: 103.8198 },
  { host: 'mstdn.in.th', region: 'Southeast Asia · Thailand', lat: 13.7563, lng: 100.5018 },
  { host: 'mastodon.mx', region: 'Latin America · Mexico', lat: 19.4326, lng: -99.1332 },
  { host: 'medialibre.social', region: 'Latin America · Regional', lat: 14.6349, lng: -90.5069 },
  { host: 'toot.kiwi', region: 'Oceania · New Zealand', lat: -41.2866, lng: 174.7756 },
  { host: 'norden.social', region: 'Europe · Germany (regional community)', lat: 53.5511, lng: 9.9937 },
  { host: 'mamot.fr', region: 'Europe · France', lat: 48.8566, lng: 2.3522 },
  { host: 'mastodon.social', region: 'Europe · Germany (international)', lat: 52.52, lng: 13.405 },
  { host: 'fosstodon.org', region: 'Europe · France (international)', lat: 48.8566, lng: 2.3522 },
  { host: 'mastodon.online', region: 'Europe · Germany (international)', lat: 52.52, lng: 13.405 },
  { host: 'mastodon.world', region: 'Europe · Finland (international)', lat: 60.1699, lng: 24.9384 },
  { host: 'chaos.social', region: 'Europe · Germany', lat: 52.52, lng: 13.405 },
  { host: 'functional.cafe', region: 'Europe · France', lat: 48.8566, lng: 2.3522 },
  { host: 'mastodon.gamedev.place', region: 'Europe · France (international)', lat: 48.8566, lng: 2.3522 },
  { host: 'wetdry.world', region: 'Europe · United Kingdom (international)', lat: 51.5074, lng: -0.1278 },
  { host: 'mas.to', region: 'Europe · United Kingdom (international)', lat: 51.5074, lng: -0.1278 },
  { host: 'techhub.social', region: 'North America · United States', lat: 37.7749, lng: -122.4194 },
  { host: 'indiehackers.social', region: 'North America · United States', lat: 37.7749, lng: -122.4194 },
] as const satisfies readonly MastodonSource[];

/** Three tags per community, rotated hourly: 29 × 3 = 87 bounded requests. */
export const SENTIMENT_TAGS = [
  'news', 'protest', 'climate', 'economy', 'earthquake', 'health',
  'corruption', 'jobs', 'war', 'immigration',
] as const;

/** A small city/country gazetteer for optional Bluesky geotagging is intentionally
 * omitted: most Bluesky profiles have no location and a keyword match is not GPS.
 * Bluesky posts therefore remain unlocated and contribute only to global topics.
 */
export const BLUESKY_TOPICS = ['news', 'protest', 'climate'] as const;
