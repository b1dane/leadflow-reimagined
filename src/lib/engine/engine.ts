/**
 * Lone Star Reply conversation engine.
 *
 * Plain rules, no AI and no network. It takes an event (missed call, web form,
 * incoming text, time passing) and returns the updated lead plus the texts and
 * owner alerts to send. Whatever delivers them (Twilio, the demo page) sits outside.
 */
export type Stage =
  | "need" | "when" | "zip" | "slot" | "address"
  | "booked" | "handoff" | "opted_out" | "no_consent" | "closed";

export type Slot = { id: string; label: string; startsAt: number };
export type DayHours = { mode: "closed" | "all_day" | "hours"; start: string; end: string };
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export function defaultBusinessHours(): DayHours[] {
  return Array.from({ length: 7 }, () => ({ mode: "all_day", start: "09:00", end: "17:00" }));
}
export function isWeeklyHours(value: unknown): value is DayHours[] {
  return Array.isArray(value) && value.length === 7 && value.every((v: unknown) => {
    if (!v || typeof v !== "object") return false;
    const day = v as DayHours;
    return ["closed", "all_day", "hours"].includes(day.mode) && typeof day.start === "string" &&
      typeof day.end === "string" && TIME.test(day.start) && TIME.test(day.end) &&
      (day.mode !== "hours" || minutes(day.end) > minutes(day.start));
  });
}
export function normalizeBusinessHours(value: unknown): DayHours[] {
  if (value === null || value === undefined) return defaultBusinessHours();
  return isWeeklyHours(value) ? value.map((d) => ({ ...d })) : defaultBusinessHours().map(d => ({ ...d, mode: "closed" }));
}
export function isBusinessOpen(b: Business, at: number): boolean {
  const hours = normalizeBusinessHours(b.hours);
  const parts = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: b.timezone }).formatToParts(at);
  const part = (key: string) => parts.find(p => p.type === key)?.value ?? "";
  const day = hours[DAYS.indexOf(part("weekday"))];
  if (!day || day.mode === "closed") return false;
  if (day.mode === "all_day") return true;
  const clock = Number(part("hour")) * 60 + Number(part("minute"));
  return clock >= minutes(day.start) && clock < minutes(day.end);
}
export type Business = {
  name: string;
  phone: string;
  timezone: string;
  hours?: DayHours[];
  missedCallGreeting?: string;
  afterHoursGreeting?: string;
  /** Empty means every ZIP code is accepted. */
  serviceZips: string[];
  slots: Slot[];
};
export type Message = { from: "customer" | "business"; text: string; at: number };
export type Alert = { kind: "new" | "booked" | "urgent" | "handoff" | "quiet"; text: string; at: number };
export type Lead = {
  phone: string;
  name: string | null;
  source: "missed_call" | "web_form" | "text" | "voice_call";
  stage: Stage;
  need: string | null;
  when: string | null;
  zip: string | null;
  slot: Slot | null;
  /** The times last shown to the customer, so "2" always means what they saw. */
  offered?: Slot[];
  address: string | null;
  misses: number;
  followUpStep: number;
  nextFollowUpAt: number | null;
  messages: Message[];
  alerts: Alert[];
};

const HOUR = 3_600_000;
export const FOLLOW_UP_HOURS = [24, 72, 168];

