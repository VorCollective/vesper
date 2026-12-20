import {
  aggregateSentiment, engagementWeight, extractTopics, scoreSentiment, stripHtmlDecode,
  type SentimentLabel, type SentimentPostInput,
} from '@/lib/sentiment';
import {
  BLUESKY_TOPICS, MASTODON_SOURCES, SENTIMENT_TAGS, type MastodonSource,
} from '@/lib/sentiment-sources';

// Live ingestion: never freeze this endpoint's response at build time.
export const dynamic = 'force-dynamic';
export const revalidate = 0;
// 87 requests / 8 workers can take ~87 seconds if every request times out.
export const maxDuration = 95;

const CACHE_TTL_MS = 5 * 60_000;
const WINDOW_HOURS = 72;
const POST_CAP = 500;
const UPSTREAM_TIMEOUT_MS = 8_000;
const BLUESKY_TIMEOUT_MS = 6_000;
const MAX_BODY_BYTES = 2_000_000;

export interface SentimentApiPost {
  id: string;
  text: string;
  author: string;
  source: 'Mastodon' | 'Bluesky';
  instance: string;
  url: string;
  created_at: string;
  region: string | null;
  lat: number | null;
  lng: number | null;
  score: number;
  label: SentimentLabel;
  engagement: number;
}

export interface SentimentResponse {
  regions: {
    region: string; lat: number; lng: number; posts: number; score: number;
    label: SentimentLabel; momentum: number; keywords: string[]; sample: string;
  }[];
  topics: { topic: string; posts: number; score: number; label: SentimentLabel; keywords: string[] }[];
  posts: SentimentApiPost[];
  summary: {
    total: number; positive: number; neutral: number; negative: number;
    score: number; window_hours: number; fetched_at: string;
  };
  sources: { name: string; count: number; error?: string }[];
}

interface InternalPost {
  post: SentimentApiPost;
  favourites_count: number;
  reblogs_count: number;
  replies_count: number;
  tags: string[];
}

interface RecordValue { [key: string]: unknown }
const isRecord = (value: unknown): value is RecordValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const textValue = (value: unknown): string => typeof value === 'string' ? value : '';
const safeCount = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(value, 1_000_000_000)) : 0;

