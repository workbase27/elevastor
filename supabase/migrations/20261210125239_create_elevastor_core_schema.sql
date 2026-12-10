-- Elevastor initial schema
-- Applied to Supabase project araffvqmlryztaarucsa on 2026-12-10.
-- Do not put API keys or service-role credentials in this repository.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  username text,
  company_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 160),
  contact_name text,
  phone text,
  address text,
  plan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.elevators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  code text not null check (code ~ '^EL-[0-9]{3,}$'),
  location text,
  model text,
  stops integer check (stops is null or stops > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, code)
);

create table public.service_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  elevator_id uuid not null references public.elevators(id) on delete restrict,
  occurrence text not null check (char_length(trim(occurrence)) between 2 and 200),
  priority text not null check (priority in ('Baixa','Média','Alta','Urgente')),
  technician text,
  notes text,
  status text not null default 'Aberto' check (status in ('Aberto','Em andamento','Resolvido')),
  opened_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'Resolvido' and resolved_at is not null) or status <> 'Resolvido')
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  elevator_id uuid not null references public.elevators(id) on delete restrict,
  scheduled_at timestamptz not null,
  visit_type text not null check (char_length(trim(visit_type)) between 2 and 80),
  technician text,
  notes text,
  status text not null default 'Prevista' check (status in ('Prevista','Em andamento','Realizada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  contract_number text not null,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date not null,
  payment_status text not null default 'Pendente' check (payment_status in ('Pendente','Pago','Atrasado')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, contract_number),
  check ((payment_status = 'Pago' and paid_at is not null) or payment_status <> 'Pago')
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'claro' check (theme in ('claro','escuro')),
  notifications_enabled boolean not null default false,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz not null default now()
);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  created_at timestamptz not null default now()
);

create index clients_user_id_idx on public.clients(user_id);
create index elevators_user_id_idx on public.elevators(user_id);
create index elevators_client_id_idx on public.elevators(client_id);
create index service_calls_user_status_opened_idx on public.service_calls(user_id, status, opened_at desc);
create index service_calls_elevator_id_idx on public.service_calls(elevator_id);
create index visits_user_scheduled_at_idx on public.visits(user_id, scheduled_at);
create index contracts_user_due_date_idx on public.contracts(user_id, due_date);
create index contracts_client_id_idx on public.contracts(client_id);
create index leads_created_at_idx on public.leads(created_at desc);
create index support_requests_created_at_idx on public.support_requests(created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, username)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), nullif(trim(new.raw_user_meta_data ->> 'username'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
create trigger clients_updated_at before update on public.clients for each row execute procedure public.set_updated_at();
create trigger elevators_updated_at before update on public.elevators for each row execute procedure public.set_updated_at();
create trigger service_calls_updated_at before update on public.service_calls for each row execute procedure public.set_updated_at();
create trigger visits_updated_at before update on public.visits for each row execute procedure public.set_updated_at();
create trigger contracts_updated_at before update on public.contracts for each row execute procedure public.set_updated_at();
create trigger user_settings_updated_at before update on public.user_settings for each row execute procedure public.set_updated_at();

revoke execute on function public.set_updated_at() from public;
revoke execute on function public.handle_new_user() from public;

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.elevators enable row level security;
alter table public.service_calls enable row level security;
alter table public.visits enable row level security;
alter table public.contracts enable row level security;
alter table public.user_settings enable row level security;
alter table public.leads enable row level security;
alter table public.support_requests enable row level security;

create policy "users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "users manage own clients" on public.clients for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users manage own elevators" on public.elevators for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users manage own service calls" on public.service_calls for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users manage own visits" on public.visits for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users manage own contracts" on public.contracts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users manage own settings" on public.user_settings for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
