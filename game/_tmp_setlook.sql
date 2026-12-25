create or replace function public.ua_set_look(p_token uuid, p_look jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare un text; k text; v text;
begin
  select username into un from public.jump_sessions where token = p_token;
  if un is null then return json_build_object('ok', false, 'err', 'bad_token'); end if;
  if p_look is null or jsonb_typeof(p_look) <> 'object' or length(p_look::text) > 1200 then
    return json_build_object('ok', false, 'err', 'bad_input'); end if;
  for k in select jsonb_object_keys(p_look) loop
    if k not in ('c', 'w') then return json_build_object('ok', false, 'err', 'bad_input'); end if;
  end loop;
  if p_look ? 'c' then
    if jsonb_typeof(p_look->'c') <> 'object' then return json_build_object('ok', false, 'err', 'bad_input'); end if;
    for k, v in select key, value #>> '{}' from jsonb_each(p_look->'c') loop
      if k not in ('body','eyes','beak','cheeks','feet') or v !~ '^#[0-9a-fA-F]{6}$' then
        return json_build_object('ok', false, 'err', 'bad_input'); end if;
    end loop;
  end if;
  if p_look ? 'w' then
    if jsonb_typeof(p_look->'w') <> 'object' then return json_build_object('ok', false, 'err', 'bad_input'); end if;
    for k, v in select key, value #>> '{}' from jsonb_each(p_look->'w') loop
      if k not in ('outfit','neck','glasses','hat','accessory','costume','shoes','hand','back','face','pet')
         or v !~ '^[a-z0-9-]{1,30}$' then return json_build_object('ok', false, 'err', 'bad_input'); end if;
    end loop;
  end if;
  update public.jump_players set look = p_look where username = un;
  return json_build_object('ok', true);
end $$;
