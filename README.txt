
WMS + Outbound + Tracking — Templates
=====================================

Folder ini berisi:
- schema.sql           : DDL PostgreSQL/Supabase (tabel, view, function)
- *.csv                : template import awal untuk Google Sheets atau Supabase
- relasi_tabel.png     : (opsional; tidak dibuat di paket ini)

Relasi Inti (ringkas):
- users(1) —— (0..1)driver —— (n)shipment —— (n)route_stop —— (n)pod
- product(1) —— (n)lot —— (n)stock_move
- location(1) —— (n)lot —— (n)stock_move(from_loc/to_loc)
- asn(1) —— (n)grn —— (n)grn_line —— (n)lot
- so(1) —— (n)so_line —— (1)pick_task —— (n)pick_line —— (n)lot
- shipment —— tracking_ping (1..n pings)

Sheet yang disarankan (Google Sheets):
- StockAging, StockMove_Audit, Outbound_OTD (format kolom ada di dokumen panduan)
- Jika perlu audit push: tulis event ke tab StockMove_Audit baris per baris.

Cara pakai cepat:
1) Import schema.sql ke Supabase (SQL editor).
2) Import CSV sesuai kebutuhan awal (product, location, users, dll.).
3) Aktifkan RLS & policies sesuai role.
4) Hubungkan aplikasi Vercel (ENV: SUPABASE_URL/KEY).
5) Implementasikan scanner & GPS sesuai dokumen.

Dibuat: 2025-11-07T13:32:45.634708
