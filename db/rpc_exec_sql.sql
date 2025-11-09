-- Simple helper RPC to execute raw SQL strings (secured to service role only)
create or replace function exec_sql(q text)
returns void
language plpgsql
security definer
as $$
begin
  execute q;
end;
$$;
revoke all on function exec_sql(text) from public;
