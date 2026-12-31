import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  receiveText,
  startLead,
  tick,
  type Business,
  type Lead,
} from "@/lib/engine/engine";

const HOUR = 3_600_000;

export const DEMO_BUSINESS: Business = {
  name: "Bayou City HVAC",
  phone: "(713) 555-0140",
  timezone: "America/Chicago",
  serviceZips: ["77002", "77007", "77034"],
  slots: [
    { id: "s1", label: "Today 2:00–4:00 PM", startsAt: Date.UTC(2026, 11, 30, 20) },
    { id: "s2", label: "Tomorrow 9:00–11:00 AM", startsAt: Date.UTC(2026, 11, 31, 15) },
    { id: "s3", label: "Tomorrow 1:00–3:00 PM", startsAt: Date.UTC(2026, 11, 31, 19) },
  ],
};

export type DemoMode = "missed_call" | "web_consent" | "web_no_consent";

function buildInitialLead(business: Business, mode: DemoMode, now: number): Lead {
  if (mode === "missed_call") {
    return startLead(business, { source: "missed_call", phone: "(832) 555-0148" }, now);
  }
  if (mode === "web_consent") {
    return startLead(
      business,
      {
        source: "web_form",
        phone: "(832) 555-0148",
        name: "Sarah Chen",
        need: "Water heater leaking in garage",
        consent: true,
      },
      now,
    );
  }
  return startLead(
    business,
    {
      source: "web_form",
      phone: "(832) 555-0148",
      name: "David Ortiz",
      need: "Panel breaker tripping",
      consent: false,
    },
    now,
  );
}

function getQuickReplies(lead: Lead, business: Business): string[] {
  if (lead.stage === "opted_out") return ["START"];
  if (lead.stage === "no_consent") return [];
  const common = ["How much?", "I smell gas", "STOP"];
  const firstZip = business.serviceZips[0] ?? "77002";
  switch (lead.stage) {
    case "need":
      return ["AC stopped cooling today", "Water heater leaking", ...common];
    case "when":
      return ["It can't wait", "Can wait a few days", ...common];
    case "zip":
      return business.serviceZips.length > 0
        ? [firstZip, "90210 (out of area)", ...common]
        : ["77002", ...common];
    case "slot":
      return business.slots.length > 1
        ? ["1", "2", "NONE", ...common]
        : ["1", "NONE", ...common];
    case "address":
      return ["Mike Rivera, 412 Oak St", "STOP"];
    default:
      return ["Can someone call me?"];
  }
}

function formatClock(ms: number, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    }).format(ms);
  } catch {
    return "";
  }
}

const STAGE_STYLES: Record<string, string> = {
  booked: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
  handoff: "bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]",
  opted_out: "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]",
  no_consent: "bg-[#F4F4F5] border-[#D4D4D8] text-[#52525B]",
  closed: "bg-[#F4F4F5] border-[#D4D4D8] text-[#52525B]",
};

const ALERT_STYLES: Record<string, string> = {
  urgent: "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]",
  booked: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
  handoff: "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]",
  new: "bg-white border-[#E4E4E7] text-[#27272A]",
  quiet: "bg-white border-[#E4E4E7] text-[#52525B]",
};

