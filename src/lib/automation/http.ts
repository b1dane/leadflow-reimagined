/** Web addresses that Twilio and the follow-up timer call. */
import { followUps, onMissedCall, onText, type Deps } from "./core.ts";
import { sameText, twilioSignature } from "./twilio.ts";

export type Env = { PUBLIC_URL?: string; TWILIO_AUTH_TOKEN?: string; CRON_SECRET?: string };
const xml = (inner = "", status = 200) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, { status, headers: { "Content-Type": "text/xml" } });
const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plain = (text: string, status: number) => new Response(text, { status });
const weWillText = (name: string) => `<Say>Thanks for calling ${esc(name)}. We can't answer right now, so we'll text you.</Say><Hangup/>`;

/** Returns null when the address isn't one of ours, so the website handles it. */
export async function handleAutomation(request: Request, env: Env, deps: () => Deps | Promise<Deps>): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const twilio = ["/api/twilio/sms", "/api/twilio/voice", "/api/twilio/voice-done"].includes(path);
  if (!twilio && path !== "/api/cron/follow-ups") return null;
  if (request.method !== "POST") return plain("Use POST", 405);

  if (!twilio) {
    if (!env.CRON_SECRET) return plain("Timer isn't set up", 503);
    if (!sameText(request.headers.get("authorization") ?? "", `Bearer ${env.CRON_SECRET}`)) return plain("Not allowed", 401);
    return Response.json(await followUps(await deps()));
  }

  if (!env.TWILIO_AUTH_TOKEN || !env.PUBLIC_URL) return plain("Texting isn't set up", 503);
  const form = Object.fromEntries(new URLSearchParams(await request.text())) as Record<string, string>;
  const signedUrl = env.PUBLIC_URL.replace(/\/$/, "") + url.pathname + url.search;
  const expected = await twilioSignature(env.TWILIO_AUTH_TOKEN, signedUrl, form);
  if (!sameText(request.headers.get("x-twilio-signature") ?? "", expected)) return plain("Bad signature", 403);

  const d = await deps();
  const from = form.From ?? "", to = form.To ?? "";
  if (path === "/api/twilio/sms") {
    if (form.MessageSid) await onText(d, { id: form.MessageSid, from, to, body: form.Body ?? "" });
    return xml();
  }
  const org = await d.store.orgByNumber(to);
  if (!org || !form.CallSid) return xml("<Reject/>");
  if (path === "/api/twilio/voice" && org.ownerPhone) {
    return xml(`<Dial timeout="18" action="/api/twilio/voice-done"><Number>${esc(org.ownerPhone)}</Number></Dial>`);
  }
  if (path === "/api/twilio/voice-done" && !["no-answer", "busy", "failed"].includes(form.DialCallStatus ?? "")) return xml();
  await onMissedCall(d, { id: form.CallSid, from, to });
  return xml(weWillText(org.business.name));
}