function cleanText(text: string, max: number): string {
  return Array.from(stripHtmlDecode(text).replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}

function publicUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

function recentTime(value: string, now: number): boolean {
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time >= now - WINDOW_HOURS * 3_600_000 && time <= now + 60_000;
}

/** Keep the public response flat; engagement counts stay internal for weighting.
 * Reblogs are skipped because their original author's region is not the source.
 */
export function parseMastodonPosts(
  statuses: unknown[], source: Pick<MastodonSource, 'host' | 'region' | 'lat' | 'lng'>,
  queryTags: readonly string[], now = Date.now(),
): InternalPost[] {
  const posts: InternalPost[] = [];
  const seen = new Set<string>();
  for (const value of statuses.slice(0, 40)) {
    if (!isRecord(value) || value.reblog || !isRecord(value.account)) continue;
    const text = cleanText(textValue(value.content), 280);
    const url = publicUrl(textValue(value.url)) ?? publicUrl(textValue(value.uri));
    const created_at = textValue(value.created_at);
    if (!text || !url || !recentTime(created_at, now)) continue;
    const key = textValue(value.uri) || url;
    if (seen.has(key)) continue;
    seen.add(key);
    const username = textValue(value.account.username).replace(/^@/, '');
    if (!username) continue;
    const display = cleanText(textValue(value.account.display_name), 100);
    const author = display || (username.includes('@') ? username : `${username}@${source.host}`);
    const id = textValue(value.uri) || textValue(value.id) || `${source.host}:${posts.length}:${created_at}`;
    const tags = new Set(queryTags.map(tag => tag.toLowerCase()));
    if (Array.isArray(value.tags)) {
      for (const tag of value.tags) {
        if (!isRecord(tag)) continue;
        const name = textValue(tag.name).toLowerCase();
        if (/^[\p{L}\p{N}_-]{2,40}$/u.test(name)) tags.add(name);
      }
    }
    for (const match of text.matchAll(/#([\p{L}\p{N}_-]{2,40})/gu)) tags.add(match[1].toLowerCase());
    const result = scoreSentiment(text);
    posts.push({
      post: {
        id, text, author, source: 'Mastodon', instance: source.host, url, created_at,
        region: source.region, lat: source.lat, lng: source.lng,
        score: result.score, label: result.label,
        engagement: safeCount(value.reblogs_count) + safeCount(value.favourites_count) + safeCount(value.replies_count),
      },
      favourites_count: safeCount(value.favourites_count),
      reblogs_count: safeCount(value.reblogs_count),
      replies_count: safeCount(value.replies_count),
      tags: [...tags].slice(0, 12),
    });
  }
  return posts;
}

/** No geotagging by city mentions: the optional Bluesky gazetteer is omitted.
 * The public API is still attempted once per topic; a 403 or timeout is skipped.
 */
export function parseBlueskyPosts(payload: unknown, topic: string, now = Date.now()): InternalPost[] {
  if (!isRecord(payload) || !Array.isArray(payload.posts)) return [];
  const posts: InternalPost[] = [];
  const seen = new Set<string>();
  for (const value of payload.posts.slice(0, 25)) {
    if (!isRecord(value) || !isRecord(value.record) || !isRecord(value.author)) continue;
    const text = cleanText(textValue(value.record.text), 280);
    const created_at = textValue(value.record.createdAt);
    const uri = textValue(value.uri);
    if (!text || !recentTime(created_at, now) || !uri.startsWith('at://') || seen.has(uri)) continue;
    seen.add(uri);
    const handle = textValue(value.author.handle);
    if (!handle) continue;
    const rkey = uri.split('/').pop();
    if (!rkey) continue;
    const url = publicUrl(`https://bsky.app/profile/${encodeURIComponent(handle)}/post/${encodeURIComponent(rkey)}`);
    if (!url) continue;
    const tags = new Set([topic]);
    for (const match of text.matchAll(/#([\p{L}\p{N}_-]{2,40})/gu)) tags.add(match[1].toLowerCase());
    const result = scoreSentiment(text);
    posts.push({
      post: {
        id: uri, text, author: cleanText(textValue(value.author.displayName), 100) || handle,
        source: 'Bluesky', instance: 'bsky.app', url, created_at,
        region: null, lat: null, lng: null, score: result.score, label: result.label,
        engagement: safeCount(value.repostCount) + safeCount(value.likeCount) + safeCount(value.replyCount),
      },
      favourites_count: safeCount(value.likeCount), reblogs_count: safeCount(value.repostCount),
      replies_count: safeCount(value.replyCount), tags: [...tags].slice(0, 12),
    });
  }
  return posts;
}

async function requestJson(url: string, timeout: number): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'OSIRIS-Social-Sentiment/1.0 (public social research dashboard; read-only)',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    // Cancel unread failure bodies to release the connection immediately.
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`HTTP ${response.status}`);
  }
  const body = await response.text();
  if (body.length > MAX_BODY_BYTES) throw new Error('Response too large');
  try { return JSON.parse(body); } catch { throw new Error('Invalid JSON'); }
}

/** A worker pool bounds sockets as well as requests: never Promise.all 87 URLs.
 * Tag rotation adds economy/health/war without multiplying the request budget.
 */
async function workerPool<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  }));
}

