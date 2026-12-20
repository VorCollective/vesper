'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, AlertTriangle, Bluetooth, BluetoothSearching, Car, Cpu, Headphones,
  HeartPulse, LocateFixed, MapPin, Radar, Radio, ScanLine, ShieldQuestion,
  Smartphone, Sparkles, Square, Watch, Wifi, X,
} from 'lucide-react';
import {
  classifyByGatt, COMPANY_NAMES, dedupeByProximity, estimateDistance,
  signalQuality, smoothRssi, type RadioClass, type RadioDevice,
} from '@/lib/radio';

interface RadioScannerProps {
  open: boolean;
  onClose: () => void;
  userLocation: { lat: number; lng: number } | null;
  onPlotDevices: (devices: RadioDevice[]) => void;
}

type ScanMode = 'beacon' | 'picker' | 'demo';
interface ScannedRadioDevice extends RadioDevice { source: 'ble' | 'demo'; manufacturerCompanyId?: number }
interface NetworkInformationLike { effectiveType?: string; rtt?: number; downlink?: number }
interface AnalysisFinding { id: string; class: RadioClass; confidence: number; risk: 'low' | 'medium' | 'high'; summary: string; tags: string[] }
interface AnalysisResult { analyzed_at: string; ai: boolean; devices: AnalysisFinding[]; overview: string }
interface DemoProfile {
  name: string; rssi: number; txPower: number | null; manufacturer?: string;
  companyId?: number; services?: string[]; appearance?: number;
}

const DEMO_DEVICES: DemoProfile[] = [
  { name: 'AirPods Pro', rssi: -51, txPower: -55, manufacturer: 'Apple', companyId: 0x004c, services: ['0x1848', '0x184e'], appearance: 0x0841 },
  { name: 'Pixel 9', rssi: -61, txPower: -59, manufacturer: 'Google', companyId: 0x00e0, appearance: 0x0041 },
  { name: 'MacBook Pro', rssi: -70, txPower: -65, manufacturer: 'Apple', companyId: 0x004c, appearance: 0x0082 },
  { name: 'Forerunner 265', rssi: -67, txPower: -59, manufacturer: 'Garmin', companyId: 0x0087, services: ['0x180d', '0x1814'], appearance: 0x00c1 },
  { name: 'RuuviTag A1', rssi: -78, txPower: -59, manufacturer: 'Ruuvi', companyId: 0x0499, services: ['0x181a'], appearance: 0x0542 },
  { name: 'BLE Device 7A:91', rssi: -50, txPower: null, appearance: 0 },
  { name: 'Smart Tag', rssi: -74, txPower: -59, manufacturer: 'Samsung', companyId: 0x0075, services: ['0xfeb3'], appearance: 0x0180 },
  { name: 'Smart Tag', rssi: -81, txPower: -59, manufacturer: 'Samsung', companyId: 0x0075, services: ['0xfeb3'], appearance: 0x0180 },
  { name: 'Smart Tag', rssi: -85, txPower: -59, manufacturer: 'Samsung', companyId: 0x0075, services: ['0xfeb3'], appearance: 0x0180 },
];

const CLASS_COLORS: Record<RadioClass, string> = {
  phone: '#80DEEA', computer: '#00E6FF', audio: '#FFB74D', wearable: '#FF6BCD',
  tracker: '#90A4AE', beacon: '#64FFDA', medical: '#00FF88', vehicle: '#B388FF',
  network: '#80DEEA', iot: '#00FF88', surveillance: '#FFB74D', unknown: '#90A4AE',
};
const CLASS_ICONS = {
  phone: Smartphone, computer: Cpu, audio: Headphones, wearable: Watch,
  tracker: LocateFixed, beacon: Radio, medical: HeartPulse, vehicle: Car,
  network: Wifi, iot: Activity, surveillance: ShieldQuestion, unknown: Bluetooth,
};
const modes: { id: ScanMode; label: string }[] = [
  { id: 'beacon', label: 'BEACON LISTEN' }, { id: 'picker', label: 'PICKER' }, { id: 'demo', label: 'DEMO' },
];

