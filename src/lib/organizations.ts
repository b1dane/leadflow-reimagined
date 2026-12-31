import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const createOrgSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(120, "Keep the business name under 120 characters."),
});

/**
 * Create a new organization (business) for the current user.
 */
export const createOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => createOrgSchema.parse(input))
  .handler(async ({ data, context }) => {
    // One database function creates the business and its owner together.
    const { data: org, error } = await context.supabase.rpc(
      "create_organization",
      { p_name: data.name },
    );

    if (error) throw new Error(error.message);
    return org;
  });

/**
 * List organizations the current user can access.
 */
export const listMyOrganizations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("organizations")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getOrganization = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: org, error } = await context.supabase
      .from("organizations")
      .select("*")
      .eq("id", data.id)
      .single();

    if (error) throw new Error(error.message);
    return org;
  });

export const updateOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        patch: z.object({
          name: z.string().trim().min(2).max(120).optional(),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: org, error } = await context.supabase
      .from("organizations")
      .update(data.patch)
      .eq("id", data.id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return org;
  });

/**
 * Save the business's engine settings to the account. Returns saved: false when
 * the database doesn't have the engine_settings column yet.
 */
export const saveOrganizationSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        settings: z.object({
          businessName: z.string().max(120, "Keep the business name under 120 characters."),
          phone: z.string().max(40, "Keep the phone number under 40 characters."),
          timezone: z.string().max(60),
          serviceZipsRaw: z.string().max(5000, "That is too many ZIP codes."),
          slotLabels: z
            .array(z.string().max(120, "Keep each visit window under 120 characters."))
            .max(50, "Keep it to 50 visit windows or fewer."),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("organizations")
      .update({ engine_settings: data.settings })
      .eq("id", data.id)
      .select("id");

    // PGRST204 (API) and 42703 (database) both mean the column doesn't exist yet.
    if (error && (error.code === "PGRST204" || error.code === "42703")) return { saved: false };
    if (error) throw new Error("Could not save your settings. Please try again.");
    if (!rows?.length) throw new Error("Only an owner or admin can change these settings.");
    return { saved: true };
  });
