# OPERATIONS — Runbook & Guardrails

## 1) Scope
- Operasional harian untuk fitur Scan & GPS (Sheets/Supabase)
- Guardrails (rate limit, audit), rollback cepat, dan jadwal sinkronisasi.

## 2) Prechecks (Sebelum Deploy/Operasi)
- ENV tervalidasi: jalankan `scripts/validateEnv.ts` secara fail-fast (dipanggil oleh API routes).
- CI lulus: Lint, Typecheck, Unit Test (Vitest), E2E (Playwright) headless. Artefak laporan Playwright ter-upload.
- Feature flags diset sesuai target:
  - `TELEMETRY_TARGET=sheets` atau `supabase`
  - `SYNC_SHEETS_TO_SUPABASE`, `SYNC_SUPABASE_TO_SHEETS` sesuai kebutuhan
  - `AUDIT_TO_SUPABASE=false` di awal (aktifkan bertahap bila stabil)

## 3) Jadwal Sinkronisasi (Opsional)
- Push Supabase → Sheets: panggil `/api/sync/push-to-sheets` secara berkala (contoh setiap 5–15 menit).
- Pull Sheets → Supabase: gunakan endpoint yang sesuai bila tersedia, pastikan `SYNC_*` aktif.
- Timeout & batch:
  - `SYNC_PUSH_BATCH_SIZE` (1..1000) → default 100
  - `SYNC_PULL_TIMEOUT_S` (5..120 detik) → default 30

## 4) Guardrails
- Rate limit global: `RATE_LIMIT_LIMIT`, `RATE_LIMIT_WINDOW` (default 60/60)
- Rate limit per-driver: `RATE_LIMIT_DRIVER_LIMIT`, `RATE_LIMIT_DRIVER_WINDOW` (contoh 30/60)
- Audit: `AUDIT_TO_SUPABASE=true` untuk mencatat ke tabel `audit_log` (opsional), tetap log ke console untuk inspeksi lokal.

## 5) Rollback Cepat
- Matikan sinkronisasi: set `SYNC_SHEETS_TO_SUPABASE=false`, `SYNC_SUPABASE_TO_SHEETS=false`.
- Nonaktifkan audit ke Supabase: `AUDIT_TO_SUPABASE=false`.
- Kembalikan build: redeploy commit sebelumnya di Vercel.
- DB: gunakan `db/rollback.sql` untuk perubahan yang riskan.

## 6) Operasi Harian
- Monitoring dashboard: cek latensi dan error rate pada `/api/sheets/*` & `/api/iot/*`.
- GPS:
  - Interval kirim lokasi di client: `PUBLIC_LOCATION_DELAY_MIN` (default 5 menit).
  - Pembulatan koordinat: `PUBLIC_COORD_DECIMALS` (default 3) untuk privasi.
- Scan:
  - Pastikan toast sukses muncul di UI & e2e test `tests/e2e/driver_scanner.spec.ts` hijau.

## 7) Insiden & Recovery
- Gejala: rate limit 429 berulang, backlog sinkronisasi, error 500 dari Sheets/Supabase.
- Tindakan cepat:
  - Turunkan `RATE_LIMIT_DRIVER_LIMIT` sementara (mis. 15/60).
  - Nonaktifkan `SYNC_*` sementara untuk stabilisasi.
  - Nonaktifkan `AUDIT_TO_SUPABASE` bila tabel audit overload.
  - Cek logs (Vercel) dan jalankan smoke test `/api/health`.

## 8) Checklist Operasional
- [ ] ENV sudah lengkap dan tervalidasi
- [ ] CI lulus: lint, typecheck, unit, e2e
- [ ] Rate limit driver diset sesuai kapasitas
- [ ] Jadwal sync aktif dan aman (batch/timeout)
- [ ] Rollback plan tersedia
- [ ] PWA ikon nyata terpasang sebelum produksi