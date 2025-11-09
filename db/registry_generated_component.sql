-- registry_generated_component.sql — Registry tabel untuk komponen unik yang dihasilkan
-- Sumber definisi: UNIQUE_COMPONENTS.md
-- Tujuan: Mencegah duplikasi melalui checksum dan kombinasi kind+name

create extension if not exists "uuid-ossp";

create table if not exists generated_component_registry (
  id uuid primary key default uuid_generate_v4(),
  kind text not null,           -- 'route' | 'component' | 'util' | 'policy' | 'sql'
  name text not null,           -- path unik (contoh: 'app/api/foo/route.ts')
  sha256 char(64) not null,     -- checksum konten
  meta jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  unique (kind, name)
);

create index if not exists idx_gcr_sha on generated_component_registry(sha256);

-- Catatan: akses ke tabel ini dilakukan via server-side/service role
-- RPC register_component_unique disediakan untuk operasi atomik pre-check + insert