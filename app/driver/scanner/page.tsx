"use client";
import React, { useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Toast from '../../../components/ui/Toast';

// Hindari akses process.env di render; gunakan konfigurasi klien via useEffect + ref
type ClientConfig = { target: 'sheets' | 'supabase'; endpoint: string };
const cfgRef = { current: { target: 'sheets', endpoint: '/api/sheets/scan' } as ClientConfig };

type Warehouse = 'WH-1' | 'WH-2';
type ScanMode = 'CHECKIN' | 'PICK' | 'PACK' | 'SHIP' | 'POD';

// Regex validasi untuk value (contoh label/pesanan). Bisa diubah sesuai operasional.
const DEFAULT_REGEX = /^(CHECKIN|PICK|PACK|SHIP|POD)-[A-Z0-9-]{6,}$/;
const REGEX_HELP = 'Format: <MODE>-<KODE>, contoh: PICK-ABC12345';

export default function ScannerPage() {
  const [supported, setSupported] = useState<boolean>(false);
  const [value, setValue] = useState<string>('');
  const [orderId, setOrderId] = useState<string>('');
  const [warehouseId, setWarehouseId] = useState<Warehouse>('WH-1');
  const [actor, setActor] = useState<string>('admin01');
  const [mode, setMode] = useState<ScanMode>('PICK');
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const detectorRef = useRef<any>(null);
  const [installEvt, setInstallEvt] = useState<any>(null);
  const [swReady, setSwReady] = useState(false);
  const [modeLabel, setModeLabel] = useState<string>('-');
  const [regexOk, setRegexOk] = useState<boolean>(true);

  // IndexedDB queue sederhana
  const dbName = 'wms-driver';
  const storeName = 'scan-queue';
  function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function addQueue(item: any) {
    const db = await openDB();
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).add(item);
    return new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async function listQueue() {
    const db = await openDB();
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    return new Promise<any[]>((res, rej) => {
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
  }
  async function clearQueue(ids: number[]) {
    const db = await openDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    ids.forEach(id => store.delete(id));
    return new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  useEffect(() => {
    // BarcodeDetector support detection
    // @ts-ignore
    if (typeof window !== 'undefined' && window.BarcodeDetector) {
      setSupported(true);
      // @ts-ignore
      detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
    }
    // Service Worker register
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then(() => setSwReady(true)).catch(() => setSwReady(false));
    }
    // Konfigurasi klien stabil setelah mount
    try {
      const target = process.env.TELEMETRY_TARGET === 'supabase' ? 'supabase' : 'sheets';
      const endpoint = target === 'supabase' ? '/api/iot/scan' : '/api/sheets/scan';
      cfgRef.current = { target, endpoint };
      setModeLabel(target);
    } catch {}
    // A2HS banner
    const handler = (e: any) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    // validasi regex realtime
    const modePrefix = mode;
    const pattern = new RegExp(`^(${modePrefix})-[A-Z0-9-]{6,}$`);
    setRegexOk(pattern.test(value.trim()));
  }, [value, mode]);

  const onScan = async () => {
    setToast(null);
    if (!supported || !detectorRef.current) {
      setToast({ msg: 'BarcodeDetector tidak tersedia, gunakan input manual.', type: 'error' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas ctx missing');
      // ambil satu frame
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      const bitmap = await createImageBitmap(canvas);
      const codes = await detectorRef.current.detect(bitmap);
      stream.getTracks().forEach(t => t.stop());
      if (codes?.length) {
        const raw = codes[0].rawValue || '';
        // normalisasi: jika raw tidak mencantumkan mode di prefix, tambahkan
        const hasMode = /^(CHECKIN|PICK|PACK|SHIP|POD)-/.test(raw);
        setValue(hasMode ? raw : `${mode}-${raw}`);
      } else {
        setToast({ msg: 'Tidak ada barcode terdeteksi.', type: 'error' });
      }
    } catch (e: any) {
      setToast({ msg: e?.message || 'Gagal memindai', type: 'error' });
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setToast(null);
    try {
      const payload = {
        value,
        order_id: orderId || undefined,
        warehouse_id: warehouseId,
        actor,
        mode
      };
      const res = await fetch(cfgRef.current.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': `${actor}-${warehouseId}` },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setToast({ msg: 'Berhasil mengirim scan', type: 'success' });
      setValue('');
      setOrderId('');
    } catch (e: any) {
      // Offline: simpan ke queue
      await addQueue({ ts: Date.now(), payload: { value, order_id: orderId || undefined, warehouse_id: warehouseId, actor, mode }, endpoint: cfgRef.current.endpoint });
      setToast({ msg: 'Offline: disimpan ke antrean lokal', type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  // Flush antrean saat online
  useEffect(() => {
    async function flush() {
      try {
        const items = await listQueue();
        if (!items.length) return;
        const ids: number[] = [];
        for (const item of items) {
          const res = await fetch(item.endpoint || cfgRef.current.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-device-id': `${actor}-${warehouseId}` }, body: JSON.stringify(item.payload) });
          if (res.ok) ids.push(item.id);
        }
        if (ids.length) {
          await clearQueue(ids);
          setToast({ msg: `Mengirim antrean: ${ids.length} item`, type: 'success' });
        }
      } catch {}
    }
    const onlineHandler = () => { if (navigator.onLine) flush(); };
    window.addEventListener('online', onlineHandler);
    return () => window.removeEventListener('online', onlineHandler);
  }, [actor, warehouseId]);

  return (
    <div className="stack mt-4">
      <div className="card">
        <h1>Driver: Scanner</h1>
        <p>Mode: {modeLabel}</p>
        {!swReady && <small className="help">SW belum aktif — cache offline terbatas</small>}
        {installEvt && (
          <div className="banner">
            <span>Pasang sebagai Aplikasi (PWA)</span>
            <Button onClick={() => installEvt.prompt()}>Add to Home Screen</Button>
          </div>
        )}
        <div className="stack mt-3">
          <Button onClick={onScan} disabled={busy} aria-label="Scan barcode" title="Scan barcode">
            Scan
          </Button>
          <small className="help">{supported ? 'BarcodeDetector tersedia' : 'BarcodeDetector tidak tersedia (fallback input manual)'}</small>
        </div>

        <form onSubmit={onSubmit} className="stack" style={{ maxWidth: 520 }}>
          <Input label="Value" value={value} onChange={e => setValue(e.target.value)} required id="scan-value" helpText={REGEX_HELP} />
          {!regexOk && <small className="help" style={{ color: 'var(--color-error)' }}>Value tidak sesuai pola untuk mode {mode}</small>}
          <Input label="Order ID (opsional)" value={orderId} onChange={e => setOrderId(e.target.value)} id="order-id" />
          <Select label="Warehouse" value={warehouseId} onChange={e => setWarehouseId(e.target.value as Warehouse)} id="warehouse">
            <option value="WH-1">WH-1</option>
            <option value="WH-2">WH-2</option>
          </Select>
          <Input label="Actor" value={actor} onChange={e => setActor(e.target.value)} id="actor" />
          <Select label="Scan Mode" value={mode} onChange={e => setMode(e.target.value as ScanMode)} id="scan-mode">
            {(['CHECKIN','PICK','PACK','SHIP','POD'] as ScanMode[]).map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </Select>

          <div className="stack">
            <Button type="submit" disabled={busy || !value || !regexOk} loading={busy}>Kirim</Button>
            <div className="status" aria-live="polite" />
          </div>
        </form>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}