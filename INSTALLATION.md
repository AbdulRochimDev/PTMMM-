# INSTALLATION.md
**WMS_Logistik_PTM — Installation Guide (Anti-Duplikasi Ready)**  
_Last updated: 2025-11-07 14:10:18 UTC_

## 🎯 Tujuan & Scope
Menyiapkan proyek dari nol: toolchain, instalasi dependency, struktur awal, plus verifikasi build & unit test.

## ✅ Prasyarat Sistem
- **OS**: Linux/Mac/Windows
- **Node.js**: v18.18+ (LTS disarankan)
- **Package Manager**: `pnpm` (disarankan) / `npm` / `yarn`
- **Git**: v2.35+
- (Opsional) **Supabase CLI** v1.150+
- (Opsional) **Docker** untuk local Postgres
- (Opsional) **Python 3.10+** (bila ingin tooling tambahan)

### Cek versi
```bash
node -v
pnpm -v
git --version
supabase --version  # jika pakai CLI
```

## 📦 Instalasi Dependencies Utama
```bash
# 1) Inisialisasi repo
git init WMS_Logistik_PTM && cd WMS_Logistik_PTM

# 2) Bootstrap Next.js (TS + App Router + ESlint)
pnpm create next-app@latest . --ts --eslint --app --src-dir --import-alias "@/*"

# 3) Tambah paket inti
pnpm add @supabase/supabase-js zod
pnpm add leaflet react-leaflet leaflet.heat
pnpm add html5-qrcode
pnpm add jose

# 4) Dev tools
pnpm add -D typescript @types/node @types/react @types/leaflet @types/react-leaflet
pnpm add -D eslint prettier lint-staged husky
pnpm add -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom
pnpm add -D tsx c8
```

## 🗂️ Struktur Awal Direkomendasikan
```
WMS_Logistik_PTM/
├─ app/
│  ├─ api/
│  │  ├─ iot/telemetry/route.ts
│  │  ├─ public/tracking/[token]/route.ts
│  │  └─ reports/...
│  ├─ admin/...
│  ├─ driver/...
│  └─ t/[token]/page.tsx
├─ db/
│  ├─ schema.sql
│  ├─ migrations_multi_warehouse.sql
│  ├─ policies.sql
│  ├─ policies_multi_warehouse.sql
│  └─ seed_multi_warehouse.sql
├─ scripts/
│  ├─ validateEnv.ts
│  ├─ pregen_validate.ts
│  ├─ postgen_lint.sh
│  ├─ docs_autoupdate.ts
│  └─ version_component.ts
├─ .github/workflows/ci.yml
├─ .gitlab-ci.yml
├─ .env.example
└─ README.md
```

## ✅ Verifikasi Instalasi (Smoke Test)
1) Buat route test:
```ts
// app/api/health/route.ts
export async function GET() { return new Response('ok', { status: 200 }); }
```
2) Jalankan dev server:
```bash
pnpm dev
# buka http://localhost:3000/api/health -> 'ok'
```
3) Jalankan unit test minimal:
```bash
pnpm vitest run
```

## 🧪 Test Cases
- **Health endpoint** mengembalikan 200
- **Typecheck** lolos: `pnpm tsc --noEmit`
- **ESLint** clean: `pnpm eslint .`

## 🧰 Troubleshooting
- Port 3000 konflik → `PORT=3001 pnpm dev`
- Type error → cek versi `@types/*` & `tsconfig.json`
- Gagal build → hapus cache: `rm -rf .next node_modules && pnpm install`

## 🔗 Referensi
- Next.js App Router, Supabase JS Client, Vitest & Testing Library
