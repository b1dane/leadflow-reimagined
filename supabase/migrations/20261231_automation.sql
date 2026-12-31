-- Run after 20261230_make_signup_and_leads_work.sql. Safe to run more than once.
-- Only needed where leads.status is the lead_status list. Plain text needs no change.
do $$ begin
  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'public' and t.typname = 'lead_status') then
    alter type public.lead_status add value if not exists 'booked';
    alter type public.lead_status add value if not exists 'handoff';
    alter type public.lead_status add value if not exists 'opted_out';
  end if;
end $$;

alter table public.leads add column if not exists version integer not null default 0;
create index if not exists leads_org_phone_idx on public.leads (org_id, phone, created_at desc);

create table if not exists public.org_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  display_name text not null check (length(display_name) between 2 and 120),
  callback_phone text not null default '',
  owner_phone text check (owner_phone ~ '^\+1[2-9]\d{9}$'),
  timezone text not null default 'America/Chicago',
  service_zips text[] not null default '{}',
  -- Only the server sets these two, so a customer can't claim a number or switch on real texts.
  text_number text unique check (text_number ~ '^\+1[2-9]\d{9}$'),
  live_texting boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.open_times (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  lead_id uuid references public.leads(id) on delete set null,
  unique (org_id, starts_at)
);
create table if not exists public.message_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  audience text not null check (audience in ('customer', 'owner')),
  body text not null,
  status text not null check (status in ('received', 'sent', 'simulated', 'failed', 'skipped')),
  provider_id text,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists message_log_lead_idx on public.message_log (lead_id, id);
create table if not exists public.webhook_events (id text primary key, created_at timestamptz not null default now());

alter table public.org_settings enable row level security;
alter table public.open_times enable row level security;
alter table public.message_log enable row level security;
alter table public.webhook_events enable row level security;
revoke all on public.org_settings, public.open_times, public.message_log, public.webhook_events from anon, authenticated;
grant all on public.org_settings, public.open_times, public.message_log, public.webhook_events to service_role;

grant select on public.org_settings to authenticated;
grant insert (org_id, display_name, callback_phone, owner_phone, timezone, service_zips, updated_at) on public.org_settings to authenticated;
grant update (org_id, display_name, callback_phone, owner_phone, timezone, service_zips, updated_at) on public.org_settings to authenticated;
drop policy if exists "members read" on public.org_settings;
create policy "members read" on public.org_settings for select to authenticated using (public.is_org_member(org_id));
drop policy if exists "admins add" on public.org_settings;
create policy "admins add" on public.org_settings for insert to authenticated with check (public.is_org_member(org_id, true));
drop policy if exists "admins change" on public.org_settings;
create policy "admins change" on public.org_settings for update to authenticated
  using (public.is_org_member(org_id, true)) with check (public.is_org_member(org_id, true));

grant select, delete on public.open_times to authenticated;
grant insert (org_id, starts_at, ends_at) on public.open_times to authenticated;
drop policy if exists "members read" on public.open_times;
create policy "members read" on public.open_times for select to authenticated using (public.is_org_member(org_id));
drop policy if exists "admins add" on public.open_times;
create policy "admins add" on public.open_times for insert to authenticated with check (public.is_org_member(org_id, true));
drop policy if exists "admins remove unbooked" on public.open_times;
create policy "admins remove unbooked" on public.open_times for delete to authenticated using (lead_id is null and public.is_org_member(org_id, true));

grant select on public.message_log to authenticated;
drop policy if exists "members read" on public.message_log;
create policy "members read" on public.message_log for select to authenticated using (public.is_org_member(org_id));

-- Every existing business gets settings; new ones get them when they sign up.
insert into public.org_settings (org_id, display_name) select id, left(name, 120) from public.organizations on conflict do nothing;
create or replace function public.add_org_settings() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.org_settings (org_id, display_name) values (new.id, new.name) on conflict do nothing;
  return new;
end $$;
revoke all on function public.add_org_settings() from public, anon, authenticated;
drop trigger if exists organizations_add_settings on public.organizations;
create trigger organizations_add_settings after insert on public.organizations for each row execute function public.add_org_settings();

notify pgrst, 'reload schema';
