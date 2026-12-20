/**
 * Pure, browser-safe BLE signal helpers. RSSI is an advertisement-level
 * observation, not a spectrum sweep or a verified hardware identification.
 */
export type RadioClass =
  | 'phone' | 'computer' | 'audio' | 'wearable' | 'tracker' | 'beacon'
  | 'medical' | 'vehicle' | 'network' | 'iot' | 'surveillance' | 'unknown';

export interface RadioSample { t: number; v: number }
export interface RadioDevice {
  id: string;
  name: string;
  rssi: number;
  txPower: number | null;
  firstSeen: number;
  lastSeen: number;
  rssiHistory: RadioSample[];
  manufacturer?: string;
  services: string[];
  appearance?: number | null;
  class: RadioClass;
  confidence: number;
  ai?: { summary: string; class: RadioClass; risk: 'low' | 'medium' | 'high'; tags: string[] };
}

export const RADIO_CLASSES: RadioClass[] = [
  'phone', 'computer', 'audio', 'wearable', 'tracker', 'beacon', 'medical',
  'vehicle', 'network', 'iot', 'surveillance', 'unknown',
];

export const COMPANY_NAMES: Record<number, string> = {
  0x004c: 'Apple', 0x0075: 'Samsung', 0x0087: 'Garmin', 0x00e0: 'Google',
  0x0006: 'Microsoft', 0x0499: 'Ruuvi', 0x0059: 'Nordic Semiconductor',
  0x038f: 'Xiaomi', 0x0157: 'Tile', 0x000d: 'Texas Instruments',
  0x0078: 'Nike', 0x00a5: 'Fossil', 0x005d: 'Bose', 0x009e: 'Bose',
  0x0002: 'Intel', 0x0030: 'BlackBerry', 0x00c4: 'Amazon', 0x0171: 'Amazon',
};

const SERVICE_NAMES: Record<number, string> = {
  0x180d: 'Heart Rate', 0x180f: 'Battery', 0x1809: 'Health Thermometer',
  0x1808: 'Glucose', 0x1810: 'Blood Pressure', 0x1822: 'Pulse Oximeter',
  0x1812: 'Human Interface Device', 0x1813: 'Scan Parameters',
  0x1814: 'Running Speed', 0x1816: 'Cycling Speed', 0x1818: 'Cycling Power',
  0x181a: 'Environmental Sensing', 0x181c: 'User Data', 0x181d: 'Weight Scale',
  0x181f: 'Continuous Glucose', 0x1820: 'IP Support', 0x1821: 'Indoor Positioning',
  0x1824: 'Transport Discovery', 0x1825: 'Object Transfer', 0x1826: 'Fitness Machine',
  0x1827: 'Mesh Provisioning', 0x1828: 'Mesh Proxy', 0x183e: 'Physical Activity',
  0x1843: 'Audio Input Control', 0x1844: 'Volume Control', 0x1848: 'Media Control',
  0x184d: 'Microphone Control', 0x184e: 'Audio Stream Control', 0x1854: 'Hearing Access',
  0xfe95: 'Xiaomi Service', 0xfeb3: 'Tile Service', 0xfeaa: 'Eddystone',
  0xfd6f: 'Exposure Notification',
};

/** Expand 16-/32-bit UUIDs, including the official short-form aliases. */
export function uuidNumber(uuid: string): number | null {
  const aliases: Record<string, number> = { hid: 0x1812, heart_rate: 0x180d, battery_service: 0x180f, tx_power: 0x1804, device_information: 0x180a };
  const alias = aliases[uuid.trim().toLowerCase()];
  if (alias != null) return alias;
  const match = uuid.trim().match(/^(?:0x|0000)?([0-9a-f]{4})(?:-0000-1000-8000-00805f9b34fb)?$/i);
  return match ? parseInt(match[1], 16) : null;
}

export function serviceName(uuid: string): string {
  const id = uuidNumber(uuid);
  return id != null ? SERVICE_NAMES[id] ?? `0x${id.toString(16).padStart(4, '0').toUpperCase()}` : uuid;
}

