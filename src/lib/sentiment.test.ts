import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aggregateSentiment, engagementWeight, extractTopics, scoreSentiment, stripHtmlDecode } from './sentiment';
import { MASTODON_SOURCES } from './sentiment-sources';
import {
  __clearSentimentCacheForTests, GET, parseBlueskyPosts, parseMastodonPosts,
} from '@/app/api/sentiment/route';

beforeEach(() => __clearSentimentCacheForTests());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('lexicon sentiment', () => {
  it('scores positive and negative English words with bounded density', () => {
    const good = scoreSentiment('good');
    expect(good.score).toBeGreaterThan(0);
    expect(good.score).toBeLessThanOrEqual(1);
    expect(good.label).toBe('positive');
    expect(good.matches).toContainEqual({ word: 'good', val: 3 });
    const bad = scoreSentiment('bad');
    expect(bad.score).toBeLessThan(0);
    expect(bad.label).toBe('negative');
    expect(bad.comparative).toBe(-3);
  });

  it('covers news words, phrases and duplicate phrase components', () => {
    for (const word of ['attack', 'corruption', 'flood', 'rescue', 'celebrate', 'relief', 'deal', 'growth', 'ceasefire']) {
      expect(scoreSentiment(word).score).not.toBe(0);
    }
    const result = scoreSentiment('food prices');
    expect(result.matches).toEqual([{ word: 'food prices', val: -2 }]);
    expect(result.score).toBeLessThan(0);
  });

  it('returns neutral zero for empty, punctuation-only and unknown text', () => {
    for (const text of ['', '   \n\t', ';?!', 'zzqqxy']) {
      expect(scoreSentiment(text)).toMatchObject({ score: 0, comparative: 0, label: 'neutral', matches: [] });
    }
  });

  it('handles short-range negation without crossing sentence boundaries', () => {
    const negated = scoreSentiment('not good');
    expect(negated.score).toBeLessThan(0);
    expect(negated.label).toBe('negative');
    expect(negated.matches).toContainEqual({ word: 'good', val: -3 });
    expect(scoreSentiment('isn’t good').score).toBeLessThan(0);
    expect(scoreSentiment('never good').score).toBeLessThan(0);
    expect(scoreSentiment('not. good').score).toBeGreaterThan(0);
    expect(scoreSentiment('no. relief').score).toBeGreaterThan(0);
  });

  it('intensifies nearby positive and negative words', () => {
    expect(scoreSentiment('not very duty').matches[0].val).toBeLessThan(scoreSentiment('not duty').matches[0].val);
    expect(scoreSentiment('extremely bad').matches[0].val).toBeLessThan(scoreSentiment('bad').matches[0].val);
    expect(scoreSentiment('not very good').matches[0].val).toBeLessThan(scoreSentiment('not good').matches[0].val);
  });

  it('scores common emoji, including variation-selector forms', () => {
    expect(scoreSentiment('😀 ❤️ 👍 🔥 🙏').score).toBeGreaterThan(0);
    expect(scoreSentiment('😢 😡 👎 😱 💔').score).toBeLessThan(0);
    expect(scoreSentiment('😡 💔').score).toBeLessThan(0);
    expect(scoreSentiment('❤️').score).toBeGreaterThan(0);
    expect(scoreSentiment('👎').score).toBeLessThan(0);
  });

  it('only modestly boosts emotional all-caps, not acronyms', () => {
    const duty = scoreSentiment('duty work').score;
    const loud = scoreSentiment('DUTY work').score;
    expect(loud).toBeGreaterThan(duty);
    expect(loud - duty).toBeLessThan(1);
    expect(scoreSentiment('good rescue').score).toBe(1);
    expect(scoreSentiment('AI GDP NASA').matches).toEqual([]);
  });

  it('decodes HTML entities and Unicode numerics while stripping markup', () => {
    expect(stripHtmlDecode('<p>A &amp; B</p><br><b>good</b> &quot;news&quot; &#33; &#x1F60A;'))
      .toBe('A & B\ngood "news" ! 😊');
    expect(stripHtmlDecode('<script>ignored</script>safe &lt;3')).toBe('ignoredsafe <3');
  });

  it('keeps the optional engagement-weight hook available without inventing counts', () => {
    expect(scoreSentiment('good', { weights: { reblogs: 1, favourites: 2, replies: 3 } }))
      .toEqual(scoreSentiment('good'));
  });
});

