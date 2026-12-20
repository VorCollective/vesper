'use client';

import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Bookmark,
  CircleDot,
  Clock3,
  Crosshair,
  Database,
  FileText,
  Filter,
  Layers3,
  Menu,
  MoreHorizontal,
  Radar,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Wifi,
  X,
} from 'lucide-react';

export type AnalystTone = 'ice' | 'amber' | 'green' | 'red' | 'muted';
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'unassessed';
export type Freshness = 'current' | 'delayed' | 'stale' | 'unknown';

export interface SourceItem {
  id: string;
  name: string;
  kind?: string;
  count?: number;
  active?: boolean;
  health?: AnalystTone;
  note?: string;
}

export interface WatchlistItem {
  id: string;
  label: string;
  detail?: string;
  active?: boolean;
  tone?: AnalystTone;
}

export interface TimelineEvent {
  id: string;
  time: string;
  title: string;
  detail?: string;
  source?: string;
  tone?: AnalystTone;
  confidence?: ConfidenceLevel;
}

export interface IntelligenceDetail {
  eyebrow?: string;
  title: string;
  summary?: string;
  source?: string;
  observedAt?: string;
  confidence?: ConfidenceLevel;
  freshness?: Freshness;
  fields?: Array<{ label: string; value: string }>;
  tags?: string[];
}

export interface AnalystConsoleShellProps {
  children?: ReactNode;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  sources?: SourceItem[];
  watchlist?: WatchlistItem[];
  timeline?: TimelineEvent[];
  detail?: IntelligenceDetail | null;
  selectedSourceId?: string;
  selectedWatchlistId?: string;
  onSourceSelect?: (source: SourceItem) => void;
  onWatchlistSelect?: (item: WatchlistItem) => void;
  onRefresh?: () => void;
  className?: string;
}

const toneClass = (tone?: AnalystTone) => tone ? ` analyst-tone-${tone}` : '';

export function ConfidenceBadge({ level = 'unassessed' }: { level?: ConfidenceLevel }) {
  const labels: Record<ConfidenceLevel, string> = {
    high: 'High confidence',
    medium: 'Medium confidence',
    low: 'Low confidence',
    unassessed: 'Unassessed',
  };
  return <span className={`analyst-badge analyst-confidence-${level}`}><ShieldCheck size={12} aria-hidden="true" />{labels[level]}</span>;
}

export function StaleDataBadge({ freshness = 'unknown' }: { freshness?: Freshness }) {
  const labels: Record<Freshness, string> = {
    current: 'Current',
    delayed: 'Delayed',
    stale: 'Stale data',
    unknown: 'Freshness unknown',
  };
  return <span className={`analyst-badge analyst-freshness-${freshness}`}><Clock3 size={12} aria-hidden="true" />{labels[freshness]}</span>;
}

export function SourceHealthChip({ health = 'muted', label }: { health?: AnalystTone; label?: string }) {
  return <span className={`analyst-health-chip${toneClass(health)}`}><i aria-hidden="true" />{label ?? (health === 'green' ? 'Healthy' : health === 'amber' ? 'Degraded' : health === 'red' ? 'Unavailable' : 'Status unknown')}</span>;
}

