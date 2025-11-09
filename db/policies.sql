
-- policies.sql — Supabase RLS policies for GPS_WMS_System_Final (MVP)
-- NOTE: Run AFTER schema.sql. Adjust as needed for production.
-- Assumptions:
--   - Table `users` stores role per auth user (admin/gudang/kurir).
--   - auth.uid() returns current authenticated user's UUID (Supabase Auth).

-- Helper comment: RLS must be enabled per table
-- ===============================================================

-- Function-free approach: inline role checks by joining `users` table.
-- Utility predicate snippets:
--   EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
--   EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang'))
--   EXISTS (SELECT 1 FROM driver d WHERE d.user_id = auth.uid() AND d.id = shipment.driver_id)

------------------------------------------------------------
-- USERS
------------------------------------------------------------
alter table users enable row level security;

-- Users can read their own row; admins can read all
create policy users_self_read on users for select
  to authenticated
  using (id = auth.uid() OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

-- Only admin can insert/update/delete users
create policy users_admin_write on users for all
  to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

------------------------------------------------------------
-- DRIVER
------------------------------------------------------------
alter table driver enable row level security;

-- Read: admin reads all; driver can read own entry (by user_id)
create policy driver_read on driver for select
  to authenticated
  using (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
    OR user_id = auth.uid()
  );

-- Write: only admin
create policy driver_admin_write on driver for all
  to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

------------------------------------------------------------
-- VEHICLE
------------------------------------------------------------
alter table vehicle enable row level security;

-- All authenticated can read vehicles
create policy vehicle_read on vehicle for select
  to authenticated
  using (true);

-- Only admin can write
create policy vehicle_admin_write on vehicle for all
  to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

------------------------------------------------------------
-- MASTER: PRODUCT, LOCATION
------------------------------------------------------------
alter table product enable row level security;
alter table location enable row level security;

create policy product_read on product for select to authenticated using (true);
create policy location_read on location for select to authenticated using (true);

create policy product_admin_write on product for all
  to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

create policy location_admin_write on location for all
  to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

------------------------------------------------------------
-- INBOUND: ASN, GRN, GRN_LINE
------------------------------------------------------------
alter table asn enable row level security;
alter table grn enable row level security;
alter table grn_line enable row level security;

-- Read: admin & gudang
create policy asn_read on asn for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));
create policy grn_read on grn for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));
create policy grn_line_read on grn_line for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Write: admin & gudang
create policy asn_write on asn for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy grn_write on grn for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy grn_line_write on grn_line for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

------------------------------------------------------------
-- STOCK & LOT
------------------------------------------------------------
alter table lot enable row level security;
alter table stock_move enable row level security;

-- Lot read: admin & gudang
create policy lot_read on lot for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Lot write: admin & gudang
create policy lot_write on lot for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Stock move read: admin & gudang
create policy stock_move_read on stock_move for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Stock move insert: admin & gudang
create policy stock_move_insert on stock_move for insert to authenticated
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

------------------------------------------------------------
-- OUTBOUND: SO, SO_LINE, PICK_TASK, PICK_LINE
------------------------------------------------------------
alter table so enable row level security;
alter table so_line enable row level security;
alter table pick_task enable row level security;
alter table pick_line enable row level security;

-- Read: admin & gudang
create policy so_read on so for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));
create policy so_line_read on so_line for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));
create policy pick_task_read on pick_task for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));
create policy pick_line_read on pick_line for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Write: admin & gudang (kurangi bila perlu)
create policy so_write on so for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy so_line_write on so_line for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy pick_task_write on pick_task for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy pick_line_write on pick_line for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

------------------------------------------------------------
-- SHIPMENT & ROUTE_STOP
------------------------------------------------------------
alter table shipment enable row level security;
alter table route_stop enable row level security;

-- Read:
--   - Admin & gudang: semua shipment
--   - Driver: hanya shipment yang ditugaskan (driver.user_id = auth.uid())
create policy shipment_read on shipment for select to authenticated
  using (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang'))
    OR EXISTS (
      SELECT 1 FROM driver d WHERE d.user_id = auth.uid() AND d.id = shipment.driver_id
    )
  );

-- Write:
--   - Admin & gudang: bebas
--   - Driver: boleh update shipment miliknya (mis. delivered_at/status)
create policy shipment_write_admin_gudang on shipment for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy shipment_write_driver on shipment for update to authenticated
  using (EXISTS (SELECT 1 FROM driver d WHERE d.user_id = auth.uid() AND d.id = driver_id))
  with check (EXISTS (SELECT 1 FROM driver d WHERE d.user_id = auth.uid() AND d.id = driver_id));

-- ROUTE_STOP policies
create policy route_stop_read on route_stop for select to authenticated
  using (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang'))
    OR EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = route_stop.shipment_id AND d.user_id = auth.uid()
    )
  );

create policy route_stop_write_admin_gudang on route_stop for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

create policy route_stop_update_driver on route_stop for update to authenticated
  using (
    EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = route_stop.shipment_id AND d.user_id = auth.uid()
    )
  )
  with check (
    EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = route_stop.shipment_id AND d.user_id = auth.uid()
    )
  );

------------------------------------------------------------
-- TRACKING_PING & POD
------------------------------------------------------------
alter table tracking_ping enable row level security;
alter table pod enable row level security;

-- tracking_ping read:
create policy tracking_ping_read on tracking_ping for select to authenticated
  using (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang'))
    OR EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = tracking_ping.shipment_id AND d.user_id = auth.uid()
    )
  );

-- tracking_ping insert: only driver assigned to shipment_id can insert
create policy tracking_ping_insert_driver on tracking_ping for insert to authenticated
  with check (
    new.shipment_id is null -- allow null if you want to store generic pings; remove this if not needed
    OR EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = new.shipment_id AND d.user_id = auth.uid()
    )
  );

-- POD read/write
create policy pod_read on pod for select to authenticated
  using (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang'))
    OR EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = pod.shipment_id AND d.user_id = auth.uid()
    )
  );

create policy pod_insert_driver on pod for insert to authenticated
  with check (
    EXISTS (
      SELECT 1 FROM shipment s JOIN driver d ON d.id = s.driver_id
      WHERE s.id = new.shipment_id AND d.user_id = auth.uid()
    )
  );

------------------------------------------------------------
-- SCAN_EVENT
------------------------------------------------------------
alter table scan_event enable row level security;

-- Read: admin & gudang
create policy scan_event_read on scan_event for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('admin','gudang')));

-- Insert: authenticated (both gudang & kurir); refine if needed
create policy scan_event_insert on scan_event for insert to authenticated
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid()));

------------------------------------------------------------
-- PUBLIC_TRACKING
------------------------------------------------------------
alter table public_tracking enable row level security;

-- For security, do NOT expose public_tracking directly.
-- Access via server-only key in API. Allow admin read; no anon.
create policy public_tracking_admin_read on public_tracking for select to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

-- Admin write
create policy public_tracking_admin_write on public_tracking for all to authenticated
  using (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  with check (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));
