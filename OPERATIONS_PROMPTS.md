# OPERATIONS_PROMPTS.md
**WMS_Logistik_PTM — Master & Sub-Prompts (Versi 2 — lebih tegas, anti-ambigu, siap copy-paste)**  
_Last updated: 2025-11-07 14:26:57 UTC_

> **Urutan WAJIB:** 1) **ISI ENV terlebih dulu** sesuai `ENV_SETUP.md` (lokal & Vercel). 2) Lalu jalankan **MASTER PROMPT** atau **Sub-Prompts**.  
> **Prinsip:** deterministik, idempotent (aman dijalankan ulang), dan berhenti saat syarat belum terpenuhi (no-skip).

---

## 🔐 0) PENGISIAN ENV (WAJIB, SEBELUM PROMPT)
Isi minimal variabel berikut (lokal `.env.local` & Vercel → Project Settings → Environment):
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE=...

REPORT_READ_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxx  # >=24 chars
IOT_INGEST_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxx  # >=24 chars

PUBLIC_LOCATION_DELAY_MIN=5
PUBLIC_COORD_DECIMALS=3

# Rate limiter (opsional)
RATE_LIMIT_LIMIT=60
RATE_LIMIT_WINDOW=60
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```
**Tambahkan di tiap route server-side:**
```ts
import { validateEnv } from '@/scripts/validateEnv';
validateEnv();
```

---

## 🧠 1) MASTER PROMPT — ORKESTRASI END‑TO‑END
> Tujuan: siapin repo, *anti-duplicate*, migrasi Supabase, validasi ENV, test → build → deploy Vercel, aktifkan cron, monitoring, dan rollback plan.

**Copy-paste di agent/AI:**

```
Anda adalah asisten DevOps & Full‑Stack untuk proyek bernama "WMS_Logistik_PTM".
Ikuti langkah BERURUTAN dan JANGAN lanjut ke langkah berikutnya sebelum ACCEPTANCE CRITERIA tercapai.

### Variabel
REPO_NAME: WMS_Logistik_PTM
ZIP_WORKFLOW: wms_workflow_templates_v2_with_operations.zip
ZIP_BIGPACK: wms_project_plus_ops_security_ci_rollback_limiter_release_env_monorepo_changelog.zip

### Aturan Umum
- Selalu tampilkan LOG RINGKAS per langkah dengan format:
  [STEP] Nama langkah — STATUS: OK/FAIL — RINGKASAN
- Jika FAIL: sertakan "AKSI PERBAIKAN" lalu ULANGI langkah tersebut.
- Sebelum GENERATE/UBAH file: jalankan `pnpm tsx scripts/pregen_validate.ts --ci-scan`.
- Setelah perubahan file: jalankan `bash scripts/postgen_lint.sh` dan `pnpm tsx scripts/docs_autoupdate.ts`.
- Idempotent: bila file sudah ada, validasi dan lewati jika sesuai.

### Langkah
1) BOOTSTRAP
   - Inisialisasi Next.js TS (App Router), install deps inti (lihat INSTALLATION.md).
   - ACCEPTANCE: `pnpm dev` berjalan; `pnpm tsc --noEmit` + `pnpm eslint .` sukses; `pnpm vitest run` sukses.

2) IMPOR PAKET ZIP
   - Ekstrak ZIP_WORKFLOW dan ZIP_BIGPACK ke struktur repo yang sesuai (gabungkan; pertahankan struktur).
   - Pastikan executable: `scripts/postgen_lint.sh`.
   - ACCEPTANCE: `pnpm tsx scripts/pregen_validate.ts --ci-scan` = OK; `bash scripts/postgen_lint.sh` = OK.

3) KONFIG ENV
   - Buat `.env.local` sesuai ENV_SETUP.md. Pastikan variabel wajib terisi.
   - ACCEPTANCE: Jalankan route health; jika ada ENV kosong, server menolak start (expected). Setelah lengkap, `pnpm dev` normal.

4) SUPABASE — MIGRASI & POLICY
   - Jalankan `deploy_supabase.sh` (schema, migrations, policies, seed).
   - Terapkan RPC: `exec_sql`, `register_component_unique` bila belum ada.
   - ACCEPTANCE: tabel inti ada; RLS aktif; seed minimal 2 gudang ada.

5) SMOKE TEST API
   - GET `/api/health` → 200
   - POST `/api/iot/telemetry` dgn header `x-ingest-token` valid → 200 & insert
   - GET `/api/public/tracking/[token]` token valid → 200 (lokasi ditunda & koordinat dibulatkan)
   - ACCEPTANCE: 3 endpoint OK.