describe('engagement weighting and aggregation', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  const regionA = { region: 'Test region A', lat: 12.5, lng: -80 };
  const regionB = { region: 'Test region B', lat: -20, lng: 30 };
  const positive = scoreSentiment('good').score;
  const negative = scoreSentiment('bad').score;

  it('uses log-scaled engagement and honours explicit post weight', () => {
    expect(engagementWeight({})).toBe(1);
    expect(engagementWeight({ favourites_count: 9, reblogs_count: 9 }))
      .toBe(Math.log1p(18));
    expect(engagementWeight({ weight: 0.25 })).toBe(0.25);
    expect(engagementWeight({ favourites_count: -10, reblogs_count: NaN })).toBe(1);
  });

  it('aggregates weighted averages, counts, coordinates and keywords per region', () => {
    const result = aggregateSentiment([
      { ...regionA, text: 'river rescue', created_at: minutesAgo(60), score: positive, weight: 2 },
      { ...regionA, text: 'river rescue flood', created_at: minutesAgo(13 * 60), score: negative, weight: 1 },
      { ...regionB, text: 'bad news', created_at: minutesAgo(180), score: negative },
      { ...regionA, lat: null, text: 'excluded map point', created_at: minutesAgo(10) },
      { ...regionA, text: 'invalid date', created_at: 'not-a-date' },
    ]);
    expect(result.regions).toHaveLength(2);
    const a = result.regions.find(row => row.region === regionA.region);
    expect(a).toMatchObject({ ...regionA, posts: 2 });
    expect(a?.momentum).toBeGreaterThan(0);
    expect(a?.avg).toBeCloseTo((positive * 2 + negative) / 3);
    expect(a?.topKeywords).toContain('river');
    expect(a?.topKeywords).toContain('rescue');
  });

  it('computes positive and negative momentum from adjacent twelve-hour buckets', () => {
    const rows = [
      { ...regionA, text: 'good', created_at: minutesAgo(30), score: positive },
      { ...regionA, text: 'bad', created_at: minutesAgo(13 * 60), score: negative },
    ];
    expect(aggregateSentiment(rows).regions[0].momentum).toBeGreaterThan(0);
    expect(aggregateSentiment(rows.map(row => ({ ...row, score: -row.score }))).regions[0].momentum).toBeLessThan(0);
  });

  it('groups global and geotagged posts independently by topics and tags', () => {
    const result = aggregateSentiment([
      { ...regionA, text: '#Flood river rescue', tags: ['flood'], created_at: minutesAgo(60) },
      { region: null, text: 'climate change', created_at: minutesAgo(90), topics: ['climate'] },
    ]);
    expect(result.regions).toHaveLength(1);
    expect(result.topics.find(row => row.topic === 'flood')?.posts).toBe(1);
    expect(result.topics.find(row => row.topic === 'climate')?.posts).toBe(2);
    expect(extractTopics('war and refugees need humanitarian aid')).toEqual(['immigration', 'war']);
  });

  it('returns empty groups for no valid posts', () => {
    expect(aggregateSentiment([])).toEqual({ regions: [], topics: [] });
  });
});

function mastodonStatus(now = Date.now()) {
  return {
    id: '1', uri: 'https://example.test/users/alice/statuses/1', url: 'https://example.test/@alice/1',
    content: '<p>A <b>good</b> rescue &amp; relief &quot;news&quot; 😀</p>',
    account: { display_name: '<b>Alice</b>', username: 'alice' },
    created_at: new Date(now - 3_600_000).toISOString(), language: 'en', tags: [{ name: 'news' }],
    reblogs_count: 2, favourites_count: 7, replies_count: 3,
  };
}

function blueskyPayload(now = Date.now()) {
  return { posts: [{
    uri: 'at://did:plc:test/app.bsky.feed.post/1',
    author: { handle: 'alice.test', displayName: 'Alice' },
    record: { text: 'A bad climate news report', createdAt: new Date(now - 1_800_000).toISOString() },
    likeCount: 3, repostCount: 1, replyCount: 2,
  }] };
}

