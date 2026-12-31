-- Draft migration: apply to a test database and approve before any production use.
-- NULL business_hours preserves the existing 24/7 owner routing for existing tenants.
alter table public.org_settings
  add column if not exists business_hours jsonb check (business_hours is null or (jsonb_typeof(business_hours) = 'array' and jsonb_array_length(business_hours) = 7)),
  add column if not exists on_call_phone text check (on_call_phone is null or on_call_phone ~ '^\+1[2-9]\d{9}$'),
  add column if not exists missed_call_greeting text not null default '' check (length(missed_call_greeting) <= 160),
  add column if not exists after_hours_greeting text not null default '' check (length(after_hours_greeting) <= 160);

-- Existing RLS policies restrict writes to owner/admin; never expose live_texting or text_number updates.
grant insert (business_hours, on_call_phone, missed_call_greeting, after_hours_greeting) on public.org_settings to authenticated;
grant update (business_hours, on_call_phone, missed_call_greeting, after_hours_greeting) on public.org_settings to authenticated;
notify pgrst, 'reload schema';