const STOP = /^(stop|stopall|unsubscribe|cancel|end|quit|revoke|opt ?out)[.!]*$/i;
const START = /^(start|unstop)[.!]*$/i;
const HELP = /^(help|info)[.!?]*$/i;
const SAYS_STOP = /\b(stop (text|messag|contact)\w*|don'?t (text|message|contact) me|do not (text|message|contact) me|remove me|take me off)\b/i;
const DANGER = /\b(gas (leak|smell)|(smell|smells|smelling)( like| of)?( natural)? gas|carbon monoxide|co (alarm|detector)|sparks?|sparking|smoke|smoking|on fire|flames?|electrocut\w*|shocked)\b/i;
const HUMAN = /\b(human|real person|talk to (someone|somebody|a person)|speak (to|with)|call me|give me a call|manager|representative)\b/i;
const PRICE = /\b(how much|price|pricing|cost|quote|estimate|charge|rate|fee)\b/i;
const SOON = /\b(today|asap|right away|now|urgent|emergency|tonight|immediately)\b/i;
const GREETING = /^(hi|hello|hey|yes|yeah|yep|ok|okay|who is this|who's this)[.!?]*$/i;

const copy = (l: Lead): Lead => ({ ...l, messages: [...l.messages], alerts: [...l.alerts] });
const say = (l: Lead, text: string, at: number) => void l.messages.push({ from: "business", text, at });
const alertOwner = (l: Lead, kind: Alert["kind"], text: string, at: number) => void l.alerts.push({ kind, text, at });
export const isActive = (l: Lead) => active(l);
const active = (l: Lead) => ["need", "when", "zip", "slot", "address"].includes(l.stage);
const who = (l: Lead) => l.name ?? l.phone;

export function localHour(at: number, timezone: string): number {
  return Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: timezone }).format(at));
}
/** Follow-ups only go out from 8 a.m. to 8 p.m. in the business's time zone. */
export function nextAllowed(at: number, timezone: string): number {
  let t = at;
  for (let i = 0; i < 96; i++) {
    const h = localHour(t, timezone);
    if (h >= 8 && h < 20) return t;
    t += HOUR / 4;
  }
  return t;
}
const schedule = (b: Business, l: Lead, now: number) => {
  const hours = FOLLOW_UP_HOURS[l.followUpStep];
  l.nextFollowUpAt = active(l) && hours !== undefined ? nextAllowed(now + hours * HOUR, b.timezone) : null;
};
const slotList = (l: Lead) => (l.offered ?? []).map((s, i) => `${i + 1}) ${s.label}`).join("\n");

function question(b: Business, l: Lead): string {
  if (l.stage === "slot") l.offered = b.slots.slice(0, 3);
  switch (l.stage) {
    case "need": return "What do you need help with?";
    case "when": return "Is this urgent, or can it wait a few days?";
    case "zip": return "What's the ZIP code for the job?";
    case "slot": return `Here's what we have open:\n${slotList(l)}\nReply with a number, or NONE if those don't work.`;
    case "address": return "What name and street address should we put on the visit?";
    default: return "";
  }
}
function handoff(l: Lead, reason: string, reply: string, now: number) {
  l.stage = "handoff";
  l.nextFollowUpAt = null;
  say(l, reply, now);
  alertOwner(l, "handoff", `${who(l)}: ${reason}. Please call them.`, now);
}
/** Move to the first question that hasn't been answered yet. */
function advance(b: Business, l: Lead, lead: string, now: number) {
  l.misses = 0;
  l.stage = !l.need ? "need" : !l.when ? "when" : !l.zip ? "zip" : !l.slot ? "slot" : "address";
  if (l.stage === "slot" && b.slots.length === 0) {
    l.offered = [];
    return handoff(l, "ready to book, but no times are open", "Thanks. Someone from our team will call you to set a time.", now);
  }
  say(l, `${lead} ${question(b, l)}`.trim(), now);
}
function missed(b: Business, l: Lead, hint: string, now: number) {
  l.misses += 1;
  if (l.misses >= 2) {
    return handoff(l, "their replies need a person", "Let me get someone from our team to help. They'll call you.", now);
  }
  say(l, `${hint} ${question(b, l)}`.trim(), now);
}

