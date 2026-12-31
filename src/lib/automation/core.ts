/**
 * Runs the conversation engine for real events: incoming texts, missed calls,
 * web leads and the follow-up timer. Storage and texting are passed in, so this
 * file can be tested without a database or a phone company.
 */
import {
  isActive, receiveText, slotTaken, startLead, tick,
  type Alert, type Business, type Lead,
} from "../engine/engine.ts";

export type Org = {
  id: string;
  /** The Lone Star Reply number customers call and text, like +17135550100. */
  textNumber: string | null;
  /** The owner's own phone. Gets forwarded calls and important alerts. */
  ownerPhone: string | null;
  /** Optional after-hours service line, never used unless configured. */
  onCallPhone?: string | null;
  /** Off by default. Nothing real is sent unless this and the server switch are both on. */
  live: boolean;
  business: Business;
};
export type LeadRow = { id: string; orgId: string; version: number; convo: Lead };
export type NewLead = { name?: string; email?: string; service?: string; notes?: string; consent: boolean };
export type LogEntry = {
  orgId: string; leadId: string; direction: "in" | "out"; audience: "customer" | "owner";
  body: string; status: "received" | "sent" | "simulated" | "failed" | "skipped"; providerId?: string; error?: string;
};
export interface Store {
  org(id: string): Promise<Org | null>;
  orgByNumber(e164: string): Promise<Org | null>;
  /** False if this event was already handled. */
  claimEvent(id: string): Promise<boolean>;
  releaseEvent(id: string): Promise<void>;
  lead(id: string): Promise<LeadRow | null>;
  latestLead(orgId: string, phone: string): Promise<LeadRow | null>;
  /** Any conversation where this number said STOP and hasn't said START since. */
  stoppedLead(orgId: string, phone: string): Promise<LeadRow | null>;
  createLead(orgId: string, convo: Lead, extra: NewLead): Promise<LeadRow>;
  /** False if someone else changed the lead first. */
  saveLead(row: LeadRow, convo: Lead): Promise<boolean>;
  claimSlot(orgId: string, slotId: string, leadId: string): Promise<boolean>;
  releaseSlot(slotId: string, leadId: string): Promise<void>;
  dueLeads(now: number, limit: number): Promise<LeadRow[]>;
  webLeadsSince(orgId: string, since: number): Promise<number>;
  log(entry: LogEntry): Promise<void>;
}
export interface Sender { send(from: string, to: string, body: string): Promise<string> }
export type Deps = { store: Store; sender: Sender; smsLive: boolean; now?: () => number };

const HOUR = 3_600_000;
const WEB_LEADS_PER_HOUR = 20;
const TEXTED_ALERTS: Alert["kind"][] = ["new", "urgent", "booked", "handoff"];
/** Twilio answers these itself, so replying too would double up or be refused. */
const CARRIER_KEYWORD = /^(stop|stopall|unsubscribe|cancel|end|quit|revoke|optout|help|info)$/i;

export function toE164(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(ten) ? `+1${ten}` : null;
}
const isLive = (d: Deps, org: Org) => d.smsLive && org.live && !!org.textNumber;

async function text(d: Deps, org: Org, leadId: string, audience: LogEntry["audience"], to: string, body: string, skip = false) {
  const entry: LogEntry = { orgId: org.id, leadId, direction: "out", audience, body, status: "simulated" };
  if (skip) entry.status = "skipped";
  else if (isLive(d, org)) {
    try {
      entry.providerId = await d.sender.send(org.textNumber!, to, body);
      entry.status = "sent";
    } catch (e) {
      entry.status = "failed";
      entry.error = e instanceof Error ? e.message : String(e);
    }
  }
  await d.store.log(entry);
}
async function deliver(d: Deps, org: Org, leadId: string, before: Lead | null, after: Lead, carrierReplies = false) {
  const replies = after.messages.slice(before?.messages.length ?? 0).filter((m) => m.from === "business");
  for (const m of replies) await text(d, org, leadId, "customer", after.phone, m.text, carrierReplies && isLive(d, org));
  for (const a of after.alerts.slice(before?.alerts.length ?? 0)) {
    if (org.ownerPhone && TEXTED_ALERTS.includes(a.kind)) await text(d, org, leadId, "owner", org.ownerPhone, a.text);
  }
}

