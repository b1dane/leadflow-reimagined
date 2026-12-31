/** Web addresses that Twilio and the follow-up timer call. */
import { followUps, onMissedCall, onText, onVoiceCallback, type Deps } from "./core.ts";
import { sameText, twilioSignature } from "./twilio.ts";
import { isBusinessOpen } from "../engine/engine.ts";

export type Env = { PUBLIC_URL?: string; TWILIO_AUTH_TOKEN?: string; CRON_SECRET?: string };
const xml = (inner = "", status = 200) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, { status, headers: { "Content-Type": "text/xml" } });
const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plain = (text: string, status: number) => new Response(text, { status });
const VOICE_SCREEN = "/api/twilio/voice-screen";
const VOICE_SCREEN_DONE = "/api/twilio/voice-screen-done";
const VOICE_MENU = "/api/twilio/voice-menu";
const URGENT_DONE = "/api/twilio/voice-urgent-done";
const dialOwner = (owner: string, action: string) => `<Dial timeout="18" answerOnBridge="true" action="${action}"><Number url="${VOICE_SCREEN}">${esc(owner)}</Number></Dial>`;
const bridged = (form: Record<string, string>) => form.DialBridged === "true" ||
  (!form.DialBridged && form.DialCallStatus === "completed");
const menu = (name: string, textAvailable: boolean) =>
  `<Gather input="dtmf" numDigits="1" timeout="5" actionOnEmptyResult="true" action="${VOICE_MENU}"><Say>Thanks for calling ${esc(name)}. Our team is unavailable. ${textAvailable ? "If your phone can receive texts, we'll text you. Press 1 to continue by text. " : ""}Press 2 to request a callback, or press 3 for urgent service. If anyone is in immediate danger, hang up and call 911.</Say></Gather><Hangup/>`;
const callbackAcknowledged = "<Say>Your callback request was recorded. Thank you for calling.</Say><Hangup/>";

/** Returns null when the address isn't one of ours, so the website handles it. */
export async function handleAutomation(request: Request, env: Env, deps: () => Deps | Promise<Deps>): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const twilio = ["/api/twilio/sms", "/api/twilio/voice", "/api/twilio/voice-done", VOICE_SCREEN, VOICE_SCREEN_DONE, VOICE_MENU, URGENT_DONE].includes(path);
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

  // The provider invokes these private screening webhooks on the child leg.
  // A voicemail greeting cannot bridge unless a person enters the required digit.
  if (path === VOICE_SCREEN) {
    return xml(`<Gather input="dtmf" numDigits="1" timeout="5" actionOnEmptyResult="true" action="${VOICE_SCREEN_DONE}"><Say>Incoming business call. Press 1 to connect to the caller.</Say></Gather><Hangup/>`);
  }
  if (path === VOICE_SCREEN_DONE) return xml(form.Digits === "1" ? "" : "<Hangup/>");
  if (path === URGENT_DONE) return xml(bridged(form) ? "" : callbackAcknowledged);

  const d = await deps();
  const from = form.From ?? "", to = form.To ?? "";
  if (path === "/api/twilio/sms") {
    if (form.MessageSid) await onText(d, { id: form.MessageSid, from, to, body: form.Body ?? "" });
    return xml();
  }
  const org = await d.store.orgByNumber(to);
  if (!org || !form.CallSid) return xml("<Reject/>");
  const isOpen = isBusinessOpen(org.business, (d.now ?? Date.now)());
  const routingPhone = isOpen ? org.ownerPhone : org.onCallPhone;
  if (path === "/api/twilio/voice" && routingPhone) {
    return xml(dialOwner(routingPhone, "/api/twilio/voice-done"));
  }
  if (path === VOICE_MENU) {
    const digit = form.Digits;
    if (digit === "1") {
      // Existing event key prevents a duplicate initial message.
      const result = await onMissedCall(d, { id: form.CallSid, from, to });
      if (!d.smsLive || !org.live || !org.textNumber || result === "opted_out" || result === "ignored") {
        return xml("<Say>Text messages are unavailable for this number. Please call back and select the callback option.</Say><Hangup/>");
      }
      return xml("<Say>If your phone supports texts, check for a message from our business. If no message arrives, call back and choose the callback option.</Say><Hangup/>");
    }
    if (digit === "2" || digit === "3") {
      const response = await onVoiceCallback(d, { id: form.CallSid, from, to, urgent: digit === "3" });
      if (response === "ignored") return xml("<Say>We could not capture your number. Please call again with caller ID enabled.</Say><Hangup/>");
      if (digit === "3" && routingPhone && response !== "duplicate") {
        return xml("<Say>If anyone is in immediate danger, hang up and call 911. Connecting you to our team now.</Say>" + dialOwner(routingPhone, URGENT_DONE));
      }
      return xml(callbackAcknowledged);
    }
    return xml("<Say>Thank you for calling.</Say><Hangup/>");
  }
  if (path === "/api/twilio/voice-done" && bridged(form)) return xml();
  if (path === "/api/twilio/voice-done" && form.DialCallStatus === "canceled") return xml();
  // A screening rejection may be DialCallStatus=completed but DialBridged=false.
  // This is a missed call, not a genuine conversation with the owner.
  const result = await onMissedCall(d, { id: form.CallSid, from, to });
  return xml(menu(org.business.name, d.smsLive && org.live && !!org.textNumber && result !== "opted_out" && result !== "ignored"));
}