export function SourceWatchlistRail({
  sources = [], watchlist = [], selectedSourceId, selectedWatchlistId, onSourceSelect, onWatchlistSelect,
}: Pick<AnalystConsoleShellProps, 'sources' | 'watchlist' | 'selectedSourceId' | 'selectedWatchlistId' | 'onSourceSelect' | 'onWatchlistSelect'>) {
  const [query, setQuery] = useState('');
  const sourceId = useId();
  const filteredSources = sources.filter((source) => source.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <aside className="analyst-rail" aria-label="Sources and watchlists">
      <div className="analyst-rail-head">
        <div><span className="analyst-kicker">Collection</span><h2>Sources</h2></div>
        <button className="analyst-icon-button" type="button" aria-label="Filter sources"><Filter size={15} /></button>
      </div>
      <label className="analyst-search" htmlFor={sourceId}><Search size={14} aria-hidden="true" /><span className="sr-only">Filter sources</span><input id={sourceId} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter sources" /></label>
      <div className="analyst-rail-section">
        <div className="analyst-section-label"><span>Feeds</span><span>{sources.length || '—'}</span></div>
        <div className="analyst-source-list">
          {filteredSources.length ? filteredSources.map((source) => <button key={source.id} type="button" className={`analyst-source-row${selectedSourceId === source.id || source.active ? ' is-selected' : ''}`} onClick={() => onSourceSelect?.(source)}><Database size={15} aria-hidden="true" /><span className="analyst-row-copy"><b>{source.name}</b><small>{source.kind ?? 'Public source'}{source.note ? ` · ${source.note}` : ''}</small></span>{typeof source.count === 'number' && <span className="analyst-row-count">{source.count}</span>}<SourceHealthChip health={source.health} label="" /></button>) : <p className="analyst-empty">No sources supplied.</p>}
        </div>
      </div>
      <div className="analyst-rail-section analyst-watchlist-section">
        <div className="analyst-section-label"><span>Watchlists</span><button type="button" className="analyst-text-button"><MoreHorizontal size={14} aria-hidden="true" /></button></div>
        <div className="analyst-watchlist-list">
          {watchlist.length ? watchlist.map((item) => <button key={item.id} type="button" className={`analyst-watch-row${selectedWatchlistId === item.id || item.active ? ' is-selected' : ''}`} onClick={() => onWatchlistSelect?.(item)}><Bookmark size={14} aria-hidden="true" /><span><b>{item.label}</b>{item.detail && <small>{item.detail}</small>}</span><span className={`analyst-watch-dot${toneClass(item.tone)}`} aria-hidden="true" /></button>) : <p className="analyst-empty">No watchlists supplied.</p>}
        </div>
      </div>
      <div className="analyst-rail-footer"><Wifi size={13} aria-hidden="true" /><span>Source health is provided by the host app</span></div>
    </aside>
  );
}

export function MapWorkspaceFrame({ children, onRefresh }: { children?: ReactNode; onRefresh?: () => void }) {
  return <section className="analyst-map-workspace" aria-label="Map workspace">
    <div className="analyst-map-toolbar"><div className="analyst-toolbar-group"><button className="analyst-tool-button is-active" type="button"><Crosshair size={15} aria-hidden="true" />Focus</button><button className="analyst-tool-button" type="button"><Layers3 size={15} aria-hidden="true" />Layers</button></div><div className="analyst-toolbar-group"><span className="analyst-map-status"><span className="analyst-status-dot" />Workspace</span><button className="analyst-icon-button" type="button" aria-label="Map settings"><SlidersHorizontal size={15} /></button><button className="analyst-icon-button" type="button" aria-label="Open map menu"><MoreHorizontal size={15} /></button></div></div>
    <div className="analyst-map-stage">{children ?? <div className="analyst-map-placeholder"><Radar size={34} aria-hidden="true" /><strong>Map workspace</strong><span>Mount a map or geospatial view here.</span></div>}<div className="analyst-map-scale" aria-hidden="true"><span /><small>Scale</small></div><div className="analyst-map-attribution">Map view supplied by host application</div></div>
    <div className="analyst-map-footer"><span><CircleDot size={13} aria-hidden="true" />Select an entity to inspect</span><button className="analyst-text-button" type="button" onClick={onRefresh}><Activity size={13} aria-hidden="true" />Refresh view</button></div>
  </section>;
}

