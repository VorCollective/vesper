import { describe, expect, it } from 'vitest';
import { classifyByGatt, dedupeByProximity, estimateDistance, signalQuality, smoothRssi, uuidNumber, type RadioDevice } from './radio';

const makeDevice = (overrides: Partial<RadioDevice> = {}): RadioDevice => ({
  id: 'radio-1', name: 'Heart Monitor', rssi: -60, txPower: -59,
  firstSeen: 1, lastSeen: 2, rssiHistory: [{ t: 1, v: -60 }],
  services: [], class: 'unknown', confidence: 0.1, ...overrides,
});

describe('classifyByGatt', () => {
  it('classifies phone and computer appearances', () => {
    expect(classifyByGatt(0x0040, [])).toEqual({ class: 'phone', confidence: 0.93 });
    expect(classifyByGatt(0x0080, []).class).toBe('computer');
    expect(classifyByGatt(0x03c1, []).class).toBe('computer');
  });
  it('recognizes wearables, tags and medical appearances', () => {
    expect(classifyByGatt(0x00c0, []).class).toBe('wearable');
    expect(classifyByGatt(0x0180, []).class).toBe('tracker');
    expect(classifyByGatt(0x1440, []).class).toBe('medical');
  });
  it('uses both short and full GATT service UUIDs, with medical priority', () => {
    expect(classifyByGatt(null, ['0x1812']).class).toBe('computer');
    expect(classifyByGatt(0x0080, ['0000180d-0000-1000-8000-00805f9b34fb']).class).toBe('wearable');
    expect(classifyByGatt(0x0040, ['0000180d-0000-1000-8000-00805f9b34fb']).class).toBe('wearable');
    expect(classifyByGatt(null, ['heart_rate']).class).toBe('wearable');
    expect(classifyByGatt(0x0040, ['0x1810']).class).toBe('medical');
  });
  it('recognizes audio, environmental and beacon services', () => {
    expect(classifyByGatt(null, ['0x1848']).class).toBe('audio');
    expect(classifyByGatt(null, ['0x1813']).class).toBe('iot');
    expect(classifyByGatt(null, ['0xfeaa']).class).toBe('beacon');
  });
  it('uses names and manufacturer IDs without inventing certainty', () => {
    expect(classifyByGatt(null, [], 'AirPods Pro').class).toBe('audio');
    expect(classifyByGatt(null, [], 'RuuviTag').class).toBe('iot');
    expect(classifyByGatt(null, [], 'Unlabelled', 0x0499).class).toBe('iot');
    expect(classifyByGatt(null, [], 'Unlabelled', 0x0157).class).toBe('tracker');
    expect(classifyByGatt(null, [], 'Unlabelled', 0x004c)).toEqual({ class: 'unknown', confidence: 0.3 });
  });
  it('returns unknown for absent evidence and ignores an unknown appearance', () => {
    expect(classifyByGatt(null, [], 'Unlabelled')).toEqual({ class: 'unknown', confidence: 0.1 });
    expect(classifyByGatt(0, [], 'Unlabelled').class).toBe('unknown');
    expect(classifyByGatt(0xffff, [], 'Unlabelled').class).toBe('unknown');
  });
  it('never labels an unknown radio surveillance', () => {
    expect(classifyByGatt(null, [], 'Unlabelled', 0xffff).class).not.toBe('surveillance');
  });
});

describe('estimateDistance', () => {
  it('places equal RSSI and TX power at one metre', () => {
    expect(estimateDistance(-59, -59)).toBe(1);
    expect(estimateDistance(-70, -70, 3)).toBe(1);
  });
  it('increases distance monotonically as RSSI weakens', () => {
    let previous = 0;
    for (let rssi = -30; rssi >= -110; rssi -= 5) {
      const distance = estimateDistance(rssi, -59);
      expect(distance).toBeGreaterThan(previous);
      previous = distance;
    }
  });
  it('decreases monotonically as reference TX power weakens', () => {
    let previous = Infinity;
    for (let txPower = -40; txPower >= -80; txPower -= 5) {
      const distance = estimateDistance(-70, txPower);
      expect(distance).toBeLessThan(previous);
      previous = distance;
    }
  });
  it('honours a valid path-loss exponent', () => {
    expect(estimateDistance(-79, -59, 2)).toBe(10);
    expect(estimateDistance(-69, -59, 2)).toBeGreaterThan(estimateDistance(-69, -59, 3));
  });
  it('is finite and non-negative for malformed inputs', () => {
    expect(estimateDistance(NaN, Infinity, 0)).toBeGreaterThan(0);
    expect(Number.isFinite(estimateDistance(-90, -59, -1))).toBe(true);
  });
});

describe('signalQuality', () => {
  it('clamps quality to the zero-to-one interval', () => {
    expect(signalQuality(-200)).toBe(0);
    expect(signalQuality(-100)).toBe(0);
    expect(signalQuality(-35)).toBe(1);
    expect(signalQuality(30)).toBe(1);
  });
  it('improves with a stronger signal and handles nonfinite values', () => {
    expect(signalQuality(-50)).toBeGreaterThan(signalQuality(-80));
    expect(signalQuality(NaN)).toBe(0);
  });
});

describe('smoothRssi', () => {
  it('returns the median of the latest five samples, even when unsorted', () => {
    const history = [0, 1, 2, 3, 4, 5, 6].map(t => ({ t, v: [10, -90, -60, -20, -40, -70, -50][t] }));
    expect(smoothRssi(history)).toBe(-50);
  });
  it('averages the two middle values for an even sample count', () => {
    expect(smoothRssi([{ t: 0, v: -70 }, { t: 1, v: -50 }])).toBe(-60);
  });
  it('returns null with no usable samples', () => {
    expect(smoothRssi([])).toBeNull();
    expect(smoothRssi([{ t: 0, v: NaN }])).toBeNull();
  });
});

describe('dedupeByProximity', () => {
  it('merges same-name signals within six dB, preserving earliest sighting and latest history', () => {
    const merged = dedupeByProximity([
      makeDevice({ rssi: -60, firstSeen: 2, lastSeen: 5, rssiHistory: [{ t: 2, v: -60 }] }),
      makeDevice({ id: 'radio-2', rssi: -63, firstSeen: 1, lastSeen: 9, rssiHistory: [{ t: 1, v: -63 }] }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].firstSeen).toBe(1);
    expect(merged[0].lastSeen).toBe(9);
    expect(merged[0].rssiHistory.map(s => s.t)).toEqual([1, 2]);
  });
  it('does not merge dissimilar names or widely separated signals', () => {
    expect(dedupeByProximity([makeDevice(), makeDevice({ name: 'Other' })])).toHaveLength(2);
    expect(dedupeByProximity([makeDevice(), makeDevice({ rssi: -85, rssiHistory: [{ t: 1, v: -85 }] })])).toHaveLength(2);
  });
  it('retains distinct radio IDs and leaves original arrays intact', () => {
    const original = makeDevice();
    const result = dedupeByProximity([original, { ...original, id: 'radio-2' }]);
    expect(result).toHaveLength(1);
    expect(original.rssiHistory).toHaveLength(1);
    expect(uuidNumber('0x180D')).toBe(0x180d);
  });
});