async function fetchSentiment(now = Date.now()): Promise<SentimentResponse> {
  const records = new Map<string, InternalPost>();
  const sourceStatuses: SentimentResponse['sources'] = [];
  const tagsFor = (sourceIndex: number) => {
    const start = (Math.floor(now / 3_600_000) + sourceIndex) % SENTIMENT_TAGS.length;
    return [0, 1, 2].map(offset => SENTIMENT_TAGS[(start + offset) % SENTIMENT_TAGS.length]);
  };
  await workerPool(MASTODON_SOURCES, async (source, ) => {
    const index = MASTODON_SOURCES.findIndex(item => item.host === source.host);
    const errors: string[] = [];
    for (const tag of tagsFor(index)) {
      try {
        const payload = await requestJson(`https://${source.host}/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=40&local=true`, UPSTREAM_TIMEOUT_MS);
        if (!Array.isArray(payload)) throw new Error('Invalid timeline');
        for (const post of parseMastodonPosts(payload, source, [tag], now)) {
          if (!records.has(post.post.id)) records.set(post.post.id, post);
        }
      } catch (error) {
        errors.push(`${tag}: ${error instanceof Error ? error.message : 'Unavailable'}`);
      }
    }
    sourceStatuses.push({ name: source.host, count: 0, ...(errors.length ? { error: errors.join('; ').slice(0, 300) } : {}) });
  });
  const blueskyErrors: string[] = [];
  await workerPool(BLUESKY_TOPICS, async topic => {
    try {
      const payload = await requestJson(`https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(topic)}&limit=25&sort=latest`, BLUESKY_TIMEOUT_MS);
      for (const post of parseBlueskyPosts(payload, topic, now)) {
        if (!records.has(post.post.id)) records.set(post.post.id, post);
      }
    } catch (error) {
      blueskyErrors.push(error instanceof Error ? error.message : 'Unavailable');
    }
  });
  sourceStatuses.push({ name: 'Bluesky', count: 0, ...(blueskyErrors.length ? { error: [...new Set(blueskyErrors)].join('; ').slice(0, 300) } : {}) });

  // Deduplicate before capping. A stable newest-first snapshot keeps summaries,
  // topics, and map totals consistent rather than counting discarded posts.
  const selected = [...records.values()].sort((a, b) => b.post.created_at.localeCompare(a.post.created_at)).slice(0, POST_CAP);
  const aggregationInputs: SentimentPostInput[] = selected.map(row => ({
    ...row.post, reblogs_count: row.reblogs_count, favourites_count: row.favourites_count,
    tags: row.tags, topics: extractTopics(row.post.text),
  }));
  const aggregate = aggregateSentiment(aggregationInputs);
  const counts = { positive: 0, neutral: 0, negative: 0 };
  let weightedSum = 0;
  let weight = 0;
  const selectedCounts = new Map<string, number>();
  for (const row of selected) {
    counts[row.post.label]++;
    const w = engagementWeight(row);
    weightedSum += row.post.score * w;
    weight += w;
    const name = row.post.source === 'Bluesky' ? 'Bluesky' : row.post.instance;
    selectedCounts.set(name, (selectedCounts.get(name) ?? 0) + 1);
  }
  for (const source of sourceStatuses) source.count = selectedCounts.get(source.name) ?? 0;
  sourceStatuses.sort((a, b) => a.name.localeCompare(b.name));
  return {
    regions: aggregate.regions.map(region => ({
      region: region.region, lat: region.lat, lng: region.lng, posts: region.posts,
      score: region.avg, label: region.label, momentum: Math.max(-1, Math.min(1, region.momentum)),
      keywords: region.topKeywords,
      sample: selected.find(row => row.post.region === region.region)?.post.text ?? '',
    })),
    topics: aggregate.topics.slice(0, 100).map(topic => ({
      topic: topic.topic, posts: topic.posts, score: topic.avg, label: topic.label, keywords: topic.topKeywords,
    })),
    posts: selected.map(row => row.post),
    summary: {
      total: selected.length, ...counts, score: weight ? weightedSum / weight : 0,
      window_hours: WINDOW_HOURS, fetched_at: new Date(now).toISOString(),
    },
    sources: sourceStatuses,
  };
}

// One module-level cache and one in-flight promise: concurrent dashboard requests
// share the same bounded upstream snapshot. No persistent storage or auth tokens.
let cache: { expires: number; value: Promise<SentimentResponse> } | undefined;

/** Public for a live route smoke test; deliberately not exported as HTTP metadata. */
export async function getSentiment(): Promise<SentimentResponse> {
  const now = Date.now();
  if (cache && cache.expires > now) return cache.value;
  const value = fetchSentiment(now);
  cache = { expires: now + CACHE_TTL_MS, value };
  value.catch(() => { if (cache?.value === value) cache = undefined; });
  return value;
}

/** Reset only the module cache between deterministic mocked tests. */
export function __clearSentimentCacheForTests(): void {
  cache = undefined;
}

export async function GET(_request: Request): Promise<Response> {
  try {
    return Response.json(await getSentiment(), { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=240' } });
  } catch {
    // Ingestion skips individual failures. This final boundary handles unexpected
    // internal errors without exposing stack traces or upstream payloads.
    return Response.json({ error: 'Sentiment ingestion unavailable' }, { status: 503 });
  }
}
