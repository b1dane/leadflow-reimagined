-- Lets a business's ZIP codes, open times, phone and time zone follow the account
-- instead of staying in one browser. Safe to run more than once.
-- Run AFTER 20261230_make_signup_and_leads_work.sql, whose rules on organizations
-- let members read this column and only owners/admins change it.
alter table public.organizations add column if not exists engine_settings jsonb;

notify pgrst, 'reload schema';
