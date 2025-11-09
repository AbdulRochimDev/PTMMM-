
-- WMS + Outbound + Tracking Schema (PostgreSQL/Supabase compatible)
-- Keys use UUID/text; adjust to your preference. Includes indices essentials.

create extension if not exists "uuid-ossp";

-- USERS & ROLES
create table if not exists users(
  id uuid primary key,
  email text unique not null,
  role text check (role in ('admin','gudang','kurir')) not null,
  full_name text,
  created_at timestamptz default now()
);

create table if not exists driver(
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete set null,
  name text,
  phone text
);

create table if not exists vehicle(
  id uuid primary key default uuid_generate_v4(),
  plate text unique not null,
  type text,
  capacity numeric,
  active boolean default true
);

-- MASTER
create table if not exists product(
  id uuid primary key default uuid_generate_v4(),
  sku text unique not null,
  name text not null,
  unit text default 'PCS',
  shelf_life_days int default 0,
  is_expirable boolean generated always as (shelf_life_days > 0) stored
);

create table if not exists location(
  id uuid primary key default uuid_generate_v4(),
  code text unique not null,
  area text, zone text, bin text,
  capacity int default 0
);

-- INBOUND
create table if not exists asn(
  id text primary key,
  po_no text, supplier text,
  eta timestamptz,
  truck_no text, docs_url text,
  status text check (status in ('planned','arrived','received')) default 'planned'
);

create table if not exists grn(
  id text primary key,
  asn_id text references asn(id) on delete cascade,
  received_at timestamptz default now(),
  received_by uuid references users(id)
);

create table if not exists grn_line(
  id text primary key,
  grn_id text references grn(id) on delete cascade,
  product_id uuid references product(id),
  lot_code text,
  mfg_date date, exp_date date,
  qty_accept numeric,
  qty_reject numeric default 0,
  qc_status text check (qc_status in ('pass','reject')) default 'pass'
);

-- STOCK & LOT
create table if not exists lot(
  id text primary key,
  product_id uuid references product(id),
  lot_code text,
  mfg_date date, exp_date date,
  qty_on_hand numeric default 0,
  location_id uuid references location(id),
  status text check (status in ('ok','blocked','picked','shipped','expired')) default 'ok'
);

create table if not exists stock_move(
  id text primary key,
  type text check (type in ('inbound','putaway','pick','pack','ship','adjust','return')),
  lot_id text references lot(id),
  qty numeric not null,
  from_loc uuid references location(id),
  to_loc uuid references location(id),
  ref_type text, ref_id text, note text,
  created_at timestamptz default now(),
  created_by uuid references users(id)
);

-- OUTBOUND
create table if not exists so(
  id text primary key,
  customer text,
  status text check (status in ('draft','ready','allocated','packed','shipped','closed')) default 'draft',
  created_at timestamptz default now()
);

create table if not exists so_line(
  id text primary key,
  so_id text references so(id) on delete cascade,
  product_id uuid references product(id),
  qty numeric not null
);

create table if not exists pick_task(
  id text primary key,
  so_id text references so(id) on delete cascade,
  picker uuid references users(id),
  status text check (status in ('open','in_progress','done')) default 'open',
  created_at timestamptz default now()
);

create table if not exists pick_line(
  id text primary key,
  picktask_id text references pick_task(id) on delete cascade,
  lot_id text references lot(id),
  qty numeric not null,
  bin_code text
);

create table if not exists shipment(
  id text primary key,
  so_id text references so(id) on delete set null,
  driver_id uuid references driver(id),
  vehicle_id uuid references vehicle(id),
  route_id text,
  status text check (status in ('planned','ready','departed','delivered','closed')) default 'planned',
  departed_at timestamptz,
  delivered_at timestamptz,
  planned_deliver_at timestamptz
);

create table if not exists route_stop(
  id text primary key,
  shipment_id text references shipment(id) on delete cascade,
  seq int,
  customer text, address text,
  lat double precision, lon double precision,
  status text check (status in ('pending','arriving','delivered','failed')) default 'pending',
  public_token text unique
);

-- TRACKING & POD
create table if not exists tracking_ping(
  id bigserial primary key,
  device_id text,
  shipment_id text references shipment(id) on delete set null,
  route_id text,
  lat double precision, lon double precision,
  speed double precision, battery int,
  ts timestamptz default now()
);

create table if not exists pod(
  id text primary key,
  shipment_id text references shipment(id) on delete cascade,
  signed_by text, photo_url text,
  lat double precision, lon double precision,
  ts timestamptz default now(), note text
);

-- PUBLIC TRACKING
create table if not exists public_tracking(
  id text primary key,
  shipment_id text references shipment(id) on delete cascade,
  token text unique not null,
  expires_at timestamptz,
  is_revoked boolean default false,
  created_at timestamptz default now(),
  last_view_at timestamptz
);

-- SCAN LOGS
create table if not exists scan_event(
  id text primary key,
  ref_type text, ref_id text, code_raw text,
  ok boolean default true,
  lat double precision, lon double precision,
  ts timestamptz default now(), by_user uuid references users(id)
);

-- INDEXES
create index if not exists idx_lot_product on lot(product_id);
create index if not exists idx_lot_exp on lot(exp_date);
create index if not exists idx_stock_move_ct on stock_move(created_at);
create index if not exists idx_tracking_ping_shp_ts on tracking_ping(shipment_id, ts);
create index if not exists idx_route_stop_shp_seq on route_stop(shipment_id, seq);

-- SIMPLE FEFO VIEW
create or replace view vw_stock_aging as
select p.sku, l.lot_code, l.exp_date,
  case when l.exp_date is null then null else (l.exp_date - current_date) end as days_to_exp,
  l.qty_on_hand, coalesce(loc.code,'') as location_code, l.status
from lot l
join product p on p.id = l.product_id
left join location loc on loc.id = l.location_id;

-- OUTBOUND KPI VIEW
create or replace view vw_outbound_otd as
select s.id as shipment_id,
  s.route_id, s.departed_at, s.delivered_at, s.planned_deliver_at,
  case when s.delivered_at is not null and s.planned_deliver_at is not null and s.delivered_at <= s.planned_deliver_at then true else false end as otd_flag
from shipment s;

-- LATEST PINGS FUNCTION
create or replace function latest_pings()
returns table(device_id text, shipment_id text, lat double precision, lon double precision, speed double precision, ts timestamptz, driver text)
language sql stable as $$
  with ranked as (
    select tp.*, d.name as driver,
           row_number() over(partition by coalesce(tp.shipment_id::text, tp.device_id) order by ts desc) as rn
    from tracking_ping tp
    left join shipment s on s.id = tp.shipment_id
    left join driver d on d.id = s.driver_id
  )
  select device_id, shipment_id, lat, lon, speed, ts, driver from ranked where rn=1;
$$;

-- NOTE: Add Supabase RLS policies according to your roles.
