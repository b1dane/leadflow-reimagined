import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { submitIntake } from "@/lib/leads.functions";
import { EngineSimulator, type DemoMode } from "@/components/EngineSimulator";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Velo-Sys — Rules-Based Lead Response for Local Trades" },
      {
        name: "description",
        content:
          "Missed calls and web leads handled by plain rules — not AI guesswork. Test the live Velo-Sys conversation engine right in your browser.",
      },
      { property: "og:title", content: "Velo-Sys — Rules-Based Lead Response for Local Trades" },
      {
        property: "og:description",
        content:
          "Text back missed calls and web leads using approved rules: ZIP checks, open time slots, quiet-hours follow-ups, and emergency handoffs.",
      },
    ],
  }),
});

const TRADES = ["HVAC", "Plumbing", "Electrical", "Roofing", "Fencing", "Landscaping"];

const FAQS = [
  {
    q: "Will it ever invent a price or text something I didn't approve?",
    a: "No. Velo-Sys uses plain deterministic rules — not a generative AI model making up responses on the fly. If a customer asks about pricing, it tells them your technician goes over pricing before any work starts and returns to booking the visit.",
  },
  {
    q: "What happens if a customer mentions a gas leak or sparking outlet?",
    a: "Safety terms immediately stop the booking script, send a message advising them to leave the area and call 911 if anyone is in danger (along with your phone number), and send an urgent handoff alert to you.",
  },
  {
    q: "Does it text customers in the middle of the night?",
    a: "No. Automated follow-ups are strictly restricted to 8:00 a.m. – 8:00 p.m. in your business time zone. After three unanswered follow-ups (24h, 72h, 168h), it stops texting and logs a quiet note.",
  },
  {
    q: "What if a lead wants to talk to a real person instead?",
    a: "Asking for a person, replying NONE to the open time slots, or two unclear messages automatically hands the conversation off to you and pauses further automated replies.",
  },
];

