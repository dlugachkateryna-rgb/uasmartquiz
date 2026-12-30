-- Квіз-бух: вхід за поштою + PIN. PIN надсилається на пошту людини (через Apps Script), більше нікому.

alter table public.kb_members add column if not exists pin text;
alter table public.kb_members add column if not exists fails int not null default 0;
alter table public.kb_members add column if not exists locked_until timestamptz;

create table if not exists public.kb_sessions (
  token uuid primary key default gen_random_uuid(),
  email text not null references public.kb_members(email) on delete cascade on update cascade,
  created_at timestamptz default now()
);
alter table public.kb_sessions enable row level security;
revoke all on public.kb_sessions from anon, authenticated;

-- хто за токеном
create or replace function public.kb_who(p_token uuid) returns public.kb_members language sql stable security definer set search_path = public as $$
  select m.* from public.kb_sessions s join public.kb_members m on m.email = s.email where s.token = p_token;
$$;
revoke all on function public.kb_who(uuid) from public, anon, authenticated;

create or replace function public.kb_login(p_email text, p_pin text) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members; t uuid; first boolean := false;
begin
  if p_pin !~ '^[0-9]{4}$' then return json_build_object('ok',false,'err','PIN — це 4 цифри'); end if;
  select * into m from public.kb_members where lower(email) = lower(trim(p_email));
  if m.email is null then return json_build_object('ok',false,'err','Цієї пошти немає в списку доступу'); end if;
  if m.locked_until is not null and m.locked_until > now() then return json_build_object('ok',false,'err','Забагато спроб. Спробуй через 15 хвилин'); end if;
  if m.pin is null then
    update public.kb_members set pin = p_pin, fails = 0 where email = m.email; first := true;
  elsif m.pin <> p_pin then
    update public.kb_members set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' else null end where email = m.email;
    return json_build_object('ok',false,'err','Неправильний PIN');
  else
    update public.kb_members set fails = 0, locked_until = null where email = m.email;
  end if;
  insert into public.kb_sessions(email) values (m.email) returning token into t;
  return json_build_object('ok',true,'token',t,'name',m.name,'role',m.role,'email',m.email,'first',first);
end $$;

create or replace function public.kb_logout(p_token uuid) returns void language sql security definer set search_path = public as $$
  delete from public.kb_sessions where token = p_token;
$$;

-- усі дані для екрана (ігри, учасники, записи вибраної гри, усі витрати)
create or replace function public.kb_data(p_token uuid, p_game bigint) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members;
begin
  m := public.kb_who(p_token); if m.email is null then return json_build_object('ok',false,'err','auth'); end if;
  return json_build_object('ok',true,'me',json_build_object('email',m.email,'name',m.name,'role',m.role),
    'members',(select coalesce(json_agg(json_build_object('email',email,'name',name,'role',role,'has_pin',pin is not null) order by created_at),'[]') from public.kb_members),
    'games',(select coalesce(json_agg(g order by g.game_date desc, g.id desc),'[]') from public.kb_games g),
    'pay',(select coalesce(json_agg(x order by x.created_at desc),'[]') from public.kb_payments x where x.game_id = p_game),
    'loan',(select coalesce(json_agg(x order by x.created_at desc),'[]') from public.kb_loans x where x.game_id = p_game),
    'out',(select coalesce(json_agg(x order by x.created_at desc),'[]') from public.kb_payouts x where x.game_id = p_game),
    'exp',(select coalesce(json_agg(x order by x.spent_on desc, x.id desc),'[]') from public.kb_expenses x));
end $$;

-- додати запис: оплата / витрата / позика — усі; виплата — лише власниця
create or replace function public.kb_add(p_token uuid, p_kind text, p jsonb) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members; nid bigint;
begin
  m := public.kb_who(p_token); if m.email is null then return json_build_object('ok',false,'err','auth'); end if;
  if p_kind = 'pay' then
    insert into public.kb_payments(game_id,method,bit_owner,amount,people,tickets,donation,created_by)
    values ((p->>'game_id')::bigint, p->>'method', nullif(p->>'bit_owner',''), (p->>'amount')::numeric, coalesce((p->>'people')::int,0), coalesce((p->>'tickets')::numeric,0), coalesce((p->>'donation')::numeric,0), m.email) returning id into nid;
  elsif p_kind = 'exp' then
    insert into public.kb_expenses(game_id,spent_on,description,amount,paid_by,created_by)
    values (nullif(p->>'game_id','')::bigint, coalesce(nullif(p->>'spent_on','')::date, current_date), p->>'description', (p->>'amount')::numeric, p->>'paid_by', m.email) returning id into nid;
  elsif p_kind = 'loan' then
    insert into public.kb_loans(game_id,person,amount,note,created_by)
    values ((p->>'game_id')::bigint, p->>'person', (p->>'amount')::numeric, coalesce(p->>'note',''), m.email) returning id into nid;
  elsif p_kind = 'out' then
    if m.role <> 'owner' then return json_build_object('ok',false,'err','Виплати записує лише Катя Д.'); end if;
    insert into public.kb_payouts(game_id,to_person,source,amount,note,created_by)
    values ((p->>'game_id')::bigint, p->>'to_person', p->>'source', (p->>'amount')::numeric, coalesce(p->>'note',''), m.email) returning id into nid;
  else return json_build_object('ok',false,'err','bad kind'); end if;
  return json_build_object('ok',true,'id',nid);
end $$;

