# Vercel Routes Overview (Next.js App Router)

## API
- `GET /api/reports/stock-aging`         → rows untuk Sheets
- `GET /api/reports/stock-move`          → rows untuk Sheets (with date filters)
- `GET /api/reports/outbound-otd`        → KPI shipment

- `GET /api/map/pings`                   → ping terbaru per armada (RPC latest_pings)
- `GET /api/map/routes`                  → polyline rute 6 jam terakhir
- `GET /api/map/stops`                   → stop points (status)

- `GET /api/public/tracking/:token`      → data public page (status, ETA, coords delayed)
- `POST /api/iot/telemetry`              → ingest GPS HP/IoT

## Pages
- `/admin/dashboard`                     → KPI gudang
- `/admin/map`                           → Peta armada (marker/polyline/heatmap)
- `/driver`                              → Start trip, daftar stop, scan POD, upload foto
- `/t/[token]`                           → Public tracking (no login)