function sparklinePath(history: RadioDevice['rssiHistory'], width = 76, height = 22): string {
  const samples = history.slice(-24);
  if (samples.length < 2) return '';
  return samples.map((sample, index) => {
    const x = (index / (samples.length - 1)) * width;
    const y = Math.max(1, Math.min(height - 1, ((-sample.v - 30) / 70) * height));
    return `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}
function formatDistance(device: RadioDevice): string {
  const metres = estimateDistance(smoothRssi(device.rssiHistory) ?? device.rssi, device.txPower ?? -59);
  return metres < 10 ? `~${metres.toFixed(1)} m` : metres < 100 ? `~${Math.round(metres)} m` : '> 100 m';
}
function browserCapabilities(): { secure: boolean; bleAvailable: boolean } {
  return {
    secure: typeof window !== 'undefined' && (window.isSecureContext || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)),
    bleAvailable: typeof navigator !== 'undefined' && Boolean(navigator.bluetooth),
  };
}

export default function RadioScanner({ open, onClose, userLocation, onPlotDevices }: RadioScannerProps) {
  const [mode, setMode] = useState<ScanMode>('beacon');
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<ScannedRadioDevice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [network, setNetwork] = useState<NetworkInformationLike | null>(null);
  const mounted = useRef(true);
  const generation = useRef(0);
  const scan = useRef<BluetoothLEScan | null>(null);
  const scanListener = useRef<(() => void) | null>(null);
  const listeners = useRef(new Map<BluetoothDevice, () => void>());
  const watchers = useRef(new Set<BluetoothDevice>());
  const watchControllers = useRef(new Set<AbortController>());
  const demoInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const demoStarted = useRef(0);
  const aiController = useRef<AbortController | null>(null);

  const { secure, bleAvailable } = browserCapabilities();

  const releaseResources = useCallback(() => {
    generation.current++;
    try { scan.current?.stop(); } catch { /* Browser may already have stopped the scan. */ }
    scan.current = null;
    scanListener.current?.();
    scanListener.current = null;
    for (const remove of listeners.current.values()) remove();
    listeners.current.clear();
    for (const controller of watchControllers.current) controller.abort();
    watchControllers.current.clear();
    watchers.current.clear();
    if (demoInterval.current) clearInterval(demoInterval.current);
    demoInterval.current = null;
  }, []);

  const stopScan = useCallback(() => {
    releaseResources();
    if (mounted.current) { setScanning(false); setNotice(null); }
  }, [releaseResources]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; aiController.current?.abort(); releaseResources(); };
  }, [releaseResources]);
  useEffect(() => {
    if (!open) { aiController.current?.abort(); releaseResources(); }
  }, [open, releaseResources]);

  const capture = useCallback((captured: Pick<RadioDevice, 'id' | 'name' | 'rssi' | 'txPower' | 'manufacturer' | 'services' | 'appearance' | 'firstSeen' | 'lastSeen' | 'rssiHistory'>, source: 'ble' | 'demo', history: RadioDevice['rssiHistory'], companyId?: number) => {
    if (!mounted.current) return;
    const now = Date.now();
    const classification = classifyByGatt(captured.appearance, captured.services, captured.name, companyId);
    setDevices(previous => {
      const old = previous.find(device => device.id === captured.id);
      const record: ScannedRadioDevice = {
        ...captured, ...classification, source, manufacturerCompanyId: companyId,
        firstSeen: old?.firstSeen ?? captured.firstSeen,
        lastSeen: now, rssiHistory: [...(old?.rssiHistory ?? []), ...history].sort((a, b) => a.t - b.t).slice(-150),
      };
      // Merge only compatible same-name/proximity observations; never MAC deanonymization.
      return dedupeByProximity(old ? previous.map(device => device.id === captured.id ? record : device) : [...previous, record])
        .map(device => ({ ...device, source: device.id.startsWith('demo-') ? 'demo' : source } as ScannedRadioDevice))
        .slice(0, 40);
    });
  }, []);

  const advertisement = useCallback((event: BluetoothAdvertisingEvent) => {
    if (typeof event.rssi !== 'number' || !Number.isFinite(event.rssi)) return;
    const services = [...new Set(event.uuids.map(uuid => String(uuid)))];
    const companyId = event.manufacturerData.keys().next().value as number | undefined;
    capture({
      id: event.device.id, name: event.name || event.device.name || 'BLE Device',
      rssi: event.rssi, txPower: typeof event.txPower === 'number' ? event.txPower : null,
      manufacturer: companyId != null ? COMPANY_NAMES[companyId] : undefined,
      services, appearance: event.appearance ?? null, firstSeen: Date.now(), lastSeen: Date.now(), rssiHistory: [],
    }, 'ble', [{ t: Date.now(), v: event.rssi }], companyId);
  }, [capture]);

  const watchDevice = useCallback(async (device: BluetoothDevice, token: number) => {
    if (generation.current !== token || !mounted.current) return;
    const onAdvertisement = (event: Event) => {
      if (generation.current === token) advertisement(event as BluetoothAdvertisingEvent);
    };
    const remove = () => device.removeEventListener('advertisementreceived', onAdvertisement);
    device.addEventListener('advertisementreceived', onAdvertisement);
    listeners.current.set(device, remove);
    watchers.current.add(device);
    const controller = new AbortController();
    watchControllers.current.add(controller);
    if (mounted.current) { setScanning(true); setNotice(`Listening to ${device.name || 'selected BLE device'}. You may choose another device or stop.`); }
    try {
      if (typeof device.watchAdvertisements !== 'function') throw new Error('This browser does not expose watchAdvertisements(). Use Chrome or Edge with Bluetooth enabled.');
      await device.watchAdvertisements({ signal: controller.signal });
    } catch (reason) {
      remove(); listeners.current.delete(device); watchers.current.delete(device); watchControllers.current.delete(controller);
      if (mounted.current && generation.current === token && !controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Could not watch BLE advertisements.');
        if (!watchers.current.size) setScanning(false);
      }
    }
  }, [advertisement]);

  const startDemo = useCallback((token: number) => {
    const start = Date.now();
    demoStarted.current = start;
    const current = DEMO_DEVICES.map((profile, index) => ({ ...profile, rssi: profile.rssi + (Math.random() - 0.5) * 3, index, target: profile.rssi }));
    const emit = (initial = false) => {
      if (generation.current !== token || !mounted.current) return;
      const now = Date.now();
      for (const profile of current) {
        profile.rssi = Math.max(-99, Math.min(-35, profile.rssi + (Math.random() - 0.5) * 3 + (profile.target - profile.rssi) * 0.12));
        const rssi = Math.round(profile.rssi);
        const history = initial ? [6, 4, 2].map(seconds => ({ t: start - seconds * 1000, v: Math.max(-99, Math.min(-35, rssi + Math.round(Math.sin(seconds + profile.index) * 3))) })) : [];
        capture({
          id: `demo-${profile.index}`, name: profile.name, rssi, txPower: profile.txPower,
          manufacturer: profile.manufacturer, services: profile.services ?? [],
          appearance: profile.appearance, firstSeen: initial ? start - 6000 : start, lastSeen: now, rssiHistory: [],
        }, 'demo', [...history, { t: now, v: rssi }], profile.companyId);
      }
    };
    emit(true);
    demoInterval.current = setInterval(() => emit(), 1000);
    setScanning(true);
    setNotice('DEMO: synthetic RSSI observations. No hardware is being scanned.');
  }, [capture]);

  const startScan = useCallback(async () => {
    if (!open) return;
    aiController.current?.abort(); setAnalyzing(false);
    releaseResources();
    const token = generation.current;
    setError(null); setNotice(null); setAnalysis(null); setDevices([]); setFocusId(null); setScanning(false);
    if (mode === 'demo') { startDemo(token); return; }
    const capabilities = browserCapabilities();
    if (!capabilities.secure || !capabilities.bleAvailable || typeof navigator === 'undefined' || !navigator.bluetooth) return;
    const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    if (connection) setNetwork({ effectiveType: connection.effectiveType, rtt: connection.rtt, downlink: connection.downlink });
    try {
      if (mode === 'beacon') {
        const experimental = navigator.bluetooth as Bluetooth & { requestLEScan?: (options: BluetoothLEScanOptions) => Promise<BluetoothLEScan> };
        if (typeof experimental.requestLEScan !== 'function') throw new Error('BLE beacon listening is not enabled. Enable chrome://flags/#enable-experimental-web-platform-features and restart Chrome, or use Picker mode.');
        const onAdvertisement = (event: Event) => { if (generation.current === token) advertisement(event as BluetoothAdvertisingEvent); };
        experimental.addEventListener('advertisementreceived', onAdvertisement);
        scanListener.current = () => experimental.removeEventListener('advertisementreceived', onAdvertisement);
        const activeScan = await experimental.requestLEScan({ acceptAllAdvertisements: true, keepRepeatedDevices: true });
        if (generation.current !== token || !mounted.current) { activeScan.stop(); return; }
        scan.current = activeScan;
        setScanning(true);
        setNotice('Listening for every BLE advertisement in range. Nearby devices may not advertise until they wake up.');
      } else {
        // requestDevice must be called directly from the user's click, before waiting for a promise.
        const selection = navigator.bluetooth.requestDevice({ acceptAllDevices: true });
        setScanning(true);
        setNotice('Choose a BLE device in the browser picker. Live RSSI requires watchAdvertisements support.');
        const selected = await selection;
        if (generation.current !== token || !mounted.current) return;
        setNotice(`Selected ${selected.name || 'BLE device'}. Waiting for advertisements…`);
        void watchDevice(selected, token);
      }
    } catch (reason) {
      if (!mounted.current || generation.current !== token) return;
      releaseResources(); setScanning(false); setNotice(null);
      if (!(reason instanceof DOMException && reason.name === 'NotFoundError')) {
        setError(reason instanceof Error ? reason.message : 'BLE scan could not start.');
      }
    }
  }, [open, mode, advertisement, releaseResources, startDemo, watchDevice]);

  const analyze = useCallback(async () => {
    if (analyzing || !devices.length || !mounted.current) return;
    aiController.current?.abort();
    const controller = new AbortController(); aiController.current = controller;
    setAnalyzing(true); setAnalysis(null); setError(null);
    const requestTimer = setTimeout(() => controller.abort(), 16000);
    const context: { lat?: number; lng?: number; effectiveType?: string; atTime: string } = { atTime: new Date().toISOString() };
    if (userLocation) { context.lat = userLocation.lat; context.lng = userLocation.lng; }
    if (network?.effectiveType) context.effectiveType = network.effectiveType;
    try {
      const response = await fetch('/api/radio/analyze', {
        method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context,
          devices: devices.slice(0, 40).map(device => ({ name: device.name, rssi: device.rssi, manufacturer: device.manufacturer, services: device.services, appearance: device.appearance, history: device.rssiHistory })),
        }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? 'Analysis limit reached. Wait one minute.' : `Analysis unavailable (${response.status}).`);
      const result = await response.json() as AnalysisResult;
      if (!mounted.current || controller.signal.aborted || !Array.isArray(result.devices)) return;
      setAnalysis(result);
      setDevices(previous => previous.map((device, index) => {
        const finding = result.devices.find(item => item.id === `radio-${index + 1}`);
        return finding ? { ...device, class: finding.class, confidence: finding.confidence, ai: { class: finding.class, summary: finding.summary, risk: finding.risk, tags: finding.tags } } : device;
      }));
    } catch (reason) {
      if (mounted.current && !controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Analysis failed. Local observations are still available.');
    } finally {
      clearTimeout(requestTimer);
      if (mounted.current && aiController.current === controller) setAnalyzing(false);
    }
  }, [analyzing, devices, userLocation, network]);

  if (!open) return null;
  const strongest = [...devices].sort((a, b) => (smoothRssi(b.rssiHistory) ?? b.rssi) - (smoothRssi(a.rssiHistory) ?? a.rssi))[0];
  const focused = devices.find(device => device.id === focusId) ?? strongest;
  const modeUnavailable = mode !== 'demo' && (!secure || !bleAvailable);
  const strip = focused?.rssiHistory.slice(-120) ?? [];
  const rows = 20;
  const minDb = -100;
  const dbSpan = 60;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}
      className={`glass-panel fixed right-4 top-16 z-[60] w-[390px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-7.5rem)] md:max-h-[calc(100dvh-5rem)] flex flex-col overflow-hidden pointer-events-auto ${mode === 'demo' ? 'border border-dashed border-[var(--gold-primary)]' : ''}`}
      style={{ background: 'var(--bg-primary)', border: mode === 'demo' ? '1px dashed var(--gold-primary)' : '1px solid rgba(255,255,255,0.09)', boxShadow: '0 18px 50px rgba(0,0,0,0.45)' }}
      aria-label="AI Radio Wave Scanner"
    >
      <header className="px-3 py-3 border-b border-white/5 flex items-center gap-2 bg-black/25 shrink-0">
        <Radar className="w-4 h-4 text-[var(--cyan-primary)] shrink-0" />
        <div className="flex-1 min-w-0">
          <h2 className="text-[11px] font-mono font-bold tracking-wider text-[var(--text-primary)]">AI RADIO SCANNER · 2.4 GHz</h2>
          <p className="text-[9px] font-mono text-[var(--text-muted)] tracking-widest mt-0.5">BLE ADVERTISEMENT INTELLIGENCE</p>
        </div>
        {mode === 'demo' && <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--gold-primary)]/10 text-[var(--gold-primary)] border border-[var(--gold-primary)]/30">DEMO</span>}
        <button onClick={() => { aiController.current?.abort(); stopScan(); onClose(); }} aria-label="Close radio scanner" className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5"><X className="w-4 h-4" /></button>
      </header>

      <div className="px-3 pt-2.5 flex flex-wrap gap-1 shrink-0">
        {modes.map(item => <button key={item.id} disabled={scanning || analyzing} onClick={() => setMode(item.id)} className="flex-1 px-1.5 py-1.5 rounded-md text-[9px] font-mono font-bold tracking-wider disabled:opacity-40 transition-colors" style={{ color: mode === item.id ? (item.id === 'demo' ? 'var(--gold-primary)' : 'var(--cyan-primary)') : 'var(--text-muted)', background: mode === item.id ? (item.id === 'demo' ? 'rgba(255,183,77,0.1)' : 'rgba(0,230,255,0.08)') : 'rgba(255,255,255,0.02)', border: `1px solid ${mode === item.id ? (item.id === 'demo' ? 'rgba(255,183,77,0.3)' : 'rgba(0,230,255,0.2)') : 'rgba(255,255,255,0.04)'}` }}>{item.label}</button>)}
      </div>
      <div className="px-3 py-2 flex gap-2 shrink-0">
        <button onClick={() => { if (scanning) stopScan(); else void startScan(); }} disabled={modeUnavailable || analyzing} className="flex-1 py-2 rounded-lg flex items-center justify-center gap-2 text-[10px] font-mono font-bold tracking-wider disabled:opacity-35" style={{ color: scanning ? '#FF6B6B' : 'var(--cyan-primary)', background: scanning ? 'rgba(255,107,107,0.06)' : 'rgba(0,230,255,0.1)', border: '1px solid rgba(0,230,255,0.15)' }}>
          {scanning ? <Square className="w-3 h-3" /> : mode === 'demo' ? <Sparkles className="w-3 h-3" /> : <BluetoothSearching className="w-3 h-3" />}
          {scanning ? 'STOP SCAN' : mode === 'demo' ? 'START DEMO' : mode === 'picker' ? 'PICK BLE DEVICE' : 'START SCAN'}
        </button>
        <button onClick={() => { stopScan(); setDevices([]); setAnalysis(null); setFocusId(null); }} disabled={!devices.length || analyzing} className="px-2.5 rounded-lg text-[9px] font-mono tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 border border-white/5">CLEAR</button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto styled-scrollbar px-3 pb-3 space-y-2.5">
        {!secure && <div className="p-2 rounded-lg border border-[var(--gold-primary)]/20 bg-[var(--gold-primary)]/5 text-[9px] font-mono leading-relaxed text-[var(--gold-primary)]">HTTPS or localhost required. Browser BLE is unavailable on an insecure page; Demo mode remains available.</div>}
        {secure && !bleAvailable && <div className="p-2 rounded-lg border border-white/10 text-[9px] font-mono leading-relaxed text-[var(--text-muted)]">navigator.bluetooth is unavailable. Use compatible Chrome/Edge with Bluetooth enabled, or try Demo mode.</div>}
        {mode === 'beacon' && secure && bleAvailable && <p className="text-[9px] font-mono text-[var(--text-muted)] leading-relaxed">Chrome beacon listening requires <span className="text-[var(--gold-primary)]">chrome://flags/#enable-experimental-web-platform-features</span> plus a browser restart. Permission is requested only when you start.</p>}
        {mode === 'demo' && <p className="text-[9px] font-mono text-[var(--gold-primary)] leading-relaxed">SYNTHETIC DEMO — no nearby hardware is scanned. Generated RSSI, classifications and findings are for interface evaluation only.</p>}
        {mode === 'picker' && <p className="text-[9px] font-mono text-[var(--text-muted)] leading-relaxed">The browser picker exposes only devices you select, not a Wi-Fi or all-BLE inventory. RSSI is observed without pairing or reading GATT.</p>}
        {notice && <p role="status" className="text-[9px] font-mono text-[var(--cyan-primary)] leading-relaxed">{notice}</p>}
        <AnimatePresence>{error && <motion.div role="alert" className="p-2 rounded-lg border border-red-500/20 bg-red-500/5 flex gap-2 text-[9px] font-mono text-red-300 leading-relaxed"><AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" /><span className="flex-1 break-words">{error}</span><button aria-label="Dismiss error" onClick={() => setError(null)}><X className="w-3 h-3" /></button></motion.div>}</AnimatePresence>

        {focused && <section className="rounded-xl bg-black/20 border border-white/5 p-2.5">
          <div className="flex items-center justify-between gap-2 mb-2"><span className="text-[9px] font-mono font-bold tracking-widest text-[var(--text-muted)]">RSSI STRIP · {focused === strongest ? 'STRONGEST' : 'FOCUS'}</span><span className="text-[9px] font-mono text-[var(--cyan-primary)] truncate max-w-[150px]">{focused.name}</span></div>
          <svg viewBox="0 0 242 94" className="w-full h-[94px]" role="img" aria-label="Waterfall strip of RSSI samples over time, strongest at the top">
            <title>RSSI over time: {focused.name}</title>
            {Array.from({ length: 5 }, (_, index) => <g key={index}><line x1="29" x2="240" y1={2 + index * 20} y2={2 + index * 20} stroke="rgba(255,255,255,0.05)" /><text x="0" y={5 + index * 20} fill="var(--text-muted)" fontSize="7" fontFamily="monospace">{minDb + dbSpan - index * 15}</text></g>)}
            {strip.length ? strip.map((sample, index) => {
              const bin = Math.max(0, Math.min(rows - 1, Math.floor((minDb + dbSpan - sample.v) / 3)));
              const strength = signalQuality(sample.v);
              return <rect key={`${sample.t}-${index}`} x={30 + index * (210 / Math.max(1, strip.length))} y={2 + bin * 4.5} width={Math.max(1.2, 210 / Math.max(1, strip.length) - 0.3)} height={3.6} rx={0.7} fill={mode === 'demo' ? '#FFB74D' : '#00E6FF'} opacity={0.16 + strength * 0.84} />;
            }) : <text x="72" y="47" fill="var(--text-muted)" fontSize="9" fontFamily="monospace">AWAITING RSSI SAMPLES</text>}
            <line x1="29" x2="29" y1="0" y2="94" stroke="rgba(255,255,255,0.1)" />
            <text x="31" y="92" fill="var(--text-muted)" fontSize="7" fontFamily="monospace">OLDER</text><text x="205" y="92" fill="var(--text-muted)" fontSize="7" fontFamily="monospace">LIVE →</text>
          </svg>
          <p className="text-[9px] font-mono text-[var(--text-muted)] mt-1">dBm by signal strength · newest at right · no RF direction</p>
        </section>}

        <div className="flex items-center justify-between"><h3 className="text-[9px] font-mono font-bold tracking-widest text-[var(--text-muted)]">OBSERVED ADVERTISEMENTS</h3><span className="text-[9px] font-mono text-[var(--cyan-primary)]">{devices.length} / 40</span></div>
        {!devices.length ? <div className="py-7 text-center text-[var(--text-muted)]"><ScanLine className="w-7 h-7 mx-auto mb-2 opacity-30 text-[var(--cyan-primary)]" /><p className="text-[10px] font-mono tracking-wider">NO RADIO OBSERVATIONS YET</p><p className="text-[9px] font-mono mt-1.5 leading-relaxed">Start BLE listening or evaluate with a clearly marked demo.<br />This is not a hardware SDR spectrum sweep.</p></div> : devices.map(device => {
          const Icon = CLASS_ICONS[device.class] ?? Bluetooth;
          const color = CLASS_COLORS[device.class];
          const quality = signalQuality(smoothRssi(device.rssiHistory) ?? device.rssi);
          const isFocused = focused?.id === device.id;
          return <button key={device.id} onClick={() => setFocusId(device.id)} aria-pressed={isFocused} className="w-full rounded-xl text-left p-2.5 transition-colors" style={{ background: isFocused ? `${color}08` : 'rgba(255,255,255,0.018)', border: `1px solid ${isFocused ? `${color}35` : 'rgba(255,255,255,0.05)'}` }}>
            <div className="flex items-start gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5" style={{ color, background: `${color}0d`, border: `1px solid ${color}18` }}><Icon className="w-3.5 h-3.5" /></div>
              <div className="flex-1 min-w-0"><div className="flex items-center gap-1.5"><span className="text-[10px] font-mono font-bold text-[var(--text-primary)] truncate">{device.name}</span>{device.ai?.risk && <span className="text-[8px] font-mono px-1 py-0.5 rounded uppercase" style={{ color: device.ai.risk === 'high' ? '#FF6B6B' : device.ai.risk === 'medium' ? 'var(--gold-primary)' : 'var(--text-muted)', background: device.ai.risk === 'high' ? 'rgba(255,107,107,0.1)' : 'rgba(255,183,77,0.08)' }}>{device.ai.risk}</span>}</div><div className="flex items-center gap-1.5 mt-1 flex-wrap"><span className="text-[8px] font-mono tracking-wider" style={{ color }}>{device.class.toUpperCase()}</span><span className="text-[8px] font-mono text-[var(--text-muted)]">{device.manufacturer || 'Vendor unknown'}</span>{mode === 'demo' && <span className="text-[8px] font-mono text-[var(--gold-primary)]">SYNTHETIC</span>}</div></div>
              <svg viewBox="0 0 76 22" className="w-[60px] h-[22px] shrink-0 mt-1" aria-hidden="true"><path d={sparklinePath(device.rssiHistory)} fill="none" stroke={mode === 'demo' ? '#FFB74D' : color} strokeWidth="1.5" /></svg>
            </div>
            <div className="flex items-center justify-between gap-3 mt-2 text-[9px] font-mono"><span className="text-[var(--text-primary)]">{device.rssi} dBm</span><span className="text-[var(--text-muted)]" title={device.txPower == null ? 'TX power unknown; using an assumed -59 dBm reference' : 'Log-distance model estimate, not GPS'}>{formatDistance(device)} {device.txPower == null ? '(REF)' : 'EST'}</span><span className="text-[var(--text-muted)]">{Math.round(device.confidence * 100)}% CLS</span></div>
            <div className="h-1 rounded-full bg-white/5 mt-1.5 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${quality * 100}%`, background: mode === 'demo' ? 'var(--gold-primary)' : color }} /></div>
            {device.ai?.summary && <p className="text-[9px] font-mono text-[var(--text-muted)] leading-relaxed mt-2">{device.ai.summary}</p>}
          </button>;
        })}

        {analysis && <section className="rounded-xl p-2.5 border border-[var(--cyan-primary)]/15 bg-[var(--cyan-primary)]/5 space-y-2">
          <div className="flex items-center justify-between"><h3 className="text-[9px] font-mono font-bold tracking-widest text-[var(--cyan-primary)]">ASSESSMENT</h3><span className="text-[8px] font-mono text-[var(--text-muted)]">{analysis.ai ? 'GEMINI + HEURISTICS' : 'HEURISTICS ONLY'}</span></div>
          <p className="text-[10px] font-mono text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap break-words">{analysis.overview}</p>
          <p className="text-[8px] font-mono text-[var(--text-muted)]">AI assessments are probabilistic and may be wrong. No hidden devices, direction, or intent are inferred as facts.</p>
        </section>}
        <section className="rounded-lg border border-white/5 p-2.5 text-[9px] font-mono text-[var(--text-muted)] leading-relaxed space-y-1">
          <p className="font-bold tracking-wider text-[var(--text-primary)]">HARDWARE / BROWSER LIMITS</p>
          <p>Mode: <span className="text-[var(--cyan-primary)]">BLE 2.4 GHz</span>. Only BLE advertisements are measured. Web pages cannot enumerate all nearby devices, access raw SDR samples, or sweep Wi-Fi channels.</p>
          <p>RTL-SDR / USB dongles require local drivers and software; they are not reachable from a web page. Wi-Fi scan results and USB hardware details are not exposed by the browser.</p>
          <p>{network ? `Connection context: ${network.effectiveType || 'type n/a'} · ${network.rtt ?? '?'} ms RTT · ${network.downlink ?? '?'} Mbps.` : 'No connection context sampled.'} This is internet context, NOT a radio scan.</p>
          <p>Analysis sends advertised metadata, recent RSSI samples, and your current location if provided. Demo observations are not physical evidence.</p>
        </section>
      </div>

      <footer className="border-t border-white/5 bg-black/30 p-3 shrink-0 space-y-2">
        <button onClick={() => void analyze()} disabled={!devices.length || analyzing} className="w-full py-2 rounded-lg flex items-center justify-center gap-2 text-[10px] font-mono font-bold tracking-wider text-[var(--cyan-primary)] bg-[var(--cyan-primary)]/10 border border-[var(--cyan-primary)]/20 disabled:opacity-35">{analyzing ? <><ScanLine className="w-3.5 h-3.5 animate-pulse" />ANALYZING · 15S MAX</> : <><Sparkles className="w-3.5 h-3.5" />AI ANALYZE</>}</button>
        <button onClick={() => { onPlotDevices(dedupeByProximity(devices)); setNotice(userLocation ? 'Approximate vicinity only. Devices are not triangulated and do not have their own GPS positions.' : 'Plotted at the dashboard view only: no user GPS fix. No device triangulation was performed.'); }} disabled={!devices.length || analyzing} className="w-full py-1.5 rounded-lg flex items-center justify-center gap-2 text-[9px] font-mono font-bold tracking-wider text-[var(--gold-primary)] bg-[var(--gold-primary)]/5 border border-[var(--gold-primary)]/15 disabled:opacity-35"><MapPin className="w-3 h-3" />PLOT ON MAP · APPROXIMATE VICINITY</button>
      </footer>
    </motion.aside>
  );
}
