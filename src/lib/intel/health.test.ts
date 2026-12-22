import { describe, expect, it } from 'vitest';
import {
  aggregateProviderHealth,
  buildSourceRegistry,
  configuredSourceConfigs,
  freshnessFor,
  isStale,
  normalizeConfidence,
  regionalCoverage,
  sourceStatus,
} from './health';
import type { SourceStatus } from './types';

const now = Date.parse('2026-01-01T00:00:00.000Z');
const iso = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

function status(overrides: Partial<SourceStatus> = {}): SourceStatus {
  return {
    id: 'weather-a', provider: 'weather.example', kinds: ['weather'], regions: ['US'], configured: true,
    health: 'healthy', freshness: 'fresh', confidence: 0.8, observed_at: iso(1), fetched_at: iso(1),
    checked_at: new Date(now).toISOString(), freshness_window_ms: 15 * 60_000, ...overrides,
  };
}

describe('confidence and freshness', () => {
  it('normalizes labels, numbers, and invalid values safely', () => {
    expect(normalizeConfidence('high')).toBe(0.75);
    expect(normalizeConfidence(' very-high ')).toBe(0.95);
    expect(normalizeConfidence(1.4)).toBe(1);
    expect(normalizeConfidence(-1)).toBe(0);
    expect(normalizeConfidence('not-a-level', 0.3)).toBe(0.3);
  });

  it('classifies fresh, stale, expired, and unknown timestamps', () => {
    expect(freshnessFor(iso(10), 15 * 60_000, now)).toBe('fresh');
    expect(freshnessFor(iso(20), 15 * 60_000, now)).toBe('stale');
    expect(freshnessFor(iso(50), 15 * 60_000, now)).toBe('expired');
    expect(freshnessFor(null, 15 * 60_000, now)).toBe('unknown');
    expect(isStale(iso(20), 15 * 60_000, now)).toBe(true);
    expect(isStale(iso(10), 15 * 60_000, now)).toBe(false);
  });
});

describe('registry and aggregations', () => {
  it('builds source status with normalized confidence and derived freshness', () => {
    const result = sourceStatus({
      id: 'flight-a', provider: 'adsb', kinds: ['flights'], regions: ['EU'],
      observed_at: iso(20), fetched_at: iso(1), confidence: 'high', freshness_window_ms: 15 * 60_000,
    }, new Date(now).toISOString());
    expect(result).toMatchObject({ id: 'flight-a', confidence: 0.75, freshness: 'stale', health: 'stale' });
    expect(result).not.toHaveProperty('key');
  });

  it('aggregates provider health and deduplicates regional coverage', () => {
    const sources = [
      status(),
      status({ id: 'weather-b', regions: ['US', 'CA'], health: 'stale', confidence: 0.4 }),
      status({ id: 'event-a', provider: 'events.example', kinds: ['events'], regions: ['CA'], health: 'down', confidence: 0.2 }),
    ];
    expect(aggregateProviderHealth(sources)).toEqual([
      { provider: 'events.example', source_count: 1, healthy: 0, degraded: 0, stale: 0, down: 1, unknown: 0, average_confidence: 0.2, regions: ['CA'] },
      { provider: 'weather.example', source_count: 2, healthy: 1, degraded: 0, stale: 1, down: 0, unknown: 0, average_confidence: 0.6, regions: ['CA', 'US'] },
    ]);
    expect(regionalCoverage(sources)).toEqual([
      { region: 'CA', source_count: 2, providers: ['events.example', 'weather.example'], healthy_source_count: 0 },
      { region: 'US', source_count: 2, providers: ['weather.example'], healthy_source_count: 1 },
    ]);
  });

  it('accepts only safe, shaped provider metadata from JSON configuration', () => {
    const configs = configuredSourceConfigs({
      VESPER_INTEL_PROVIDERS: JSON.stringify([{ id: 'wx', provider: 'weather', regions: ['NA'], api_key: 'must-not-leak', confidence: 'high' }, { nope: true }]),
    });
    expect(configs).toEqual([{ id: 'wx', provider: 'weather', kinds: [], regions: ['NA'], observed_at: null, fetched_at: null, confidence: 'high', freshness_window_ms: undefined, health: undefined }]);
    expect(buildSourceRegistry(configs, new Date(now).toISOString()).sources[0]).not.toHaveProperty('api_key');
    expect(configuredSourceConfigs({ VESPER_INTEL_PROVIDERS: 'not-json' })).toEqual([]);
  });
});
