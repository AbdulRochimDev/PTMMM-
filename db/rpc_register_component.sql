-- Atomic pre-check and insert for generated_component_registry
create or replace function register_component_unique(p_kind text, p_name text, p_sha char(64), p_meta jsonb default '{}'::jsonb)
returns uuid
language plpgsql
security definer
as $$
declare
  v_id uuid;
begin
  if exists (select 1 from generated_component_registry where sha256 = p_sha) then
    raise exception 'DUPLICATE_COMPONENT';
  end if;
  if exists (select 1 from generated_component_registry where kind = p_kind and name = p_name) then
    raise exception 'DUPLICATE_NAME';
  end if;
  insert into generated_component_registry(kind, name, sha256, meta)
  values (p_kind, p_name, p_sha, coalesce(p_meta,'{}'::jsonb))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function register_component_unique(text,text,char(64),jsonb) from public;