/** Apply one step to a lead. Retries if two events land at the same moment. */
async function step(d: Deps, org: Org, first: LeadRow, now: number, change: (b: Business, l: Lead) => Lead, carrierReplies = false): Promise<LeadRow> {
  let row: LeadRow = first;
  for (let attempt = 0; attempt < 4; attempt++) {
    const before = row.convo;
    let after = change(org.business, before);
    if (after === before) return row;
    let held: string | null = null;
    let business = org.business;
    while (after.slot && after.slot.id !== before.slot?.id && !held) {
      if (await d.store.claimSlot(org.id, after.slot.id, row.id)) held = after.slot.id;
      else {
        const gone = after.slot.id;
        business = { ...business, slots: business.slots.filter((s) => s.id !== gone) };
        // Replace the "I'll hold it" text we never sent with "that time was taken".
        after = slotTaken(business, { ...after, messages: after.messages.slice(0, -1) }, now);
      }
    }
    if (await d.store.saveLead(row, after)) {
      if (after.slot && !after.address && !isActive(after)) await d.store.releaseSlot(after.slot.id, row.id);
      else if (after.slot && !after.address && after.nextFollowUpAt === null) await d.store.releaseSlot(after.slot.id, row.id);
      await deliver(d, org, row.id, before, after, carrierReplies);
      return { ...row, version: row.version + 1, convo: after };
    }
    if (held) await d.store.releaseSlot(held, row.id);
    const fresh = await d.store.lead(row.id);
    if (!fresh) throw new Error("Lead no longer exists");
    row = fresh;
    org = (await d.store.org(org.id)) ?? org;
  }
  throw new Error("Lead kept changing, try again");
}
async function once<T>(d: Deps, id: string, run: () => Promise<T>): Promise<T | "duplicate"> {
  if (!(await d.store.claimEvent(id))) return "duplicate";
  try { return await run(); } catch (e) { await d.store.releaseEvent(id); throw e; }
}
const lastAt = (l: Lead) => l.messages.at(-1)?.at ?? 0;

export async function onText(d: Deps, e: { id: string; from: string; to: string; body: string }) {
  const org = await d.store.orgByNumber(e.to);
  const from = toE164(e.from);
  if (!org || !from) return "ignored" as const;
  return once(d, `sms:${e.id}`, () => customerText(d, org, from, e.body));
}
export async function customerText(d: Deps, org: Org, from: string, body: string): Promise<LeadRow> {
  const now = (d.now ?? Date.now)();
  let row = (await d.store.stoppedLead(org.id, from)) ?? (await d.store.latestLead(org.id, from));
  const reuse = row && (isActive(row.convo) || row.convo.stage === "opted_out" || now - lastAt(row.convo) < 30 * 24 * HOUR);
  if (!row || !reuse || row.convo.stage === "no_consent") {
    row = await d.store.createLead(org.id, startLead(org.business, { source: "text", phone: from }, now), { consent: true });
    await deliver(d, org, row.id, null, row.convo);
  }
  await d.store.log({ orgId: org.id, leadId: row.id, direction: "in", audience: "customer", body, status: "received" });
  return step(d, org, row, now, (b, l) => receiveText(b, l, body, now), CARRIER_KEYWORD.test(body.trim()));
}

