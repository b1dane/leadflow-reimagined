# LeadFlow: what works and what is left

- `src/lib/engine/engine.ts`: missed call and web lead conversations, booking, follow-ups, opt-outs. Rules only, no AI. Run `npm test`.
- `supabase/migrations/20261230_make_signup_and_leads_work.sql`: fixes sign-up, lead privacy and lead visibility on the live database. Not applied yet.
- `supabase/migrations/20261231040000_save_business_settings.sql`: saves ZIP codes, open times, phone and time zone to the account. Not applied yet. Until it is, the dashboard saves them on one device and says so.

## Left to build
1. Run both migrations in order, then test sign-up, the capture form and the dashboard on the live site.
2. Connect Twilio: missed-call and incoming-text webhooks (check Twilio's signature), sending, delivery status, and a timer for follow-ups.
3. Send owner alerts to the owner's phone. Today they only show on the dashboard.
4. Give open times real dates. Today they are typed labels such as "Tomorrow 9-11".
5. Move hosting from Vercel to Cloudflare. The build still targets Vercel.