6) CI/CD
   - Aktifkan GitHub Actions: `.github/workflows/ci.yml`, `gitleaks.yml`, `release-please.yml`.
   - Isi Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE, VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID.
   - ACCEPTANCE: workflow CI `build-test` lulus pada PR; release-please membuat PR rilis di push ke `main`.

7) DEPLOY VERCEL
   - Deploy otomatis via workflow atau manual bila perlu.
   - ACCEPTANCE: URL live merespon `/api/health=ok`, public tracking & telemetry OK.

8) CRON & MONITORING
   - Pastikan `vercel.json` cron aktif; cek log job `/api/cron/telemetry-aggregate`.
   - Set alert Telegram (opsional) dan verifikasi.
   - ACCEPTANCE: cron sukses minimal 1 kali; alert bisa dikirim.

9) ROLLBACK PLAN
   - Siapkan `db/rollback.sql`; uji di staging.
   - ACCEPTANCE: rollback test tidak mematahkan health & endpoint inti.

Outputkan ringkasan akhir: URL public, versi rilis (jika ada), dan status tiap acceptance.
```
---

## 🧰 2) SUB‑PROMPTS TERSTRUKTUR

### A) Setup & Integrasi dari Nol (Singkat)
```
1) Bootstrap Next.js + deps sesuai INSTALLATION.md.
2) Ekstrak ZIP workflow & bigpack; validasi anti-duplicate → lint/type → docs update.
3) Isi .env.local sesuai ENV_SETUP.md.
4) Jalankan deploy_supabase.sh; terapkan RPC exec_sql + register_component_unique.
5) Smoke test 3 endpoint (health, telemetry, public tracking).
6) Aktifkan CI (ci.yml, gitleaks, release-please) + isi Secrets.
7) Deploy ke Vercel dan verifikasi.
Lapor dengan format [STEP] ... — STATUS: OK/FAIL.
```

### B) Generate Komponen Baru (Anti-Duplikasi)
```
Sebelum generate:
- pnpm tsx scripts/pregen_validate.ts --ci-scan → jika DUPLICATE, hentikan dan sarankan rename/ubah konten.
Generate:
- Tulis file dengan path unik + alasan penamaan.
- Jalankan bash scripts/postgen_lint.sh && pnpm tsx scripts/docs_autoupdate.ts.
- (Opsional) Panggil RPC register_component_unique untuk simpan checksum.
Output:
- Delta file, ringkas isi, alasan desain, dan hasil lint/typecheck.
```

### C) Deploy & Verifikasi Production
```
- Pastikan ENV Vercel (Production & Preview) lengkap.
- Jalankan CI (lint, type, test, pregen, build).
- Deploy → run health & endpoint sanity test.
- Output: URL live, build id, ringkas log & error jika ada.
```

### D) Rollback Aman
```
- Vercel: redeploy commit stabil terakhir.
- Supabase: jalankan db/rollback.sql (STAGING dulu).
- Feature flags: nonaktifkan modul bermasalah sementara.
- Verifikasi: health & 3 endpoint OK.
Output: waktu rollback, commit target, dampak pengguna.
```

---

## 🧪 3) ACCEPTANCE CHECKLIST (Copy ke PR)
- [ ] ENV lengkap & tervalidasi (`validateEnv` terpasang di server routes)
- [ ] Schema & RLS Supabase OK; seed gudang ≥2
- [ ] Anti-duplicate pregen → OK
- [ ] Lint + type + unit test → OK
- [ ] Build → OK
- [ ] Deploy Vercel → OK
- [ ] Cron jalan; monitoring/alert siap
- [ ] RUNBOOK.md tersedia; rollback.sql diuji di staging
- [ ] Release-please membuat PR rilis di push ke main

---

## 🧯 4) TROUBLESHOOTING CEPAT
- **ENV error**: cek `.env.local` & Vercel env; jalankan `validateEnv` saat start.
- **RLS**: user/role tidak match → cek policy; berikan index `(warehouse_id, ts)`.
- **Telemetry 401/400**: cek header `x-ingest-token` & payload schema.
- **Token 410**: expired/revoked → buat token baru.
- **Rate limit 429**: tingkatkan `RATE_LIMIT_LIMIT` sementara atau aktifkan Upstash Redis.
- **CI gagal**: baca job yang gagal (gitleaks/lint/type/test/pregen/build), perbaiki, ulangi.

---

## 🔗 5) REFERENSI
- `INSTALLATION.md`, `ENV_SETUP.md`, `ARCHITECTURE.md`, `UNIQUE_COMPONENTS.md`, `WORKFLOWS.md`, `RUNBOOK.md`
- Supabase RLS & Storage, Vercel Serverless, Looker Studio, Upstash Redis
