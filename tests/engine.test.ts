import test from "node:test";
import assert from "node:assert/strict";
import { startLead, receiveText, tick, localHour, type Business, type Lead } from "../src/lib/engine/engine.ts";
const H = 3_600_000;
const T = Date.parse("2026-12-30T16:00:00Z"); // 10 a.m. Houston
const b: Business = {
  name: "Gulfline Air", phone: "(713) 555-0142", timezone: "America/Chicago", serviceZips: ["77002", "77034"],
  slots: [{ id: "a", label: "Thu 2-4 PM", startsAt: T + 28 * H }, { id: "b", label: "Fri 9-11 AM", startsAt: T + 47 * H }],
};
const call = (now = T) => startLead(b, { source: "missed_call", phone: "(713) 555-0188" }, now);
const talk = (l: Lead, ...t: string[]) => t.reduce((x, s, i) => receiveText(b, x, s, T + (i + 1) * 60_000), l);
const last = (l: Lead) => l.messages.at(-1)!;
const sent = (l: Lead) => l.messages.filter((m) => m.from === "business").length;

test("missed call gets one text with opt-out wording", () => {
  const l = call(); assert.equal(sent(l), 1); assert.match(last(l).text, /missed your call.*STOP/s); assert.equal(l.alerts.length, 1);
});
test("full path books and alerts the owner", () => {
  const l = talk(call(), "My AC is out", "yes urgent", "77002", "1", "Dana Ruiz, 410 Main St");
  assert.equal(l.stage, "booked"); assert.equal(l.slot!.id, "a"); assert.equal(l.when, "Urgent");
  assert.equal(l.alerts.at(-1)!.kind, "booked"); assert.equal(l.nextFollowUpAt, null);
});
test("details in the first text are not asked again", () => {
  const l = talk(call(), "AC died, need someone today in 77002"); assert.equal(l.stage, "slot"); assert.equal(l.zip, "77002");
});
for (const w of ["STOP", "stop.", "Unsubscribe", "please stop texting me", "don't text me"])
  test(`opt-out: ${w}`, () => {
    const l = talk(call(), w); assert.equal(l.stage, "opted_out"); const n = sent(l);
    assert.equal(sent(talk(l, "hello?")), n); assert.equal(sent(tick(b, l, T + 999 * H)), n);
  });
test("STOP works after booking and the owner is told", () => {
  const l = talk(call(), "AC out", "no rush", "77002", "2", "Dana, 410 Main St", "STOP");
  assert.equal(l.stage, "opted_out"); assert.match(l.alerts.at(-1)!.text, /still on the calendar/);
});
test("START turns texts back on", () => assert.equal(talk(call(), "STOP", "START").stage, "need"));
test("'my water won't stop' is not an opt-out", () => assert.equal(talk(call(), "the toilet won't stop running").stage, "when"));
test("web form without consent sends no text", () => {
  const l = startLead(b, { source: "web_form", phone: "1", name: "Sam", consent: false }, T);
  assert.equal(sent(l), 0); assert.equal(l.stage, "no_consent"); assert.equal(tick(b, l, T + 99 * H), l);
});
test("web form with consent skips the need question", () => {
  const l = startLead(b, { source: "web_form", phone: "1", name: "Sam Lee", need: "Water heater", consent: true }, T);
  assert.equal(l.stage, "when"); assert.match(last(l).text, /^Hi Sam,/);
});
for (const w of ["I smell gas in the kitchen", "there's smoke from the furnace", "CO alarm is going off", "outlet is sparking"])
  test(`danger: ${w}`, () => { const l = talk(call(), w); assert.match(last(l).text, /911/); assert.equal(l.alerts.at(-1)!.kind, "urgent"); assert.equal(l.nextFollowUpAt, null); });
test("'gas heater is broken' is not an emergency", () => assert.equal(talk(call(), "my gas heater is broken").stage, "when"));
test("price questions never get a number", () => {
  const l = talk(call(), "How much?"); assert.doesNotMatch(last(l).text, /\$|\d/); assert.equal(l.stage, "need");
});
test("asking for a person hands off", () => assert.equal(talk(call(), "can someone call me").stage, "handoff"));
test("two unclear replies hand off", () => assert.equal(talk(call(), "AC", "AC out", "urgent", "idk", "idk").stage, "handoff"));
test("outside the area closes politely", () => assert.equal(talk(call(), "AC out", "urgent", "90210").stage, "closed"));
test("a slot that doesn't exist is not booked", () => assert.equal(talk(call(), "AC out", "urgent", "77002", "7").slot, null));
test("NONE hands off for another time", () => assert.equal(talk(call(), "AC out", "urgent", "77002", "none").stage, "handoff"));
test("three follow-ups, then silence", () => {
  let l = call(); for (let h = 1; h < 1000; h++) l = tick(b, l, T + h * H);
  assert.equal(sent(l), 4); assert.equal(l.nextFollowUpAt, null); assert.match(l.alerts.at(-1)!.text, /stopped texting/);
});
test("follow-ups never go out at night", () => {
  let l = call(Date.parse("2026-12-31T05:30:00Z")); // 11:30 p.m.
  for (let q = 1; q < 4000; q++) l = tick(b, l, Date.parse("2026-12-31T05:30:00Z") + q * H / 4);
  const f = l.messages.slice(1); assert.equal(f.length, 3);
  for (const m of f) { const h = localHour(m.at, b.timezone); assert.ok(h >= 8 && h < 20, String(h)); }
});
test("booked leads get no follow-ups", () => {
  const l = talk(call(), "AC out", "urgent", "77002", "1", "Dana, 410 Main St"); assert.equal(tick(b, l, T + 999 * H), l);
});
test("no open times hands off", () => {
  const nb = { ...b, slots: [] }; let l = startLead(nb, { source: "missed_call", phone: "1" }, T);
  for (const t of ["AC out", "urgent", "77002"]) l = receiveText(nb, l, t, T); assert.equal(l.stage, "handoff");
});
test("input lead is never changed in place", () => { const l = call(); const s = JSON.stringify(l); receiveText(b, l, "AC out", T); assert.equal(JSON.stringify(l), s); });
for (const w of ["it can't wait", "cannot wait"]) test(`urgent: ${w}`, () => assert.equal(talk(call(), "AC out", w).when, "Urgent"));
test("it can wait", () => assert.equal(talk(call(), "AC out", "it can wait").when, "Can wait"));
test("START after a booking keeps the booking", () => {
  const l = talk(call(), "AC out", "urgent", "77002", "1", "Dana, 410 Main St", "STOP", "START"); assert.equal(l.stage, "booked"); assert.match(last(l).text, /still set/);
});
