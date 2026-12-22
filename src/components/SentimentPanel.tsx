'use client';

/**
 * VESPER — Social Sentiment panel.
 *
 * Reads the `sentiment_*` buckets the page loads from /api/sentiment and shows
 * the world's mood three ways: one gauge for the global score, a ranked list of
 * regions (where the map bubbles are) and a list of topics, then the strongest
 * posts in each direction so a reader can see what the score is made of.
 *
 * Presentational only: every number here was computed server-side by
 * lib/sentiment.ts, so the panel and the map can never disagree.
 */

import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';

export interface SentimentRegion {
  region: string;
  lat: number;
  lng: number;
  posts: number;
  score: number;
  label: 'negative' | 'neutral' | 'positive';
  momentum?: number;
  keywords?: string[];
  sample?: string;
}

export interface SentimentTopic {
  topic: string;
  posts: number;
  score: number;
  label: 'negative' | 'neutral' | 'positive';
  keywords?: string[];
}

export interface SentimentPost {
  id: string;
  text: string;
  author: string;
  source: string;
  instance?: string;
  url: string;
  created_at: string;
  region: string | null;
  lat: number | null;
  lng: number | null;
  score: number;
  label: 'negative' | 'neutral' | 'positive';
  engagement?: number;
}

export interface SentimentSummary {
  total: number;
  positive: number;
  neutral: number;
  negative: number;
  score: number;
  window_hours: number;
  fetched_at: string;
}

interface Props {
  summary: SentimentSummary | null;
  regions: SentimentRegion[];
  topics: SentimentTopic[];
  posts: SentimentPost[];
  onLocate?: (lat: number, lng: number, region: string) => void;
  onLayerOn?: () => void;
  layerOn?: boolean;
}

/** Sentiment in one colour, the same scale the map bubbles use:
 *  rose for negative, regolith grey for neutral, salt-green for positive. */
export function sentimentColor(score: number): string {
  if (score <= -0.35) return '#FF4F6D';
  if (score <= -0.1) return '#FF8A65';
  if (score < 0.1) return '#C9BFAF';
  if (score < 0.35) return '#8FD99A';
  return '#5FE0B0';
}

export function sentimentWord(score: number): string {
  if (score <= -0.35) return 'Hostile';
  if (score <= -0.1) return 'Negative';
  if (score < 0.1) return 'Mixed';
  if (score < 0.35) return 'Positive';
  return 'Euphoric';
}

