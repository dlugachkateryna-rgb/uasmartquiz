-- Спільні рекорди для всіх ігор UA Smart Quiz.
-- Акаунт один на всі ігри (таблиця jump_players + jump_login), рекорди окремо по кожній грі.
create table if not exists public.game_scores (
  username   text not null references public.jump_players(username) on delete cascade on update cascade,
  game       text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  best       integer not null default 0,
  games      integer not null default 0,
  best_at    timestamptz,
  primary key (username, game)
);
alter table public.game_scores enable row level security;
revoke all on public.game_scores from anon, authenticated;

-- перенести рекорди першої гри
insert into public.game_scores(username, game, best, games, best_at)
select username, 'marsel-jumping', best, games, best_at from public.jump_players where best > 0 or games > 0
on conflict (username, game) do nothing;

create or replace function public.ua_submit(p_token uuid, p_game text, p_score integer)
returns json language plpgsql security definer set search_path = public as $$
declare un text; b integer; rk integer;
begin
  select username into un from public.jump_sessions where token = p_token;
  if un is null then return json_build_object('ok',false,'err','bad_token'); end if;
  if p_game !~ '^[a-z0-9-]{2,40}$' then return json_build_object('ok',false,'err','bad_game'); end if;
  if p_score is null or p_score < 0 or p_score > 5000000 then return json_build_object('ok',false,'err','bad_score'); end if;
  insert into public.game_scores(username, game, best, games, best_at)
  values (un, p_game, p_score, 1, now())
  on conflict (username, game) do update
    set games = game_scores.games + 1,
        best_at = case when excluded.best > game_scores.best then now() else game_scores.best_at end,
        best = greatest(game_scores.best, excluded.best)
  returning best into b;
  select 1 + count(*) into rk from public.game_scores where game = p_game and best > b;
  return json_build_object('ok',true,'best',b,'rank',rk);
end $$;

create or replace function public.ua_top(p_game text)
returns table(username text, best integer) language sql security definer set search_path = public as $$
  select username, best from public.game_scores where game = p_game and best > 0 order by best desc, best_at asc limit 10;
$$;

create or replace function public.ua_me(p_token uuid)
returns json language sql security definer set search_path = public as $$
  select coalesce((select json_build_object('ok',true,'username',s.username,
            'scores',coalesce((select json_object_agg(g.game,g.best) from public.game_scores g where g.username=s.username),'{}'::json))
          from public.jump_sessions s where s.token = p_token), json_build_object('ok',false));
$$;

revoke all on function public.ua_submit(uuid,text,integer), public.ua_top(text), public.ua_me(uuid) from public;
grant execute on function public.ua_submit(uuid,text,integer), public.ua_top(text), public.ua_me(uuid) to anon, authenticated;
