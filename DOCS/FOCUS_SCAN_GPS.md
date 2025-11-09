# Mode Fokus: Scan via HP, GPS via HP, Dashboard Monitoring (tanpa IoT hardware)

## Diagram Alur (Mermaid)

```mermaid
flowchart LR
    Driver((HP Driver))-- Scan -->S1[/Next.js: POST /api/sheets/scan/]
    Driver-- GPS Ping -->P1[/Next.js: POST /api/sheets/ping/]
    S1-- Proxy -->GAS[Google Apps Script Web App]\nwrite Scan_Events
    P1-- Proxy -->GAS2[Google Apps Script Web App]\nwrite Tracking_Pings

    subgraph Mode Supabase (opsional)
      Driver-- Scan -->S2[/Next.js: POST /api/iot/scan/]
      Driver-- GPS -->P2[/Next.js: POST /api/iot/telemetry/]
      S2-->SB[(Supabase)]
      P2-->SB
      SB-->Dashboard[Dashboard Monitoring]
    end

    classDef gas fill:#f8f8f8,stroke:#888;
    class GAS,GAS2 gas;
```

## Google Apps Script Web App

1. Buat Spreadsheet dengan tab:
   - `Scan_Events` (header: ts, device_id, value, order_id, warehouse_id, actor)
   - `Tracking_Pings` (header: ts, device_id, driver_id, vehicle_id, lat, lng, speed, battery)
2. Buat Apps Script dan implement Web App URL (Deploy → New deployment → Web app).
3. Set Script Properties:
   - `GS_WEBAPP_TOKEN`
   - `GS_SPREADSHEET_ID_DEFAULT`
4. Endpoint Web App:
   - `POST /scan?token=GS_WEBAPP_TOKEN` → tulis baris ke `Scan_Events`
   - `POST /ping?token=GS_WEBAPP_TOKEN` → tulis baris ke `Tracking_Pings`

## ENV di Vercel

Wajib set sesuai target:

```env
TELEMETRY_TARGET=sheets  # atau supabase

# Sheets
GS_WEBAPP_URL=https://script.google.com/macros/s/XXXX/exec
GS_WEBAPP_TOKEN=replace_with_webapp_token

# Supabase (server-only)
SUPABASE_URL=https://YOURPROJECT.supabase.co
SUPABASE_SERVICE_ROLE=service_role_placeholder

# Ingest (wajib untuk supabase)
IOT_INGEST_TOKEN=replace_with_long_random_token

# Rate limit (opsional, default 60/60)
RATE_LIMIT_LIMIT=60
RATE_LIMIT_WINDOW=60

# Rate limit per-driver (opsional; override jika perlu)
RATE_LIMIT_DRIVER_LIMIT=30
RATE_LIMIT_DRIVER_WINDOW=60

# Sinkronisasi (opsional)
SYNC_SHEETS_TO_SUPABASE=false
SYNC_SUPABASE_TO_SHEETS=false
SYNC_PUSH_BATCH_SIZE=100   # 1..1000
SYNC_PULL_TIMEOUT_S=30     # 5..120 detik

# Audit (opsional)
AUDIT_TO_SUPABASE=false
```

## Curl Test

```bash
# Sheets mode
curl -s -X POST "$BASE/api/sheets/scan" -H 'Content-Type: application/json' \
  -d '{"value":"PICK-123","warehouse_id":"WH-1","actor":"admin01"}'

curl -s -X POST "$BASE/api/sheets/ping" -H 'Content-Type: application/json' \
  -d '{"lat":-6.2,"lng":106.8,"driver_id":"driver01","vehicle_id":"VEH-01"}'

# Supabase mode
curl -s -X POST "$BASE/api/iot/telemetry" -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer REPLACE_TOKEN' \
  -d '{"lat":-6.2,"lng":106.8,"speed":40,"battery":88}'

# Scan (supabase mode)
curl -s -X POST "$BASE/api/iot/scan" -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer REPLACE_TOKEN' \
  -d '{"value":"PICK-123","warehouse_id":"WH-1","actor":"admin01"}'
```

## Catatan Keamanan

- Jangan expose SERVICE_ROLE ke client; hanya server-side.
- Token IOT_INGEST_TOKEN hanya lewat header Authorization Bearer.
- Production wajib HTTPS dan `APP_DEBUG=false`.

## PWA (Add to Home Screen)

- Manifest tersedia pada `/manifest.webmanifest` dan menggunakan ikon `public/icons/icon-192.png` dan `public/icons/icon-512.png`.
- Tambahkan kedua file ikon tersebut (PNG) ke repo sebelum deploy produksi.
- Pada Android, buka situs dan pilih Add to Home Screen untuk memasang sebagai PWA.

Catatan: sementara, repo menyertakan placeholder teks di `public/icons/icon-192.png` dan `public/icons/icon-512.png`. Ganti dengan file PNG sesuai ukuran sebelum produksi.

## Jadwal & Rollback

- Jadwal (opsional): gunakan cron pada platform (Vercel/CI) untuk panggil endpoint sync, contoh `/api/sync/push-to-sheets`.
- Rollback cepat: set `SYNC_SHEETS_TO_SUPABASE=false` dan/atau `SYNC_SUPABASE_TO_SHEETS=false`, dan pastikan `AUDIT_TO_SUPABASE=false` untuk mematikan log ke Supabase saat insiden.
- Guardrails: setel `RATE_LIMIT_DRIVER_*` untuk mencegah spam dari perangkat.

## Dev di Windows

- Nonaktifkan cache webpack saat dev untuk menghindari file lock: set env `NEXT_DISABLE_WEBPACK_CACHE=1`.
- Contoh:
  - PowerShell: `setx NEXT_DISABLE_WEBPACK_CACHE 1` (restart terminal), lalu `pnpm dev`.
  - Bash: `export NEXT_DISABLE_WEBPACK_CACHE=1 && pnpm dev`.