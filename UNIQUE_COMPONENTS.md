# UNIQUE_COMPONENTS.md
**WMS_Logistik_PTM — Registry Komponen Unik (Anti-Duplikasi)**  
_Last updated: 2025-11-07 14:10:18 UTC_

## 🎯 Tujuan & Scope
Mencegah duplikasi fungsi/komponen pada proses AI generation melalui registry DB + middleware pre-check + checksum.

## 1) Database Registry
Tabel: `generated_component_registry`
```sql
create table if not exists generated_component_registry (
  id uuid primary key default uuid_generate_v4(),
  kind text not null,           -- 'route' | 'component' | 'util' | 'policy' | 'sql'
  name text not null,           -- path unik (mis. 'app/api/foo/route.ts')
  sha256 char(64) not null,     -- checksum konten
  meta jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  unique (kind, name)
);
create index if not exists idx_gcr_sha on generated_component_registry(sha256);
```

## 2) Middleware Validasi (Pre-Generation)
`scripts/pregen_validate.ts` melakukan:
- Scan file `.ts,.tsx,.sql,.md,.json,.yaml`
- Hitung `sha256`
- Cek duplikasi lokal dan ke registry Supabase:
  - **DUPLICATE_COMPONENT** → hash sama
  - **DUPLICATE_NAME** → kind+name sama

## 3) Mekanisme Checksum & Registrasi
- Setelah generate dan lint-pass, panggil `registerComponent(kind,name,sha256,meta)` untuk menyimpan entry.

## 4) Alur Kerja AI Generation
1. **Pre-Generation Validation** (`pregen_validate.ts`)
2. **Generate** → tulis file
3. **Post-Generation Lint/Analysis** (`postgen_lint.sh`)
4. **Register Component** → simpan ke registry
5. **Docs Auto-Update** (`docs_autoupdate.ts`) → refresh `AUTO_COMPONENTS.md`

## 🧪 Test Cases
- Dua komponen dengan isi sama → ditolak (hash sama)
- Nama file sama (path sama) → ditolak
- Registrasi meta (origin 'AI'/'manual', tags, related_files)

## 🧰 Troubleshooting
- Perbedaan newline (CRLF/LF) mempengaruhi hash → normalisasi
- Race condition → buat RPC untuk atomik pre-check + insert

## 🔗 Referensi
- SHA-256 hashing, Supabase-js, Node crypto
