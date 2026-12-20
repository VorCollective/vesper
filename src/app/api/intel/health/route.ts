import { NextResponse } from 'next/server';
import {
  aggregateProviderHealth,
  configuredSourceRegistry,
  regionalCoverage,
} from '@/lib/intel';

export const dynamic = 'force-dynamic';

/**
 * Safe source-health metadata. Provider credentials, URLs, and raw environment
 * values are intentionally never returned by this endpoint.
 */
export function GET() {
  const registry = configuredSourceRegistry();
  return NextResponse.json({
    checked_at: registry.checked_at,
    sources: registry.sources,
    providers: aggregateProviderHealth(registry.sources),
    regional_coverage: regionalCoverage(registry.sources),
  }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