export function EngineSimulator({
  business = DEMO_BUSINESS,
  caption = "Illustrative demo using fictional business data — powered by the exact deterministic rules in src/lib/engine/engine.ts.",
  externalResetSignal,
}: {
  business?: Business;
  caption?: string;
  externalResetSignal?: { mode: DemoMode; nonce: number } | null;
}) {
  const baseTime = useMemo(() => Date.UTC(2026, 11, 30, 18, 0), []);
  const [mode, setMode] = useState<DemoMode>("missed_call");
  const [simNow, setSimNow] = useState<number>(baseTime);
  const [lead, setLead] = useState<Lead>(() =>
    buildInitialLead(business, "missed_call", baseTime),
  );
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const reset = (nextMode: DemoMode) => {
    const now = Date.now();
    setMode(nextMode);
    setSimNow(now);
    setLead(buildInitialLead(business, nextMode, now));
    setDraft("");
  };

  useEffect(() => {
    if (!externalResetSignal) return;
    reset(externalResetSignal.mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalResetSignal?.nonce]);

  useEffect(() => {
    const now = Date.now();
    setSimNow(now);
    setLead(buildInitialLead(business, mode, now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business.name, business.phone, business.timezone, business.serviceZips.join(","), business.slots.map((s) => s.label).join("|")]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lead.messages.length]);

  const sendCustomerReply = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    const nextNow = simNow + 60_000;
    setSimNow(nextNow);
    setLead((prev) => receiveText(business, prev, cleaned, nextNow));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendCustomerReply(draft);
    setDraft("");
  };

  const simulateFollowUp = () => {
    if (lead.nextFollowUpAt === null) return;
    const nextNow = lead.nextFollowUpAt;
    setSimNow(nextNow);
    setLead((prev) => tick(business, prev, nextNow));
  };

  const quickReplies = getQuickReplies(lead, business);
  const recentAlerts = [...lead.alerts].slice(-3).reverse();

  return (
    <div>
      <div className="rounded-2xl bg-white border border-[#E4E4E7] shadow-[0_1px_2px_rgba(17,24,39,0.03),0_12px_32px_rgba(17,24,39,0.06)] overflow-hidden">
        {/* Top bar */}
        <div className="px-4 py-3 bg-[#F4F4F5] border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["missed_call", "Missed call"],
                ["web_consent", "Web form (consent)"],
                ["web_no_consent", "Web form (no consent)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => reset(key)}
                className={
                  mode === key
                    ? "tap px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer bg-[#111827] text-white"
                    : "tap px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer bg-white border border-[#E4E4E7] text-[#3F3F46] hover:bg-[#FAF9F6]"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <span
            className={`font-mono-rule text-xs px-2 py-0.5 rounded border ${
              STAGE_STYLES[lead.stage] ?? "bg-white border-[#E4E4E7] text-[#111827]"
            }`}
          >
            STAGE: {lead.stage.toUpperCase()}
          </span>
        </div>

        {/* Business context strip */}
        <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
          <span>
            <strong className="text-[#111827]">{business.name}</strong> &middot; ZIPs{" "}
            <span className="font-mono-rule text-[#111827]">
              {business.serviceZips.length > 0 ? business.serviceZips.join(", ") : "Any"}
            </span>
          </span>
          <span className="font-mono-rule text-[#71717A]">engine.ts (live)</span>
        </div>

        {/* Messages thread */}
        <div
          ref={scrollRef}
          className="p-4 space-y-3 min-h-[240px] max-h-[340px] overflow-y-auto bg-white"
        >
          {lead.messages.length === 0 ? (
            <div className="h-full flex items-center justify-center py-10 text-center">
              <div className="max-w-xs space-y-1">
                <p className="font-mono-rule text-xs uppercase text-[#71717A]">Zero texts sent</p>
                <p className="text-sm text-[#52525B]">
                  The homeowner didn&apos;t check SMS consent, so Lone Star Reply sent no text and alerted
                  the owner to call instead.
                </p>
              </div>
            </div>
          ) : (
            lead.messages.map((m, idx) =>
              m.from === "business" ? (
                <div key={`${m.at}-${idx}`} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#1D4ED8] text-white px-3.5 py-2.5 text-sm leading-snug whitespace-pre-line">
                    <div>{m.text}</div>
                    <div className="mt-1 text-[11px] text-blue-100/80 text-right font-mono-rule">
                      {formatClock(m.at, business.timezone)} &middot; Rule
                    </div>
                  </div>
                </div>
              ) : (
                <div key={`${m.at}-${idx}`} className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-[#F4F4F5] border border-[#E4E4E7] text-[#111827] px-3.5 py-2.5 text-sm leading-snug whitespace-pre-line">
                    <div>{m.text}</div>
                    <div className="mt-1 text-[11px] text-[#71717A] font-mono-rule">
                      {formatClock(m.at, business.timezone)} &middot; Homeowner
                    </div>
                  </div>
                </div>
              ),
            )
          )}
        </div>

        {/* Quick test chips */}
        <div className="px-4 py-2.5 bg-[#FAF9F6] border-t border-[#E4E4E7]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="font-mono-rule text-xs text-[#71717A]">TEST REAL ENGINE RULES:</span>
            <button
              type="button"
              onClick={simulateFollowUp}
              disabled={lead.nextFollowUpAt === null}
              className="tap font-mono-rule text-xs text-[#1D4ED8] hover:underline disabled:text-[#A1A1AA] disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
            >
              {lead.nextFollowUpAt !== null
                ? `+ Simulate follow-up (${Math.round((lead.nextFollowUpAt - simNow) / HOUR)}h)`
                : "No follow-up scheduled"}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickReplies.length > 0 ? (
              quickReplies.map((chip) => {
                const value = chip.replace(" (out of area)", "");
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => sendCustomerReply(value)}
                    className="tap px-2.5 py-1 rounded-md text-xs bg-white border border-[#D4D4D8] text-[#111827] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {chip}
                  </button>
                );
              })
            ) : (
              <span className="text-xs text-[#71717A]">
                No SMS replies — owner handles by phone.
              </span>
            )}
          </div>
        </div>

        {/* Reply input */}
        <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-[#E4E4E7] flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a homeowner reply (e.g. 'AC broke today', '77002', 'I smell gas', 'STOP')..."
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] text-[#111827] placeholder-[#71717A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-[#111827] text-white text-sm font-medium hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
          >
            Send
          </button>
        </form>

        {/* Owner alerts & captured fields */}
        <div className="px-4 py-3 bg-[#F4F4F5] border-t border-[#E4E4E7] grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-mono-rule text-xs text-[#71717A] uppercase mb-1.5">
              Owner alerts sent
            </p>
            <div className="space-y-1.5 text-xs">
              {recentAlerts.map((a, idx) => (
                <div
                  key={`${a.at}-${idx}`}
                  className={`px-2.5 py-1.5 rounded-md border ${
                    ALERT_STYLES[a.kind] ?? ALERT_STYLES.new
                  }`}
                >
                  <span className="font-mono-rule uppercase font-semibold mr-1">[{a.kind}]</span>
                  {a.text}
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="font-mono-rule text-xs text-[#71717A] uppercase mb-1.5">
              Captured lead record
            </p>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              {(
                [
                  ["Need", lead.need ?? "—"],
                  ["Urgency", lead.when ?? "—"],
                  ["ZIP", lead.zip ?? "—"],
                  ["Slot", lead.slot?.label ?? "—"],
                  ["Address", lead.address ?? "—"],
                  ["Follow-ups", `${lead.followUpStep}/3`],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="flex justify-between gap-2 border-b border-[#E4E4E7]/70 pb-1"
                >
                  <dt className="text-[#71717A]">{label}</dt>
                  <dd
                    className="font-mono-rule text-[#111827] truncate max-w-[140px]"
                    title={val}
                  >
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
      {caption && <p className="mt-2.5 text-xs text-[#71717A]">{caption}</p>}
    </div>
  );
}
