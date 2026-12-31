import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { followUps, onMissedCall, onText, toE164, webLead, type Deps, type LeadRow, type LogEntry, type Org, type Store } from "../src/lib/automation/core.ts";
import { handleAutomation } from "../src/lib/automation/http.ts";
import { twilioSender, twilioSignature } from "../src/lib/automation/twilio.ts";

const H = 3_600_000, T = Date.parse("2027-01-05T16:00:00Z"); // 10 a.m. Houston
const ME = "+17135550100", OWNER = "+18325552200", A = "+17135553001", B = "+17135553002";
function world(o: Partial<Org> = {}, smsLive = true) {
  const w = {
    now: T, leads: [] as LeadRow[], logs: [] as LogEntry[], sent: [] as { from: string; to: string; body: string }[], events: new Set<string>(),
    slots: [{ id: "s1", label: "Wed 9 to 11 AM", startsAt: T + 23 * H, by: null as string | null }, { id: "s2", label: "Thu 2 to 4 PM", startsAt: T + 52 * H, by: null as string | null }],
    failSend: false, conflicts: 0, beforeSave: null as null | (() => Promise<void>),
  };
  const org = async (): Promise<Org> => ({
    id: "o1", textNumber: ME, ownerPhone: OWNER, live: true, ...o,
    business: { name: "Gulfline Air", phone: "(713) 555-0142", timezone: "America/Chicago", serviceZips: ["77002"], slots: w.slots.filter((s) => !s.by && s.startsAt > w.now).map(({ by: _, ...s }) => s) },
  });
  const cp = <X,>(x: X): X => structuredClone(x);
  const store: Store = {
    org: async (id) => (id === "o1" ? org() : null), orgByNumber: async (n) => (n === ME ? org() : null),
    claimEvent: async (id) => (w.events.has(id) ? false : (w.events.add(id), true)), releaseEvent: async (id) => void w.events.delete(id),
    lead: async (id) => cp(w.leads.find((l) => l.id === id) ?? null),
    latestLead: async (_o, p) => cp(w.leads.filter((l) => l.convo.phone === p).at(-1) ?? null),
    stoppedLead: async (_o, p) => cp(w.leads.findLast((l) => l.convo.phone === p && l.convo.stage === "opted_out") ?? null),
    createLead: async (orgId, convo) => { const r = { id: `l${w.leads.length + 1}`, orgId, version: 0, convo: cp(convo) }; w.leads.push(r); return cp(r); },
    saveLead: async (row, convo) => {
      if (w.beforeSave) { const f = w.beforeSave; w.beforeSave = null; await f(); }
      const r = w.leads.find((l) => l.id === row.id)!; if (r.version !== row.version) { w.conflicts++; return false; }
      r.convo = cp(convo); r.version++; return true;
    },
    claimSlot: async (_o, id, lead) => { const s = w.slots.find((x) => x.id === id); if (!s || s.by) return false; s.by = lead; return true; },
    releaseSlot: async (id, lead) => { const s = w.slots.find((x) => x.id === id); if (s?.by === lead) s.by = null; },
    dueLeads: async (now, n) => cp(w.leads.filter((l) => l.convo.nextFollowUpAt !== null && l.convo.nextFollowUpAt <= now).slice(0, n)),
    webLeadsSince: async () => w.leads.filter((l) => l.convo.source === "web_form").length,
    log: async (e) => void w.logs.push(e),
  };
  const d: Deps = { store, smsLive, now: () => w.now, sender: { send: async (from, to, body) => { if (w.failSend) throw new Error("Twilio 30003: unreachable"); w.sent.push({ from, to, body }); return "SM" + w.sent.length; } } };
  let n = 0;
  const say = async (from: string, ...ts: string[]) => { for (const body of ts) { w.now += 60_000; await onText(d, { id: `m${++n}`, from, to: ME, body }); } };
  const to = (p: string) => w.sent.filter((s) => s.to === p).map((s) => s.body);
  return { w, d, say, to };
}
const BOOK = ["AC is out", "urgent", "77002", "1", "Dana Ruiz, 410 Main St"];

