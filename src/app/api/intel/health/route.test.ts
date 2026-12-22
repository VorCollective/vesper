import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './route';

const original = process.env.VESPER_INTEL_PROVIDERS;

afterEach(() => {
  if (original === undefined) delete process.env.VESPER_INTEL_PROVIDERS;
  else process.env.VESPER_INTEL_PROVIDERS = original;
});

describe('GET /api/intel/health', () => {
  it('returns safe configured source metadata and derived summaries', async () => {
    process.env.VESPER_INTEL_PROVIDERS = JSON.stringify([{
      id: 'flight-feed', provider: 'adsb', label: 'Aircraft feed', kinds: ['flights'], regions: ['global'],
      observed_at: '2026-01-01T00:00:00.000Z', fetched_at: '2026-01-01T00:01:00.000Z', confidence: 'high',
      api_key: 'secret-value',
    }]);

    const response = GET();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.sources[0]).toMatchObject({ id: 'flight-feed', provider: 'adsb', confidence: 0.75 });
    expect(body.providers[0]).toMatchObject({ provider: 'adsb', source_count: 1 });
    expect(body.regional_coverage).toEqual([expect.objectContaining({ region: 'global', source_count: 1 })]);
    expect(JSON.stringify(body)).not.toContain('secret-value');
    expect(JSON.stringify(body)).not.toContain('api_key');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});
