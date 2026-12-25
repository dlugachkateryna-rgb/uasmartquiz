-- Образ качки гравця (кольори + вбрання) — щоб показувати качечок у рейтингах.
-- look = {"c": {"body":"#ff9ec7", ...}, "w": {"hat":"santa", "glasses":"hearts", ...}}
alter table public.jump_players add column if not exists look jsonb;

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

-- рейтинг тепер віддає й образ качки
drop function if exists public.ua_top(text);
create function public.ua_top(p_game text)
returns table(username text, best integer, look jsonb) language sql security definer set search_path = public as $$
  select g.username, g.best, p.look from public.game_scores g join public.jump_players p on p.username = g.username
  where g.game = p_game and g.best > 0 order by g.best desc, g.best_at asc limit 10;
$$;

create or replace function public.ua_me(p_token uuid)
returns json language sql security definer set search_path = public as $$
  select coalesce((select json_build_object('ok',true,'username',s.username,
            'scores',coalesce((select json_object_agg(g.game,g.best) from public.game_scores g where g.username=s.username),'{}'::json),
            'items',coalesce((select json_object_agg(item, t) from (select item, sum(total)::int t from public.game_items i where i.username=s.username group by item) x),'{}'::json),
            'look',(select p.look from public.jump_players p where p.username=s.username))
          from public.jump_sessions s where s.token = p_token), json_build_object('ok',false));
$$;

revoke all on function public.ua_set_look(uuid,jsonb), public.ua_top(text) from public;
grant execute on function public.ua_set_look(uuid,jsonb), public.ua_top(text), public.ua_me(uuid) to anon, authenticated;
