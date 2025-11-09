"use client";
import React, { useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Toast from '../../../components/ui/Toast';

// Hindari membaca process.env langsung di render untuk mengurangi hydration warning.
// Tetapkan konfigurasi dalam ref, diisi pada useEffect setelah mount.
type ClientConfig = {
  target: 'sheets' | 'supabase';
  endpoint: string;
  baseDelaySec: number; // detik
  coordDecimals: number; // 0..6
};

export default function GPSPage() {
  const [running, setRunning] = useState(false);
  const runningRef = useRef<boolean>(false);
  const [driverId, setDriverId] = useState('driver01');
  const [vehicleId, setVehicleId] = useState('VEH-01');
  const [status, setStatus] = useState<string>('');
  const [gpsBadge, setGpsBadge] = useState<'permission_denied' | 'ok' | 'no_support' | 'no_signal'>('no_support');
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [installEvt, setInstallEvt] = useState<any>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cfgRef = useRef<ClientConfig>({ target: 'sheets', endpoint: '/api/sheets/ping', baseDelaySec: 10, coordDecimals: 3 });
  const [modeLabel, setModeLabel] = useState<string>('-');
  const [delayRangeLabel, setDelayRangeLabel] = useState<string>('-');

  useEffect(() => {
    // SW register
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    // A2HS banner
    const handler = (e: any) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener('beforeinstallprompt', handler);

    // Konfigurasi client: evaluasi env dan siapkan label yang stabil setelah mount
    try {
      const target = process.env.TELEMETRY_TARGET === 'supabase' ? 'supabase' : 'sheets';
      const endpoint = target === 'supabase' ? '/api/iot/telemetry' : '/api/sheets/ping';
      // PUBLIC_* bukan rahasia; validasi kasar di klien + fallback aman
      const baseDelaySecRaw = Number(process.env.PUBLIC_LOCATION_DELAY_MIN || '10');
      const baseDelaySec = Number.isFinite(baseDelaySecRaw) ? Math.max(1, Math.min(300, Math.floor(baseDelaySecRaw))) : 10;
      const coordDecRaw = Number(process.env.PUBLIC_COORD_DECIMALS || '3');
      const coordDecimals = Number.isFinite(coordDecRaw) ? Math.max(0, Math.min(6, Math.floor(coordDecRaw))) : 3;
      cfgRef.current = { target, endpoint, baseDelaySec, coordDecimals };
      setModeLabel(target);
      setDelayRangeLabel(`${baseDelaySec}–${Math.round(baseDelaySec + baseDelaySec * 0.5)} detik`);
    } catch {}
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const sendPing = async (lat: number, lng: number) => {
    const { coordDecimals, endpoint } = cfgRef.current;
    const round = (n: number) => Number(clamp(n, -999999, 999999).toFixed(Math.max(0, Math.min(6, coordDecimals))));
    // Clamp lat/lng ke rentang valid sebelum kirim
    lat = clamp(round(lat), -90, 90);
    lng = clamp(round(lng), -180, 180);
    const payload: any = { lat, lng, driver_id: driverId, vehicle_id: vehicleId };
    const attemptSend = async (tryNo: number): Promise<Response> => {
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': `${driverId}-${vehicleId}` },
        body: JSON.stringify(payload)
      });
    };
    try {
      let lastErr: any = null;
      for (let i = 0; i < 3; i++) {
        const res = await attemptSend(i);
        if (res.ok) {
          setStatus('terkirim');
          setToast({ msg: 'Ping terkirim', type: 'success' });
          setLastSentAt(Date.now());
          return;
        }
        lastErr = new Error(`HTTP ${res.status}`);
        await new Promise(r => setTimeout(r, 500 * Math.pow(2, i))); // backoff eksponensial ringan
      }
      throw lastErr || new Error('gagal mengirim');
    } catch (e: any) {
      setStatus(e?.message || 'err');
      setToast({ msg: e?.message || 'Gagal mengirim lokasi', type: 'error' });
    }
  };

  const computeIntervalMs = () => {
    const base = Math.max(1, Math.min(300, cfgRef.current.baseDelaySec)); // guard 1..300 detik
    const baseMs = base * 1000;
    const jitter = Math.round(baseMs * 0.5);
    // ±50% jitter per siklus
    const delta = Math.round((Math.random() * 2 - 1) * jitter);
    return baseMs + delta;
  };

  const scheduleNextTick = () => {
    // Jika sudah dihentikan, jangan menjadwalkan timer baru
    if (!runningRef.current) return;
    // Bersihkan timer sebelumnya
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (!runningRef.current) return;
      if (!('geolocation' in navigator)) {
        setGpsBadge('no_support');
        setStatus('Perangkat tidak mendukung GPS');
        return runningRef.current ? scheduleNextTick() : undefined;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy: acc } = pos.coords;
          setGpsBadge('ok');
          setAccuracy(typeof acc === 'number' ? Math.round(acc) : null);
          sendPing(latitude, longitude).finally(() => {
            if (runningRef.current) scheduleNextTick();
          });
        },
        (err) => {
          setStatus(err?.message || 'gps error');
          setToast({ msg: err?.message || 'GPS error', type: 'error' });
          if (err?.code === 1) setGpsBadge('permission_denied');
          else setGpsBadge('no_signal');
          if (runningRef.current) scheduleNextTick();
        },
        { maximumAge: 0, enableHighAccuracy: true }
      );
    }, computeIntervalMs());
  };

  const start = () => {
    setStatus('');
    setToast(null);
    setRunning(true);
    runningRef.current = true;
    scheduleNextTick();
  };

  const stop = () => {
    setRunning(false);
    runningRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ msg: 'Pengiriman lokasi dihentikan', type: 'success' });
  };

  return (
    <div className="stack mt-4">
      <div className="card">
        <h1>Driver: GPS</h1>
        <p>Mode: {modeLabel}</p>
        {installEvt && (
          <div className="banner">
            <span>Pasang sebagai Aplikasi (PWA)</span>
            <Button onClick={() => installEvt.prompt()}>Add to Home Screen</Button>
          </div>
        )}
        <div className="grid" style={{ maxWidth: 520 }}>
          <Input label="Driver ID" value={driverId} onChange={e => setDriverId(e.target.value)} id="driver-id" />
          <Input label="Vehicle ID" value={vehicleId} onChange={e => setVehicleId(e.target.value)} id="vehicle-id" />
        </div>
        <div className="stack mt-3">
          {!running ? (
            <Button onClick={start}>Mulai Kirim Lokasi</Button>
        ) : (
          <Button variant="secondary" onClick={stop}>Stop Kirim Lokasi</Button>
        )}
          <small className="help">Interval ~{delayRangeLabel} menggunakan navigator.geolocation (±50% jitter per siklus; retry eksponensial bila gagal)</small>
          <div className="status">Status: {status || '-'} | Badge GPS: {gpsBadge} {accuracy !== null ? `(±${accuracy}m)` : ''} {lastSentAt ? `| Terkirim: ${new Date(lastSentAt).toLocaleTimeString()}` : ''}</div>
        </div>
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}