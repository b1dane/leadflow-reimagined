-- Makes sign-up, lead capture and the owner's dashboard work on the live LeadFlow
-- database (organizations / org_members). Safe to run more than once.
-- Do NOT run 0001_velosys_multitenant.sql: it targets a different table design.

-- Membership check that doesn't trip over org_members' own security rules.
create or replace function public.is_org_member(p_org uuid, p_admin boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.org_members m
    where m.org_id = p_org and m.user_id = (select auth.uid())
      and (not p_admin or m.role in ('owner', 'admin')));
$$;
revoke all on function public.is_org_member(uuid, boolean) from public, anon;
grant execute on function public.is_org_member(uuid, boolean) to authenticated, service_role;

-- Creates the business and its owner together, so neither can exist alone.
create or replace function public.create_organization(p_name text)
returns public.organizations language plpgsql security definer set search_path = '' as $$
declare o public.organizations;
begin
  if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 120 then
    raise exception 'Business name must be 2 to 120 characters';
  end if;
  insert into public.organizations (name) values (trim(p_name)) returning * into o;
  insert into public.org_members (org_id, user_id, role) values (o.id, (select auth.uid()), 'owner');
  return o;
end $$;
revoke all on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to authenticated;

drop policy if exists "org members read" on public.organizations;
create policy "org members read" on public.organizations for select to authenticated using (public.is_org_member(id));
drop policy if exists "org admins update" on public.organizations;
create policy "org admins update" on public.organizations for update to authenticated
  using (public.is_org_member(id, true)) with check (public.is_org_member(id, true));

drop policy if exists "members read members" on public.org_members;
create policy "members read members" on public.org_members for select to authenticated using (public.is_org_member(org_id));
drop policy if exists org_members_insert_owner_admin on public.org_members;
create policy org_members_insert_owner_admin on public.org_members for insert to authenticated with check (public.is_org_member(org_id, true));
drop policy if exists org_members_delete_owner_admin on public.org_members;
create policy org_members_delete_owner_admin on public.org_members for delete to authenticated using (public.is_org_member(org_id, true));

-- Leads: contact details are optional one by one; record consent and conversation state.
alter table public.leads alter column phone drop not null, alter column email drop not null, alter column service drop not null;
alter table public.leads
  add column if not exists source text not null default 'web_form',
  add column if not exists sms_consent boolean not null default false,
  add column if not exists sms_consent_at timestamptz,
  add column if not exists opted_out_at timestamptz,
  add column if not exists conversation jsonb,
  add column if not exists next_follow_up_at timestamptz;
create index if not exists leads_org_created_idx on public.leads (org_id, created_at desc);
create index if not exists leads_follow_up_idx on public.leads (next_follow_up_at) where next_follow_up_at is not null;

-- Closes an open door: anyone on the internet could add leads to any business.
-- The public form goes through the server instead.
drop policy if exists "Leads: anon insert" on public.leads;
drop policy if exists "Leads: select if org member" on public.leads;
create policy "Leads: select if org member" on public.leads for select to authenticated using (public.is_org_member(org_id));
drop policy if exists "Leads: insert if org member" on public.leads;
create policy "Leads: insert if org member" on public.leads for insert to authenticated with check (public.is_org_member(org_id));
drop policy if exists "Leads: update if org admin/owner" on public.leads;
drop policy if exists "Leads: update if org member" on public.leads;
create policy "Leads: update if org member" on public.leads for update to authenticated
  using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));
drop policy if exists "Leads: delete if org admin/owner" on public.leads;
create policy "Leads: delete if org admin/owner" on public.leads for delete to authenticated using (public.is_org_member(org_id, true));

-- Conversations and appointments follow the lead's business, not one user.
drop policy if exists "org members" on public.lead_conversations;
create policy "org members" on public.lead_conversations for all to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id and public.is_org_member(l.org_id)))
  with check (exists (select 1 from public.leads l where l.id = lead_id and public.is_org_member(l.org_id)));
drop policy if exists "org members" on public.appointments;
create policy "org members" on public.appointments for all to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id and public.is_org_member(l.org_id)))
  with check (exists (select 1 from public.leads l where l.id = lead_id and public.is_org_member(l.org_id)));

notify pgrst, 'reload schema';
