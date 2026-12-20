import { NextRequest, NextResponse } from 'next/server';
import { createGeminiClient, rotateApiKey } from '@/lib/ai-engine';
import { getClientIp } from '@/lib/ssrf-guard';
import { classifyByGatt, RADIO_CLASSES, smoothRssi, type RadioClass } from '@/lib/radio';

export const dynamic = 'force-dynamic';

interface InputSample { t: number; v: number }
interface InputDevice {
  name: string; rssi: number; manufacturer?: string; services: string[];
  appearance?: number | null; history: InputSample[];
}
interface RadioContext { lat?: number; lng?: number; effectiveType?: string; atTime?: string }
interface AnalysisDevice {
  id: string; class: RadioClass; confidence: number;
  risk: 'low' | 'medium' | 'high'; summary: string; tags: string[];
}
interface RadioAnalysis { analyzed_at: string; ai: boolean; devices: AnalysisDevice[]; overview: string }

const LIMIT_WINDOW = 60_000;
const LIMIT_MAX = 5;
const rateLimits = new Map<string, { count: number; reset: number }>();
function rateAllowed(ip: string): boolean {
  const now = Date.now();
  if (rateLimits.size > 2000) {
    for (const [key, entry] of rateLimits) if (entry.reset < now) rateLimits.delete(key);
  }
  const entry = rateLimits.get(ip);
  if (!entry || entry.reset < now) {
    rateLimits.set(ip, { count: 1, reset: now + LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= LIMIT_MAX) return false;
  entry.count++;
  return true;
}

class InvalidRadioInput extends Error {}
const invalid = (message: string): never => { throw new InvalidRadioInput(message); };
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
function numberIn(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return invalid(`${label} must be a finite number between ${min} and ${max}.`);
  return value;
}

function validateBody(value: unknown): { devices: InputDevice[]; context?: RadioContext } {
  if (!isRecord(value) || !Array.isArray(value.devices)) return invalid('devices must be an array.');
  if (value.devices.length > 40) return invalid('At most 40 devices may be analyzed at once.');
  const devices = value.devices.map((item, index): InputDevice => {
    if (!isRecord(item)) return invalid(`devices[${index}] must be an object.`);
    if (typeof item.name !== 'string' || item.name.length > 128) return invalid(`devices[${index}].name must be a string of at most 128 characters.`);
    const rssi = numberIn(item.rssi, `devices[${index}].rssi`, -127, 20);
    if (!Array.isArray(item.services) || item.services.length > 32 || item.services.some(s => typeof s !== 'string' || s.length > 128)) {
      return invalid(`devices[${index}].services must contain at most 32 short UUID strings.`);
    }
    if (!Array.isArray(item.history) || item.history.length > 100) return invalid(`devices[${index}].history must contain at most 100 samples.`);
    const history = item.history.map((sample, sampleIndex): InputSample => {
      if (!isRecord(sample)) return invalid(`Invalid history sample at ${index}/${sampleIndex}.`);
      return { t: numberIn(sample.t, 'history.t', 0, 8640000000000000), v: numberIn(sample.v, 'history.v', -127, 20) };
    });
    const appearance = item.appearance == null ? null : numberIn(item.appearance, `devices[${index}].appearance`, 0, 65535);
    if (appearance != null && !Number.isInteger(appearance)) return invalid('appearance must be an integer.');
    if (item.manufacturer != null && (typeof item.manufacturer !== 'string' || item.manufacturer.length > 96)) return invalid('manufacturer must be a short string.');
    return { name: item.name, rssi, services: item.services, history, appearance, manufacturer: item.manufacturer as string | undefined };
  });
  let context: RadioContext | undefined;
  if (value.context != null) {
    if (!isRecord(value.context)) return invalid('context must be an object.');
    context = {};
    if (value.context.lat != null) context.lat = numberIn(value.context.lat, 'context.lat', -90, 90);
    if (value.context.lng != null) context.lng = numberIn(value.context.lng, 'context.lng', -180, 180);
    if (value.context.effectiveType != null) {
      if (typeof value.context.effectiveType !== 'string' || value.context.effectiveType.length > 32) return invalid('effectiveType must be a short string.');
      context.effectiveType = value.context.effectiveType;
    }
    if (value.context.atTime != null) {
      if (typeof value.context.atTime !== 'string' || value.context.atTime.length > 64) return invalid('atTime must be a short timestamp.');
      context.atTime = value.context.atTime;
    }
  }
  return { devices, context };
}

/** Conservative, explainable inference; a pattern is not an identification. */
function heuristicDevices(devices: InputDevice[]): AnalysisDevice[] {
  const groups = new Map<string, number>();
  for (const device of devices) {
    const name = device.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (name) groups.set(name, (groups.get(name) ?? 0) + 1);
  }
  return devices.map((device, index) => {
    const result = classifyByGatt(device.appearance, device.services, device.name, undefined);
    const tags: string[] = [];
    const manufacturer = device.manufacturer?.trim().toLowerCase().replace(/\s+/g, '-');
    if (manufacturer) tags.push(manufacturer);
    if (device.services.length) tags.push('advertised-services');
    if (result.class === 'unknown') tags.push('unidentified');
    const normalized = device.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if ((groups.get(normalized) ?? 0) >= 3) tags.push('fleet');
    const history = device.history.slice(-30);
    const mean = history.reduce((sum, sample) => sum + sample.v, 0) / (history.length || 1);
    const variance = history.length ? history.reduce((sum, sample) => sum + (sample.v - mean) ** 2, 0) / history.length : 0;
    const duration = history.length ? history[history.length - 1].t - history[0].t : 0;
    if (history.length >= 5 && duration >= 3000 && variance >= 8) tags.push('relative-motion');
    const median = smoothRssi(history) ?? device.rssi;
    const near = median >= -58 && device.rssi >= -64;
    if (near) tags.push('strong-signal');
    let cls = result.class;
    let confidence = result.confidence;
    let risk: AnalysisDevice['risk'] = 'low';
    let summary = `${cls === 'unknown' ? 'Unidentified BLE advertisement' : `GATT/manufacturer/name evidence suggests ${cls}`}. RSSI observations cannot verify identity or intent.`;
    if (tags.includes('fleet')) summary += ` Repeated name: one of ${groups.get(normalized)} similarly named advertisements; this is not a count of unique people.`;
    if (tags.includes('relative-motion')) summary += ' RSSI changes suggest relative movement, walking, or changing interference—not proof of following.';
    if (cls === 'unknown' && near && history.length >= 5 && duration >= 3000) {
      cls = 'surveillance';
      confidence = 0.28;
      risk = 'medium';
      tags.push('surveillance-suspicion', 'needs-investigation');
      summary = 'Unidentified radio with sustained strong RSSI nearby. This warrants a low-confidence surveillance SUSPICION only; common trackers, personal devices, and reflections can produce the same pattern.';
    } else if (cls === 'surveillance') {
      risk = 'medium';
    }
    return { id: `radio-${index + 1}`, class: cls, confidence, risk, summary, tags: [...new Set(tags)].slice(0, 8) };
  });
}

function heuristicOverview(devices: InputDevice[], results: AnalysisDevice[]): string {
  if (!devices.length) return 'No BLE observations supplied. No radio spectrum was swept, and no devices can be inferred.';
  const known = results.filter(d => d.class !== 'unknown' && d.class !== 'surveillance').length;
  const suspicious = results.filter(d => d.tags.includes('surveillance-suspicion')).length;
  const fleets = results.filter(d => d.tags.includes('fleet')).length;
  return `${devices.length} BLE advertisement records; ${known} classified from available metadata. ${suspicious} low-confidence surveillance suspicion(s); ${fleets} repeated-name group indicator(s). RSSI is not an identity, direction, or spectrum trace. This mode observes BLE advertisements on 2.4 GHz only, not Wi-Fi scans, cellular, or SDR radio. Distances are model estimates affected by obstacles, antenna orientation, and transmission power.`;
}

function apiKey(request: NextRequest): string | null {
  const userKey = request.headers.get('x-gemini-key')?.trim();
  if (userKey && userKey.length <= 512) return userKey;
  const keys: string[] = [];
  for (const name of ['GEMINI_API_KEY', 'GOOGLE_API_KEY']) {
    const key = process.env[name]?.trim();
    if (key) keys.push(key);
  }
  for (let i = 1; i <= 8; i++) {
    const key = process.env[`GEMINI_API_KEY_${i}`]?.trim();
    if (key) keys.push(key);
  }
  return keys.length ? rotateApiKey(keys) : null;
}

function cleanAI(value: unknown, base: AnalysisDevice[]): RadioAnalysis | null {
  if (!isRecord(value) || !Array.isArray(value.devices) || typeof value.overview !== 'string') return null;
  const overview = value.overview.trim().slice(0, 2000);
  if (!overview) return null;
  const devices: AnalysisDevice[] = [];
  for (const item of value.devices) {
    if (!isRecord(item) || typeof item.id !== 'string') continue;
    const original = base.find(d => d.id === item.id);
    if (!original) continue;
    const cls = RADIO_CLASSES.includes(item.class as RadioClass) ? item.class as RadioClass : original.class;
    const risk = ['low', 'medium', 'high'].includes(item.risk as string) ? item.risk as AnalysisDevice['risk'] : original.risk;
    const confidence = typeof item.confidence === 'number' && Number.isFinite(item.confidence) ? Math.max(0, Math.min(1, item.confidence)) : original.confidence;
    const tags = Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 8) : original.tags;
    devices.push({
      id: original.id, class: cls,
      confidence: (cls === 'unknown' || cls === 'surveillance') ? Math.min(confidence, 0.6) : confidence,
      risk: cls === 'surveillance' ? (risk === 'high' ? 'medium' : risk) : risk,
      summary: typeof item.summary === 'string' ? item.summary.trim().slice(0, 600) || original.summary : original.summary,
      tags: [...new Set([...original.tags, ...tags])].slice(0, 8),
    });
  }
  // An LLM may omit records; never lose deterministic per-device findings.
  for (const original of base) if (!devices.some(d => d.id === original.id)) devices.push(original);
  return { analyzed_at: new Date().toISOString(), ai: true, devices, overview };
}

async function aiAnalysis(devices: InputDevice[], base: AnalysisDevice[], context: RadioContext | undefined, key: string): Promise<RadioAnalysis> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 15000); });
    const work = (async () => {
      const client = createGeminiClient(key);
      const model = client.getGenerativeModel({
        model: 'gemini-2.0-flash',
        systemInstruction: 'You are a cautious BLE radio analyst. Analyze ONLY supplied observations. This is NOT an SDR, spectrum sweep, Wi-Fi scan, RF direction finder, or verified identity system. Never invent location, intent, MAC identity, protocol captures, or device models. Low RSSI variance/trends can mean walking or changing interference, NOT proof of following. Fleet means repeated advertised names, not unique people. Surveillance class is only a low-confidence suspicion; risk must not be high for unknown or surveillance classes. Explain hardware and confidence limits. Use JSON only, preserve supplied ids, use a class from the allowed enum, a short summary, at most 8 short tags. No GPS coordinates needed.',
      });
      const prompt = JSON.stringify({ observations: devices, heuristic_findings: base, context: { effectiveType: context?.effectiveType, hasUserLocation: context?.lat != null && context?.lng != null, atTime: context?.atTime } });
      const response = await model.generateContent(prompt, { timeout: 15000, signal: controller.signal });
      const text = response.response.text().trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      return cleanAI(JSON.parse(text), base);
    })().catch(() => null);
    return await Promise.race([work, timeout]) ?? { analyzed_at: new Date().toISOString(), ai: false, devices: base, overview: heuristicOverview(devices, base) + ' AI enrichment was unavailable; heuristic findings only.' };
  } finally {
    if (timer) clearTimeout(timer);
    controller.abort();
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!rateAllowed(getClientIp(request))) return NextResponse.json({ error: 'Maximum 5 radio analyses per minute.' }, { status: 429, headers: { 'Retry-After': '60' } });
  let body: ReturnType<typeof validateBody>;
  try {
    const raw = await request.text();
    if (raw.length > 100_000) return NextResponse.json({ error: 'Payload too large.' }, { status: 413 });
    body = validateBody(JSON.parse(raw));
  } catch (error) {
    return NextResponse.json({ error: error instanceof InvalidRadioInput ? error.message : 'Invalid JSON.' }, { status: 400 });
  }
  const base = heuristicDevices(body.devices);
  const fallback: RadioAnalysis = { analyzed_at: new Date().toISOString(), ai: false, devices: base, overview: heuristicOverview(body.devices, base) };
  const key = apiKey(request);
  if (!key) return NextResponse.json(fallback);
  try {
    return NextResponse.json(await aiAnalysis(body.devices, base, body.context, key));
  } catch {
    return NextResponse.json({ ...fallback, overview: fallback.overview + ' AI enrichment was unavailable; heuristic findings only.' });
  }
}
