import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus,
  LogOut,
  Copy,
  Loader2,
  Trash2,
  Mail,
  Phone,
  Check,
  ChevronDown,
  MessageSquare,
  Calendar,
  SlidersHorizontal,
  PhoneMissed,
  Send,
  Clock,
  MapPin,
} from "lucide-react";
import { listLeads, createLead, updateLead, deleteLead } from "@/lib/leads.functions";
import { useAuth } from "@/hooks/use-auth";
import { useOrg, OrgProvider } from "@/hooks/use-org";
import { Onboarding } from "@/components/Onboarding";
import { EngineSimulator } from "@/components/EngineSimulator";
import { supabase } from "@/integrations/supabase/client";
import type { Lead as EngineLead } from "@/lib/engine/engine";
import { friendlyError } from "@/lib/friendly-error";
import {
  addOpenTime,
  getSettings,
  practice,
  removeOpenTime,
  saveSettings,
} from "@/lib/automation.functions";
import {
  US_TIMEZONES,
  defaultOrgSettings,
  formatWindow,
  parseServiceZips,
  zonedToIso,
  settingsToBusiness,
  type OrgEngineSettings,
} from "@/lib/org-settings";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
  head: () => ({ meta: [{ title: "Dashboard — Lone Star Reply" }] }),
});

const STATUSES = [
  "new",
  "contacted",
  "qualified",
  "booked",
  "handoff",
  "won",
  "lost",
  "opted_out",
] as const;

const STATUS_STYLES: Record<string, string> = {
  new: "bg-white text-[#1D4ED8] border-[#BFDBFE]",
  contacted: "bg-[#F4F4F5] text-[#3F3F46] border-[#D4D4D8]",
  qualified: "bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]",
  booked: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
  handoff: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  won: "bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]",
  lost: "bg-[#F4F4F5] text-[#71717A] border-[#E4E4E7]",
  opted_out: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
};

const ALERT_STYLES: Record<string, string> = {
  urgent: "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]",
  booked: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
  handoff: "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]",
  new: "bg-white border-[#E4E4E7] text-[#27272A]",
  quiet: "bg-white border-[#E4E4E7] text-[#52525B]",
};

type Tab = "leads" | "visits" | "settings";

function isEngineLead(val: unknown): val is EngineLead {
  if (!val || typeof val !== "object") return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.stage === "string" &&
    Array.isArray(obj.messages) &&
    Array.isArray(obj.alerts)
  );
}

function DashboardPage() {
  return (
    <OrgProvider>
      <DashboardInner />
    </OrgProvider>
  );
}

