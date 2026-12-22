import type {
  Confidence,
  Freshness,
  ProviderHealthSummary,
  RegionalCoverage,
  SourceConfig,
  SourceHealth,
  SourceRegistry,
  SourceStatus,
} from './types';

const LABEL_VALUES: Record<string, number> = {
  'very-low': 0.1,
  very_low: 0.1,
  low: 0.25,
  medium: 0.5,
  moderate: 0.5,
  high: 0.75,
  'very-high': 0.95,
  very_high: 0.95,
};

export function normalizeConfidence(value: Confidence | string | null | undefined, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.min(1, Math.max(0, value));
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized in LABEL_VALUES) return LABEL_VALUES[normalized];
    const numeric = Number(normalized);
    if (Number.isFinite(numeric)) return Math.min(1, Math.max(0, numeric));
  }
  return Math.min(1, Math.max(0, fallback));
}

export function ageMs(timestamp: string | null | undefined, now = Date.now()): number | null {
  if (!timestamp) return null;
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, now - parsed);
}

export function freshnessFor(
  observedAt: string | null | undefined,
  windowMs: number,
  now = Date.now(),
): Freshness {
  const age = ageMs(observedAt, now);
  if (age === null || !Number.isFinite(windowMs) || windowMs <= 0) return 'unknown';
  if (age <= windowMs) return 'fresh';
  if (age <= windowMs * 3) return 'stale';
  return 'expired';
}

export function isStale(observedAt: string | null | undefined, windowMs: number, now = Date.now()): boolean {
  const freshness = freshnessFor(observedAt, windowMs, now);
  return freshness === 'stale' || freshness === 'expired';
}

export function healthFor(freshness: Freshness, configured = true, explicit?: SourceHealth): SourceHealth {
  if (explicit) return explicit;
  if (!configured) return 'unknown';
  if (freshness === 'fresh') return 'healthy';
  if (freshness === 'stale' || freshness === 'expired') return 'stale';
  return 'unknown';
}

export function sourceStatus(config: SourceConfig, checkedAt = new Date().toISOString()): SourceStatus {
  const windowMs = config.freshness_window_ms ?? 15 * 60 * 1000;
  const freshness = freshnessFor(config.observed_at, windowMs, Date.parse(checkedAt));
  return {
    id: config.id,
    provider: config.provider,
    ...(config.label ? { label: config.label } : {}),
    kinds: [...(config.kinds ?? [])],
    regions: [...(config.regions ?? [])],
    configured: true,
    health: healthFor(freshness, true, config.health),
    freshness,
    confidence: normalizeConfidence(config.confidence, 0),
    observed_at: config.observed_at ?? null,
    fetched_at: config.fetched_at ?? null,
    checked_at: checkedAt,
    freshness_window_ms: windowMs,
  };
}

export function buildSourceRegistry(configs: readonly SourceConfig[], checkedAt = new Date().toISOString()): SourceRegistry {
  return { checked_at: checkedAt, sources: configs.map((config) => sourceStatus(config, checkedAt)) };
}

export function aggregateProviderHealth(sources: readonly SourceStatus[]): ProviderHealthSummary[] {
  const grouped = new Map<string, SourceStatus[]>();
  for (const source of sources) grouped.set(source.provider, [...(grouped.get(source.provider) ?? []), source]);

  return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([provider, entries]) => {
    const count = entries.length;
    const healthy = entries.filter((s) => s.health === 'healthy').length;
    return {
      provider,
      source_count: count,
      healthy,
      degraded: entries.filter((s) => s.health === 'degraded').length,
      stale: entries.filter((s) => s.health === 'stale').length,
      down: entries.filter((s) => s.health === 'down').length,
      unknown: entries.filter((s) => s.health === 'unknown').length,
      average_confidence: count ? Number((entries.reduce((sum, s) => sum + normalizeConfidence(s.confidence), 0) / count).toFixed(3)) : 0,
      regions: [...new Set(entries.flatMap((s) => s.regions))].sort(),
    };
  });
}

export function regionalCoverage(sources: readonly SourceStatus[]): RegionalCoverage[] {
  const grouped = new Map<string, SourceStatus[]>();
  for (const source of sources) {
    for (const region of source.regions) grouped.set(region, [...(grouped.get(region) ?? []), source]);
  }
  return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([region, entries]) => ({
    region,
    source_count: new Set(entries.map((s) => s.id)).size,
    providers: [...new Set(entries.map((s) => s.provider))].sort(),
    healthy_source_count: new Set(entries.filter((s) => s.health === 'healthy').map((s) => s.id)).size,
  }));
}

/** Parse only the documented, non-secret provider metadata environment variable. */
export function configuredSourceConfigs(env: Record<string, string | undefined> = process.env): SourceConfig[] {
  const raw = (env.VESPER_INTEL_PROVIDERS ?? env.INTEL_PROVIDERS ?? '').trim();
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): SourceConfig[] => {
      if (!entry || typeof entry !== 'object') return [];
      const item = entry as Record<string, unknown>;
      if (typeof item.id !== 'string' || typeof item.provider !== 'string') return [];
      return [{
        id: item.id,
        provider: item.provider,
        ...(typeof item.label === 'string' ? { label: item.label } : {}),
        kinds: Array.isArray(item.kinds) ? item.kinds.filter((v): v is string => typeof v === 'string') : [],
        regions: Array.isArray(item.regions) ? item.regions.filter((v): v is string => typeof v === 'string') : [],
        observed_at: typeof item.observed_at === 'string' ? item.observed_at : null,
        fetched_at: typeof item.fetched_at === 'string' ? item.fetched_at : null,
        confidence: typeof item.confidence === 'number' || typeof item.confidence === 'string' ? item.confidence as Confidence : 0,
        freshness_window_ms: typeof item.freshness_window_ms === 'number' ? item.freshness_window_ms : undefined,
        health: ['healthy', 'degraded', 'stale', 'down', 'unknown'].includes(String(item.health)) ? item.health as SourceHealth : undefined,
      }];
    });
  } catch {
    return [];
  }
}

export function configuredSourceRegistry(
  env: Record<string, string | undefined> = process.env,
  checkedAt = new Date().toISOString(),
): SourceRegistry {
  return buildSourceRegistry(configuredSourceConfigs(env), checkedAt);
}
