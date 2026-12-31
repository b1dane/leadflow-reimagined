import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const leadInputSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  service: z.string().trim().max(120).optional().or(z.literal("")),
  status: z.string().default("new"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  full_name: z.string().trim().max(120).optional().or(z.literal("")),
});

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ org_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("leads")
      .select("*")
      .eq("org_id", data.org_id)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const createLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => leadInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const payload: Record<string, unknown> = {
      org_id: data.org_id,
      name: data.name,
      full_name: data.full_name || data.name,
      email: data.email || null,
      phone: data.phone || null,
      service: data.service || null,
      status: data.status || "new",
      notes: data.notes || null,
      user_id: context.userId,
    };

    const { error, data: row } = await context.supabase
      .from("leads")
      .insert(payload as never)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return row;
  });

export const updateLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        org_id: z.string().uuid(),
        patch: leadInputSchema.partial().omit({ org_id: true }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error, data: row } = await context.supabase
      .from("leads")
      // Once the owner marks a job won or lost, stop the automatic follow-ups.
      .update({
        ...data.patch,
        ...(data.patch.status === "won" || data.patch.status === "lost" ? { next_follow_up_at: null } : {}),
      } as never)
      .eq("id", data.id)
      .eq("org_id", data.org_id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return row;
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), org_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("leads")
      .delete()
      .eq("id", data.id)
      .eq("org_id", data.org_id);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

// The public sees this sentence; the technical reason stays in the server log.
const CAPTURE_FAILED = "Could not send your request. Please try again or call the business.";

const captureSchema = z
  .object({
    org_id: z.string().uuid("This form link isn't working. Please contact the business directly."),
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(255).optional().or(z.literal("")),
    phone: z.string().trim().max(40).optional().or(z.literal("")),
    service: z.string().trim().max(120).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    sms_consent: z.boolean().default(false),
  })
  .refine((v) => !!(v.phone || v.email), { message: "Add a phone number or an email." });

export const captureLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => captureSchema.parse(input))
  .handler(async ({ data }) => {
    if (data.phone) {
      // Same automation as a missed call: texts them only if they agreed to it.
      const { toE164, webLead } = await import("@/lib/automation/core");
      const { serverDeps } = await import("@/lib/automation/server");
      if (!toE164(data.phone)) throw new Error("Enter a 10-digit US phone number.");
      try {
        await webLead(serverDeps(), data.org_id, {
          phone: data.phone, name: data.name, email: data.email, service: data.service, notes: data.notes, consent: data.sms_consent,
        });
      } catch (e) {
        console.error("[captureLead]", e);
        throw new Error(CAPTURE_FAILED);
      }
      return { ok: true };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.from("leads").insert({
      org_id: data.org_id,
      name: data.name,
      full_name: data.name,
      email: data.email || null,
      phone: data.phone || null,
      service: data.service || null,
      notes: data.notes || null,
      status: "new",
      source: "web_form",
      sms_consent: !!data.phone && data.sms_consent,
      sms_consent_at: data.phone && data.sms_consent ? new Date().toISOString() : null,
    } as never);

    if (error) {
      console.error("[captureLead]", error.code, error.message);
      throw new Error(CAPTURE_FAILED);
    }
    return { ok: true };
  });

const intakeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  service: z.string().trim().max(120).optional().or(z.literal("")),
});

export const submitIntake = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => intakeSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.from("leads").insert({
      name: data.name,
      full_name: data.name,
      email: data.email || null,
      phone: data.phone || null,
      service: data.service || null,
      notes: data.service ? `Service interested in: ${data.service}` : null,
      status: "new",
    } as never);

    if (error) throw new Error(error.message);
    return { ok: true };
  });
