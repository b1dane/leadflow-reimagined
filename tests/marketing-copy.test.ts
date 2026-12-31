import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const homepage = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const faq = readFileSync(new URL("../src/routes/faq.tsx", import.meta.url), "utf8");
test("marketing pages distinguish customer-initiated after-hours replies from scheduled follow-ups", () => {
  for (const page of [homepage, faq]) {
    assert.match(page, /after-hours (?:missed calls|inquiries)/i);
    assert.match(page, /8:00 a\.m\..{0,12}8:00 p\.m\./);
    assert.doesNotMatch(page, /a: "No\. Automated follow-ups/);
  }
});
test("homepage keeps the actual engine simulator and real onboarding form", () => {
  assert.match(homepage, /<EngineSimulator externalResetSignal=\{resetSignal\}/);
  assert.match(homepage, /onSubmit=\{onSubmit\}/);
  assert.match(homepage, /useServerFn\(submitIntake\)/);
  assert.match(homepage, /\$200/);
});
