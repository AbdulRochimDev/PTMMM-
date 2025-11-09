# HANDBOOK — WMS_Logistik_PTM
_Last updated: 2025-11-07 14:45:08 UTC_

Panduan lengkap untuk setup, pengembangan, keamanan, CI/CD, rilis, hingga operasi harian. Disusun agar deterministik, idempotent, dan mudah diterapkan oleh tim (admin gudang, developer, DevOps).

---

## 1. Ringkasan Eksekutif
- **Tujuan**: Aplikasi WMS + logistik dengan driver PWA, public tracking, dan integrasi IoT/Sheets, biaya rendah (Vercel + Supabase).
- **Hasil**: Aplikasi live (Vercel), DB terproteksi (RLS), anti-duplikasi komponen, CI/CD, monitoring, rollback siap.
- **Peran**: Admin, Gudang, Driver, Customer (public tracking). Multi-gudang & multi-driver didukung.

---

## 2. Arsitektur (Singkat)
**Komponen utama**:  
- Frontend/Backend (Next.js di Vercel) — App Router & API Routes
- Database (Supabase Postgres) — schema WMS, RLS, Storage
- Integrasi — Google Sheets/AppSheet, Looker Studio, (opsional) MQTT
- Observability — Vercel logs, Telegram alerts (opsional)
- Anti-duplicate — registry komponen + checksum + pregen validation
- Rilis — release-please (CHANGELOG otomatis), CI GitHub Actions

Diagram (deskripsi):
```
Driver PWA -> /api/iot/telemetry -> tracking_ping
Customer   -> /api/public/tracking/[token]
Admin/Gudang -> /api/map/*, /api/reports/*
All API -> Supabase (DB/Auth/Storage, RLS) / Sheets / Cron jobs Vercel
```

---

## 3. Prasyarat & Instalasi
### 3.1 Prasyarat
- Node.js 18.18+ (LTS)
- pnpm (disarankan) / npm / yarn
- Git 2.35+
- (Opsional) Supabase CLI
- (Opsional) Docker (local Postgres untuk eksperimen)

### 3.2 Bootstrap Proyek
```bash
git init WMS_Logistik_PTM && cd WMS_Logistik_PTM
pnpm create next-app@latest . --ts --eslint --app --src-dir --import-alias "@/*"
pnpm add @supabase/supabase-js zod leaflet react-leaflet leaflet.heat html5-qrcode jose
pnpm add -D typescript @types/node @types/react @types/leaflet @types/react-leaflet
pnpm add -D eslint prettier lint-staged husky vitest @vitest/ui @testing-library/react @testing-library/jest-dom tsx c8
```

### 3.3 Impor Paket (ZIP)
Ekstrak paket **lengkap** ini ke root repo:  
`wms_project_plus_ops_security_ci_rollback_limiter_release_env_monorepo_changelog_opsV3.zip`  
Struktur penting:
- `app/api/...`
- `db/*.sql` (schema, policies, seed, rpc, rollback)
- `scripts/*.ts|.sh`
- `.github/workflows/*.yml`
- `OPERATIONS_PROMPTS.md`, `RUNBOOK.md`, `WORKFLOWS.md`, `ARCHITECTURE.md`, dll.

---

## 4. Environment Variables
**Isi `.env.local` (lokal) & Vercel Project Settings → Environment (Production & Preview):**
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE=
REPORT_READ_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxx
IOT_INGEST_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxx
PUBLIC_LOCATION_DELAY_MIN=5
PUBLIC_COORD_DECIMALS=3

# Rate limiter (opsional)
RATE_LIMIT_LIMIT=60
RATE_LIMIT_WINDOW=60
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Google Sheets (opsional)
GS_CLIENT_EMAIL=
GS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GS_SHEET_ID=