export function startLead(
  b: Business,
  e: { source: Lead["source"]; phone: string; name?: string; need?: string; consent?: boolean },
  now: number,
): Lead {
  const l: Lead = {
    phone: e.phone, name: e.name?.trim() || null, source: e.source, stage: "need",
    need: e.need?.trim() || null, when: null, zip: null, slot: null, address: null,
    misses: 0, followUpStep: 0, nextFollowUpAt: null, messages: [], alerts: [],
  };
  if (e.source === "voice_call") {
    // A callback request is not consent to automated texts.
    l.stage = "no_consent";
    return l;
  }
  if (e.source === "web_form" && !e.consent) {
    l.stage = "no_consent";
    alertOwner(l, "new", `${who(l)} filled in your form but didn't agree to texts. Please call them.`, now);
    return l;
  }
  const first = l.name ? ` ${l.name.split(/\s+/)[0]}` : "";
  if (e.source === "missed_call") {
    alertOwner(l, "new", `Missed call from ${l.phone}. Check the lead inbox.`, now);
    const greeting = (isBusinessOpen(b, now) ? b.missedCallGreeting : b.afterHoursGreeting)?.trim() || "Sorry we missed your call.";
    say(l, `Hi${first}, this is ${b.name}. ${greeting} ${question(b, l)} Reply STOP to opt out.`, now);
  } else if (e.source === "text") {
    alertOwner(l, "new", `New text from ${l.phone}.`, now);
    return l;
  } else {
    alertOwner(l, "new", `New web request from ${who(l)}. Check the lead inbox.`, now);
    if (l.need && SOON.test(l.need)) l.when = "Urgent";
    l.stage = !l.need ? "need" : !l.when ? "when" : "zip";
    say(l, `Hi${first}, this is ${b.name}. Thanks for your request. ${question(b, l)} Reply STOP to opt out.`, now);
  }
  schedule(b, l, now);
  return l;
}