/** Infer broad categories only. Unknown ads cannot prove surveillance. */
export function classifyByGatt(
  appearance: number | null | undefined,
  serviceUuids: string[],
  name?: string | null,
  manufacturerCompanyId?: number | null,
): { class: RadioClass; confidence: number } {
  const services = new Set(serviceUuids.map(uuidNumber).filter((n): n is number => n != null));
  if ([0x1808, 0x1809, 0x1810, 0x181f, 0x1822].some(s => services.has(s))) {
    return { class: 'medical', confidence: 0.94 };
  }
  if ([0x1848, 0x184e, 0x1854].some(s => services.has(s))) {
    return { class: 'audio', confidence: 0.95 };
  }
  if (services.has(0x1812)) return { class: 'computer', confidence: 0.87 };
  if ([0x1814, 0x1816, 0x1818, 0x1826].some(s => services.has(s))) {
    return { class: 'wearable', confidence: 0.87 };
  }
  if (services.has(0x180d)) return { class: 'wearable', confidence: 0.9 };
  if (services.has(0xfeaa) || services.has(0xfd6f)) return { class: 'beacon', confidence: 0.94 };
  if (services.has(0xfe95)) return { class: 'iot', confidence: 0.9 };
  if (services.has(0xfeb3)) return { class: 'tracker', confidence: 0.94 };
  if (services.has(0x181f) || services.has(0x181d)) return { class: 'medical', confidence: 0.9 };

  if (appearance != null && Number.isFinite(appearance) && appearance > 0 && appearance <= 0xffff) {
    const category = appearance >> 6;
    const known: Partial<Record<number, [RadioClass, number]>> = {
      1: ['phone', 0.93], 2: ['computer', 0.92], 3: ['wearable', 0.92],
      4: ['iot', 0.72], 5: ['computer', 0.78], 6: ['tracker', 0.9],
      7: ['tracker', 0.9], 9: ['audio', 0.9], 10: ['iot', 0.7],
      15: ['computer', 0.86], 16: ['wearable', 0.85], 17: ['wearable', 0.85],
      18: ['iot', 0.75], 20: ['network', 0.92], 21: ['iot', 0.85],
      22: ['beacon', 0.78], 33: ['audio', 0.94], 34: ['iot', 0.85],
      35: ['iot', 0.85], 36: ['iot', 0.85], 37: ['iot', 0.85],
      38: ['iot', 0.85], 39: ['iot', 0.85], 40: ['vehicle', 0.9],
      81: ['medical', 0.94],
    };
    if (known[category]) return { class: known[category][0], confidence: known[category][1] };
  }

  const label = name?.trim().toLowerCase() ?? '';
  const names: [RegExp, RadioClass, number][] = [
    [/heart.?rate|thermometer|glucose|oximeter|blood.?pressure/, 'medical', 0.87],
    [/airpods?|headphone|earbud|soundbar|speaker|bose|jbl|sonos|wh-1000|wf-1000/, 'audio', 0.83],
    [/airtag|tile|tracker|smarttag|chipolo/, 'tracker', 0.88],
    [/beacon|eddystone|altbeacon|ibeacon/, 'beacon', 0.84],
    [/iphone|pixel|galaxy.?[saz]|smartphone/, 'phone', 0.82],
    [/macbook|thinkpad|keyboard|mouse|gamepad|dualsense|xbox|controller/, 'computer', 0.78],
    [/watch|fitbit|garmin|polar|amazfit|mi.?band/, 'wearable', 0.83],
    [/car|vehicle|bmw|tesla|mercedes|volvo|toyota/, 'vehicle', 0.72],
    [/mesh|router|gateway|network|access.?point/, 'network', 0.77],
    [/ruuvi|bulb|light|hue|lifx|sensor|thermostat|switch|lock/, 'iot', 0.7],
  ];
  for (const [regex, cls, confidence] of names) {
    if (regex.test(label)) return { class: cls, confidence };
  }

  const manufacturers: Partial<Record<number, [RadioClass, number]>> = {
    0x004c: ['unknown', 0.3], // Apple makes phones, watches and trackers alike.
    0x0075: ['phone', 0.55], 0x00e0: ['phone', 0.55],
    0x0087: ['wearable', 0.78], 0x00a5: ['wearable', 0.75], 0x0078: ['wearable', 0.72],
    0x0006: ['computer', 0.57], 0x0002: ['computer', 0.57],
    0x0499: ['iot', 0.91], 0x038f: ['iot', 0.67], 0x0157: ['tracker', 0.94],
    0x0059: ['iot', 0.4], 0x000d: ['iot', 0.4],
  };
  if (manufacturerCompanyId != null && manufacturers[manufacturerCompanyId]) {
    const [cls, confidence] = manufacturers[manufacturerCompanyId];
    return { class: cls, confidence };
  }
  if (services.size > 0) return { class: 'iot', confidence: 0.4 };
  return { class: 'unknown', confidence: manufacturerCompanyId != null ? 0.2 : 0.1 };
}