# Telegram (opsional)
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```
**Wajib** panggil `validateEnv()` di setiap route server-side:
```ts
import { validateEnv } from '@/scripts/validateEnv';
validateEnv();
```

---

## 5. Database (Supabase)
### 5.1 Deploy Schema & Policies
- Gunakan skrip `deploy_supabase.sh` (jika tersedia) atau unggah file SQL di folder `db/` melalui SQL Editor Supabase.
- Pastikan tabel inti (shipment, tracking_ping, scan_event, stock_move, dsb) & **RLS aktif**.
- Terapkan RPC:
  - `exec_sql(q text)` — eksekusi SQL by service role (dibatasi)
  - `register_component_unique(kind,name,sha,meta)` — pre-check + insert atomic

### 5.2 Seed & Indeks
- Jalankan `seed_multi_warehouse.sql`: organisasi & minimal **2 gudang**.
- Indeks untuk performa:
  - `tracking_ping (warehouse_id, ts)`
  - indeks tambahan sesuai query kritis laporan

### 5.3 Rollback
- `db/rollback.sql` adalah template untuk revert migrasi riskan. **Uji di staging** sebelum production.

---

## 6. Menjalankan Lokal & Smoke Test
```bash
pnpm dev
# buka http://localhost:3000/api/health -> 'ok'
```
**Smoke test API:**
- `GET /api/health` → 200
- `POST /api/iot/telemetry` + header `x-ingest-token` valid → 200 (insert ke `tracking_ping`)
- `GET /api/public/tracking/[token]` → 200 (lokasi tertunda & koordinat dibulatkan)

---

## 7. Anti-Duplikasi Komponen
- Sebelum edit/generate file:  
  `pnpm tsx scripts/pregen_validate.ts --ci-scan`
- Setelah perubahan:  
  `bash scripts/postgen_lint.sh && pnpm tsx scripts/docs_autoupdate.ts`
- (Opsional) registrasi checksum via RPC `register_component_unique(...)` agar tercatat di DB.

**Husky**: `.husky/pre-commit` otomatis mengecek duplikasi, eslint, typecheck.

---

## 8. Testing & QA
- **Lint**: `pnpm eslint .`
- **Typecheck**: `pnpm tsc --noEmit`
- **Unit**: `pnpm vitest run --coverage`
- **E2E**: Playwright di `tests/e2e/*`
- **Load test (opsional)**: k6 skrip `tests/load/telemetry_k6.js`

---

## 9. CI/CD (GitHub Actions) & Secrets
Workflow penting:
- `.github/workflows/ci.yml` — build-test (pregen → eslint → tsc → vitest → build → docs)
- `.github/workflows/gitleaks.yml` — scan secret
- `.github/workflows/release-please.yml` — rilis & CHANGELOG otomatis

**Secrets yang diperlukan:**
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE`
- `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`

**Badges CI di CHANGELOG**: jalankan `scripts/set_badges.ts` dengan ENV `GITHUB_OWNER` & `GITHUB_REPO`.

---

## 10. Deployment Vercel & Cron
- Deploy otomatis via job `deploy-vercel` (branch `main`) atau manual.
- `vercel.json` memuat cron: `/api/cron/telemetry-aggregate` (agregasi + retensi).
- Pastikan cron eksekusi & cek lognya.

---

## 11. Keamanan
- **RLS**: batasi akses per peran & warehouse.
- **CSP + Rate limiter**: `middleware.ts`; limiter pakai Upstash Redis (opsional) atau fallback in-memory.
- **Gitleaks**: cegah secret bocor via CI.
- **Token publik**: pakai delay & pembulatan koordinat untuk privasi; TTL default 7 hari.

---

## 12. Rilis & CHANGELOG (release-please)
- Monorepo-aware: `.release-please-config.json` + `.release-please-manifest.json`
- Komponen: `web (.)`, `db/`, `scripts/` → tag: `web-vX.Y.Z`, `db-vX.Y.Z`, `scripts-vX.Y.Z`
- Commit dengan **Conventional Commits** agar rilis otomatis tepat.

---

## 13. Branch Protection & PR Template
- Ikuti `BRANCH_PROTECTION.md` & jalankan `.github/setup-branch-protection.sh` (via `gh` CLI).
- Gunakan `.github/PULL_REQUEST_TEMPLATE.md` dan centang Acceptance Checklist.

---

## 14. Operasional — Monitoring & Incident
- **RUNBOOK.md**: insiden P0/P1, triage, recovery, dan komunikasi.
- Alert (opsional) ke Telegram untuk spike 5xx/latensi/ping drop.

---

## 15. Troubleshooting (Ringkas)
- ENV error → `validateEnv()`, periksa `.env.local` & Vercel env.
- 401/400 telemetry → header `x-ingest-token` & payload schema.
- 410 tracking → token expired/revoked.
- Query lambat → tambah index, batasi kolom, gunakan views/materialized views.
- CI gagal → lihat job gagal (gitleaks/lint/type/test/pregen/build).

---

## 16. Lampiran
### 16.1 Tabel ENV (ringkas)
| Kunci | Wajib | Default | Catatan |
|---|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Ya | - | Public URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Ya | - | Anon Key |
| SUPABASE_URL | Ya | - | Server URL |
| SUPABASE_SERVICE_ROLE | Ya | - | **Server-only** |
| REPORT_READ_TOKEN | Ya | - | >=24 chars |
| IOT_INGEST_TOKEN | Ya | - | >=24 chars |
| PUBLIC_LOCATION_DELAY_MIN | Tidak | 5 | Delay publik (privasi) |
| PUBLIC_COORD_DECIMALS | Tidak | 3 | Pembulatan koordinat |
| RATE_LIMIT_LIMIT | Tidak | 60 | Per 60 detik |
| RATE_LIMIT_WINDOW | Tidak | 60 | Detik |
| UPSTASH_REDIS_REST_URL/TOKEN | Opsional | - | Redis limiter |

---

## 17. Roadmap Saran (Opsional)
- Geofence: auto “Arrived” radius 50–100 m.
- ETA sederhana: kecepatan kota + penalti lampu merah.
- Materialized views KPI berat & cache edge untuk public page.
- Synthetic test ping driver ke staging tiap jam.

Selesai. Seluruh materi panduan ini saling konsisten dengan `OPERATIONS_PROMPTS.md (V2)`, `WORKFLOWS.md`, dan `RUNBOOK.md`.
