export type ConfidenceLabel = 'very-low' | 'low' | 'medium' | 'high' | 'very-high';
export type Confidence = number | ConfidenceLabel;

export type Freshness = 'fresh' | 'stale' | 'expired' | 'unknown';
export type SourceHealth = 'healthy' | 'degraded' | 'stale' | 'down' | 'unknown';

/** Provenance attached to any normalized IntelRecord, regardless of domain. */
export interface IntelProvenance {
  source: string;
  observed_at: string | null;
  fetched_at: string | null;
  confidence: Confidence;
  freshness: Freshness;
  region: string | null;
  provider: string;
}

/** A deliberately domain-neutral record envelope for flights, weather, etc. */
export interface IntelRecord<T = unknown> {
  id: string;
  kind: string;
  data: T;
  provenance: IntelProvenance;
}

export interface SourceStatus {
  id: string;
  provider: string;
  label?: string;
  kinds: string[];
  regions: string[];
  configured: boolean;
  health: SourceHealth;
  freshness: Freshness;
  confidence: number;
  observed_at: string | null;
  fetched_at: string | null;
  checked_at: string;
  /** Maximum expected age before a source is considered stale. */
  freshness_window_ms: number;
}

export interface SourceRegistry {
  checked_at: string;
  sources: SourceStatus[];
}

/** Safe, non-secret provider configuration accepted by the registry builder. */
export interface SourceConfig {
  id: string;
  provider: string;
  label?: string;
  kinds?: string[];
  regions?: string[];
  observed_at?: string | null;
  fetched_at?: string | null;
  confidence?: Confidence;
  freshness_window_ms?: number;
  health?: SourceHealth;
}

export interface ProviderHealthSummary {
  provider: string;
  source_count: number;
  healthy: number;
  degraded: number;
  stale: number;
  down: number;
  unknown: number;
  average_confidence: number;
  regions: string[];
}

export interface RegionalCoverage {
  region: string;
  source_count: number;
  providers: string[];
  healthy_source_count: number;
}
