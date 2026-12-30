-- Квіз-бух: закрита бухгалтерія квізу. Доступ лише учасникам з таблиці kb_members (за поштою входу).
-- Пошти учасників сюди НЕ пишемо — їх додає власниця в самому застосунку або окремим SQL.

create table if not exists public.kb_members (
  email text primary key,
  name text not null,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz default now()
);
create table if not exists public.kb_games (
  id bigint generated always as identity primary key,
  game_date date not null default current_date,
  title text default '',
  ticket_price numeric not null default 80,
  host_person text not null default 'Катя Р.',
  host_fee numeric not null default 500,
  dj_fee numeric not null default 200,
  start_cash numeric not null default 0,
  attendees int,
  donation_source text not null default 'bit' check (donation_source in ('bit','cash')),
  status text not null default 'open' check (status in ('open','closed')),
  end_cash numeric,
  created_at timestamptz default now(), closed_at timestamptz
);
create table if not exists public.kb_expenses (
  id bigint generated always as identity primary key,
  game_id bigint references public.kb_games(id) on delete set null,
  spent_on date not null default current_date,
  description text not null,
  amount numeric not null check (amount > 0),
  paid_by text not null,
  created_by text default (auth.jwt()->>'email'),
  created_at timestamptz default now()
);
create table if not exists public.kb_payments (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.kb_games(id) on delete cascade,
  method text not null check (method in ('cash','bit')),
  bit_owner text,
  amount numeric not null check (amount > 0),
  people int not null default 0 check (people >= 0),
  tickets numeric not null default 0,
  donation numeric not null default 0,
  created_by text default (auth.jwt()->>'email'),
  created_at timestamptz default now()
);
create table if not exists public.kb_loans (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.kb_games(id) on delete cascade,
  person text not null,
  amount numeric not null check (amount > 0),
  note text default '',
  created_by text default (auth.jwt()->>'email'),
  created_at timestamptz default now()
);
create table if not exists public.kb_payouts (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.kb_games(id) on delete cascade,
  to_person text not null,
  source text not null,
  amount numeric not null check (amount > 0),
  note text default '',
  created_by text default (auth.jwt()->>'email'),
  created_at timestamptz default now()
);

create or replace function public.kb_is_member() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.kb_members where lower(email) = lower(auth.jwt()->>'email'));
$$;
create or replace function public.kb_is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.kb_members where lower(email) = lower(auth.jwt()->>'email') and role = 'owner');
$$;
-- кількість людей на квізі може вносити будь-хто з учасників
create or replace function public.kb_set_attendees(p_game bigint, p_n int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.kb_is_member() then raise exception 'no access'; end if;
  update public.kb_games set attendees = greatest(0, p_n) where id = p_game;
end $$;

alter table public.kb_members enable row level security;
alter table public.kb_games enable row level security;
alter table public.kb_expenses enable row level security;
alter table public.kb_payments enable row level security;
alter table public.kb_loans enable row level security;
alter table public.kb_payouts enable row level security;

do $$ declare t text; begin
  foreach t in array array['kb_members','kb_games','kb_expenses','kb_payments','kb_loans','kb_payouts'] loop
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.kb_is_member())', t||'_read', t);
  end loop;
  -- вносити можуть усі учасники; правити/видаляти — свій запис або власниця
  foreach t in array array['kb_expenses','kb_payments','kb_loans'] loop
    execute format('drop policy if exists %I on public.%I', t||'_ins', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.kb_is_member())', t||'_ins', t);
    execute format('drop policy if exists %I on public.%I', t||'_upd', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.kb_is_owner() or (public.kb_is_member() and lower(created_by) = lower(auth.jwt()->>''email'')))', t||'_upd', t);
    execute format('drop policy if exists %I on public.%I', t||'_del', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.kb_is_owner() or (public.kb_is_member() and lower(created_by) = lower(auth.jwt()->>''email'')))', t||'_del', t);
  end loop;
  -- ігри, виплати й учасники — лише власниця
  foreach t in array array['kb_games','kb_payouts','kb_members'] loop
    execute format('drop policy if exists %I on public.%I', t||'_own', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.kb_is_owner()) with check (public.kb_is_owner())', t||'_own', t);
  end loop;
end $$;

revoke all on public.kb_members, public.kb_games, public.kb_expenses, public.kb_payments, public.kb_loans, public.kb_payouts from anon;
grant select, insert, update, delete on public.kb_members, public.kb_games, public.kb_expenses, public.kb_payments, public.kb_loans, public.kb_payouts to authenticated;
revoke all on function public.kb_set_attendees(bigint,int) from public, anon;
grant execute on function public.kb_set_attendees(bigint,int), public.kb_is_member(), public.kb_is_owner() to authenticated;

-- живе оновлення
do $$ declare t text; begin
  foreach t in array array['kb_games','kb_expenses','kb_payments','kb_loans','kb_payouts'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t); exception when duplicate_object then null; end;
  end loop;
end $$;
