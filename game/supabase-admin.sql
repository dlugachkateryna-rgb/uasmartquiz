-- 1) Ніки лише англійською (латиниця, цифри, _ .) — міняємо тільки перевірку в існуючій функції
do $$
declare d text;
begin
  d := pg_get_functiondef('public.jump_login(text,text)'::regprocedure);
  d := replace(d, '^[A-Za-zА-ЯҐЄІЇа-яґєії0-9_.]{3,16}$', '^[A-Za-z0-9_.]{3,16}$');
  execute d;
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
