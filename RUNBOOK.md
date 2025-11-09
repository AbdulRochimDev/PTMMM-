# RUNBOOK.md
WMS_Logistik_PTM — Incident & Ops Runbook
Last updated: 2025-11-07 14:19:37 UTC

## 1) Deteksi & Klasifikasi
- P0: API /api/iot/telemetry gagal >50% dalam 5 menit atau 5xx rate >10/min.
- P1: Public tracking /t/[token] gagal >20% dalam 15 menit.
- P2: Laporan Sheets tertunda >2 jam.

## 2) Triage Cepat
- Cek Vercel Logs (serverless) dan Supabase Status.
- Ping health: GET /api/health (harus 200).

## 3) Prosedur P0 (Downtime ingestion telemetry)
1. Aktifkan fallback: HP driver retry interval 30–60 detik (konfigurasi PWA).
2. Jalankan redeploy Vercel ke commit stabil sebelumnya.
3. Validasi Supabase konektivitas dengan query sederhana.
4. Jika migrasi baru menyebabkan fail → jalankan rollback.sql (staging dulu).

## 4) Prosedur P1 (Public tracking degradasi)
1. Periksa token expiry/ revoked massal.
2. Naikkan delay lokasi (ENV PUBLIC_LOCATION_DELAY_MIN) sementara.
3. Aktifkan cache TTL 60–120 dtk.

## 5) Recovery
- Setelah pemulihan, lakukan synthetic test: kirim 5 ping dummy, buka 3 token tracking.
- Buat incident report 5W+1H (link ke changelog & commit terkait).

## 6) Kontak
- OnCall: @ops / @dev
- Supabase dashboard & Vercel dashboard links (internal).
