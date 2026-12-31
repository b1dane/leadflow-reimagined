# Lone Star Reply: what works and what is left

Rules only, no AI. Run `npm test` for the engine, settings and automation checks.

## How it runs by itself
- `src/lib/engine/engine.ts` decides what to say.
- `src/lib/automation/core.ts` handles missed calls, texts, web leads and follow-ups.
- `src/server.ts` dispatches signed Twilio voice and SMS routes (including screen, menu, and urgent callback routes), and the follow-up timer.
- `src/nitro/follow-up-timer.ts` sends due follow-ups. Cloudflare runs it every 5 minutes (`triggers` in `wrangler.jsonc`).
- `/api/cron/follow-ups` does the same by hand: `POST` with the header `Authorization: Bearer CRON_SECRET`. It stays off until `CRON_SECRET` is set.

## Real texts stay off until all of these are true
`SMS_LIVE=true`, the Twilio keys are set, and the business has `text_number` and `live_texting` set in `org_settings`.
Only the server key can change those last two.

## Before launch
1. Done on the live database on Dec 31, 2026 (UTC). For any new database, run `20261230_make_signup_and_leads_work.sql`, then `20261231_automation.sql`, on a test copy first. The dashboard and the web form need both. Never run `0001_velosys_multitenant.sql`.
2. Run `npm install`, `npm test` and `npm run build`.
3. Put the settings from `.env.example` into Cloudflare. Never commit real values.
4. Keep `vercel.json` until the old Vercel projects are deleted. It stops them from publishing the unfinished site.
5. Set up Twilio and carrier registration, then test with your own phone.

## Review branch setup
Business-hours migration `20261231233629_lonestar_business_hours.sql` was tested in an isolated PostgreSQL WASM database, approved and applied to LeadFlow production on Dec 31, 2026 UTC. Verified all four columns, unchanged existing settings, RLS enabled and zero opted-in live texting organizations. Existing organizations default to 24-hour routing. Configure hours, greetings, and optional on-call phone in settings; no actual carrier tests yet.

## Known limits
- Review branch: press-1 screening and DialBridged distinguish an accepted human call from a voicemail pickup. This is tested with signed simulated webhooks; actual carrier devices and voicemail behavior still need a live test.
- A text that Twilio refuses is recorded as failed but not retried.
- The price and other marketing copy still need a review against what is live.
