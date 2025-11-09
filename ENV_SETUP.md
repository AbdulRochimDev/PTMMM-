# ENV_SETUP.md
**WMS_Logistik_PTM — Environment Setup**  
_Last updated: 2025-11-07 14:10:18 UTC_

## 🎯 Tujuan & Scope
Menetapkan variabel environment & validasi otomatis sebelum runtime: Vercel, Supabase, Google Sheets/AppSheet.

## A) Vercel (Deployment & API)
Set pada **Project Settings → Environment Variables**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE` (server-only)
- `REPORT_READ_TOKEN`
- `IOT_INGEST_TOKEN`
- `PUBLIC_LOCATION_DELAY_MIN` (default 5)
- `PUBLIC_COORD_DECIMALS` (default 3)
- (Opsional) `NEXT_PUBLIC_MQTT_URL`, `NEXT_PUBLIC_MQTT_USERNAME`, `NEXT_PUBLIC_MQTT_PASSWORD`

## B) Supabase
- Ambil **Project URL**, **Anon Key**, **Service Role**
- Aktifkan Auth & buat bucket Storage (mis. `pod_photos`)
- Import `db/*.sql` (schema, policies, seed)

## C) Google Sheets/AppSheet
- **Pull laporan** ke Sheets: gunakan endpoint `reports/*` + `REPORT_READ_TOKEN`
- **Push audit** (opsional): gunakan Service Account
  - `GS_CLIENT_EMAIL`
  - `GS_PRIVATE_KEY` (escape newline `\\n`)
  - `GS_SHEET_ID`

## D) Template `.env.example`
```ini
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

SUPABASE_URL=
SUPABASE_SERVICE_ROLE=

REPORT_READ_TOKEN=
IOT_INGEST_TOKEN=

PUBLIC_LOCATION_DELAY_MIN=5
PUBLIC_COORD_DECIMALS=3

NEXT_PUBLIC_MAP_TILE_URL=https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png
NEXT_PUBLIC_MAP_ATTRIBUTION=© OpenStreetMap contributors

NEXT_PUBLIC_MQTT_URL=
NEXT_PUBLIC_MQTT_USERNAME=
NEXT_PUBLIC_MQTT_PASSWORD=

GS_CLIENT_EMAIL=
GS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"
GS_SHEET_ID=

TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

## E) Validasi ENV Sebelum Runtime
Buat `scripts/validateEnv.ts` dan panggil dari API routes:
```ts
// scripts/validateEnv.ts
import { z } from 'zod';
const EnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE: z.string().min(20),
  REPORT_READ_TOKEN: z.string().min(24),
  IOT_INGEST_TOKEN: z.string().min(24).optional(),
  PUBLIC_LOCATION_DELAY_MIN: z.string().default('5'),
  PUBLIC_COORD_DECIMALS: z.string().default('3'),
});
export function validateEnv() { EnvSchema.parse(process.env); }
```
Di `app/api/*/route.ts`:
```ts
import { validateEnv } from '@/scripts/validateEnv';
validateEnv();
```

## 🧪 Test Cases
- Kosongkan `SUPABASE_SERVICE_ROLE` → harus gagal saat parse
- `GS_PRIVATE_KEY` format salah → koneksi Sheets gagal (cek escape `\\n`)

## 🧰 Troubleshooting
- Pastikan semua variabel diisi untuk env **Production** & **Preview** di Vercel
- Service Role **hanya** di server-side

## 🔗 Referensi
- Vercel env docs, Supabase keys & security, Google Service Account for Sheets
