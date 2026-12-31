import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultOrgSettings,
  formatWindow,
  zonedToIso,
  leadStatusFromStage,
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

test("clock times become exact moments, winter and summer", () => {
  assert.equal(zonedToIso("2027-01-08", "09:00", "America/Chicago"), "2027-01-08T15:00:00.000Z");
  assert.equal(zonedToIso("2027-07-08", "09:00", "America/Chicago"), "2027-07-08T14:00:00.000Z");
  assert.equal(zonedToIso("2027-03-14", "03:30", "America/Chicago"), "2027-03-14T08:30:00.000Z");
  assert.throws(() => zonedToIso("", "09:00", "America/Chicago"));
});
test("open times read naturally", () => {
  assert.equal(formatWindow("2027-01-08T15:00:00Z", "2027-01-08T17:00:00Z", "America/Chicago"), "Fri, Jan 8, 9:00 to 11:00 AM");
  assert.equal(formatWindow("2027-01-08T17:00:00Z", "2027-01-08T19:00:00Z", "America/Chicago"), "Fri, Jan 8, 11:00 AM to 1:00 PM");
});
test("settings drive the engine and past times are dropped", () => {
  const now = Date.parse("2027-01-08T16:00:00Z");
  const b = settingsToBusiness({ ...defaultOrgSettings("Bayou Plumbing"), serviceZipsRaw: "77002", openTimes: [
    { id: "old", startsAt: "2027-01-08T15:00:00Z", endsAt: "2027-01-08T17:00:00Z" },
    { id: "new", startsAt: "2027-01-09T15:00:00Z", endsAt: "2027-01-09T17:00:00Z" } ] }, now);
  assert.deepEqual(b.slots.map((x) => x.id), ["new"]);
  let lead = startLead(b, { source: "missed_call", phone: "1" }, now);
  for (const t of ["Leaking pipe today 77002", "1", "Sam Lee, 120 Oak St"]) lead = receiveText(b, lead, t, now);
  assert.equal(leadStatusFromStage(lead.stage), "booked");
});

test("weekly schedule, greetings and on-call fields reach the engine without changing old defaults", () => {
  const settings = defaultOrgSettings("Bayou Plumbing");
  assert.equal(settings.businessHours.length, 7);
  assert.ok(settings.businessHours.every(d => d.mode === "all_day"));
  settings.businessHours[5] = { mode: "closed", start: "09:00", end: "17:00" };
  settings.afterHoursGreeting = "Our office is closed; we can still help.";
  settings.missedCallGreeting = "Thanks for calling today.";
  const b = settingsToBusiness(settings);
  const evening = Date.parse("2027-01-09T04:30:00Z"); // Friday 10:30 pm CST
  const lead = startLead(b, { source: "missed_call", phone: "7135550199" }, evening);
  assert.match(lead.messages[0].text, /Bayou Plumbing.*office is closed.*Reply STOP/s);
});

test("schedule boundaries and daylight saving are evaluated in the business time zone", async () => {
  const { isBusinessOpen, isWeeklyHours, normalizeBusinessHours } = await import("../src/lib/engine/engine.ts");
  const setting = defaultOrgSettings("Bayou Plumbing");
  setting.businessHours = Array.from({ length: 7 }, (_, i) => ({ mode: i === 0 || i === 6 ? "closed" : "hours", start: "08:00", end: "17:00" }));
  const b = settingsToBusiness(setting);
  assert.equal(isBusinessOpen(b, Date.parse("2027-01-08T13:59:00Z")), false);
  assert.equal(isBusinessOpen(b, Date.parse("2027-01-08T14:00:00Z")), true);
  assert.equal(isBusinessOpen(b, Date.parse("2027-01-08T23:00:00Z")), false);
  assert.equal(isBusinessOpen(b, Date.parse("2027-07-08T13:00:00Z")), true);
  assert.equal(isBusinessOpen(b, Date.parse("2027-07-10T15:00:00Z")), false);
  assert.equal(isWeeklyHours([{mode:"hours",start:"17:00",end:"08:00"}]), false);
  assert.ok(normalizeBusinessHours([{mode:"hours"}]).every(d => d.mode === "closed"));
});