export async function onMissedCall(d: Deps, e: { id: string; from: string; to: string }) {
  const org = await d.store.orgByNumber(e.to);
  const from = toE164(e.from);
  if (!org || !from) return "ignored" as const;
  return once(d, `call:${e.id}`, () => missedCall(d, org, from));
}
export async function missedCall(d: Deps, org: Org, from: string): Promise<LeadRow | "opted_out"> {
  const now = (d.now ?? Date.now)();
  if (await d.store.stoppedLead(org.id, from)) return "opted_out";
  const row = await d.store.latestLead(org.id, from);
  // Calling twice should not restart a conversation that's under way.
  if (row && isActive(row.convo) && now - lastAt(row.convo) < 24 * HOUR) return row;
  const convo = startLead(org.business, { source: "missed_call", phone: from }, now);
  const made = await d.store.createLead(org.id, convo, { consent: true });
  await deliver(d, org, made.id, null, convo);
  return made;
}

/** A caller explicitly asks for a human callback. No additional customer SMS is sent. */
export async function onVoiceCallback(d: Deps, e: { id: string; from: string; to: string; urgent: boolean }) {
  const org = await d.store.orgByNumber(e.to);
  const from = toE164(e.from);
  if (!org || !from) return "ignored" as const;
  return once(d, `voice-choice:${e.id}`, async () => {
    const now = (d.now ?? Date.now)();
    const alert: Alert = { kind: e.urgent ? "urgent" : "handoff", text: `${e.urgent ? "URGENT service callback" : "Voice callback"} requested by ${from}. Please call them.`, at: now };
    const row = await d.store.latestLead(org.id, from);
    if (row && isActive(row.convo) && !(await d.store.stoppedLead(org.id, from))) {
      return step(d, org, row, now, (_b, l) => ({
        ...l, stage: "handoff", nextFollowUpAt: null, alerts: [...l.alerts, alert],
      }));
    }
    // Preserve booked, closed, and opted-out conversations. A voice request
    // is a separate callback record, and never opts a number back into SMS.
    const convo = startLead(org.business, { source: "voice_call", phone: from }, now);
    convo.need = e.urgent ? "Urgent voice callback request" : "Voice callback request";
    convo.alerts = [alert];
    const made = await d.store.createLead(org.id, convo, { consent: false });
    await deliver(d, org, made.id, null, convo);
    return made;
  });
}

export async function webLead(d: Deps, orgId: string, e: NewLead & { phone: string }): Promise<LeadRow> {
  const org = await d.store.org(orgId);
  if (!org) throw new Error("Business not found");
  const phone = toE164(e.phone);
  if (!phone) throw new Error("Enter a 10-digit US phone number.");
  const now = (d.now ?? Date.now)();
  const stopped = await d.store.stoppedLead(orgId, phone);
  const past = await d.store.latestLead(orgId, phone);
  // The form is public, so limit how many texts a stranger could trigger with it.
  const recent = past && past.convo.stage !== "no_consent" && now - lastAt(past.convo) < 24 * HOUR;
  const busy = (await d.store.webLeadsSince(orgId, now - HOUR)) >= WEB_LEADS_PER_HOUR;
  const consent = e.consent && !stopped && !recent && !busy;
  const convo = startLead(org.business, { source: "web_form", phone, name: e.name, need: e.service, consent }, now);
  if (e.consent && !consent) convo.alerts = [{ kind: "new", text: `${e.name || phone} sent another web request. We didn't text them again. Please call.`, at: now }];
  const row = await d.store.createLead(orgId, convo, { ...e, consent: e.consent });
  await deliver(d, org, row.id, null, convo);
  return row;
}

export async function followUps(d: Deps, limit = 50) {
  const now = (d.now ?? Date.now)();
  let done = 0, failed = 0;
  for (const row of await d.store.dueLeads(now, limit)) {
    try {
      const org = await d.store.org(row.orgId);
      if (!org) continue;
      await step(d, org, row, now, (b, l) => tick(b, l, now));
      done++;
    } catch (e) { failed++; console.error("follow-up failed", row.id, e); }
  }
  return { done, failed };
}
/** Practice mode only: jump to the next follow-up instead of waiting for it. */
export async function skipToFollowUp(d: Deps, org: Org, row: LeadRow) {
  const at = row.convo.nextFollowUpAt;
  return at === null ? row : step(d, org, row, at, (b, l) => tick(b, l, at));
}