export function IntelligenceDetailPanel({ detail }: { detail?: IntelligenceDetail | null }) {
  return <aside className="analyst-detail-panel" aria-label="Intelligence detail">
    <div className="analyst-panel-head"><div><span className="analyst-kicker">Selected intelligence</span><h2>{detail?.eyebrow ?? 'Entity detail'}</h2></div><button className="analyst-icon-button" type="button" aria-label="More detail actions"><MoreHorizontal size={15} /></button></div>
    {detail ? <div className="analyst-detail-body"><h3>{detail.title}</h3>{detail.summary && <p className="analyst-detail-summary">{detail.summary}</p>}<div className="analyst-badge-row">{detail.confidence && <ConfidenceBadge level={detail.confidence} />}{detail.freshness && <StaleDataBadge freshness={detail.freshness} />}</div>{detail.fields?.length ? <dl className="analyst-detail-fields">{detail.fields.map((field) => <div key={field.label}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl> : null}{detail.tags?.length ? <div className="analyst-tag-list">{detail.tags.map((tag) => <span key={tag}>{tag}</span>)}</div> : null}<div className="analyst-detail-source"><FileText size={14} aria-hidden="true" /><span><b>{detail.source ?? 'Source not specified'}</b><small>{detail.observedAt ?? 'Observation time not specified'}</small></span><ArrowUpRight size={14} aria-hidden="true" /></div></div> : <div className="analyst-detail-empty"><Target size={27} aria-hidden="true" /><strong>No intelligence selected</strong><p>Select a source, watchlist item, or map entity to inspect its record.</p></div>}
  </aside>;
}

export function EventTimeline({ events = [] }: { events?: TimelineEvent[] }) {
  return <section className="analyst-timeline" aria-label="Event timeline"><div className="analyst-timeline-head"><div><span className="analyst-kicker">Chronology</span><h2>Event timeline</h2></div><button className="analyst-text-button" type="button"><Bell size={13} aria-hidden="true" />Configure</button></div>{events.length ? <div className="analyst-event-list">{events.map((event) => <article className="analyst-event" key={event.id}><time>{event.time}</time><span className={`analyst-event-marker${toneClass(event.tone)}`} aria-hidden="true" /><div><h3>{event.title}</h3>{event.detail && <p>{event.detail}</p>}<footer>{event.source && <span>{event.source}</span>}{event.confidence && <ConfidenceBadge level={event.confidence} />}</footer></div></article>)}</div> : <div className="analyst-timeline-empty"><Clock3 size={18} aria-hidden="true" />No events supplied for this workspace.</div>}</section>;
}

export default function AnalystConsoleShell({ children, eyebrow = 'Public-source intelligence', title = 'Analyst console', subtitle = 'Evidence-led workspace for source review and entity triage.', sources, watchlist, timeline, detail, selectedSourceId, selectedWatchlistId, onSourceSelect, onWatchlistSelect, onRefresh, className = '' }: AnalystConsoleShellProps) {
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const shellClass = `analyst-console${className ? ` ${className}` : ''}`;
  return <main className={shellClass}><header className="analyst-console-header"><div className="analyst-header-title"><button className="analyst-mobile-menu" type="button" aria-label="Toggle sources rail" aria-expanded={mobileRailOpen} onClick={() => setMobileRailOpen((open) => !open)}>{mobileRailOpen ? <X size={18} /> : <Menu size={18} />}</button><div><span className="analyst-kicker">{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div></div><div className="analyst-header-actions"><span className="analyst-workspace-label"><span className="analyst-status-dot" />Analyst workspace</span><button className="analyst-header-button" type="button" onClick={onRefresh}><Activity size={15} aria-hidden="true" />Refresh</button><button className="analyst-icon-button" type="button" aria-label="Console options"><MoreHorizontal size={16} /></button></div></header><div className="analyst-console-grid"><div className={`analyst-rail-wrap${mobileRailOpen ? ' is-open' : ''}`}><SourceWatchlistRail sources={sources} watchlist={watchlist} selectedSourceId={selectedSourceId} selectedWatchlistId={selectedWatchlistId} onSourceSelect={onSourceSelect} onWatchlistSelect={onWatchlistSelect} /></div><div className="analyst-main-column"><MapWorkspaceFrame onRefresh={onRefresh}>{children}</MapWorkspaceFrame><EventTimeline events={timeline} /></div><IntelligenceDetailPanel detail={detail} /></div></main>;
}
