
-- migrations_multi_warehouse.sql
-- Extend WMS_Logistik_PTM for multi-warehouse & multi-role memberships.
-- Run AFTER schema.sql and BEFORE (or together with) policies.sql adjustments.

create extension if not exists "uuid-ossp";

-- 1) Organization (optional, for multi-company)
create table if not exists organization (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique
);

-- 2) Warehouse (scope for stock & delivery)
create table if not exists warehouse (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organization(id) on delete set null,
  code text unique not null,
  name text not null
);

-- 3) User ↔ Org ↔ Role (many-to-many roles per org)
create table if not exists user_org_role (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organization(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  role_level text check (role_level in ('admin','gudang','kurir')) not null
);
create unique index if not exists uq_user_org_role on user_org_role(org_id, user_id, role_level);

-- 4) User ↔ Warehouse (membership)
create table if not exists warehouse_member (
  id uuid primary key default uuid_generate_v4(),
  warehouse_id uuid references warehouse(id) on delete cascade,
  user_id uuid references users(id) on delete cascade
);
create unique index if not exists uq_wh_member on warehouse_member(warehouse_id, user_id);

-- 5) Add warehouse_id to scoped entities
alter table if exists location add column if not exists warehouse_id uuid references warehouse(id);
alter table if exists lot add column if not exists warehouse_id uuid references warehouse(id);
alter table if exists so add column if not exists warehouse_id uuid references warehouse(id);
alter table if exists shipment add column if not exists warehouse_id uuid references warehouse(id);
alter table if exists driver add column if not exists warehouse_id uuid references warehouse(id);

-- 6) Optional defaults (uncomment to seed a default org/warehouse)
-- insert into organization(id, name) values ('00000000-0000-0000-0000-000000000001','PTM') on conflict do nothing;
-- insert into warehouse(id, org_id, code, name) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000001','WH-PTM-1','Gudang Utama') on conflict do nothing;
-- update location set warehouse_id = '11111111-1111-1111-1111-111111111111' where warehouse_id is null;
-- update lot set warehouse_id = '11111111-1111-1111-1111-111111111111' where warehouse_id is null;
-- update so set warehouse_id = '11111111-1111-1111-1111-111111111111' where warehouse_id is null;
-- update shipment set warehouse_id = '11111111-1111-1111-1111-111111111111' where warehouse_id is null;
-- update driver set warehouse_id = '11111111-1111-1111-1111-111111111111' where warehouse_id is null;

-- 7) Indexing for performance
create index if not exists idx_location_wh on location(warehouse_id);
create index if not exists idx_lot_wh on lot(warehouse_id);
create index if not exists idx_so_wh on so(warehouse_id);
create index if not exists idx_shipment_wh on shipment(warehouse_id);
create index if not exists idx_driver_wh on driver(warehouse_id);

-- NOTE: Update RLS policies to reference warehouse_member and user_org_role
-- See policies.sql (multi-warehouse section) for examples.
