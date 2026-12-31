import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { toE164 } from "@/lib/automation/core";
import { US_TIMEZONES, parseServiceZips, type OrgEngineSettings } from "@/lib/org-settings";
import { isWeeklyHours, normalizeBusinessHours } from "@/lib/engine/engine";

const orgInput = z.object({ org_id: z.string().uuid() });
const zones = US_TIMEZONES.map((t) => t.value) as string[];
const weeklySchema = z.array(z.object({ mode: z.enum(["closed", "all_day", "hours"]), start: z.string(), end: z.string() })).length(7)
  .refine(isWeeklyHours, "Business hours must end after they start. Split overnight hours across days.");

export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => orgInput.parse(v))
  .handler(async ({ data, context }): Promise<OrgEngineSettings> => {
    const db = context.supabase as any;
    const [s, t] = await Promise.all([
      db.from("org_settings").select("*").eq("org_id", data.org_id).single(),
      db.from("open_times").select("id, starts_at, ends_at").eq("org_id", data.org_id).is("lead_id", null)
        .gt("starts_at", new Date().toISOString()).order("starts_at"),
    ]);
    const error = s.error ?? t.error;
    if (error) throw new Error(error.message);
    return {
      businessName: s.data.display_name, phone: s.data.callback_phone, ownerPhone: s.data.owner_phone ?? "",
      onCallPhone: s.data.on_call_phone ?? "", businessHours: normalizeBusinessHours(s.data.business_hours), missedCallGreeting: s.data.missed_call_greeting ?? "", afterHoursGreeting: s.data.after_hours_greeting ?? "",
      timezone: s.data.timezone, serviceZipsRaw: (s.data.service_zips ?? []).join(", "),
      textNumber: s.data.text_number, live: s.data.live_texting === true,
      openTimes: t.data.map((x: any) => ({ id: x.id, startsAt: x.starts_at, endsAt: x.ends_at })),
    };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    orgInput.extend({
      businessName: z.string().trim().min(2).max(120),
      phone: z.string().trim().max(40),
      ownerPhone: z.string().trim().max(40),
      onCallPhone: z.string().trim().max(40),
      businessHours: weeklySchema,
      missedCallGreeting: z.string().trim().max(160),
      afterHoursGreeting: z.string().trim().max(160),
      timezone: z.string().refine((x) => zones.includes(x), "Choose a time zone"),
      serviceZipsRaw: z.string().max(4000),
    }).parse(v),
  )
  .handler(async ({ data, context }) => {
    const owner = data.ownerPhone ? toE164(data.ownerPhone) : null;
    if (data.ownerPhone && !owner) throw new Error("Enter a 10-digit US number for your own phone.");
    const onCall = data.onCallPhone ? toE164(data.onCallPhone) : null;
    if (data.onCallPhone && !onCall) throw new Error("Enter a 10-digit US number for your on-call phone.");
    const { data: saved, error } = await (context.supabase as any).from("org_settings").update({
      display_name: data.businessName, callback_phone: data.phone, owner_phone: owner, on_call_phone: onCall, timezone: data.timezone,
      business_hours: data.businessHours, missed_call_greeting: data.missedCallGreeting, after_hours_greeting: data.afterHoursGreeting,
      service_zips: parseServiceZips(data.serviceZipsRaw), updated_at: new Date().toISOString(),
    }).eq("org_id", data.org_id).select("org_id");
    if (error) throw new Error(error.message);
    if (!saved?.length) throw new Error("Only the owner or an admin can change settings.");
    return { ok: true };
  });

export const addOpenTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => orgInput.extend({ startsAt: z.string().datetime(), endsAt: z.string().datetime() }).parse(v))
  .handler(async ({ data, context }) => {
    if (Date.parse(data.startsAt) <= Date.now()) throw new Error("Pick a time in the future.");
    if (Date.parse(data.endsAt) <= Date.parse(data.startsAt)) throw new Error("The end has to be after the start.");
    const { error } = await (context.supabase as any).from("open_times").insert({ org_id: data.org_id, starts_at: data.startsAt, ends_at: data.endsAt });
    if (error) throw new Error(error.code === "23505" ? "You already have a visit time then." : error.message);
    return { ok: true };
  });

export const removeOpenTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => orgInput.extend({ id: z.string().uuid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: gone, error } = await (context.supabase as any).from("open_times").delete().eq("id", data.id).eq("org_id", data.org_id).select("id");
    if (error) throw new Error(error.message);
    if (!gone?.length) throw new Error("A customer just took that time, so it can't be removed.");
    return { ok: true };
  });

/** Practice mode. Same path as real calls and texts, but nothing leaves the building. */
export const practice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z.discriminatedUnion("kind", [
      orgInput.extend({ kind: z.literal("missed_call"), phone: z.string().max(40) }),
      orgInput.extend({ kind: z.literal("text"), lead_id: z.string().uuid(), body: z.string().trim().min(1).max(1000) }),
      orgInput.extend({ kind: z.literal("follow_up"), lead_id: z.string().uuid() }),
    ]).parse(v),
  )
  .handler(async ({ data, context }) => {
    // Read with the person's own access first, so nobody can touch another business.
    const { data: mine, error } = await (context.supabase as any).from("org_settings").select("org_id").eq("org_id", data.org_id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!mine) throw new Error("Business not found.");
    const { serverDeps } = await import("@/lib/automation/server");
    const { customerText, missedCall, skipToFollowUp } = await import("@/lib/automation/core");
    const d = serverDeps({ practice: true });
    const org = await d.store.org(data.org_id);
    if (!org) throw new Error("Business not found.");
    if (org.live) throw new Error("Real texting is on, so practice mode is off.");
    if (data.kind === "missed_call") {
      const phone = toE164(data.phone);
      if (!phone) throw new Error("Enter a 10-digit US phone number.");
      const made = await missedCall(d, org, phone);
      return { lead_id: made === "opted_out" ? null : made.id };
    }
    const lead = await d.store.lead(data.lead_id);
    if (!lead || lead.orgId !== data.org_id) throw new Error("Lead not found.");
    const row = data.kind === "text" ? await customerText(d, org, lead.convo.phone, data.body) : await skipToFollowUp(d, org, lead);
    return { lead_id: row.id };
  });
