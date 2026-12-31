# LeadFlow: what works and what is left

- `src/lib/engine/engine.ts`: missed call and web lead conversations, booking, follow-ups, opt-outs. Rules only, no AI. Run `npm test`.
- `supabase/migrations/20261230_make_signup_and_leads_work.sql`: fixes sign-up, lead privacy and lead visibility on the live database. Not applied yet.

## Left to build
1. Run the migration, then build and test sign-up, the capture form and the dashboard.
2. Connect Twilio: missed-call and incoming-text webhooks (check Twilio's signature), sending, delivery status, and a timer for follow-ups.
3. Show the conversation and visits on the dashboard. Let owners set their area and open times.
4. Rewrite the marketing pages to match what the product does. Speed, trial, calendar and response claims are not proven yet.
