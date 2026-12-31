/** Server only. Puts the real database and Twilio behind the automation. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Deps } from "./core.ts";
import { supabaseStore } from "./supabase-store.ts";
import { twilioSender } from "./twilio.ts";

export function serverDeps(options: { practice?: boolean } = {}): Deps {
  const sid = process.env.TWILIO_ACCOUNT_SID ?? "", token = process.env.TWILIO_AUTH_TOKEN ?? "";
  return {
    store: supabaseStore(supabaseAdmin),
    sender: twilioSender(sid, token),
    smsLive: !options.practice && process.env.SMS_LIVE === "true" && !!sid && !!token,
  };
}
export const automationEnv = () => ({
  PUBLIC_URL: process.env.PUBLIC_URL,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  CRON_SECRET: process.env.CRON_SECRET,
});
