# ARCHITECTURE.md
**WMS_Logistik_PTM — Arsitektur Lengkap**  
_Last updated: 2025-11-07 14:10:18 UTC_

## 🎯 Tujuan & Scope
Mendefinisikan komponen utama, alur data, integrasi pihak ketiga, skalabilitas & failover.

## 1) Komponen
- **Frontend (Vercel/Next.js)**: Admin, Gudang, Driver PWA, Public Tracking
- **Backend Services (API Routes)**: `/api/reports/*`, `/api/map/*`, `/api/public/tracking/*`, `/api/iot/telemetry`
- **Database (Supabase Postgres)**: skema WMS + RLS + view/RPC
- **Auth (Supabase)**: JWT, role-based, multi-warehouse
- **Storage (Supabase)**: foto POD, arsip
- **Integrasi**: Google Sheets, Looker Studio, (opsional) MQTT Broker

## 2) Diagram Arsitektur (ASCII)
```
Driver PWA --HTTPS--> /api/iot/telemetry --> tracking_ping (Supabase)
                      /api/public/tracking/[token] --> data publik (delay+round)
                      /api/reports/* --> Sheets (pull)
                      /api/map/* --> map layers
                                   |
                                   +--> Supabase (DB/Auth/Storage, RLS)
ESP8266+GPS --MQTT--> Broker --bridge--> /api/iot/telemetry
Looker Studio <-- PostgreSQL Connector <-- Supabase Views
```

## 3) Alur Data
1. **IoT/Driver** → telemetry → tabel `tracking_ping`
2. **Public Tracking** → validasi token → ambil shipment, stops, latest ping (delayed)
3. **Gudang** → scan event → `scan_event` + `stock_move`
4. **Reporting** → view SQL → Sheets/Looker

## 4) Skalabilitas
- **Autoscale** serverless API (Vercel)
- Index per `warehouse_id`, `ts` (telemetry) → query cepat
- **Cache** untuk public page (TTL pendek); **materialized views** untuk KPI berat
- Sharding & partitioning (lanjut) jika frekuensi telemetry tinggi

## 5) Failover Mechanisms
- Client retry (exponential backoff) untuk telemetry
- Dead-letter storage (opsional) jika insert gagal
- Backup harian DB; recovery plan
- Fallback MQTT → HTTPS

## 6) Keamanan
- RLS per peran & warehouse
- Token publik dengan expiry, delay & pembulatan koordinat
- Service Role hanya di server
- Rate limit endpoint publik

## 🧪 Test Cases
- Telemetry valid → insert sukses
- Token kedaluwarsa → 410 Gone
- RLS: driver hanya bisa baca shipment sendiri

## 🧰 Troubleshooting
- Spike error 5xx → cek Vercel logs & aktifkan notifikasi
- Query lambat → tambahkan index + batasi kolom yang ditarik

## 🔗 Referensi
- Supabase RLS, Vercel Serverless, Looker Studio Postgres Connector
