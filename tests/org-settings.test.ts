import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultOrgSettings,
  leadStatusFromStage,
  parseOrgSettings,
  parseServiceZips,
  settingsToBusiness,
} from "../src/lib/org-settings.ts";
import { startLead, receiveText } from "../src/lib/engine/engine.ts";

test("parseServiceZips extracts unique 5-digit ZIP codes", () => {
  assert.deepEqual(parseServiceZips("77002, 77007 77002, invalid, 77034"), [
    "77002",
    "77007",
    "77034",
  ]);
  assert.deepEqual(parseServiceZips(""), []);
});

test("settingsToBusiness feeds directly into engine.ts", () => {
  const settings = {
    ...defaultOrgSettings("Bayou Plumbing"),
    serviceZipsRaw: "77002, 77034",
    slotLabels: ["Today 3–5 PM", "  ", "Tomorrow 9–11 AM"],
  };
  const b = settingsToBusiness(settings, Date.parse("2026-12-30T16:00:00Z"));
  assert.equal(b.name, "Bayou Plumbing");
  assert.deepEqual(b.serviceZips, ["77002", "77034"]);
  assert.equal(b.slots.length, 2);

  let lead = startLead(b, { source: "missed_call", phone: "(713) 555-0199" }, 1_000);
  lead = receiveText(b, lead, "Leaking pipe today 77002", 2_000);
  assert.equal(lead.stage, "slot");
  assert.equal(leadStatusFromStage(lead.stage), "qualified");

  lead = receiveText(b, lead, "1", 3_000);
  lead = receiveText(b, lead, "Sam Lee, 120 Oak St", 4_000);
  assert.equal(lead.stage, "booked");
  assert.equal(leadStatusFromStage(lead.stage), "booked");
});

test("parseOrgSettings keeps saved values and fills gaps from the fallback", () => {
  const fallback = defaultOrgSettings("Bayou Plumbing");
  const saved = { ...fallback, serviceZipsRaw: "77002", slotLabels: ["Fri 10 AM"] };
  assert.deepEqual(parseOrgSettings(saved, fallback), saved);
  assert.deepEqual(parseOrgSettings({ serviceZipsRaw: "", slotLabels: [] }, fallback), {
    ...fallback,
    serviceZipsRaw: "",
    slotLabels: [],
  });
  assert.equal(parseOrgSettings(null, fallback), null);
  assert.equal(parseOrgSettings("junk", fallback), null);
  assert.deepEqual(parseOrgSettings({ phone: 5, slotLabels: ["ok", 7] }, fallback), {
    ...fallback,
    slotLabels: ["ok"],
  });
});
