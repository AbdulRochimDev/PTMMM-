import React from 'react';

const TARGET = process.env.TELEMETRY_TARGET === 'supabase' ? 'supabase' : 'sheets';

async function getDataSheets() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/api/sheets/report`, { cache: 'no-store' });
  if (!res.ok) return { error: `HTTP ${res.status}` };
  return res.json();
}

import { createClient } from '@supabase/supabase-js';

async function getDataSupabase() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE!;
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  // KPI: total scan hari ini
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { data: scansToday, error: err1 } = await supabase
    .from('scan_event')
    .select('id', { count: 'exact', head: true })
    .gte('ts', start.toISOString());

  // Ping terakhir per driver (ambil 20 terakhir)
  const { data: pings, error: err2 } = await supabase
    .from('tracking_ping')
    .select('driver_id, ts, lat, lon')
    .order('ts', { ascending: false })
    .limit(50);

  // Tabel Scan Terbaru (20 baris)
  const { data: scans, error: err3 } = await supabase
    .from('scan_event')
    .select('ts, value, actor, warehouse_id')
    .order('ts', { ascending: false })
    .limit(20);

  // Driver Aktif (ping < 10 menit)
  const now = Date.now();
  const activeCutoff = now - 10 * 60 * 1000;
  const active = (pings || []).filter(p => new Date(p.ts).getTime() >= activeCutoff);

  return {
    kpiTodayScan: scansToday?.length ?? 0,
    lastPingPerDriver: pings || [],
    scans: scans || [],
    driversActive: active,
    error: err1?.message || err2?.message || err3?.message || undefined
  };
}

export default async function DashboardPage() {
  const data = TARGET === 'supabase' ? await getDataSupabase() : await getDataSheets();

  if ((data as any).error) {
    return (
      <div className="card mt-4">
        <h1>Dashboard</h1>
        <p>Mode: {TARGET}</p>
        <p className="error">Error: {(data as any).error}</p>
      </div>
    );
  }

  const { kpiTodayScan = 0, lastPingPerDriver = [], scans = [], driversActive = [] } = data as any;

  return (
    <div className="stack mt-4">
      <div className="card">
        <h1>Dashboard Monitoring</h1>
        <p>Mode: {TARGET}</p>

        <section>
          <h2>KPI</h2>
          <div className="grid grid-cols-2">
            <div className="card">
              <h3>Total Scan Hari Ini</h3>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{kpiTodayScan}</div>
            </div>
            <div className="card">
              <h3>Driver Aktif (&lt;10 menit)</h3>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{driversActive.length}</div>
            </div>
          </div>
        </section>

        <section>
          <h2>Scan Terbaru</h2>
          <table className="table" aria-label="Tabel scan terbaru">
            <caption>20 baris terbaru</caption>
            <thead>
              <tr><th>TS</th><th>Value</th><th>Actor</th><th>WH</th></tr>
            </thead>
            <tbody>
              {(scans || []).map((s: any, i: number) => (
                <tr key={i}>
                  <td>{s.ts}</td>
                  <td>{s.value}</td>
                  <td>{s.actor}</td>
                  <td>{s.warehouse_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2>Ping Terakhir per Driver</h2>
          <table className="table" aria-label="Tabel ping terakhir per driver">
            <caption>50 ping terakhir</caption>
            <thead>
              <tr><th>Driver</th><th>TS</th><th>Lat</th><th>Lon</th></tr>
            </thead>
            <tbody>
              {(lastPingPerDriver || []).map((p: any, i: number) => (
                <tr key={i}>
                  <td>{p.driver_id || '-'}</td>
                  <td>{p.ts}</td>
                  <td>{p.lat}</td>
                  <td>{p.lon}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}