function ago(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** A semicircular gauge, -1 … +1. */
function Gauge({ score }: { score: number }) {
  const v = Math.max(-1, Math.min(1, score));
  const r = 46;
  const len = Math.PI * r;
  const frac = (v + 1) / 2;
  const color = sentimentColor(v);
  return (
    <svg viewBox="0 0 120 68" className="w-32 h-[72px]" aria-hidden>
      <defs>
        <linearGradient id="vesper-sent-grad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#FF4F6D" />
          <stop offset="0.5" stopColor="#C9BFAF" />
          <stop offset="1" stopColor="#5FE0B0" />
        </linearGradient>
      </defs>
      <path d="M14 60 A46 46 0 0 1 106 60" fill="none" stroke="url(#vesper-sent-grad)" strokeOpacity="0.28" strokeWidth="8" strokeLinecap="round" />
      <path
        d="M14 60 A46 46 0 0 1 106 60"
        fill="none"
        stroke="url(#vesper-sent-grad)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${frac * len} ${len}`}
      />
      <circle cx={60 - Math.cos(frac * Math.PI) * r} cy={60 - Math.sin(frac * Math.PI) * r} r="5" fill={color} stroke="#0A0807" strokeWidth="2" />
    </svg>
  );
}

function Spark({ momentum }: { momentum?: number }) {
  if (typeof momentum !== 'number' || !Number.isFinite(momentum)) return null;
  const up = momentum >= 0.02, down = momentum <= -0.02;
  return (
    <span
      className="text-[9px] font-mono tabular-nums"
      title="Change against the previous 12 hours"
      style={{ color: up ? '#5FE0B0' : down ? '#FF4F6D' : 'var(--text-muted)' }}
    >
      {up ? '▲' : down ? '▼' : '•'} {Math.abs(momentum).toFixed(2)}
    </span>
  );
}

function SentimentPanel({ summary, regions, topics, posts, onLocate, onLayerOn, layerOn }: Props) {
  const { best, worst } = useMemo(() => {
    const withUrl = posts.filter(p => p && p.text);
    const sorted = [...withUrl].sort((a, b) => (b.engagement ?? 0) - (a.engagement ?? 0));
    return {
      best: [...withUrl].sort((a, b) => b.score - a.score).slice(0, 4),
      worst: sorted.length
        ? [...sorted].sort((a, b) => a.score - b.score).slice(0, 4)
        : [...withUrl].sort((a, b) => a.score - b.score).slice(0, 4),
    };
  }, [posts]);

  const ranked = useMemo(
    () => [...regions].filter(r => r.posts >= 3).sort((a, b) => b.posts - a.posts).slice(0, 12),
    [regions],
  );

  const total = summary?.total ?? posts.length;
  const score = summary?.score ?? null;
  const color = score == null ? 'var(--text-muted)' : sentimentColor(score);

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="rounded-2xl border border-white/10 bg-[var(--bg-panel)] backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 border-b border-white/[0.06]">
        <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
        <span className="text-[11px] font-mono tracking-[0.2em] text-white/80 uppercase flex-1">Social Sentiment</span>
        <span className="text-[9px] font-mono text-white/35">{(summary?.window_hours ?? 72)}H WINDOW</span>
      </div>

      <div className="max-h-[62vh] overflow-y-auto">
        {/* Global gauge */}
        <div className="flex items-center gap-3 px-4 py-3">
          <Gauge score={score ?? 0} />
          <div className="flex-1 min-w-0">
            <div className="text-2xl font-mono font-bold tabular-nums" style={{ color }}>
              {score == null ? '—' : `${score >= 0 ? '+' : ''}${score.toFixed(2)}`}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em]" style={{ color }}>{score == null ? 'Reading…' : sentimentWord(score)}</div>
            <div className="text-[10px] text-white/45 mt-1 tabular-nums">
              {summary ? total.toLocaleString() : '—'} posts · <span className="text-[#5FE0B0]">{summary?.positive ?? 0} pos</span> ·{' '}
              <span className="text-white/60">{summary?.neutral ?? 0} neu</span> · <span className="text-[#FF4F6D]">{summary?.negative ?? 0} neg</span>
            </div>
          </div>
        </div>

        {!layerOn && onLayerOn && (
          <div className="mx-4 mb-3 rounded-lg border border-[var(--cyan-primary)]/25 bg-[var(--cyan-primary)]/[0.06] px-3 py-2 text-[10px] text-white/60">
            The bubbles are hidden. <button onClick={onLayerOn} className="underline text-[var(--cyan-primary)]">Show sentiment on the map</button>
          </div>
        )}

        {total === 0 && (
          <p className="px-4 pb-4 text-[11px] text-white/45">{summary ? 'No public posts found in the window yet. Sentiment refreshes every five minutes while the layer is on.' : 'Reading public posts from 29 communities… the first read takes a few seconds.'}</p>
        )}

        {/* Regions */}
        {ranked.length > 0 && (
          <section className="px-4 pb-3">
            <h3 className="text-[9px] font-mono tracking-[0.2em] text-white/30 uppercase mb-1.5">By region</h3>
            <ul className="flex flex-col gap-0.5">
              {ranked.map(r => {
                const c = sentimentColor(r.score);
                return (
                  <li key={r.region}>
                    <button
                      onClick={() => onLocate?.(r.lat, r.lng, r.region)}
                      className="w-full flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-white/[0.05] text-left"
                      title={r.keywords?.length ? r.keywords.join(', ') : undefined}
                    >
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c }} />
                      <span className="text-[11px] text-white/75 flex-1 truncate">{r.region}</span>
                      <span className="text-[9px] text-white/35 font-mono tabular-nums">{r.posts}</span>
                      <Spark momentum={r.momentum} />
                      <span className="w-10 text-right text-[10px] font-mono tabular-nums" style={{ color: c }}>
                        {r.score >= 0 ? '+' : ''}{r.score.toFixed(2)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Topics */}
        {topics.length > 0 && (
          <section className="px-4 pb-3">
            <h3 className="text-[9px] font-mono tracking-[0.2em] text-white/30 uppercase mb-1.5">By topic</h3>
            <div className="flex flex-wrap gap-1.5">
              {topics.slice(0, 16).map(t => {
                const c = sentimentColor(t.score);
                return (
                  <span
                    key={t.topic}
                    className="px-2 py-0.5 rounded-full border text-[10px] font-mono"
                    style={{ borderColor: `${c}55`, color: c, background: `${c}12` }}
                    title={`${t.posts} posts · ${sentimentWord(t.score)}`}
                  >
                    #{t.topic} <span className="opacity-60">{t.score >= 0 ? '+' : ''}{t.score.toFixed(2)}</span>
                  </span>
                );
              })}
            </div>
          </section>
        )}

        {/* Posts */}
        {[
          { heading: 'Most positive', items: best },
          { heading: 'Most negative', items: worst },
        ].map(block => block.items.length ? (
          <section key={block.heading} className="px-4 pb-3">
            <h3 className="text-[9px] font-mono tracking-[0.2em] text-white/30 uppercase mb-1.5">{block.heading}</h3>
            <ul className="flex flex-col gap-1.5">
              {block.items.map(p => {
                const c = sentimentColor(p.score);
                return (
                  <li key={p.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                    <div className="flex items-center gap-1.5 text-[9px] font-mono text-white/35 mb-0.5">
                      <span className="px-1 rounded" style={{ color: c, background: `${c}18` }}>{p.score >= 0 ? '+' : ''}{p.score.toFixed(2)}</span>
                      <span className="truncate">@{p.author}</span>
                      <span>· {p.instance || p.source}</span>
                      <span className="ml-auto">{ago(p.created_at)}</span>
                    </div>
                    <p className="text-[11px] text-white/75 leading-snug line-clamp-3">{p.text}</p>
                    {p.url && (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-[9px] font-mono text-[var(--cyan-primary)]/70 hover:underline">Open post ↗</a>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null)}
      </div>
      <div className="px-4 py-2 border-t border-white/[0.06] text-[9px] font-mono text-white/25">
        Public posts · Mastodon &amp; Bluesky · lexicon + engagement scoring
      </div>
    </motion.div>
  );
}

export default memo(SentimentPanel);
