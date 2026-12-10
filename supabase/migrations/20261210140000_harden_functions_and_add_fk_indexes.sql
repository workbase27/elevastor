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
