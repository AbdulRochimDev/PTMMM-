-- policies_multi_warehouse.sql — delta RLS untuk multi-gudang/org
-- Tambahan contoh policy. Jalankan setelah policies.sql + migrations_multi_warehouse.sql

-- LOCATION (read by member/admin org)
create policy if not exists location_read_multi on location for select to authenticated
using (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=location.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level in ('admin','gudang') and w.id=location.warehouse_id
  )
);

-- LOT (read/write by member/admin org)
create policy if not exists lot_read_multi on lot for select to authenticated
using (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=lot.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level in ('admin','gudang') and w.id=lot.warehouse_id
  )
);

create policy if not exists lot_write_multi on lot for all to authenticated
using (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=lot.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level='admin' and w.id=lot.warehouse_id
  )
)
with check (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=lot.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level='admin' and w.id=lot.warehouse_id
  )
);

-- SO / SHIPMENT (read by member/admin org; driver by assignment)
create policy if not exists so_read_multi on so for select to authenticated
using (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=so.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level in ('admin','gudang') and w.id=so.warehouse_id
  )
);

create policy if not exists shipment_read_multi on shipment for select to authenticated
using (
  exists (select 1 from warehouse_member wm where wm.user_id=auth.uid() and wm.warehouse_id=shipment.warehouse_id)
  or exists (
    select 1 from user_org_role uor join warehouse w on w.org_id=uor.org_id
    where uor.user_id=auth.uid() and uor.role_level in ('admin','gudang') and w.id=shipment.warehouse_id
  )
  or exists (select 1 from driver d where d.user_id=auth.uid() and d.id=shipment.driver_id)
);
