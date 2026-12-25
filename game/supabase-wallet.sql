-- Гаманець: що гравець зібрав у всіх іграх (мандаринки, дзвіночки, рибки, бантики, зірки).
create table if not exists public.game_items (
  username text not null references public.jump_players(username) on delete cascade on update cascade,
  game     text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  item     text not null check (item ~ '^[a-z]{2,20}$'),
  total    integer not null default 0 check (total >= 0),
  updated_at timestamptz not null default now(),
  primary key (username, game, item)
);
alter table public.game_items enable row level security;
revoke all on public.game_items from anon, authenticated;

-- додати зібране за одну гру (не більше 500 за раз — захист від підробки)
create or replace function public.ua_collect(p_token uuid, p_game text, p_item text, p_count integer)
returns json language plpgsql security definer set search_path = public as $$
declare un text;
begin
  select username into un from public.jump_sessions where token = p_token;
  if un is null then return json_build_object('ok',false,'err','bad_token'); end if;
  if p_game !~ '^[a-z0-9-]{2,40}$' or p_item !~ '^[a-z]{2,20}$' then return json_build_object('ok',false,'err','bad_input'); end if;
  if p_count is null or p_count < 1 or p_count > 500 then return json_build_object('ok',false,'err','bad_count'); end if;
  insert into public.game_items(username, game, item, total) values (un, p_game, p_item, p_count)
  on conflict (username, game, item) do update set total = game_items.total + excluded.total, updated_at = now();
  return json_build_object('ok',true,'items',
    coalesce((select json_object_agg(item, t) from (select item, sum(total)::int t from public.game_items where username = un group by item) x), '{}'::json));
end $$;

-- ua_me тепер повертає ще й гаманець
create or replace function public.ua_me(p_token uuid)
returns json language sql security definer set search_path = public as $$
  select coalesce((select json_build_object('ok',true,'username',s.username,
            'scores',coalesce((select json_object_agg(g.game,g.best) from public.game_scores g where g.username=s.username),'{}'::json),
            'items',coalesce((select json_object_agg(item, t) from (select item, sum(total)::int t from public.game_items i where i.username=s.username group by item) x),'{}'::json))
          from public.jump_sessions s where s.token = p_token), json_build_object('ok',false));
$$;

revoke all on function public.ua_collect(uuid,text,text,integer) from public;
grant execute on function public.ua_collect(uuid,text,text,integer), public.ua_me(uuid) to anon, authenticated;

-- статистика для адміна (лише в Supabase)
create or replace view public.admin_stats_items as
  select item, sum(total)::int as total, count(distinct username) as players from public.game_items group by item order by total desc;
revoke all on public.admin_stats_items from anon, authenticated;
