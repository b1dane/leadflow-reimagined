# Lone Star Reply homepage design preview — implementation plan
**Goal:** Apply the approved cream/navy/terracotta phone-message design to the existing app, while clarifying after-hours behavior.
**Scope:** Local draft only; public marketing index, FAQ answer, and public navigation appearance. Preserve existing route URLs, real simulator component, submitIntake server function and form state, price, authenticated app, backend, configuration and live texting disablement. No remote push/deployment or new feature implementation.
- [ ] Assert corrected marketing copy: immediate incoming contact replies after hours, timed follow-ups restricted to local 8 a.m.–8 p.m.; real simulator and onboarding preserved. Add deterministic engine test at night, if not already covered.
- [ ] Replace hero with approved visual concept and move simulator lower. Match scoped design without changing the engine or form handlers.
- [ ] Correct after-hours FAQ and overly absolute emergency language; preserve all links and pricing.
- [ ] Run all existing tests, typecheck, build; visually verify desktop and mobile locally using mock data. No real intake submissions or SMS.
- [ ] Share local draft and diff. Obtain production approval before any remote action.