test("missed call to booked visit, with no clicks", async () => {
  const { w, d, say, to } = world();
  await onMissedCall(d, { id: "c1", from: A, to: ME });
  await say(A, ...BOOK);
  assert.equal(w.leads.length, 1); assert.equal(w.leads[0].convo.stage, "booked"); assert.equal(w.slots[0].by, "l1");
  assert.equal(to(A).length, 6); assert.match(to(OWNER).at(-1)!, /^Booked: AC is out/);
});
test("a repeated event is handled once", async () => {
  const { w, d, to } = world();
  for (let i = 0; i < 3; i++) await onMissedCall(d, { id: "c1", from: A, to: ME });
  for (let i = 0; i < 3; i++) await onText(d, { id: "m1", from: A, to: ME, body: "AC is out" });
  assert.equal(w.leads.length, 1); assert.equal(to(A).length, 2);
});
test("calling again doesn't restart the conversation", async () => {
  const { w, d, say, to } = world(); await onMissedCall(d, { id: "c1", from: A, to: ME }); await say(A, "AC is out");
  await onMissedCall(d, { id: "c2", from: A, to: ME }); assert.equal(w.leads.length, 1); assert.equal(to(A).length, 2); assert.equal(to(OWNER).length, 1);
});
test("two customers can't book the same time", async () => {
  const { w, say, to } = world();
  await say(A, "AC is out", "urgent", "77002"); await say(B, "Leak", "urgent", "77002");
  await say(A, "1"); await say(B, "1");
  assert.equal(w.slots[0].by, "l1"); assert.equal(w.leads[1].convo.slot, null);
  assert.match(to(B).at(-1)!, /just taken[\s\S]*1\) Thu/); assert.ok(!to(B).some((t) => /I'll hold Wed/.test(t)));
  await say(B, "1"); assert.equal(w.leads[1].convo.slot?.id, "s2");
});
test("a time stolen in the same instant is caught", async () => {
  const { w, d, say, to } = world(); await say(A, "AC is out", "urgent", "77002");
  const claim = d.store.claimSlot; d.store.claimSlot = async (o, id, l) => { if (id === "s1") return false; return claim(o, id, l); };
  await say(A, "1"); assert.match(to(A).at(-1)!, /just taken/); assert.equal(w.leads[0].convo.stage, "slot"); assert.ok(!to(A).some((t) => /hold/.test(t)));
});
test("numbers mean what the customer was shown", async () => {
  const { w, say } = world(); await say(A, "AC is out", "urgent", "77002"); w.slots[0].by = "someone"; await say(A, "2");
  assert.equal(w.leads[0].convo.slot?.id, "s2");
});
test("two texts at once: neither is lost", async () => {
  const { w, d, say } = world(); await say(A, "AC is out");
  w.beforeSave = async () => { await onText(d, { id: "x2", from: A, to: ME, body: "77002" }); };
  await onText(d, { id: "x1", from: A, to: ME, body: "urgent" });
  assert.equal(w.conflicts, 1); assert.equal(w.leads[0].convo.messages.filter((m) => m.from === "customer").length, 3);
});
test("STOP ends everything, including calls, forms and follow-ups", async () => {
  const { w, d, say, to } = world(); await say(A, "AC is out", "STOP"); const n = to(A).length;
  await say(A, "hello"); await onMissedCall(d, { id: "c9", from: A, to: ME }); await webLead(d, "o1", { phone: A, name: "Dana", consent: true });
  w.now += 999 * H; await followUps(d); await say(A, "you there?");
  assert.equal(to(A).length, n); assert.equal(n, 1);
  assert.ok(w.logs.some((l) => l.status === "skipped" && /opted out/.test(l.body)));
});
test("START after STOP turns texts back on", async () => {
  const { d, say, to } = world(); await say(A, "AC is out", "STOP", "START"); assert.match(to(A).at(-1)!, /back on/); await say(A, "urgent"); assert.match(to(A).at(-1)!, /ZIP/);
});
test("a held time is released when the customer opts out or needs a person", async () => {
  for (const t of ["STOP", "call me"]) { const { w, say } = world(); await say(A, "AC is out", "urgent", "77002", "1"); assert.equal(w.slots[0].by, "l1"); await say(A, t); assert.equal(w.slots[0].by, null, t); }
});
test("a booked time stays booked after STOP", async () => { const { w, say } = world(); await say(A, ...BOOK, "STOP"); assert.equal(w.slots[0].by, "l1"); });
test("follow-ups run by themselves, three at most", async () => {
  const { w, d, to } = world(); await onMissedCall(d, { id: "c1", from: A, to: ME });
  for (let i = 0; i < 400; i++) { w.now += H; await followUps(d); }
  assert.equal(to(A).length, 4); assert.equal(w.leads[0].convo.nextFollowUpAt, null);
});
test("safety switches: either one off means nothing is sent", async () => {
  for (const [o, live] of [[{ live: false }, true], [{}, false], [{ textNumber: null }, true]] as const) {
    const { w, d } = world(o, live); const org = (await d.store.org("o1"))!; const { missedCall } = await import("../src/lib/automation/core.ts");
    await missedCall(d, org, A); assert.equal(w.sent.length, 0); assert.equal(w.logs[0].status, "simulated");
  }
});
test("a failed text is recorded and doesn't crash", async () => {
  const { w, d } = world(); w.failSend = true; await onMissedCall(d, { id: "c1", from: A, to: ME }); assert.equal(w.logs[0].status, "failed"); assert.match(w.logs[0].error!, /30003/);
});
test("a crash lets the event be retried", async () => {
  const { w, d } = world(); const c = d.store.createLead; d.store.createLead = async () => { throw new Error("db down"); };
  await assert.rejects(onMissedCall(d, { id: "c1", from: A, to: ME })); d.store.createLead = c; await onMissedCall(d, { id: "c1", from: A, to: ME }); assert.equal(w.leads.length, 1);
});
test("web form: consent, repeat and flood limits", async () => {
  const { w, d, to } = world();
  await webLead(d, "o1", { phone: "713-555-3001", name: "Dana", consent: false }); assert.equal(to(A).length, 0);
  await webLead(d, "o1", { phone: A, name: "Dana", service: "Leak", consent: true }); assert.equal(to(A).length, 1);
  await webLead(d, "o1", { phone: A, name: "Dana", consent: true }); assert.equal(to(A).length, 1);
  for (let i = 0; i < 40; i++) await webLead(d, "o1", { phone: `+1713555${3100 + i}`, name: "x", consent: true });
  assert.ok(w.sent.filter((s) => s.to !== OWNER).length <= 20);
  await assert.rejects(webLead(d, "o1", { phone: "12", consent: true }));
});
test("blocked callers and unknown numbers are ignored", async () => {
  const { w, d } = world(); assert.equal(await onMissedCall(d, { id: "1", from: "anonymous", to: ME }), "ignored"); assert.equal(await onText(d, { id: "2", from: A, to: B, body: "hi" }), "ignored"); assert.equal(w.leads.length, 0);
});
test("phone numbers", () => { assert.equal(toE164("(713) 555-3001"), A); assert.equal(toE164("1 713 555 3001"), A); assert.equal(toE164("555-3001"), null); assert.equal(toE164("+447911123456"), null); });

const env = { PUBLIC_URL: "https://app.example", TWILIO_AUTH_TOKEN: "tok", CRON_SECRET: "s3cret" };
const post = (path: string, form: Record<string, string>, sig?: string) => {
  const good = createHmac("sha1", "tok").update("https://app.example" + path + Object.keys(form).sort().map((k) => k + form[k]).join("")).digest("base64");
  return new Request("http://internal" + path, { method: "POST", headers: { "x-twilio-signature": sig ?? good, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) });
};
test("Twilio's published signature example matches", async () => assert.equal(
  await twilioSignature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", { CallSid: "CA1234567890ABCDE", Caller: "+14158675310", Digits: "1234", From: "+14158675310", To: "+18005551212" }), "GvWf1cFY/Q7PnoempGyD5oXAezc="));
test("forged requests are refused", async () => {
  const { w, d } = world(); const r = await handleAutomation(post("/api/twilio/sms", { From: A, To: ME, Body: "hi", MessageSid: "M" }, "bad"), env, () => d); assert.equal(r!.status, 403); assert.equal(w.leads.length, 0);
});
test("signed text, forwarded call and missed call", async () => {
  const { w, d } = world(); const call = { From: A, To: ME, CallSid: "C1" };
  const ring = await (await handleAutomation(post("/api/twilio/voice", call), env, () => d))!.text(); assert.match(ring, /<Dial[^>]*>.*\+18325552200/); assert.equal(w.leads.length, 0);
  await handleAutomation(post("/api/twilio/voice-done", { ...call, DialCallStatus: "completed" }), env, () => d); assert.equal(w.leads.length, 0);
  const missed = await (await handleAutomation(post("/api/twilio/voice-done", { ...call, DialCallStatus: "no-answer" }), env, () => d))!.text(); assert.match(missed, /we&#39;ll text you|we'll text you/); assert.equal(w.leads.length, 1);
  await handleAutomation(post("/api/twilio/sms", { From: A, To: ME, Body: "AC é out & hot", MessageSid: "M1" }), env, () => d); assert.equal(w.leads[0].convo.need, "AC é out & hot");
});
test("timer needs its password, and other pages pass through", async () => {
  const { d } = world(); const cron = (h: Record<string, string>) => new Request("https://x/api/cron/follow-ups", { method: "POST", headers: h });
  assert.equal((await handleAutomation(cron({}), env, () => d))!.status, 401); assert.equal((await handleAutomation(cron({}), {}, () => d))!.status, 503);
  assert.equal((await handleAutomation(cron({ authorization: "Bearer s3cret" }), env, () => d))!.status, 200);
  assert.equal(await handleAutomation(new Request("https://x/pricing"), env, () => d), null);
});
test("Twilio errors are reported plainly", async () => {
  const s = twilioSender("AC", "t", (async () => Response.json({ code: 21610, message: "unsubscribed" }, { status: 400 })) as never); await assert.rejects(s.send(ME, A, "x"), /21610/);
});

test("after-hours missed call starts exactly one customer reply and alerts the owner", async () => {
  const { w, d, to } = world();
  w.now = Date.parse("2027-01-06T04:00:00Z"); // 10 p.m. Houston
  const e = { id: "night-call", from: A, to: ME };
  await onMissedCall(d, e);
  await onMissedCall(d, e);
  assert.equal(to(A).length, 1);
  assert.equal(to(OWNER).length, 1);
  assert.match(to(OWNER)[0], /Missed call/);
  assert.doesNotMatch(to(OWNER)[0], /we texted them/i);
});

test("consented and non-consented web leads notify the owner without texting the non-consented lead", async () => {
  const { d, to } = world();
  await webLead(d, "o1", { phone: A, name: "Dana", consent: false });
  assert.equal(to(A).length, 0);
  assert.equal(to(OWNER).length, 1);
  assert.match(to(OWNER)[0], /didn't agree to texts/i);
  await webLead(d, "o1", { phone: B, name: "Casey", consent: true });
  assert.equal(to(B).length, 1);
  assert.equal(to(OWNER).length, 2);
});

test("a new direct inbound text notifies the owner once", async () => {
  const { d, to } = world();
  await onText(d, { id: "new-sms", from: A, to: ME, body: "AC out" });
  await onText(d, { id: "new-sms", from: A, to: ME, body: "AC out" });
  assert.equal(to(OWNER).length, 1);
  assert.match(to(OWNER)[0], /New text/);
});

test("forwarding requires the human to press one before bridging", async () => {
  const { d } = world();
  const first = await (await handleAutomation(post("/api/twilio/voice", { From: A, To: ME, CallSid: "Cscreen" }), env, () => d))!.text();
  assert.match(first, /<Number url="\/api\/twilio\/voice-screen"/);
  const screen = await (await handleAutomation(post("/api/twilio/voice-screen", { From: A, To: OWNER, CallSid: "child" }), env, () => d))!.text();
  assert.match(screen, /<Gather[^>]*numDigits="1"/);
  assert.match(screen, /Press 1/);
  const accepted = await (await handleAutomation(post("/api/twilio/voice-screen-done", { From: A, To: OWNER, CallSid: "child", Digits: "1" }), env, () => d))!.text();
  assert.doesNotMatch(accepted, /<Hangup/);
  const declined = await (await handleAutomation(post("/api/twilio/voice-screen-done", { From: A, To: OWNER, CallSid: "child" }), env, () => d))!.text();
  assert.match(declined, /<Hangup/);
});

test("voicemail completed without bridging still gets text-back and a voice answer", async () => {
  const { w, d, to } = world();
  const form = { From: A, To: ME, CallSid: "Cvoice", DialCallStatus: "completed", DialBridged: "false" };
  const result = await (await handleAutomation(post("/api/twilio/voice-done", form), env, () => d))!.text();
  assert.equal(to(A).length, 1);
  assert.equal(w.leads.length, 1);
  assert.match(result, /<Gather[^>]*action="\/api\/twilio\/voice-menu"/);
  assert.match(result, /callback/i);
  await handleAutomation(post("/api/twilio/voice-done", form), env, () => d);
  assert.equal(to(A).length, 1);
});

test("a genuinely bridged call does not trigger the missed-call flow", async () => {
  const { w, d, to } = world();
  await handleAutomation(post("/api/twilio/voice-done", { From: A, To: ME, CallSid: "Cbridge", DialCallStatus: "completed", DialBridged: "true" }), env, () => d);
  assert.equal(w.leads.length, 0);
  assert.equal(to(A).length, 0);
});

test("voice callback selection stops automated follow-ups and alerts the owner without sending another customer text", async () => {
  const { w, d, to } = world();
  const call = { From: A, To: ME, CallSid: "Ccallback" };
  await handleAutomation(post("/api/twilio/voice-done", { ...call, DialCallStatus: "no-answer", DialBridged: "false" }), env, () => d);
  const before = to(A).length;
  const response = await (await handleAutomation(post("/api/twilio/voice-menu", { ...call, Digits: "2" }), env, () => d))!.text();
  assert.match(response, /callback request/i);
  assert.equal(w.leads[0].convo.stage, "handoff");
  assert.equal(w.leads[0].convo.nextFollowUpAt, null);
  assert.equal(to(A).length, before);
  assert.match(to(OWNER).at(-1)!, /callback/i);
  const n = to(OWNER).length;
  await handleAutomation(post("/api/twilio/voice-menu", { ...call, Digits: "2" }), env, () => d);
  assert.equal(to(OWNER).length, n);
});

test("a caller who opted out may request a voice callback but is never sent SMS", async () => {
  const { w, d, say, to } = world();
  await say(A, "AC out", "STOP");
  const n = to(A).length;
  const call = { From: A, To: ME, CallSid: "Copt" };
  await handleAutomation(post("/api/twilio/voice-done", { ...call, DialCallStatus: "no-answer", DialBridged: "false" }), env, () => d);
  await handleAutomation(post("/api/twilio/voice-menu", { ...call, Digits: "2" }), env, () => d);
  assert.equal(to(A).length, n);
  assert.ok(w.leads.some(l => l.convo.stage === "opted_out"));
  assert.match(to(OWNER).at(-1)!, /callback/i);
});

test("urgent voice menu choice raises a priority owner alert and attempts screened routing", async () => {
  const { w, d, to } = world();
  const form = { From: A, To: ME, CallSid: "Curgent", Digits: "3" };
  const response = await (await handleAutomation(post("/api/twilio/voice-menu", form), env, () => d))!.text();
  assert.match(response, /<Dial[^>]*voice-urgent-done/);
  assert.match(response, /911/);
  assert.equal(w.leads.length, 1);
  assert.match(to(OWNER).at(-1)!, /urgent/i);
});

test("new voice routes reject forged provider signatures", async () => {
  const { w, d } = world();
  const response = await handleAutomation(post("/api/twilio/voice-menu", { From: A, To: ME, CallSid: "forged", Digits: "3" }, "bad"), env, () => d);
  assert.equal(response!.status, 403);
  assert.equal(w.leads.length, 0);
});

test("after-hours with no on-call number answers immediately instead of ringing the owner", async () => {
  const { w, d, to } = world();
  const original = d.store.orgByNumber;
  d.store.orgByNumber = async n => {
    const org = await original(n);
    if (org) org.business.hours = Array.from({ length: 7 }, () => ({ mode: "hours", start: "08:00", end: "17:00" }));
    return org;
  };
  w.now = Date.parse("2027-01-06T04:00:00Z"); // Tuesday 10 p.m. Houston
  const answer = await (await handleAutomation(post("/api/twilio/voice", { From: A, To: ME, CallSid: "night0" }), env, () => d))!.text();
  assert.doesNotMatch(answer, /<Dial/);
  assert.match(answer, /<Gather/);
  assert.equal(to(A).length, 1);
});

test("configured on-call number gets screened after-hours calls", async () => {
  const { w, d } = world({ onCallPhone: "+17135559001" });
  const original = d.store.orgByNumber;
  d.store.orgByNumber = async n => {
    const org = await original(n);
    if (org) org.business.hours = Array.from({ length: 7 }, () => ({ mode: "hours", start: "08:00", end: "17:00" }));
    return org;
  };
  w.now = Date.parse("2027-01-06T04:00:00Z");
  const answer = await (await handleAutomation(post("/api/twilio/voice", { From: A, To: ME, CallSid: "night1" }), env, () => d))!.text();
  assert.match(answer, /<Number[^>]*>\+17135559001<\/Number>/);
  assert.doesNotMatch(answer, /18325552200/);
});

test("configured business hours use the normal screened route when open", async () => {
  const { w, d } = world({ onCallPhone: "+17135559001" });
  const original = d.store.orgByNumber;
  d.store.orgByNumber = async n => {
    const org = await original(n);
    if (org) org.business.hours = Array.from({ length: 7 }, () => ({ mode: "hours", start: "08:00", end: "17:00" }));
    return org;
  };
  w.now = T;
  const answer = await (await handleAutomation(post("/api/twilio/voice", { From: A, To: ME, CallSid: "open1" }), env, () => d))!.text();
  assert.match(answer, /<Number[^>]*>\+18325552200<\/Number>/);
});
