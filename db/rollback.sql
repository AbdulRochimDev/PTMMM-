-- rollback.sql — template untuk membalik migrasi riskan
-- Jalankan di STAGING terlebih dulu. Pastikan backup & window maintenance sudah siap.

begin;

-- 1) Contoh: revert kolom atau tabel baru
-- alter table tracking_ping drop column if exists extra_payload;

-- 2) Contoh: revert policy terbaru (replace dengan versi aman sebelumnya)
-- drop policy if exists "shipment_rls_v2" on shipment;
-- create policy "shipment_rls_v1" on shipment
--   for select using (auth.uid() = driver_id);

-- 3) Contoh: drop fungsi/rpc baru kalau perlu
-- drop function if exists exec_sql(text);
-- drop function if exists register_component_unique(text, text, char(64), jsonb);

-- 4) Contoh: restore index lama
-- drop index if exists idx_tracking_ping_ts_new;
-- create index if not exists idx_tracking_ping_ts on tracking_ping(ts);

-- 5) Contoh: data hotfix
-- delete from public_tracking where expires_at < now() - interval '30 days';

commit;

-- Uji: jalankan query sanity (health), lalu cek aplikasi staging.