function mockPublicApis(status: Record<string, unknown> = mastodonStatus(), bluesky = blueskyPayload()) {
  const fetchMock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url = String(input);
    return new Response(JSON.stringify(url.includes('public.api.bsky.app') ? bluesky : [status]), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('public source parsing', () => {
  it('parses recent Mastodon posts, strips HTML, scores emoji and deduplicates', () => {
    const source = { host: 'mastodon.test', region: 'Test · Region', lat: 1, lng: 2 };
    const status = mastodonStatus();
    const parsed = parseMastodonPosts([status, { ...status }, {
      ...status, uri: 'https://example.test/2', url: 'https://example.test/@alice/2', reblog: {},
    }, { ...status, uri: 'https://example.test/3', url: 'https://example.test/@alice/3', created_at: '2020-01-01T00:00:00Z' }], source, ['news']);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].post.text).toBe('A good rescue & relief "news" 😀');
    expect(parsed[0].post.text.length).toBeLessThanOrEqual(280);
    expect(parsed[0].post.author).toBe('Alice');
    expect(parsed[0].post.score).toBeGreaterThan(0);
    expect(parsed[0].post.engagement).toBe(12);
    expect(parsed[0].tags).toEqual(['news']);
  });

  it('leaves Bluesky posts unlocated and parses the public post-view shape', () => {
    const parsed = parseBlueskyPosts(blueskyPayload(), 'news');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].post).toMatchObject({
      source: 'Bluesky', region: null, lat: null, lng: null, engagement: 6,
      url: 'https://bsky.app/profile/alice.test/post/1',
    });
  });
});

describe('GET /api/sentiment', () => {
  it('returns the expected response shape from mocked Mastodon-shaped JSON', async () => {
    const fetchMock = mockPublicApis();
    const response = await GET(new Request('http://x/api/sentiment'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.regions.length).toBeGreaterThan(0);
    expect(data.regions[0]).toEqual(expect.objectContaining({
      region: expect.any(String), lat: expect.any(Number), lng: expect.any(Number),
      posts: 1, score: expect.any(Number), label: expect.any(String),
      momentum: expect.any(Number), keywords: expect.any(Array), sample: expect.any(String),
    }));
    expect(data.topics.find((topic: { topic: string }) => topic.topic === 'news')).toBeTruthy();
    expect(data.posts).toHaveLength(2);
    expect(data.posts[0]).toEqual(expect.objectContaining({
      id: expect.any(String), author: expect.any(String), source: expect.any(String),
      instance: expect.any(String), url: expect.any(String), created_at: expect.any(String),
      score: expect.any(Number), engagement: expect.any(Number),
    }));
    expect(data.summary).toMatchObject({ total: 2, positive: 1, neutral: 0, negative: 1, window_hours: 72 });
    expect(new Date(data.summary.fetched_at).getTime()).toBeGreaterThan(0);
    expect(data.sources.reduce((sum: number, source: { count: number }) => sum + source.count, 0)).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(MASTODON_SOURCES.length * 3 + 3);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(100);
    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get('User-Agent')).toContain('VESPER');
    expect(fetchMock.mock.calls[0][1]?.signal).toBeDefined();
  });

  it('shares concurrent upstream ingestion and serves the five-minute cache', async () => {
    const fetchMock = mockPublicApis();
    const [first, second] = await Promise.all([
      GET(new Request('http://x/api/sentiment')), GET(new Request('http://x/api/sentiment')),
    ]);
    expect(await first.json()).toEqual(await second.json());
    const calls = fetchMock.mock.calls.length;
    const cached = await GET(new Request('http://x/api/sentiment'));
    expect(cached.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it('skips Bluesky failures without failing the Mastodon response', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      if (String(input).includes('public.api.bsky.app')) throw new Error('403 bot protection');
      return Response.json([mastodonStatus()]);
    });
    vi.stubGlobal('fetch', fetchMock);
    const response = await GET(new Request('http://x/api/sentiment'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.posts.every((post: { source: string }) => post.source === 'Mastodon')).toBe(true);
    expect(data.sources.find((source: { name: string }) => source.name === 'Bluesky').error).toContain('403');
  });
});
