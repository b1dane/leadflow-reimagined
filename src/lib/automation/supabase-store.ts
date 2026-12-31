import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeBusinessHours, type Lead } from "../engine/engine.ts";
import { formatWindow, leadStatusFromStage } from "../org-settings.ts";
import type { LeadRow, Org, Store } from "./core.ts";

type Row = Record<string, any>;
function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
const toRow = (r: Row): LeadRow => ({ id: r.id, orgId: r.org_id, version: r.version ?? 0, convo: r.conversation as Lead });
const COLS = "id, org_id, version, conversation";
const due = (l: Lead) => (l.nextFollowUpAt ? new Date(l.nextFollowUpAt).toISOString() : null);

/** Uses the server's private key, so it must never be imported by a page. */
export function supabaseStore(db: SupabaseClient<any>): Store {
  const org = async (s: Row | null): Promise<Org | null> => {
    if (!s) return null;
    const times = ok(await db.from("open_times").select("id, starts_at, ends_at").eq("org_id", s.org_id)
      .is("lead_id", null).gt("starts_at", new Date(Date.now() + 3_600_000).toISOString()).order("starts_at").limit(12)) as Row[];
    return {
      id: s.org_id, textNumber: s.text_number, ownerPhone: s.owner_phone, onCallPhone: s.on_call_phone ?? null, live: s.live_texting === true,
      business: {
        name: s.display_name, phone: s.callback_phone, timezone: s.timezone, hours: normalizeBusinessHours(s.business_hours), missedCallGreeting: s.missed_call_greeting ?? "", afterHoursGreeting: s.after_hours_greeting ?? "", serviceZips: s.service_zips ?? [],
        slots: times.map((t) => ({ id: t.id, label: formatWindow(t.starts_at, t.ends_at, s.timezone), startsAt: Date.parse(t.starts_at) })),
      },
    };
  };
  return {
    org: async (id) => org(ok(await db.from("org_settings").select("*").eq("org_id", id).maybeSingle())),
    orgByNumber: async (n) => org(ok(await db.from("org_settings").select("*").eq("text_number", n).maybeSingle())),
    async claimEvent(id) {
      const { error } = await db.from("webhook_events").insert({ id });
      if (error?.code === "23505") return false;
      if (error) throw new Error(error.message);
      return true;
    },
    async releaseEvent(id) { ok(await db.from("webhook_events").delete().eq("id", id)); },
    async lead(id) {
      const r = ok(await db.from("leads").select(COLS).eq("id", id).not("conversation", "is", null).maybeSingle());
      return r ? toRow(r) : null;
    },
    async latestLead(orgId, phone) {
      const r = ok(await db.from("leads").select(COLS).eq("org_id", orgId).eq("phone", phone)
        .not("conversation", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle());
      return r ? toRow(r) : null;
    },
    async stoppedLead(orgId, phone) {
      const r = ok(await db.from("leads").select(COLS).eq("org_id", orgId).eq("phone", phone)
        .eq("conversation->>stage", "opted_out").order("created_at", { ascending: false }).limit(1).maybeSingle());
      return r ? toRow(r) : null;
    },
    async createLead(orgId, convo, x) {
      const name = x.name || convo.phone;
      return toRow(ok(await db.from("leads").insert({
        org_id: orgId, name, full_name: name, phone: convo.phone, email: x.email || null, service: x.service || null,
        notes: x.notes || null, source: convo.source, sms_consent: x.consent,
        sms_consent_at: x.consent ? new Date().toISOString() : null, status: leadStatusFromStage(convo.stage),
        conversation: convo, next_follow_up_at: due(convo),
      }).select(COLS).single())!);
    },
    async saveLead(row, convo) {
      const patch: Row = { conversation: convo, next_follow_up_at: due(convo), version: row.version + 1 };
      if (convo.stage !== row.convo.stage) {
        patch.status = leadStatusFromStage(convo.stage);
        patch.opted_out_at = convo.stage === "opted_out" ? new Date().toISOString() : null;
      }
      if (convo.need && convo.need !== row.convo.need) patch.service = convo.need.slice(0, 120);
      const saved = ok(await db.from("leads").update(patch).eq("id", row.id).eq("version", row.version).select("id")) as Row[];
      return saved.length === 1;
    },
    async claimSlot(orgId, slotId, leadId) {
      const got = ok(await db.from("open_times").update({ lead_id: leadId }).eq("id", slotId).eq("org_id", orgId)
        .is("lead_id", null).gt("starts_at", new Date().toISOString()).select("id")) as Row[];
      return got.length === 1;
    },
    async releaseSlot(slotId, leadId) { ok(await db.from("open_times").update({ lead_id: null }).eq("id", slotId).eq("lead_id", leadId)); },
    async dueLeads(now, limit) {
      return (ok(await db.from("leads").select(COLS).lte("next_follow_up_at", new Date(now).toISOString())
        .not("conversation", "is", null).order("next_follow_up_at").limit(limit)) as Row[]).map(toRow);
    },
    async webLeadsSince(orgId, since) {
      const { count, error } = await db.from("leads").select("id", { count: "exact", head: true })
        .eq("org_id", orgId).eq("source", "web_form").gte("created_at", new Date(since).toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async log(e) {
      ok(await db.from("message_log").insert({
        org_id: e.orgId, lead_id: e.leadId, direction: e.direction, audience: e.audience, body: e.body,
        status: e.status, provider_id: e.providerId ?? null, error: e.error ?? null,
      }));
    },
  };
}
