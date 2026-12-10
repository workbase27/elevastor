-- Pending: apply this migration to the remote project after Supabase access is restored.
-- It fixes advisor findings without making private form submissions publicly readable.

create index service_calls_client_id_idx on public.service_calls(client_id);
create index visits_client_id_idx on public.visits(client_id);
create index visits_elevator_id_idx on public.visits(elevator_id);

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create policy "service role manages leads" on public.leads
  for all to service_role using (true) with check (true);
create policy "service role manages support requests" on public.support_requests
  for all to service_role using (true) with check (true);

-- Compatibility persistence for the existing HTML/JS dashboard.
-- The normalized operational tables remain available for future granular queries;
-- this state row makes the current UI durable without exposing one account to another.
create table public.account_states (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger account_states_updated_at
  before update on public.account_states
  for each row execute procedure public.set_updated_at();

alter table public.account_states enable row level security;

create policy "users manage own account state" on public.account_states
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