function Index() {
  const [resetSignal, setResetSignal] = useState<{ mode: DemoMode; nonce: number } | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    service: "HVAC",
  });
  const [status, setStatus] = useState<"idle" | "submitting" | "ok" | "error">("idle");
  const sendIntake = useServerFn(submitIntake);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    try {
      await sendIntake({
        data: {
          name: form.name,
          phone: form.phone,
          email: form.email,
          service: form.service,
        },
      });
      setStatus("ok");
      setForm({ name: "", phone: "", email: "", service: "HVAC" });
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      {/* HERO + LIVE ENGINE SIMULATOR */}
      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-5 lg:pt-3">
              <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
                Rules-only SMS &middot; No AI guesswork
              </p>

              <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-[44px]">
                Missed calls and web leads, handled by plain rules while you work.
              </h1>

              <p className="text-[16px] leading-relaxed text-[#52525B]">
                When you can&apos;t answer the phone on a job, Velo-Sys texts back using the exact
                wording you approved: asks what they need, checks your ZIP codes, offers your open
                time slots, and hands off emergencies straight to you.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="#get-started" className="btn-primary">
                  Request onboarding
                  <ArrowRight className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setResetSignal((prev) => ({
                      mode: "missed_call",
                      nonce: (prev?.nonce ?? 0) + 1,
                    }))
                  }
                  className="btn-secondary"
                >
                  Trigger a missed call &rarr;
                </button>
              </div>

              <div className="hairline-t pt-4">
                <p className="font-mono-rule mb-2.5 text-xs text-[#71717A]">
                  BUILT FOR FIELD TRADES
                </p>
                <div className="flex flex-wrap gap-2 text-xs text-[#3F3F46]">
                  {TRADES.map((trade) => (
                    <span
                      key={trade}
                      className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1"
                    >
                      {trade}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <EngineSimulator externalResetSignal={resetSignal} />
            </div>
          </div>
        </div>
      </section>

      {/* 3-STEP HORIZONTAL HAIRLINE RAIL */}
      <section id="how-it-works" className="hairline-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              How it works
            </p>
            <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#111827] sm:text-4xl">
              One predictable path from missed call to booked visit.
            </h2>
            <p className="mt-3 text-[#52525B]">
              No prompts to babysit, no bloated software stack to learn. Every text follows a short,
              tested decision tree built around how local service visits actually get scheduled.
            </p>
          </div>

          <div className="mt-10 grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#FAF9F6] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#1D4ED8]">
                01 / TRIGGER
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#111827]">
                Missed call or web request
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                When a call goes unanswered or a homeowner submits your hosted capture form with SMS
                consent, Velo-Sys sends one short, polite text introducing your business with clear{" "}
                <span className="font-mono-rule text-xs text-[#111827]">STOP</span> instructions.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#1D4ED8]">
                02 / QUALIFY
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#111827]">
                Need, urgency &amp; ZIP check
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                If they already wrote their issue or ZIP in the first text, it skips ahead instead
                of repeating questions. Out-of-area ZIPs get a polite close so you don&apos;t waste
                drive time.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#1D4ED8]">
                03 / BOOK OR HAND OFF
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#111827]">
                Open slot or direct call alert
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                The caller picks from your open time windows and gives their street address. If they
                ask for a person, mention a safety hazard, or none of the times fit, Velo-Sys stops
                texting and alerts you immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4-TILE GUARDRAILS BENTO */}
      <section id="rules" className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              Built-in guardrails
            </p>
            <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#111827] sm:text-4xl">
              Why plain rules beat an AI chatbot on a job site.
            </h2>
            <p className="mt-3 text-[#52525B]">
              Homeowners don&apos;t want a chatty bot inventing prices or texting them at midnight.
              Every edge case is verified in automated tests before a single message goes out.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-12">
            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-white p-6 sm:p-7 md:col-span-7">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#D97706]">
                  SAFETY &amp; PRICING
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#111827]">
                  Never quotes a price. Never mishandles an emergency.
                </h3>
                <p className="mt-2 text-sm text-[#52525B]">
                  Keywords like gas smell, smoke, sparking outlets, or CO alarms immediately stop
                  the normal flow, instruct the caller to leave and call 911, and fire an urgent
                  alert. Price questions always defer to your tech on site.
                </p>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                <div>
                  <p className="font-mono-rule font-semibold uppercase text-[#B45309]">
                    URGENT OWNER ALERT
                  </p>
                  <p className="mt-1">
                    POSSIBLE EMERGENCY from (832) 555-0148: &quot;I smell gas in the kitchen&quot;.
                    Call now.
                  </p>
                </div>
                <span className="font-mono-rule shrink-0 rounded border border-[#FDE68A] bg-white px-2 py-0.5 text-[#B45309]">
                  HANDOFF
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-white p-6 sm:p-7 md:col-span-5">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#1D4ED8]">
                  QUIET HOURS
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#111827]">
                  Follow-ups only go out 8 a.m. to 8 p.m.
                </h3>
                <p className="mt-2 text-sm text-[#52525B]">
                  Up to three polite check-ins (24h, 72h, 168h) in your local time zone —
                  automatically held until 8:00 a.m. if a timer lands overnight, then stopped
                  permanently if they don&apos;t reply.
                </p>
              </div>
              <div className="font-mono-rule space-y-1 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-3 text-xs text-[#3F3F46]">
                <div className="flex justify-between">
                  <span>Step 1</span>
                  <span>+24h (8am–8pm)</span>
                </div>
                <div className="flex justify-between">
                  <span>Step 2</span>
                  <span>+72h (8am–8pm)</span>
                </div>
                <div className="flex justify-between">
                  <span>Step 3</span>
                  <span>+168h &rarr; Stop</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-white p-6 sm:p-7 md:col-span-5">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#059669]">
                  CONSENT &amp; OPT-OUT
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#111827]">
                  Clean opt-in and instant STOP handling.
                </h3>
                <p className="mt-2 text-sm text-[#52525B]">
                  Web leads without checked SMS consent never receive a text — you get a callback
                  alert instead. Standard{" "}
                  <span className="font-mono-rule text-xs text-[#111827]">STOP</span> and
                  plain-English opt-outs halt texting immediately without tripping on phrases like
                  &quot;my water won&apos;t stop.&quot;
                </p>
              </div>
              <div className="font-mono-rule rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                &quot;my water won&apos;t stop&quot; &rarr;{" "}
                <span className="font-semibold">NOT an opt-out</span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-white p-6 sm:p-7 md:col-span-7">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#52525B]">
                  INCLUDED IN YOUR WORKSPACE
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#111827]">
                  Shareable capture link + owner dashboard built in.
                </h3>
                <p className="mt-2 text-sm text-[#52525B]">
                  Every business account gets a hosted{" "}
                  <span className="font-mono-rule text-xs text-[#111827]">/capture</span> web form
                  with built-in SMS consent, a clean pipeline dashboard to track leads and booked
                  visits, and settings for your service ZIPs and open time slots.
                </p>
              </div>
              <div className="grid gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] p-3">
                  <p className="font-mono-rule text-[#71717A]">CAPTURE LINK</p>
                  <p className="mt-1 font-medium text-[#111827]">
                    Hosted form with SMS opt-in checkbox
                  </p>
                </div>
                <div className="rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] p-3">
                  <p className="font-mono-rule text-[#71717A]">PIPELINE</p>
                  <p className="mt-1 font-medium text-[#111827]">
                    Threads, owner alerts &amp; booked visits
                  </p>
                </div>
                <div className="rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] p-3">
                  <p className="font-mono-rule text-[#71717A]">YOUR RULES</p>
                  <p className="mt-1 font-medium text-[#111827]">
                    Configure ZIPs &amp; open time windows
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SINGLE-PLAN PRICING */}
      <section id="pricing" className="hairline-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="grid gap-10 md:grid-cols-12 md:items-center">
            <div className="space-y-4 md:col-span-6">
              <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
                Pricing
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#111827] sm:text-4xl">
                One flat monthly price. No contracts, no per-seat fees.
              </h2>
              <p className="text-[#52525B]">
                Most contractor software stacks charge per user, per add-on, or lock you into a
                long agreement. Velo-Sys is one straightforward plan designed to pay for itself off
                a single recovered job.
              </p>
              <div className="pt-1">
                <Link
                  to="/pricing"
                  className="font-mono-rule text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  See full pricing details &rarr;
                </Link>
              </div>
            </div>

            <div className="md:col-span-6">
              <div className="rounded-2xl border border-[#E4E4E7] bg-[#FAF9F6] p-7 sm:p-8">
                <div className="hairline-b flex items-baseline justify-between gap-4 pb-5">
                  <div>
                    <p className="font-mono-rule text-xs uppercase text-[#71717A]">Standard plan</p>
                    <p className="mt-1 text-4xl font-semibold tracking-tight text-[#111827]">
                      $200<span className="text-base font-normal text-[#71717A]"> / month</span>
                    </p>
                  </div>
                  <span className="font-mono-rule rounded border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs text-[#3F3F46]">
                    Cancel anytime
                  </span>
                </div>

                <ul className="mt-5 space-y-2.5 text-sm text-[#27272A]">
                  {[
                    "Rules-based missed-call text-back & web lead intake",
                    "Hosted per-business capture link with SMS consent",
                    "Service-area ZIP filtering & open visit-window booking",
                    "Quiet-hours follow-ups (8 a.m.–8 p.m. local time)",
                    "Emergency & human-request owner alerts + pipeline dashboard",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <a href="#get-started" className="btn-primary mt-6 w-full">
                  Request onboarding
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
            Questions
          </p>
          <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Straight answers before you switch anything on.
          </h2>

          <div className="mt-8 divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
            {FAQS.map(({ q, a }, i) => (
              <details key={q} className="group py-5" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-[#111827]">
                  <span>{q}</span>
                  <span className="font-mono-rule shrink-0 text-[#71717A] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#52525B]">{a}</p>
              </details>
            ))}
          </div>

          <div className="mt-6">
            <Link
              to="/faq"
              className="font-mono-rule text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Read all FAQs &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* EARLY ACCESS / ONBOARDING INTAKE */}
      <section id="get-started" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="grid gap-10 md:grid-cols-12 md:items-start">
            <div className="space-y-4 md:col-span-6">
              <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
                Get started
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#111827] sm:text-4xl">
                Want to set Velo-Sys up for your business?
              </h2>
              <p className="text-[#52525B]">
                Leave your trade and contact info. We&apos;ll walk through your phone setup, service
                ZIPs, open visit windows, and approved wording together before turning anything on.
              </p>
              <p className="text-sm text-[#71717A]">
                Already have an account?{" "}
                <Link to="/login" className="font-medium text-[#1D4ED8] hover:underline">
                  Sign in to your dashboard &rarr;
                </Link>
              </p>
            </div>

            <form
              onSubmit={onSubmit}
              className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-[#FAF9F6] p-6 sm:p-7 md:col-span-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                    YOUR NAME *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Alex Ramirez"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                    TRADE
                  </label>
                  <select
                    value={form.service}
                    onChange={(e) => setForm({ ...form, service: e.target.value })}
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option>HVAC</option>
                    <option>Plumbing</option>
                    <option>Electrical</option>
                    <option>Roofing</option>
                    <option>Fencing / Landscaping</option>
                    <option>Other home service</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                    PHONE
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="(713) 555-0192"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                    EMAIL *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="alex@lonestarhvac.com"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={status === "submitting"}
                className="btn-primary w-full"
              >
                {status === "submitting" ? "Sending..." : "Request onboarding"}
                <ArrowRight className="h-4 w-4" />
              </button>

              {status === "ok" && (
                <p className="text-center text-xs font-medium text-[#059669]">
                  Received — we&apos;ll follow up to walk through your setup.
                </p>
              )}
              {status === "error" && (
                <p className="text-center text-xs text-[#DC2626]">
                  Could not submit right now. Email us directly at{" "}
                  <a href="mailto:ops@velosys.io" className="underline">
                    ops@velosys.io
                  </a>
                  .
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}