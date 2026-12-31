import type { Business, Stage } from "./engine/engine.ts";

export type OrgEngineSettings = {
  businessName: string;
  phone: string;
  timezone: string;
  serviceZipsRaw: string;
  slotLabels: string[];
};

export const US_TIMEZONES = [
  { value: "America/New_York", label: "Eastern (America/New_York)" },
  { value: "America/Chicago", label: "Central (America/Chicago)" },
  { value: "America/Denver", label: "Mountain (America/Denver)" },
  { value: "America/Phoenix", label: "Arizona (America/Phoenix)" },
  { value: "America/Los_Angeles", label: "Pacific (America/Los_Angeles)" },
] as const;

export const DEFAULT_SLOTS = [
  "Today 2:00–4:00 PM",
  "Tomorrow 9:00–11:00 AM",
  "Tomorrow 1:00–3:00 PM",
];

export function defaultOrgSettings(orgName: string): OrgEngineSettings {
  return {
    businessName: orgName || "Your Business",
    phone: "(713) 555-0140",
    timezone: "America/Chicago",
    serviceZipsRaw: "77002, 77007, 77034",
    slotLabels: [...DEFAULT_SLOTS],
  };
}

export function parseServiceZips(raw: string): string[] {
  const matches = raw.match(/\b\d{5}\b/g) ?? [];
  return Array.from(new Set(matches));
}

export function settingsToBusiness(
  settings: OrgEngineSettings,
  now = Date.now(),
): Business {
  const HOUR = 3_600_000;
  return {
    name: settings.businessName.trim() || "Your Business",
    phone: settings.phone.trim() || "(713) 555-0140",
    timezone: settings.timezone || "America/Chicago",
    serviceZips: parseServiceZips(settings.serviceZipsRaw),
    slots: settings.slotLabels
      .map((label) => label.trim())
      .filter(Boolean)
      .map((label, i) => ({
        id: `slot-${i + 1}`,
        label,
        startsAt: now + (i + 2) * HOUR,
      })),
  };
}

export function leadStatusFromStage(stage: Stage): string {
  switch (stage) {
    case "booked":
      return "booked";
    case "handoff":
      return "handoff";
    case "opted_out":
      return "opted_out";
    case "closed":
      return "lost";
    case "no_consent":
      return "new";
    case "need":
      return "contacted";
    case "when":
    case "zip":
    case "slot":
    case "address":
      return "qualified";
    default:
      return "new";
  }
}

function storageKey(orgId: string): string {
  return `velosys_org_settings_${orgId}`;
}

/** Reads saved settings safely. Returns null when nothing usable was saved. */
export function parseOrgSettings(
  value: unknown,
  fallback: OrgEngineSettings,
): OrgEngineSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const saved = value as Partial<Record<keyof OrgEngineSettings, unknown>>;
  return {
    businessName:
      typeof saved.businessName === "string" && saved.businessName.trim()
        ? saved.businessName
        : fallback.businessName,
    phone: typeof saved.phone === "string" ? saved.phone : fallback.phone,
    timezone: typeof saved.timezone === "string" ? saved.timezone : fallback.timezone,
    serviceZipsRaw:
      typeof saved.serviceZipsRaw === "string" ? saved.serviceZipsRaw : fallback.serviceZipsRaw,
    slotLabels: Array.isArray(saved.slotLabels)
      ? saved.slotLabels.filter((s): s is string => typeof s === "string")
      : fallback.slotLabels,
  };
}

/** Account settings win. This browser's copy is only used until the account has some. */
export function loadOrgSettings(
  orgId: string,
  orgName: string,
  accountSettings?: unknown,
): OrgEngineSettings {
  const fallback = defaultOrgSettings(orgName);
  const fromAccount = parseOrgSettings(accountSettings, fallback);
  if (fromAccount) return fromAccount;
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(orgId));
    return (raw && parseOrgSettings(JSON.parse(raw), fallback)) || fallback;
  } catch {
    return fallback;
  }
}

export function saveOrgSettings(orgId: string, settings: OrgEngineSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(orgId), JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}
