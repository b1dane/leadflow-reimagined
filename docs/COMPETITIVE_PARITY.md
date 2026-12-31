# Lone Star Reply — competitive parity and launch gates
December 31, 2026. Local draft based on deployed d216729, no remote push or live phone changes.

## Target
Beat the core workflows of Callbacker Premium ($149) and LeadRing ($197), with dependable rules-based response and managed onboarding. Distinguish automated voice menus from conversational AI. Keep the current $200 pricing pending explicit pricing decision and verified carrier costs. No real voice/SMS activation, purchases, or deployment without approval.

## Current draft
- [x] Outcome-first homepage and public navigation; retained real simulator, form, FAQ, and $200 pricing; clear distinction between after-hours inbound response and daytime-only check-ins.
- [x] New lead owner text alerts for missed calls, direct inbound texts and web forms (including callback-only no-consent web forms); no false claims that initial SMS was delivered.
- [x] Owner call screening: Twilio Number URL gives called party a press-1 choice; only genuine DialBridged=true is treated as connected. Older callback with missing DialBridged and completed status remains conservative. Signed webhook checks retained. No voicemail guarantee until live tests.
- [x] Voice fallback: keypad menu for text continuation, callback request, urgent service routing; callback choice halts automated follow-ups and preserves STOP. Urgent choice notifies owner and retries screened routing. In immediate danger, tells caller to call 911. This is a deterministic IVR, not an AI conversational receptionist. Voice note recording/transcription is **not** implemented.
- [ ] Live pilot: actual carrier registration, consent review, test inbound/outbound through an authorized phone, after-hours routing, unanswered calls, carrier voicemail, DTMF on devices, landline callback, duplicate signed webhook handling, actual delivered SMS, STOP, emergency routing. No live test yet.

## Remaining same-or-better capabilities
P0 — reliability, no loss:
- [ ] Durable, idempotent message outbox with queued/sending/provider-accepted/delivered/failed status; distinguish definitive retryable errors from uncertain provider acceptance. Validate retries avoid duplicate texts; reject non-retryable opt-out failures; persist callbacks with signature authentication and tenant checks.
- [ ] Manual owner takeover and reply: enforce organization membership, positive consent, STOP and concurrency; stop automated follow-ups before sending; audit and display actual delivery status. Never bypass opt-outs.
- [x] Local draft: configurable weekly business hours/time zone, separate missed-call greetings and optional on-call number. Outside hours route directly to fallback or the explicitly designated on-call person. Migration validated in isolated PostgreSQL WASM and applied to the approved production database; live carrier routing remains unverified. Owner alert preferences remain outstanding. No promises of immediate human response.
- [x] Local draft: owner-controlled normal/after-hours missed-call text greeting with 160-character limit, required business identification and STOP opt-out appended, preview.
- [ ] Full voice template customization, configurable follow-up cadence, versioning and per-template usage cost checks.
P1 — competitive commercial offer:
- [ ] External calendar sync with conflict protections, and simple scheduling status updates.
- [ ] Source connectors (Google LSA, website, Facebook/Angi where accessible) with consent and identity provenance, deduplication and reliable webhook intake.
- [ ] Lead response dashboard: recovered conversations, booked jobs, recorded response/delivery latency, missed/failed calls and owner action queue; distinguish estimate from verified revenue.
- [ ] Carrier onboarding checklist and monitored real integration proof; audit SMS and voice usage cost.
P2 — add-ons subject to buyers and economics:
- [ ] Conversational AI voice answering with predictable instructions, safe fallback and separate cost controls.
- [ ] Optional voice message capture/transcription with disclosure, consent/privacy retention and access controls.
- [ ] Payment links, reviews, optional CRM exports and integrated job status. No payment processing or recording until scoped and approved.

## Provider evidence
Twilio official docs:
- https://www.twilio.com/docs/voice/twiml/number — called leg URL and Gather/Hangup screening.
- https://www.twilio.com/docs/voice/twiml/dial — DialBridged is actual bridge state.
- https://www.twilio.com/docs/voice/twiml/gather — DTMF input.
- https://www.twilio.com/en-us/voice/pricing/us — usage pricing, not free even without an LLM.