-- видалити: свій запис, або будь-який — власниця
create or replace function public.kb_del(p_token uuid, p_kind text, p_id bigint) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members; own boolean;
begin
  m := public.kb_who(p_token); if m.email is null then return json_build_object('ok',false,'err','auth'); end if;
  own := m.role = 'owner';
  if p_kind = 'pay' then delete from public.kb_payments where id = p_id and (own or lower(created_by) = lower(m.email));
  elsif p_kind = 'exp' then delete from public.kb_expenses where id = p_id and (own or lower(created_by) = lower(m.email));
  elsif p_kind = 'loan' then delete from public.kb_loans where id = p_id and (own or lower(created_by) = lower(m.email));
  elsif p_kind = 'out' and own then delete from public.kb_payouts where id = p_id;
  elsif p_kind = 'game' and own then delete from public.kb_games where id = p_id;
  else return json_build_object('ok',false,'err','Немає прав'); end if;
  return json_build_object('ok',true);
end $$;

-- гра: створити / змінити (лише власниця). Нова гра забирає витрати «до наступної гри».
create or replace function public.kb_game_save(p_token uuid, p_id bigint, p jsonb) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members; nid bigint;
begin
  m := public.kb_who(p_token); if m.email is null then return json_build_object('ok',false,'err','auth'); end if;
  if m.role <> 'owner' then return json_build_object('ok',false,'err','Ігри керує лише Катя Д.'); end if;
  if p_id is null then
    insert into public.kb_games(game_date,title,ticket_price,host_person,host_fee,dj_fee,start_cash)
    values (coalesce(nullif(p->>'game_date','')::date,current_date), coalesce(p->>'title',''), coalesce((p->>'ticket_price')::numeric,80), coalesce(p->>'host_person','Катя Р.'), coalesce((p->>'host_fee')::numeric,500), coalesce((p->>'dj_fee')::numeric,200), coalesce((p->>'start_cash')::numeric,0))
    returning id into nid;
    update public.kb_expenses set game_id = nid where game_id is null;
  else
    nid := p_id;
    update public.kb_games set
      game_date = coalesce(nullif(p->>'game_date','')::date, game_date), title = coalesce(p->>'title', title),
      ticket_price = coalesce((p->>'ticket_price')::numeric, ticket_price), host_person = coalesce(p->>'host_person', host_person),
      host_fee = coalesce((p->>'host_fee')::numeric, host_fee), dj_fee = coalesce((p->>'dj_fee')::numeric, dj_fee),
      start_cash = coalesce((p->>'start_cash')::numeric, start_cash), donation_source = coalesce(p->>'donation_source', donation_source),
      status = coalesce(p->>'status', status), end_cash = case when p ? 'end_cash' then (p->>'end_cash')::numeric else end_cash end,
      closed_at = case when p->>'status' = 'closed' then now() when p->>'status' = 'open' then null else closed_at end
    where id = p_id;
  end if;
  return json_build_object('ok',true,'id',nid);
end $$;

create or replace function public.kb_attendees(p_token uuid, p_game bigint, p_n int) returns json language plpgsql security definer set search_path = public as $$
begin
  if (public.kb_who(p_token)).email is null then return json_build_object('ok',false,'err','auth'); end if;
  update public.kb_games set attendees = greatest(0,p_n) where id = p_game; return json_build_object('ok',true);
end $$;

-- доступи (лише власниця). Скинути PIN = людина задасть новий при наступному вході.
create or replace function public.kb_member(p_token uuid, p_action text, p_email text, p_name text) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members;
begin
  m := public.kb_who(p_token); if m.email is null then return json_build_object('ok',false,'err','auth'); end if;
  if m.role <> 'owner' then return json_build_object('ok',false,'err','Доступами керує лише Катя Д.'); end if;
  if p_action = 'add' then insert into public.kb_members(email,name,role) values (lower(trim(p_email)), p_name, 'member') on conflict (email) do update set name = excluded.name;
  elsif p_action = 'del' then delete from public.kb_members where email = p_email and role <> 'owner';
  elsif p_action = 'reset' then update public.kb_members set pin = null, fails = 0, locked_until = null where email = p_email; delete from public.kb_sessions where email = p_email;
  end if;
  return json_build_object('ok',true);
end $$;

grant execute on function public.kb_login(text,text), public.kb_logout(uuid), public.kb_data(uuid,bigint), public.kb_add(uuid,text,jsonb),
  public.kb_del(uuid,text,bigint), public.kb_game_save(uuid,bigint,jsonb), public.kb_attendees(uuid,bigint,int), public.kb_member(uuid,text,text,text) to anon, authenticated;

-- секрет для Apps Script, який надсилає PIN на пошту (значення генерується тут і копіюється у властивості скрипта)
create table if not exists public.kb_secret (id int primary key default 1, v text not null default replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''));
insert into public.kb_secret(id) values (1) on conflict do nothing;
alter table public.kb_secret enable row level security;
revoke all on public.kb_secret from anon, authenticated;

create or replace function public.kb_pin_mail(p_secret text, p_email text) returns json language plpgsql security definer set search_path = public as $$
declare m public.kb_members;
begin
  if p_secret is null or p_secret <> (select v from public.kb_secret where id = 1) then return json_build_object('ok',false); end if;
  select * into m from public.kb_members where lower(email) = lower(trim(p_email));
  if m.email is null or m.pin is null then return json_build_object('ok',false); end if;
  return json_build_object('ok',true,'email',m.email,'name',m.name,'pin',m.pin);
end $$;
revoke all on function public.kb_pin_mail(text,text) from public;
grant execute on function public.kb_pin_mail(text,text) to anon;
