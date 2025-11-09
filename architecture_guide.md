# Architecture & Workflow Guide – GPS_WMS_System_Final (MVP)

> Dokumen ini adalah ringkasan **arsitektur** dan **workflow** agar mudah dipahami AI & tim dev/ops.
> Stack: **Vercel (Next.js)** + **Supabase (Postgres/Auth/Storage)** + **PWA Driver GPS** (+ MQTT opsi).

## 1. Komponen
- **Frontend (Vercel/Next.js)**: Admin/Gudang/Driver/Public Tracking
- **Backend**: Next.js API Routes (serverless)
- **Database**: Supabase Postgres (+ Auth, Storage)
- **IoT**: MQTT Broker EMQX/HiveMQ (opsional) atau HTTPS langsung dari HP driver
- **Laporan**: Google Sheets (Apps Script pull/push) & Looker Studio (Postgres connector)

## 2. Alur Data (Sederhana)
1) Driver PWA -> `/api/iot/telemetry` -> `tracking_ping`
2) Gudang scan LOT/BIN/Shipment -> `/api/scan` -> `scan_event` + `stock_move`
3) Allocator FEFO -> `pick_task + pick_line`
4) Shipment + route_stop -> Driver start trip -> GPS loop -> POD (scan + foto)
5) Public link `/t/<token>` menampilkan status/ETA dengan privasi (delay/bulat koordinat)
6) Laporan: Supabase views -> Sheets (pull/push) & Looker Studio

## 3. Tabel & Relasi Inti
Lihat `schema.sql` + `workflow_blueprint.yaml`:
- Master: `product`, `location`, `users`
- Stok: `lot`, `stock_move`
- Inbound: `asn`, `grn`, `grn_line`
- Outbound: `so`, `so_line`, `pick_task`, `pick_line`, `shipment`, `route_stop`
- Tracking & POD: `tracking_ping`, `pod`
- Publik & Log: `public_tracking`, `scan_event`

## 4. Keamanan
- Supabase Auth (JWT) + RLS per peran (`admin/gudang/kurir`)
- Endpoint laporan pakai `REPORT_READ_TOKEN` (read-only)
- Public tracking token panjang (24) + auto-expire + delay lokasi

## 5. Integrasi Sheets & Looker
- **Sheets Pull**: `/api/reports/*` kembalikan array-of-arrays -> Apps Script `setValues()`
- **Sheets Push**: Google Service Account -> append baris ke tab audit
- **Looker Studio**: konektor PostgreSQL ke views (`vw_*`) + refresh 30 menit

## 6. PWA Driver (GPS + POD)
- Geolocation API -> kirim posisi tiap 10–20 detik (bergerak) / 1–5 menit (idle)
- Scan QR Shipment/POD + upload foto ke Supabase Storage
- Hanya akses shipment milik driver (RLS)

## 7. API Peta
- `/api/map/pings` -> RPC `latest_pings()` (ping terakhir per armada)
- `/api/map/routes` -> polyline dari `tracking_ping` (window 6 jam)
- `/api/map/stops` -> titik `route_stop` (status)

## 8. KPI
- Stock Accuracy, Aging, FEFO Compliance, OTD (depart & deliver), Drop Success Rate, Idle Time, Distance

## 9. Deployment Checklist
- Import `schema.sql` -> buat views/RPC -> aktifkan RLS
- Isi ENV di Vercel (SUPABASE_URL/KEY, SERVICE_ROLE, REPORT_READ_TOKEN, dsb.)
- Deploy Next.js -> test /driver, /admin, /t/<token>
- Setup Apps Script trigerring & Looker Studio connections

## 10. Roadmap Singkat
- Sprint-1: Fondasi DB/Auth/Inbound
- Sprint-2: WMS FEFO + scan
- Sprint-3: Outbound + GPS + POD + public link
- Sprint-4: Laporan + hardening (RLS, rate-limit, notifikasi)

— END —
