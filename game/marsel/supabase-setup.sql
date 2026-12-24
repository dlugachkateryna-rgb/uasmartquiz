-- «Марсель Стрибає»: гравці (юзернейм + PIN), сесії та рейтинг
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.jump_players (
  username     text primary key,
  uname_lower  text generated always as (lower(username)) stored unique,
  pin_hash     text not null,
  best         integer not null default 0,
  games        integer not null default 0,
  fails        integer not null default 0,
  locked_until timestamptz,
  best_at      timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.jump_sessions (
  token      uuid primary key default gen_random_uuid(),
  username   text not null references public.jump_players(username) on delete cascade on update cascade,
  created_at timestamptz not null default now()
);

-- таблиці закриті: доступ лише через функції нижче
alter table public.jump_players  enable row level security;
alter table public.jump_sessions enable row level security;
revoke all on public.jump_players, public.jump_sessions from anon, authenticated;

-- вхід або реєстрація
create or replace function public.jump_login(p_username text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.jump_players; t uuid;
begin
  p_username := btrim(coalesce(p_username,''));
  if p_username !~ '^[A-Za-zА-ЯҐЄІЇа-яґєії0-9_.]{3,16}$' then return json_build_object('ok',false,'err','bad_name'); end if;
  if coalesce(p_pin,'') !~ '^[0-9]{4}$' then return json_build_object('ok',false,'err','bad_pin'); end if;
  select * into u from public.jump_players where uname_lower = lower(p_username);
  if not found then
    insert into public.jump_players(username, pin_hash) values (p_username, crypt(p_pin, gen_salt('bf'))) returning * into u;
  else
    if u.locked_until is not null and u.locked_until > now() then return json_build_object('ok',false,'err','locked'); end if;
    if u.pin_hash <> crypt(p_pin, u.pin_hash) then
      update public.jump_players
         set fails = fails + 1,
             locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' else null end
       where username = u.username;
      return json_build_object('ok',false,'err','wrong_pin');
    end if;
    update public.jump_players set fails = 0, locked_until = null where username = u.username;
  end if;
  insert into public.jump_sessions(username) values (u.username) returning token into t;
  return json_build_object('ok',true,'token',t,'username',u.username,'best',u.best);
end $$;

-- збереження результату
create or replace function public.jump_submit(p_token uuid, p_score integer)
returns json language plpgsql security definer set search_path = public as $$
declare un text; b integer; rk integer;
begin
  select username into un from public.jump_sessions where token = p_token;
  if un is null then return json_build_object('ok',false,'err','bad_token'); end if;
  if p_score is null or p_score < 0 or p_score > 2000000 then return json_build_object('ok',false,'err','bad_score'); end if;
  update public.jump_players
     set games = games + 1,
         best_at = case when p_score > best then now() else best_at end,
         best = greatest(best, p_score)
   where username = un
   returning best into b;
  select 1 + count(*) into rk from public.jump_players where best > b;
  return json_build_object('ok',true,'best',b,'rank',rk);
end $$;

-- топ-10
create or replace function public.jump_top()
returns table(username text, best integer) language sql security definer set search_path = public as $$
  select username, best from public.jump_players where best > 0 order by best desc, best_at asc limit 10;
$$;

revoke all on function public.jump_login(text,text), public.jump_submit(uuid,integer), public.jump_top() from public;
grant execute on function public.jump_login(text,text), public.jump_submit(uuid,integer), public.jump_top() to anon, authenticated;

-- ===== Для адміністратора: скинути PIN гравцю (виконувати вручну в SQL Editor) =====
-- update public.jump_players set pin_hash = extensions.crypt('0000', extensions.gen_salt('bf')), fails = 0, locked_until = null where uname_lower = lower('ЮЗЕРНЕЙМ');
-- delete from public.jump_sessions where username = (select username from public.jump_players where uname_lower = lower('ЮЗЕРНЕЙМ'));