/** Log-distance model, referenced to one metre. Unknown TX power means a guess. */
export function estimateDistance(rssi: number, txPower: number, pathLoss = 2.0): number {
  const r = Number.isFinite(rssi) ? Math.max(-127, Math.min(20, rssi)) : -90;
  const tx = Number.isFinite(txPower) ? Math.max(-127, Math.min(20, txPower)) : -59;
  const exponent = Number.isFinite(pathLoss) && pathLoss > 0 ? pathLoss : 2;
  return Math.min(1e6, Math.pow(10, (tx - r) / (10 * exponent)));
}

/** Normalized relative signal strength, not a calibrated receiver quality score. */
export function signalQuality(rssi: number): number {
  if (!Number.isFinite(rssi)) return 0;
  return Math.max(0, Math.min(1, (rssi + 100) / 65));
}

export function smoothRssi(history: readonly RadioSample[]): number | null {
  const samples = history.filter(s => Number.isFinite(s.t) && Number.isFinite(s.v)).slice(-5).map(s => s.v).sort((a, b) => a - b);
  if (!samples.length) return null;
  const middle = Math.floor(samples.length / 2);
  return samples.length % 2 ? samples[middle] : (samples[middle - 1] + samples[middle]) / 2;
}

/** Conservatively merge likely repeated ads. This is NOT MAC de-randomization. */
export function dedupeByProximity(devices: RadioDevice[]): RadioDevice[] {
  const result: RadioDevice[] = [];
  for (const device of [...devices].sort((a, b) => b.rssi - a.rssi)) {
    const normalizedName = device.name.toLowerCase().replace(/\s+/g, ' ').trim();
    const unnamed = /^(unknown|unnamed|ble device|device)$/i.test(normalizedName) || !normalizedName;
    const match = unnamed ? undefined : result.find(existing => {
      if (existing.name.toLowerCase().replace(/\s+/g, ' ').trim() !== normalizedName) return false;
      if (device.manufacturer && existing.manufacturer && device.manufacturer !== existing.manufacturer) return false;
      const a = smoothRssi(device.rssiHistory) ?? device.rssi;
      const b = smoothRssi(existing.rssiHistory) ?? existing.rssi;
      return Math.abs(a - b) <= 6;
    });
    if (!match) {
      result.push({ ...device, services: [...device.services], rssiHistory: [...device.rssiHistory] });
      continue;
    }
    match.firstSeen = Math.min(match.firstSeen, device.firstSeen);
    match.lastSeen = Math.max(match.lastSeen, device.lastSeen);
    match.rssiHistory = [...match.rssiHistory, ...device.rssiHistory]
      .sort((a, b) => a.t - b.t).slice(-150);
    match.services = [...new Set([...match.services, ...device.services])].slice(0, 32);
    match.manufacturer = match.manufacturer || device.manufacturer;
    match.txPower ??= device.txPower;
    match.appearance ??= device.appearance;
    match.confidence = Math.max(match.confidence, device.confidence);
  }
  return result.sort((a, b) => b.rssi - a.rssi);
}
