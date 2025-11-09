-- seed_multi_warehouse.sql (demo values; ganti sesuai real)
-- Organization & Warehouses
insert into organization (id, name) values ('00000000-0000-0000-0000-000000000001','PTM') on conflict do nothing;
insert into warehouse (id, org_id, code, name) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'WH-PTM-1','Gudang 1')
, ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'WH-PTM-2','Gudang 2')
on conflict do nothing;

-- Users (assume already exist in users table)
-- Map roles & membership
-- Admin org
insert into user_org_role (org_id, user_id, role_level) values
('00000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','admin')
on conflict do nothing;

-- Gudang user to both warehouses
insert into warehouse_member (warehouse_id, user_id) values
('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222'),
('22222222-2222-2222-2222-222222222222','22222222-2222-2222-2222-222222222222')
on conflict do nothing;

-- Driver for WH-PTM-1
update driver set warehouse_id='11111111-1111-1111-1111-111111111111'
where user_id='33333333-3333-3333-3333-333333333333';

-- Tag existing stock/so/shipment to WH-PTM-1 by default
update location set warehouse_id='11111111-1111-1111-1111-111111111111' where warehouse_id is null;
update lot set warehouse_id='11111111-1111-1111-1111-111111111111' where warehouse_id is null;
update so set warehouse_id='11111111-1111-1111-1111-111111111111' where warehouse_id is null;
update shipment set warehouse_id='11111111-1111-1111-1111-111111111111' where warehouse_id is null;
