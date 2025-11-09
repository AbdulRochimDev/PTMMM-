# WMS_Logistik_PTM — Integration Checklist (End-to-End)
Last-Update: 2025-11-07T13:51:43.829835

## A. Environment & Secrets (Vercel)
- [ ] `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (front-end)
- [ ] `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE` (server-only)
- [ ] `REPORT_READ_TOKEN` (endpoint laporan read-only)
- [ ] (Opsional) Google Sheets: `GS_CLIENT_EMAIL`, `GS_PRIVATE_KEY`, `GS_SHEET_ID`
- [ ] (Opsional) MQTT: `NEXT_PUBLIC_MQTT_URL`, `NEXT_PUBLIC_MQTT_USERNAME`, `NEXT_PUBLIC_MQTT_PASSWORD`
- [ ] (Opsional) Notifikasi: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

## B. Database (Supabase)
- [ ] Import `schema.sql`
- [ ] Import `migrations_multi_warehouse.sql`
- [ ] Import `policies.sql` (lalu tambahkan aturan multi-warehouse jika perlu)
- [ ] Buat minimal: `organization`, `warehouse` (2 contoh), `users` (admin/gudang/kurir)
- [ ] Hubungkan user ke gudang melalui `warehouse_member`
- [ ] Pastikan view & RPC: `vw_stock_aging`, `vw_outbound_otd`, `latest_pings()`

## C. Data Binding (Warehouse Scope)
- [ ] Kolom `warehouse_id` di: `location`, `lot`, `so`, `shipment`, `driver` sudah terisi
- [ ] Index per warehouse OK (cek `idx_*_wh` ada)
- [ ] RLS: gudang hanya lihat gudang yang diikutinya; driver hanya shipment sendiri

## D. API Routes (Vercel)
- [ ] `/api/reports/*` respon `array-of-arrays` (untuk Apps Script setValues)
- [ ] `/api/map/*` hanya expose kolom aman (no PII driver), rate-limited
- [ ] `/api/public/tracking/:token` validasi token + delay lokasi 2–5 menit
- [ ] `/api/iot/telemetry` terima lat/lon/speed/battery + shipment_id (opsional)

## E. Scanner & PWA Driver
- [ ] PWA driver: GPS interval 10–20 dtk (bergerak) / 1–5 mnt (idle)
- [ ] Scan QR: Shipment, LOT, BIN, POD → tabel `scan_event`
- [ ] Upload POD foto ke Supabase Storage (bucket `pod_photos`)

## F. Reporting
- [ ] Google Sheets (Pull): Apps Script menulis ke tab `StockAging`, `StockMove_Audit`, `Outbound_OTD`
- [ ] Google Sheets (Push): event `stock_move`/`pod` menulis baris audit (opsional)
- [ ] Looker Studio: konektor PostgreSQL ke view + refresh 30 menit

## G. Security & Observability
- [ ] JWT Supabase aktif, session driver terikat ke resource RLS
- [ ] Public token panjang (>=24), expires 7 hari, revoke saat shipment closed
- [ ] Logging error untuk API routes (serverless logs)
- [ ] Telemetry ping non-200 → retry/backoff di klien

## H. Go-Live Test Plan
- [ ] Skenario multi-gudang (Gudang 1 & Gudang 2) — visibilitas terpisah
- [ ] Skenario multi-driver — masing-masing hanya lihat tugas sendiri
- [ ] FEFO picking: alok lot dengan exp terdekat
- [ ] Public tracking dapat dibuka & auto-expire
- [ ] Laporan harian terkirim ke Sheets