export function receiveText(b: Business, prev: Lead, raw: string, now: number): Lead {
  const text = raw.trim();
  if (!text) return prev;
  const l = copy(prev);
  l.messages.push({ from: "customer", text, at: now });

  if (l.stage === "opted_out") {
    if (START.test(text)) {
      l.followUpStep = 0;
      if (l.slot && l.address) {
        l.stage = "booked";
        say(l, `You're back on. Your visit is still set for ${l.slot.label}.`, now);
        return l;
      }
      advance(b, l, "You're back on.", now);
      schedule(b, l, now);
    }
    return l;
  }
  if (STOP.test(text) || SAYS_STOP.test(text)) {
    l.stage = "opted_out";
    l.nextFollowUpAt = null;
    say(l, `You're opted out of texts from ${b.name}. Reply START to turn them back on.`, now);
    if (l.slot && l.address) alertOwner(l, "handoff", `${who(l)} opted out of texts. Their visit is still on the calendar, so call to confirm.`, now);
    return l;
  }
  if (DANGER.test(text)) {
    l.stage = "handoff";
    l.nextFollowUpAt = null;
    say(l, `If anyone could be in danger, leave the area and call 911 now. We've alerted our team. You can also call us at ${b.phone}.`, now);
    alertOwner(l, "urgent", `POSSIBLE EMERGENCY from ${who(l)}: "${text}". Call now.`, now);
    return l;
  }
  if (HELP.test(text)) {
    say(l, `This is ${b.name}. Call ${b.phone} for help. Reply STOP to opt out.`, now);
    return l;
  }
  if (!active(l)) {
    alertOwner(l, "handoff", `${who(l)} sent another text: "${text}"`, now);
    return l;
  }
  if (HUMAN.test(text)) {
    handoff(l, "asked to talk to a person", "Of course. Someone from our team will call you.", now);
    return l;
  }

  l.followUpStep = 0;
  const zip = text.match(/(?<!\d)\d{5}(?!\d)/)?.[0] ?? null;

  if (PRICE.test(text) && !(l.stage === "need" && text.split(/\s+/).length > 6)) {
    say(l, `The price depends on the job, so our technician will go over it with you before any work starts. ${question(b, l)}`, now);
  } else {
    switch (l.stage) {
      case "need":
        if (GREETING.test(text) || text.length < 3) { missed(b, l, "Happy to help.", now); break; }
        l.need = text;
        if (SOON.test(text)) l.when = "Urgent";
        if (zip) l.zip = zip;
        if (zip && outside(b, zip)) { outOfArea(l, now); break; }
        advance(b, l, l.when ? "Sorry to hear that. We'll move quickly." : "Got it.", now);
        break;
      case "when":
        l.when = /\b(can'?t|cannot|can not) wait\b/i.test(text) ? "Urgent" : /\b(not urgent|no rush|can wait|wait|whenever|next week|few days|no)\b/i.test(text) ? "Can wait" : SOON.test(text) || /\byes|urgent|soon\b/i.test(text) ? "Urgent" : text;
        advance(b, l, "Thanks.", now);
        break;
      case "zip":
        if (!zip) { missed(b, l, "I need the 5-digit ZIP to check our area.", now); break; }
        l.zip = zip;
        if (outside(b, zip)) { outOfArea(l, now); break; }
        advance(b, l, "Good, we cover that area.", now);
        break;
      case "slot": {
        if (/\b(none|neither|other|different|don'?t work)\b/i.test(text)) {
          handoff(l, "needs a different time", "No problem. Someone from our team will call you to find a time.", now);
          break;
        }
        const n = Number(text.match(/^\D{0,12}(\d)\D*$/)?.[1]);
        const pick = (l.offered ?? b.slots)[n - 1];
        if (pick && !b.slots.some((s) => s.id === pick.id)) return slotTaken(b, l, now);
        if (!pick) { missed(b, l, "I didn't catch which time.", now); break; }
        l.slot = pick;
        advance(b, l, `I'll hold ${pick.label}.`, now);
        break;
      }
      case "address":
        if (!/\d/.test(text) || text.length < 8) { missed(b, l, "I need the street number and name too.", now); break; }
        l.address = text;
        l.stage = "booked";
        say(l, `You're booked for ${l.slot!.label}. We'll see you then. Need a change? Call ${b.phone}.`, now);
        alertOwner(l, "booked", `Booked: ${l.need}. ${l.slot!.label}. ${l.address}, ${l.zip}. ${l.phone}`, now);
        break;
    }
  }
  schedule(b, l, now);
  return l;
}
const outside = (b: Business, zip: string) => b.serviceZips.length > 0 && !b.serviceZips.includes(zip);
function outOfArea(l: Lead, now: number) {
  l.stage = "closed";
  say(l, "Thanks for asking. That ZIP is outside our area, so we can't take this one. Sorry about that.", now);
  alertOwner(l, "quiet", `${who(l)} is outside your area (${l.zip}).`, now);
}

/** The time they picked went to someone else. Offer what is left. */
export function slotTaken(b: Business, prev: Lead, now: number): Lead {
  const l = copy(prev);
  l.slot = null;
  advance(b, l, "Sorry, that time was just taken.", now);
  schedule(b, l, now);
  return l;
}

/** Call on a timer. Sends at most one follow-up, and only when it is due. */
export function tick(b: Business, prev: Lead, now: number): Lead {
  if (!active(prev) || prev.nextFollowUpAt === null || now < prev.nextFollowUpAt) return prev;
  const l = copy(prev);
  const h = localHour(now, b.timezone);
  if (h < 8 || h >= 20) {
    l.nextFollowUpAt = nextAllowed(now, b.timezone);
    return l;
  }
  if (l.stage === "slot" && b.slots.length === 0) {
    handoff(l, "ready to book, but no times are open", `Hi, it's ${b.name}. Someone from our team will call you to set a time.`, now);
    return l;
  }
  const openers = [
    `Hi, it's ${b.name} checking in.`,
    `Hi, ${b.name} again. We can still help.`,
    `Last check-in from ${b.name}.`,
  ];
  say(l, `${openers[l.followUpStep]} ${question(b, l)} Reply STOP to opt out.`, now);
  l.followUpStep += 1;
  schedule(b, l, now);
  if (l.nextFollowUpAt === null) alertOwner(l, "quiet", `${who(l)} hasn't answered 3 follow-ups. We've stopped texting.`, now);
  return l;
}
