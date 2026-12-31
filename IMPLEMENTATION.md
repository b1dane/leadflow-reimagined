# Velo-Sys: what works and what is left

Rules only, no AI. Run `npm test` for the engine, settings and automation checks.

## How it runs by itself
- `src/lib/engine/engine.ts` decides what to say.
- `src/lib/automation/core.ts` handles missed calls, texts, web leads and follow-ups.
- `src/server.ts` answers `/api/twilio/voice`, `/api/twilio/voice-done`, `/api/twilio/sms` and `/api/cron/follow-ups`.
- Call the follow-up address every 5 minutes with `POST` and the header `Authorization: Bearer CRON_SECRET`.

## Real texts stay off until all of these are true
`SMS_LIVE=true`, the Twilio keys are set, and the business has `text_number` and `live_texting` set in `org_settings`.
Only the server key can change those last two.

## Before launch
1. Run `20261230_make_signup_and_leads_work.sql`, then `20261231_automation.sql`, on a test copy first. The dashboard and the web form need both. Never run `0001_velosys_multitenant.sql`.
2. Run `npm install`, `npm test` and `npm run build`.
3. Put the settings from `.env.example` into Cloudflare. Never commit real values.
4. Keep `vercel.json` until the old Vercel projects are deleted. It stops them from publishing the unfinished site.
5. Set up Twilio and carrier registration, then test with your own phone.

## Known limits
- Nothing calls the follow-up address yet, so follow-ups won't go out by themselves until a timer is set up.
- If the owner's own voicemail answers, the phone company reports the call as answered, so no text goes out.
- A text that Twilio refuses is recorded as failed but not retried.
- The price and other marketing copy still need a review against what is live.
