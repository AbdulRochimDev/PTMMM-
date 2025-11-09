# Supabase CLI Deployment — WMS_Logistik_PTM

## Prasyarat
- Sudah install **Supabase CLI** dan login (`supabase login`)
- Sudah membuat proyek di Supabase (atau gunakan local dev)
- Folder `db/` berisi: `schema.sql`, `migrations_multi_warehouse.sql`, `policies.sql`, `policies_multi_warehouse.sql`, `seed_multi_warehouse.sql`

## Jalankan
```bash
chmod +x deploy_supabase.sh
./deploy_supabase.sh
```

## Catatan
- Script ini menjalankan perintah `supabase db query` berurutan.
- Jika ingin menggunakan **migrations** resmi Supabase, pindahkan file-file SQL ke `supabase/migrations/` dan jalankan `supabase db push`/`supabase db reset` sesuai workflow Anda.
- Pastikan variabel ENV di Vercel sudah sesuai `.env.example` (khususnya `SUPABASE_SERVICE_ROLE`, `REPORT_READ_TOKEN`, dan `IOT_INGEST_TOKEN`).
