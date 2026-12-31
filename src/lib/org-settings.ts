import { defaultBusinessHours, normalizeBusinessHours, type DayHours, type Business, type Stage } from "./engine/engine.ts";

export type OpenTime = { id: string; startsAt: string; endsAt: string };
export type OrgEngineSettings = {
  businessName: string;
  phone: string;
  ownerPhone: string;
  onCallPhone: string;
  businessHours: DayHours[];
  missedCallGreeting: string;
  afterHoursGreeting: string;
  timezone: string;
  serviceZipsRaw: string;
  openTimes: OpenTime[];
  textNumber: string | null;
  live: boolean;
};
export const US_TIMEZONES = [
  { value: "America/New_York", label: "Eastern" },
  { value: "America/Chicago", label: "Central" },
  { value: "America/Denver", label: "Mountain" },
  { value: "America/Phoenix", label: "Arizona" },
  { value: "America/Los_Angeles", label: "Pacific" },
  { value: "America/Anchorage", label: "Alaska" },
  { value: "Pacific/Honolulu", label: "Hawaii" },
] as const;

export function defaultOrgSettings(orgName: string): OrgEngineSettings {
  return { businessName: orgName || "Your Business", phone: "", ownerPhone: "", onCallPhone: "", businessHours: defaultBusinessHours(), missedCallGreeting: "", afterHoursGreeting: "", timezone: "America/Chicago", serviceZipsRaw: "", openTimes: [], textNumber: null, live: false };
}
export function parseServiceZips(raw: string): string[] {
  return Array.from(new Set(raw.match(/\b\d{5}\b/g) ?? []));
}
/** "Fri, Jan 8, 9:00 to 11:00 AM", in the business's own time zone. */
export function formatWindow(startsAt: string, endsAt: string, timezone: string): string {
  const f = (t: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone: timezone, ...o }).format(new Date(t)).replace(/\u202f/g, " ");
  const a = f(startsAt, { hour: "numeric", minute: "2-digit" }), b = f(endsAt, { hour: "numeric", minute: "2-digit" });
  const start = a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a;
  return `${f(startsAt, { weekday: "short", month: "short", day: "numeric" })}, ${start} to ${b}`;
}
/** Turns a date and clock time in the business's time zone into an exact moment. */
export function zonedToIso(date: string, time: string, timezone: string): string {
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(wall)) throw new Error("Pick a date and time.");
  const offset = (at: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(at).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - at;
  };
  const guess = wall - offset(wall);
  return new Date(wall - offset(guess)).toISOString();
}
export function settingsToBusiness(s: OrgEngineSettings, now = Date.now()): Business {
  return {
    name: s.businessName.trim() || "Your Business",
    phone: s.phone.trim() || "our office",
    timezone: s.timezone,
    hours: normalizeBusinessHours(s.businessHours),
    missedCallGreeting: s.missedCallGreeting,
    afterHoursGreeting: s.afterHoursGreeting,
    serviceZips: parseServiceZips(s.serviceZipsRaw),
    slots: s.openTimes.filter((t) => Date.parse(t.startsAt) > now)
      .map((t) => ({ id: t.id, label: formatWindow(t.startsAt, t.endsAt, s.timezone), startsAt: Date.parse(t.startsAt) })),
  };
}
export function leadStatusFromStage(stage: Stage): string {
  switch (stage) {
    case "booked": case "handoff": case "opted_out": return stage;
    case "closed": return "lost";
    case "no_consent": return "new";
    case "need": return "contacted";
    default: return "qualified";
  }
}
