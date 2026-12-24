-- 1) Ніки лише англійською (латиниця, цифри, _ .)
create or replace function public.jump_login(p_username text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.jump_players; t uuid;
begin
  p_username := btrim(coalesce(p_username,''));
  if p_username !~ '^[A-Za-z0-9_.]{3,16}$' then return json_build_object('ok',false,'err','bad_name'); end if;
  if coalesce(p_pin,'') !~ '^[0-9]{4}$' then return json_build_object('ok',false,'err','bad_pin'); end if;
  select * into u from public.jump_players where uname_lower = lower(p_username);
  if not found then
    insert into public.jump_players(username, pin_hash) values (p_username, crypt(p_pin, gen_salt('bf'))) returning * into u;
  else
    if u.locked_until is not null and u.locked_until > now() then return json_build_object('ok',false,'err','locked'); end if;
    if u.pin_hash <> crypt(p_pin, u.pin_hash) then
      update public.jump_players set fails = fails + 1, locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' else null end where username = u.username;
      return json_build_object('ok',false,'err','wrong_pin');
    end if;
    update public.jump_players set fails = 0, locked_until = null where username = u.username;
  end if;
  insert into public.jump_sessions(username) values (u.username) returning token into t;
  return json_build_object('ok',true,'token',t,'username',u.username,'best',u.best);
end $$;

-- 2) Статистика тільки для адміністратора (Supabase → Table Editor → admin_stats_*)
create or replace view public.admin_stats_total as
  select (select count(*) from public.jump_players) as "усього_гравців",
         (select coalesce(sum(games),0) from public.game_scores) as "усього_ігор";
create or replace view public.admin_stats_games as
  select game as "гра", count(*) as "гравців", sum(games) as "усього_ігор", max(best) as "найкращий_результат", max(best_at) as "останній_рекорд"
  from public.game_scores group by game order by sum(games) desc;
create or replace view public.admin_stats_players as
  select p.username as "нік", p.created_at as "зареєстрований", g.game as "гра", g.games as "зіграв_разів", g.best as "рекорд"
  from public.jump_players p left join public.game_scores g on g.username = p.username
  order by p.username, g.games desc nulls last;
revoke all on public.admin_stats_total, public.admin_stats_games, public.admin_stats_players from anon, authenticated;