function DashboardInner() {
  const { user } = useAuth();
  const { orgs, activeOrg, setActiveOrgId, loading: orgLoading, refetch } = useOrg();
  const queryClient = useQueryClient();

  const fetchLeads = useServerFn(listLeads);
  const create = useServerFn(createLead);
  const update = useServerFn(updateLead);
  const remove = useServerFn(deleteLead);

  const orgId = activeOrg?.id;

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["leads", orgId],
    queryFn: () => fetchLeads({ data: { org_id: orgId! } }),
    enabled: !!orgId,
    // Texts arrive on their own, so keep the screen current.
    refetchInterval: 10_000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["leads", orgId] });

  const createMut = useMutation({
    mutationFn: (d: Record<string, unknown>) =>
      create({ data: { ...d, org_id: orgId } as never }),
    onSuccess: invalidate,
  });
  const updateMut = useMutation({
    mutationFn: (v: { id: string; patch: Record<string, unknown> }) =>
      update({ data: { id: v.id, org_id: orgId!, patch: v.patch } as never }),
    onSuccess: invalidate,
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => remove({ data: { id, org_id: orgId! } }),
    onSuccess: invalidate,
  });

  const [tab, setTab] = useState<Tab>("leads");
  const [showForm, setShowForm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loadSettings = useServerFn(getSettings);
  const storeSettings = useServerFn(saveSettings);
  const addTime = useServerFn(addOpenTime);
  const removeTime = useServerFn(removeOpenTime);
  const runPractice = useServerFn(practice);
  const settingsQuery = useQuery({
    queryKey: ["org-settings", orgId],
    queryFn: () => loadSettings({ data: { org_id: orgId! } }),
    enabled: !!orgId,
  });
  const [settings, setSettings] = useState<OrgEngineSettings>(() => defaultOrgSettings(""));
  const [newTime, setNewTime] = useState({ date: "", start: "09:00", end: "11:00" });
  // Fill the form once per business, so a refresh never wipes what's being typed.
  const [loadedOrg, setLoadedOrg] = useState<string | null>(null);
  useEffect(() => {
    if (!settingsQuery.data || !orgId) return;
    const fresh = settingsQuery.data;
    if (loadedOrg !== orgId) {
      setSettings(fresh);
      setLoadedOrg(orgId);
    } else {
      setSettings((s) => ({ ...s, openTimes: fresh.openTimes, live: fresh.live, textNumber: fresh.textNumber }));
    }
  }, [settingsQuery.data, orgId, loadedOrg]);

  /** Runs an action and always shows the reason if it fails. */
  const attempt = async (run: () => Promise<unknown>): Promise<boolean> => {
    setProblem(null);
    setBusy(true);
    try {
      await run();
      return true;
    } catch (e) {
      setProblem(friendlyError(e, "That didn't save. Please try again."));
      return false;
    } finally {
      setBusy(false);
      void invalidate();
      void settingsQuery.refetch();
    }
  };

  const business = useMemo(() => settingsToBusiness(settings), [settings]);

  useEffect(() => {
    if (!selectedLeadId && leads.length > 0) {
      setSelectedLeadId((leads[0] as any).id);
    }
  }, [leads, selectedLeadId]);

  if (orgLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <Loader2 className="h-5 w-5 animate-spin text-[#71717A]" />
      </div>
    );
  }

  if (orgs.length === 0) {
    return <Onboarding onComplete={() => refetch()} />;
  }

  const captureUrl = orgId
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/capture/${orgId}`
    : "";

  const getConversation = (lead: any): EngineLead | null =>
    isEngineLead(lead.conversation) ? lead.conversation : null;

  const handleSimulateMissedCall = () =>
    attempt(async () => {
      const phone = `83255501${Math.floor(10 + Math.random() * 90)}`;
      const made = await runPractice({ data: { org_id: orgId!, kind: "missed_call", phone } });
      if (made.lead_id) setSelectedLeadId(made.lead_id);
    });

  const selectedLead = (leads as any[]).find((l) => l.id === selectedLeadId) ?? null;
  const selectedConvo = selectedLead ? getConversation(selectedLead) : null;

  const handleSendSimulatedReply = async (rawText: string) => {
    if (!selectedLead || !rawText.trim()) return;
    const sent = await attempt(() =>
      runPractice({ data: { org_id: orgId!, kind: "text", lead_id: selectedLead.id, body: rawText.trim() } }),
    );
    if (sent) setReplyDraft("");
  };

  const handleFollowUpTick = () =>
    selectedLead &&
    attempt(() => runPractice({ data: { org_id: orgId!, kind: "follow_up", lead_id: selectedLead.id } }));

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const { businessName, phone, ownerPhone, onCallPhone, businessHours, missedCallGreeting, afterHoursGreeting, timezone, serviceZipsRaw } = settings;
    const saved = await attempt(() =>
      storeSettings({ data: { org_id: orgId!, businessName, phone, ownerPhone, onCallPhone, businessHours, missedCallGreeting, afterHoursGreeting, timezone, serviceZipsRaw } }),
    );
    if (!saved) return;
    setSaveBanner("Settings saved.");
    setTimeout(() => setSaveBanner(null), 3000);
  };

  const handleAddTime = () =>
    attempt(() =>
      addTime({
        data: {
          org_id: orgId!,
          startsAt: zonedToIso(newTime.date, newTime.start, settings.timezone),
          endsAt: zonedToIso(newTime.date, newTime.end, settings.timezone),
        },
      }),
    );

  const bookedLeads = (leads as any[]).filter((l) => {
    const c = getConversation(l);
    return l.status === "booked" || c?.stage === "booked";
  });

  const handoffLeads = (leads as any[]).filter((l) => {
    const c = getConversation(l);
    return l.status === "handoff" || c?.stage === "handoff";
  });

  const stats = [
    { label: "Total leads", value: leads.length },
    {
      label: "New / Active",
      value: (leads as any[]).filter((l) =>
        ["new", "contacted", "qualified"].includes(l.status),
      ).length,
    },
    { label: "Booked visits", value: bookedLeads.length },
    { label: "Needs call", value: handoffLeads.length },
  ];

  const parsedZips = parseServiceZips(settings.serviceZipsRaw);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827]">
      {/* App Header */}
      <header className="sticky top-0 z-40 border-b border-[#E4E4E7] bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-[#111827]">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#111827] font-mono-rule text-xs font-bold text-white">
              LS
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Lone Star Reply</span>
          </Link>

          <div className="flex items-center gap-2.5">
            {orgs.length > 1 ? (
              <div className="relative">
                <select
                  value={activeOrg?.id}
                  onChange={(e) => setActiveOrgId(e.target.value)}
                  className="appearance-none rounded-lg border border-[#D4D4D8] bg-white py-1.5 pl-3 pr-8 text-sm text-[#111827]"
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              </div>
            ) : (
              <span className="hidden max-w-[180px] truncate rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#3F3F46] sm:inline-block">
                {activeOrg?.name}
              </span>
            )}
            <span className="hidden text-xs text-[#71717A] md:inline-block">{user?.email}</span>
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
              }}
              className="tap inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F4F4F5] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Top bar + Actions */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-rule text-xs uppercase tracking-[0.14em] text-[#1D4ED8]">
              Workspace
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#111827]">
              {activeOrg?.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSimulateMissedCall}
              disabled={busy || settings.live}
              className="btn-secondary py-2"
            >
              <PhoneMissed className="h-4 w-4 text-[#1D4ED8]" />
              Simulate missed call
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("leads");
                setShowForm((s) => !s);
              }}
              className="btn-primary py-2"
            >
              <Plus className="h-4 w-4" /> Add lead
            </button>
          </div>
        </div>

        <p role="status" className="mt-4 text-sm text-[#52525B]">
          {settings.live
            ? `Real texting is on for ${settings.textNumber}.`
            : "Practice mode: everything runs, but no real texts are sent."}
        </p>
        {(problem || settingsQuery.error || createMut.error || updateMut.error || deleteMut.error) && (
          <p role="alert" className="mt-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-sm text-[#991B1B]">
            {problem ??
              friendlyError(
                settingsQuery.error ?? createMut.error ?? updateMut.error ?? deleteMut.error,
                "Something went wrong. Please try again.",
              )}
          </p>
        )}

        {/* KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-[#E4E4E7] bg-white px-4 py-3.5"
            >
              <div className="font-mono-rule text-xs uppercase text-[#71717A]">{s.label}</div>
              <div className="mt-1 text-2xl font-semibold text-[#111827]">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Shareable Capture Link */}
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="font-mono-rule text-[11px] uppercase text-[#71717A]">
              Public capture form (includes SMS opt-in checkbox)
            </div>
            <div className="mt-0.5 break-all font-mono-rule text-xs text-[#111827] sm:text-sm">
              {captureUrl}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={captureUrl}
              target="_blank"
              rel="noreferrer"
              className="tap inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F4F4F5]"
            >
              Open form
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(captureUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="tap inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F4F4F5] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#059669]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="mt-6 flex gap-1.5 overflow-x-auto border-b border-[#E4E4E7] pb-2">
          {(
            [
              ["leads", "Leads & Conversations", MessageSquare, leads.length],
              ["visits", "Booked Visits", Calendar, bookedLeads.length],
              ["settings", "Service Area & Open Times", SlidersHorizontal, null],
            ] as const
          ).map(([key, label, Icon, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                tab === key
                  ? "bg-[#111827] text-white"
                  : "text-[#52525B] hover:bg-white hover:text-[#111827]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {count !== null && (
                <span
                  className={`font-mono-rule rounded px-1.5 py-0.5 text-xs ${
                    tab === key ? "bg-white/20 text-white" : "bg-[#F4F4F5] text-[#52525B]"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Manual Add Lead Form */}
        {showForm && tab === "leads" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const created: any = await createMut.mutateAsync({
                name: fd.get("name") as string,
                email: (fd.get("email") as string) || "",
                phone: (fd.get("phone") as string) || "",
                service: (fd.get("service") as string) || "",
                notes: (fd.get("notes") as string) || "",
                status: "new",
              });
              if (created?.id) setSelectedLeadId(created.id);
              setShowForm(false);
            }}
            className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-5 md:grid-cols-2"
          >
            <input
              required
              name="name"
              placeholder="Customer name *"
              className="rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <input
              name="phone"
              placeholder="Phone"
              className="rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <input
              name="email"
              type="email"
              placeholder="Email"
              className="rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <input
              name="service"
              placeholder="Service needed (e.g. AC repair)"
              className="rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <textarea
              name="notes"
              placeholder="Notes"
              className="min-h-[76px] rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none md:col-span-2"
            />
            <div className="flex justify-end gap-2 md:col-span-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn-secondary py-2"
              >
                Cancel
              </button>
              <button type="submit" disabled={createMut.isPending} className="btn-primary py-2">
                {createMut.isPending ? "Saving..." : "Save lead"}
              </button>
            </div>
          </form>
        )}

        {/* TAB 1: LEADS & CONVERSATIONS */}
        {tab === "leads" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Left: Lead List */}
            <div className="min-w-0 lg:col-span-5">
              {isLoading ? (
                <div className="flex items-center justify-center rounded-2xl border border-[#E4E4E7] bg-white py-20">
                  <Loader2 className="h-5 w-5 animate-spin text-[#71717A]" />
                </div>
              ) : leads.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white px-6 py-14 text-center">
                  <p className="text-lg font-semibold text-[#111827]">No leads yet</p>
                  <p className="mt-1.5 text-sm text-[#52525B]">
                    Share your capture link, add a lead manually, or click{" "}
                    <strong>Simulate missed call</strong> above to test the rules engine.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {(leads as any[]).map((lead) => {
                    const convo = getConversation(lead);
                    const isSelected = selectedLeadId === lead.id;
                    return (
                      <li
                        key={lead.id}
                        onClick={() => setSelectedLeadId(lead.id)}
                        className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                          isSelected
                            ? "border-[#1D4ED8] bg-white ring-1 ring-[#1D4ED8]/20"
                            : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-[#111827]">
                              {lead.name || lead.full_name || "Unnamed lead"}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[#52525B]">
                              {lead.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  {lead.phone}
                                </span>
                              )}
                              {lead.email && (
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail className="h-3 w-3" />
                                  {lead.email}
                                </span>
                              )}
                            </div>
                            {(convo?.need || lead.service) && (
                              <p className="mt-1.5 truncate text-xs text-[#71717A]">
                                {convo?.need || lead.service}
                                {convo?.slot ? ` · ${convo.slot.label}` : ""}
                              </p>
                            )}
                          </div>

                          <div
                            className="flex shrink-0 items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={lead.status || "new"}
                              onChange={(e) =>
                                updateMut.mutate({
                                  id: lead.id,
                                  patch: { status: e.target.value },
                                })
                              }
                              className={`tap font-mono-rule rounded-md border px-2 py-1 text-xs ${
                                STATUS_STYLES[lead.status] ?? STATUS_STYLES.new
                              }`}
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s} className="bg-white text-[#111827]">
                                  {s}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Delete this lead?")) {
                                  deleteMut.mutate(lead.id);
                                  if (selectedLeadId === lead.id) setSelectedLeadId(null);
                                }
                              }}
                              className="tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                              aria-label="Delete lead"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right: Selected Lead Conversation & Alerts Panel */}
            <div className="min-w-0 lg:col-span-7">
              {!selectedLead ? (
                <div className="rounded-2xl border border-[#E4E4E7] bg-white p-10 text-center text-sm text-[#71717A]">
                  Select a lead on the left to inspect or test its SMS conversation.
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#F4F4F5] px-5 py-3.5">
                    <div>
                      <h2 className="text-base font-semibold text-[#111827]">
                        {selectedLead.name || selectedLead.full_name}
                      </h2>
                      <p className="text-xs text-[#52525B]">
                        {selectedLead.phone || "No phone"} &middot;{" "}
                        {selectedLead.email || "No email"}
                      </p>
                    </div>
                    {selectedConvo ? (
                      <span className="font-mono-rule rounded border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs text-[#111827]">
                        STAGE: {selectedConvo.stage.toUpperCase()}
                      </span>
                    ) : null}
                  </div>

                  {!selectedConvo ? (
                    <div className="p-8 text-center">
                      <p className="text-sm font-medium text-[#111827]">
                        No text conversation with this lead.
                      </p>
                      <p className="mx-auto mt-1.5 max-w-sm text-xs text-[#52525B]">
                        Conversations start when a customer calls, texts or agrees to texts on your form.
                      </p>
                      {selectedLead.notes && (
                        <div className="mx-auto mt-5 max-w-md rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] p-3 text-left text-xs text-[#52525B]">
                          <p className="font-mono-rule text-[11px] uppercase text-[#71717A]">
                            Lead notes
                          </p>
                          <p className="mt-1">{selectedLead.notes}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Messages */}
                      <div className="max-h-[320px] min-h-[200px] space-y-3 overflow-y-auto p-5">
                        {selectedConvo.messages.length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#71717A]">
                            No SMS sent (lead has not opted into SMS).
                          </p>
                        ) : (
                          selectedConvo.messages.map((m, idx) =>
                            m.from === "business" ? (
                              <div key={`${m.at}-${idx}`} className="flex justify-end">
                                <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-sm bg-[#1D4ED8] px-3.5 py-2.5 text-sm text-white">
                                  {m.text}
                                </div>
                              </div>
                            ) : (
                              <div key={`${m.at}-${idx}`} className="flex justify-start">
                                <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-bl-sm border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-sm text-[#111827]">
                                  {m.text}
                                </div>
                              </div>
                            ),
                          )
                        )}
                      </div>

                      {/* Practice reply bar */}
                      {!settings.live && (
                      <div className="border-t border-[#E4E4E7] bg-[#FAF9F6] px-4 py-2.5">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono-rule text-[#71717A]">
                            PRACTICE: REPLY AS THE CUSTOMER
                          </span>
                          <button
                            type="button"
                            onClick={handleFollowUpTick}
                            disabled={busy || selectedConvo.nextFollowUpAt === null}
                            className="tap font-mono-rule inline-flex items-center gap-1 text-[#1D4ED8] hover:underline disabled:text-[#A1A1AA] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Clock className="h-3 w-3" />
                            {selectedConvo.nextFollowUpAt !== null
                              ? "Skip to next follow-up"
                              : "No follow-up pending"}
                          </button>
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSendSimulatedReply(replyDraft);
                          }}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Type incoming customer SMS (e.g. 'AC broke today', '77002', '1', 'I smell gas', 'STOP')..."
                            className="min-w-0 flex-1 rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                          />
                          <button type="submit" disabled={busy} className="btn-primary py-2">
                            <Send className="h-3.5 w-3.5" />
                            Send
                          </button>
                        </form>
                      </div>
                      )}

                      {/* Alerts + Captured Summary */}
                      <div className="grid gap-4 border-t border-[#E4E4E7] bg-[#F4F4F5] p-4 sm:grid-cols-2">
                        <div>
                          <p className="font-mono-rule mb-1.5 text-xs uppercase text-[#71717A]">
                            Owner alerts
                          </p>
                          <div className="space-y-1.5 text-xs">
                            {[...selectedConvo.alerts].reverse().map((a, i) => (
                              <div
                                key={`${a.at}-${i}`}
                                className={`rounded-md border px-2.5 py-1.5 ${
                                  ALERT_STYLES[a.kind] ?? ALERT_STYLES.new
                                }`}
                              >
                                <span className="font-mono-rule mr-1 font-semibold uppercase">
                                  [{a.kind}]
                                </span>
                                {a.text}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="font-mono-rule mb-1.5 text-xs uppercase text-[#71717A]">
                            Captured job details
                          </p>
                          <dl className="space-y-1 text-xs">
                            {[
                              ["Need", selectedConvo.need ?? "—"],
                              ["Urgency", selectedConvo.when ?? "—"],
                              ["ZIP", selectedConvo.zip ?? "—"],
                              ["Visit slot", selectedConvo.slot?.label ?? "—"],
                              ["Address", selectedConvo.address ?? "—"],
                              ["Follow-ups", `${selectedConvo.followUpStep}/3`],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className="flex justify-between gap-2 border-b border-[#E4E4E7] pb-1"
                              >
                                <dt className="text-[#71717A]">{k}</dt>
                                <dd className="font-mono-rule truncate text-[#111827]">{v}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: BOOKED VISITS */}
        {tab === "visits" && (
          <div className="mt-6">
            {bookedLeads.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white px-6 py-16 text-center">
                <p className="text-lg font-semibold text-[#111827]">No booked visits yet</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52525B]">
                  When a homeowner picks an open time slot and gives their street address in SMS,
                  the confirmed visit appears here.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {bookedLeads.map((lead: any) => {
                  const convo = getConversation(lead);
                  return (
                    <div
                      key={lead.id}
                      className="rounded-2xl border border-[#A7F3D0] bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="font-mono-rule inline-block rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-xs font-medium text-[#065F46]">
                            {convo?.slot?.label ?? "Confirmed visit"}
                          </span>
                          <h3 className="mt-2 text-base font-semibold text-[#111827]">
                            {lead.name || lead.full_name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLeadId(lead.id);
                            setTab("leads");
                          }}
                          className="tap font-mono-rule text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          Open thread &rarr;
                        </button>
                      </div>
                      <p className="mt-2 text-sm text-[#27272A]">
                        {convo?.need || lead.service || "Service visit"}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-4 border-t border-[#E4E4E7] pt-3 text-xs text-[#52525B]">
                        {convo?.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#71717A]" />
                            {convo.address}
                            {convo.zip ? `, ${convo.zip}` : ""}
                          </span>
                        )}
                        {lead.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-[#71717A]" />
                            {lead.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SERVICE AREA & OPEN TIMES SETTINGS */}
        {tab === "settings" && (
          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleSaveSettings}
              className="min-w-0 space-y-5 rounded-2xl border border-[#E4E4E7] bg-white p-6 lg:col-span-5"
            >
              <div>
                <h2 className="text-lg font-semibold text-[#111827]">
                  Service area &amp; open visit windows
                </h2>
                <p className="mt-1 text-xs text-[#52525B]">
                  These exact values drive Lone Star Reply&apos;s ZIP area check, quiet hours (8 a.m.–8
                  p.m.), and open booking slots.
                </p>
              </div>

              <div>
                <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                  BUSINESS DISPLAY NAME
                </label>
                <input
                  value={settings.businessName}
                  onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                  className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                    CALLBACK PHONE
                  </label>
                  <input
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    placeholder="(713) 555-0140"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                    TIME ZONE (QUIET HOURS)
                  </label>
                  <select
                    value={settings.timezone}
                    onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                    className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  >
                    {US_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="owner-phone" className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                  YOUR OWN PHONE (CALLS RING HERE FIRST)
                </label>
                <input
                  id="owner-phone"
                  type="tel"
                  value={settings.ownerPhone}
                  onChange={(e) => setSettings({ ...settings, ownerPhone: e.target.value })}
                  className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#71717A]">
                  Bookings, emergencies and &quot;please call me&quot; alerts are texted here too.
                </p>
              </div>

              <div>
                <label htmlFor="on-call-phone" className="font-mono-rule mb-1 block text-xs text-[#52525B]">AFTER-HOURS ON-CALL PHONE (OPTIONAL)</label>
                <input id="on-call-phone" type="tel" value={settings.onCallPhone}
                  onChange={e => setSettings({ ...settings, onCallPhone: e.target.value })}
                  className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none" />
                <p className="mt-1 text-xs text-[#71717A]">If blank, closed-hours calls go directly to the answering menu. The owner still gets lead alerts when live messaging is enabled.</p>
              </div>
              <fieldset className="space-y-2">
                <legend className="font-semibold text-sm">Business hours</legend>
                <p className="text-xs text-[#52525B]">Set hours in your selected time zone. Overnight shifts must be split into two days. Scheduled follow-ups still run only 8 a.m.–8 p.m.</p>
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => {
                  const value = settings.businessHours[i];
                  const update = (patch: Partial<typeof value>) => setSettings({ ...settings, businessHours: settings.businessHours.map((d, j) => j === i ? { ...d, ...patch } : d) });
                  return <div key={day} className="rounded-lg border border-[#E4E4E7] p-2">
                    <div className="flex items-center justify-between gap-2"><label htmlFor={`hours-${i}`} className="text-sm font-medium">{day}</label><select id={`hours-${i}`} className="rounded border bg-white p-2 text-sm" value={value.mode} onChange={e => update({mode: e.target.value as typeof value.mode})}><option value="all_day">Open 24h</option><option value="hours">Set hours</option><option value="closed">Closed</option></select></div>
                    {value.mode === "hours" && <div className="mt-2 grid grid-cols-2 gap-2"><label className="min-w-0 text-xs">Opens<input aria-label={`${day} opens`} type="time" className="block w-full rounded border p-2" value={value.start} onChange={e => update({start:e.target.value})}/></label><label className="min-w-0 text-xs">Closes<input aria-label={`${day} closes`} type="time" className="block w-full rounded border p-2" value={value.end} onChange={e => update({end:e.target.value})}/></label></div>}
                  </div>;
                })}
              </fieldset>
              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">Missed-call text greetings</legend>
                <p className="text-xs text-[#71717A]">The normal flow always includes business identification, the intake question, and STOP opt-out wording. Only edit the greeting.</p>
                <label className="block text-xs font-medium">During open hours<textarea className="mt-1 block w-full rounded border p-2 text-sm" maxLength={160} rows={2} value={settings.missedCallGreeting} placeholder="Sorry we missed your call." onChange={e => setSettings({...settings,missedCallGreeting:e.target.value})}/></label>
                <label className="block text-xs font-medium">After hours<textarea className="mt-1 block w-full rounded border p-2 text-sm" maxLength={160} rows={2} value={settings.afterHoursGreeting} placeholder="Sorry we missed your call." onChange={e => setSettings({...settings,afterHoursGreeting:e.target.value})}/></label>
                <div className="rounded-lg bg-[#F4F4F5] p-3 text-sm text-[#52525B]"><strong>After-hours example:</strong> Hi, this is {settings.businessName || "Your Business"}. {settings.afterHoursGreeting || "Sorry we missed your call."} What do you need help with? Reply STOP to opt out.</div>
              </fieldset>

              <div>
                <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                  SERVICE ZIP CODES (LEAVE BLANK TO ACCEPT ALL)
                </label>
                <input
                  value={settings.serviceZipsRaw}
                  onChange={(e) => setSettings({ ...settings, serviceZipsRaw: e.target.value })}
                  placeholder="77002, 77007, 77034"
                  className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3 py-2 font-mono-rule text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#71717A]">
                  {parsedZips.length > 0
                    ? `Active ZIP filter (${parsedZips.length}): ${parsedZips.join(", ")}`
                    : "Accepting all 5-digit US ZIP codes."}
                </p>
              </div>

              <div>
                <p className="font-mono-rule mb-1.5 text-xs text-[#52525B]">
                  OPEN VISIT TIMES ({settings.openTimes.length})
                </p>
                <ul className="space-y-2">
                  {settings.openTimes.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-sm text-[#111827]">
                      {formatWindow(t.startsAt, t.endsAt, settings.timezone)}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => attempt(() => removeTime({ data: { org_id: orgId!, id: t.id } }))}
                        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] text-[#71717A] hover:text-[#DC2626]"
                        aria-label={`Remove ${formatWindow(t.startsAt, t.endsAt, settings.timezone)}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {([["date", "Date", "date"], ["start", "From", "time"], ["end", "To", "time"]] as const).map(
                    ([key, label, type]) => (
                      <label key={key} className={`text-xs text-[#52525B] ${key === "date" ? "col-span-2" : ""}`}>
                        {label}
                        <input
                          type={type}
                          value={newTime[key]}
                          onChange={(e) => setNewTime({ ...newTime, [key]: e.target.value })}
                          className="mt-1 min-h-11 w-full rounded-lg border border-[#D4D4D8] bg-white px-3 text-base text-[#111827]"
                        />
                      </label>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || !newTime.date}
                  onClick={handleAddTime}
                  className="btn-secondary mt-2 w-full"
                >
                  Add this time
                </button>
              </div>

              {saveBanner && (
                <p className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
                  {saveBanner}
                </p>
              )}

              <button type="submit" disabled={busy || !settingsQuery.data} className="btn-primary w-full">
                Save settings
              </button>
            </form>

            <div className="min-w-0 lg:col-span-7">
              <div className="mb-3">
                <p className="font-mono-rule text-xs uppercase text-[#1D4ED8]">
                  Live preview with your settings
                </p>
                <p className="text-sm text-[#52525B]">
                  Test your exact business name, ZIP filter, and open windows right here.
                </p>
              </div>
              <EngineSimulator
                business={business}
                caption="A preview using the settings on this page. Nothing is saved or sent."
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
