// Aggregates tracking pings, retains raw for short window, purges old
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validateEnv } from '../../../../scripts/validateEnv';

const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE!;

export async function GET(req: NextRequest) {
  try {
    validateEnv();
    const sb = createClient(url, key, { auth: { persistSession: false } });
    // Example: aggregate last 24h into 30s buckets, purge >7d raw
    const sql = `
      insert into tracking_ping_agg (bucket_ts, warehouse_id, shipment_id, lat, lon, cnt)
      select date_trunc('minute', ts) + make_interval(secs => (extract(second from ts)::int/30)*30) as bucket_ts,
             warehouse_id, shipment_id,
             avg(lat) as lat, avg(lon) as lon, count(*) as cnt
      from tracking_ping
      where ts > now() - interval '24 hours'
      group by 1,2,3;

      delete from tracking_ping where ts < now() - interval '7 days';
    `;
    const { error } = await sb.rpc('exec_sql', { q: sql }).single();
    if (error) return new NextResponse(error.message, { status: 500 });
    return new NextResponse('ok', { status: 200 });
  } catch (e:any) {
    return new NextResponse(e?.message || 'error', { status: 500 });
  }
}
