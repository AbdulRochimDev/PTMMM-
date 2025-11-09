# Deploy & Testing (Vercel)

## Ringkasan
- Semua `app/api/*` berjalan di runtime `nodejs`.
- CORS aman: default same-origin; dapat diaktifkan via `CORS_ALLOW_ORIGIN`.
- Header longgar: `authorization`, `content-type`, `x-device-id`, proxy headers umum.
- Rate-limit konsisten:
  - `iot/telemetry` → key `driver_id`
  - `iot/scan` → key `x-device-id`
- Tidak ada rahasia di `NEXT_PUBLIC_*`.

## Environment (Production/Preview/Development)
Set variabel berikut di Vercel Project Settings → Environment Variables:

Wajib (Server-side):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE`
- `IOT_INGEST_TOKEN` (Bearer untuk `/api/iot/*`)
- `NEXT_DISABLE_WEBPACK_CACHE` = `true` (opsional, non-persistent cache)

Opsional (Server-side):
- `CORS_ALLOW_ORIGIN` (misal `https://yourdomain.com`)
- `RATE_LIMIT_LIMIT` (default 60)
- `RATE_LIMIT_WINDOW` (default 60 detik)
- `PUBLIC_LOCATION_DELAY_MIN` (default 5)
- `PUBLIC_COORD_DECIMALS` (default 3)
- `AUDIT_TO_SUPABASE` = `true` (aktifkan audit non-blocking)

Public (non-rahasia):
- `NEXT_PUBLIC_COORD_DECIMALS` (jika diperlukan di UI non-rahasia)

Catatan: Jangan taruh `*_SECRET` atau token di `NEXT_PUBLIC_*`.

## Deploy
1. Push ke Git remote yang terhubung Vercel, atau gunakan import via Vercel Dashboard.
2. Pastikan semua ENV di atas terisi (Production, Preview, Development jika perlu).
3. Deploy. Verifikasi:
   - `/api/iot/telemetry` dan `/api/iot/scan` merespons 200 dengan Authorization benar.
   - Tidak ada error "Header tidak diizinkan".
   - `/api/public/tracking/[token]` merespons 200/404 sesuai data.

## Testing Lokal
- Jalankan dev server: `pnpm dev` atau `npm run dev`.
- Playwright E2E (Chromium): `pnpm test:e2e`.
- Untuk CI, set `PUBLIC_LOCATION_DELAY_MIN=1` agar respons publik tidak terlalu tertunda.

## Mock vs Real
- E2E mem-mock endpoint publik/Sheets.
- Pengujian real Supabase: siapkan tabel `tracking_ping` dan `scan_event`.
- Google Sheets Web App (opsional): contoh implementasi tersedia di `scripts/gs_webapp_example.gs`.

## Keamanan
- `APP_DEBUG=false` di production.
- Wajib HTTPS di production.
- Semua rahasia server-side, tidak pernah di `NEXT_PUBLIC_*`.
- Rate-limit aktif per endpoint sesuai ketentuan.

## Trade-off
- Validasi header dilonggarkan agar kompatibel dengan Vercel/CF/Proxy; keamanan tetap dijaga lewat `Authorization` (untuk `/api/iot/*`) dan validasi body (Zod).