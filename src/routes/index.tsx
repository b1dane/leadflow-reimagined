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
      { title: "Lone Star Reply — Rules-Based Lead Response for Local Trades" },
      {
        name: "description",
        content:
          "Day or night, capture missed calls and website leads with rules-based text intake, booking windows and owner alerts. Try the fictional-data simulator.",
      },
      { property: "og:title", content: "Lone Star Reply — Rules-Based Lead Response for Local Trades" },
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
    q: "Will it ever invent a price or improvise a reply?",
    a: "No. Lone Star Reply uses plain deterministic rules — not a generative AI model making up responses on the fly. If a customer asks about pricing, it tells them your technician goes over pricing before any work starts and returns to booking the visit.",
  },
  {
    q: "What happens if a customer mentions a gas leak or sparking outlet?",
    a: "Safety terms immediately stop the booking script, send a message advising them to leave the area and call 911 if anyone is in danger (along with your phone number), and send an urgent handoff alert to you.",
  },
  {
    q: "Does it text customers in the middle of the night?",
    a: "Once phone and SMS setup are live, after-hours missed calls and eligible incoming texts can receive replies right away. Automated check-ins are restricted to 8:00 a.m. – 8:00 p.m. local time, and stop after three unanswered follow-ups.",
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
    <div className="lsr-home">
      {/* Marketing hero: outcome-first; the actual interactive simulator remains below. */}
      <section className="lsr-hero-section">
        <div className="lsr-wrap">
          <div className="lsr-hero">
            <div>
              <p className="lsr-kicker">Lead response for home-service businesses</p>
              <h1>Stop losing jobs to <span>missed calls.</span></h1>
              <p className="lsr-lede">Day or night, Lone Star Reply is built to answer missed calls, text back, qualify new leads and help book the next job using predictable rules.</p>
              <div className="lsr-actions">
                <a href="#get-started" className="btn-primary">Request onboarding</a>
                <a href="#how-it-works" className="btn-secondary">See how it works</a>
              </div>
              <p className="lsr-note"><Check className="h-4 w-4" /> Your service area. Your booking windows. Clear handoff rules.</p>
            </div>
            <div className="lsr-visual" role="img" aria-label="Example: a missed call leads to a text conversation and selected visit window">
              <span className="lsr-visual-label">A MISSED CALL, RECOVERED</span>
              <div className="lsr-phone">
                <div className="lsr-screen">
                  <div className="lsr-phonebar"><strong>10:42</strong><span aria-hidden="true">●●● ▰</span></div>
                  <div className="lsr-contact"><span className="lsr-avatar">BC</span><div><strong>Bayou City HVAC</strong><small>Text message</small></div></div>
                  <div className="lsr-conversation">
                    <div className="lsr-timestamp">Today, 10:42 PM</div>
                    <div className="lsr-bubble out">Sorry we missed your call. What can we help with? Reply STOP to opt out.</div>
                    <div className="lsr-bubble in">Our AC stopped cooling.</div>
                    <div className="lsr-bubble out">What&apos;s your ZIP code?</div>
                    <div className="lsr-bubble in">77007</div>
                    <div className="lsr-bubble out">We have tomorrow, 9–11 AM available. Does that work?</div>
                    <div className="lsr-bubble in">Yes, thanks!</div>
                  </div>
                </div>
              </div>
              <div className="lsr-status-card"><div><span><Check className="h-4 w-4" /></span><strong>Lead qualified</strong></div><small>AC repair · 77007<br />Visit window selected</small></div>
              <div className="lsr-visual-foot">Illustrative conversation · Fictional customer data</div>
            </div>
          </div>
          <div className="lsr-trades"><span>Built for local trades</span><div>{TRADES.map((trade) => <b key={trade}>{trade}</b>)}</div></div>
        </div>
      </section>

      {/* 3-STEP HORIZONTAL HAIRLINE RAIL */}
      <section id="how-it-works" className="hairline-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#b54121]">
              How it works
            </p>
            <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#102636] sm:text-4xl">
              From unanswered call to a real opportunity.
            </h2>
            <p className="mt-3 text-[#54636a]">
              No prompts to babysit, no bloated software stack to learn. Every text follows a short,
              tested decision tree built around how local service visits actually get scheduled.
            </p>
          </div>

          <div className="mt-10 grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#e3ded3] bg-[#f9f6ef] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#b54121]">
                A missed call
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#102636]">
                Missed call or web request
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#54636a]">
                When a call goes unanswered or a homeowner submits your hosted capture form with SMS
                consent, Lone Star Reply sends one short, polite text introducing your business with clear{" "}
                <span className="font-mono-rule text-xs text-[#102636]">STOP</span> instructions.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#b54121]">
                The lead gets qualified
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#102636]">
                Need, urgency &amp; ZIP check
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#54636a]">
                If they already wrote their issue or ZIP in the first text, it skips ahead instead
                of repeating questions. Out-of-area ZIPs get a polite close so you don&apos;t waste
                drive time.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <span className="font-mono-rule text-xs font-semibold text-[#b54121]">
                Book or hand off
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[#102636]">
                Open slot or direct call alert
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#54636a]">
                The caller picks from your open time windows and gives their street address. If they
                ask for a person, mention a safety hazard, or none of the times fit, Lone Star Reply stops
                texting and alerts you immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="lsr-voice-section">
        <div className="lsr-wrap grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <p className="lsr-kicker">After-hours coverage</p>
            <h2>Give every caller a clear next step.</h2>
            <p className="mt-4 text-base leading-relaxed text-[#54636a]">Our pilot voice menu is designed to offer text-based booking, a callback request, or urgent service routing when you cannot answer. Live carrier setup and testing are required before activation.</p>
          </div>
          <div className="lsr-menu-card">
            <p className="font-semibold text-[#102636]">Example answering options</p>
            {["Continue by text", "Request a callback", "Urgent service help"].map((item, index) => <div key={item} className="lsr-menu-choice"><b>{index + 1}</b><span>{item}</span></div>)}
            <p className="mt-3 text-sm text-[#54636a]">Immediate danger? The greeting directs callers to 911.</p>
          </div>
        </div>
      </section>

      {/* Preserve the real, fictional-data simulator; never send SMS from it. */}
      <section id="live-demo" className="lsr-demo-section hairline-b">
        <div className="lsr-wrap lsr-demo-layout">
          <div>
            <p className="lsr-kicker">Try it yourself</p>
            <h2>See how a real lead moves through the rules.</h2>
            <p>Choose an example message, test a missed call, or see what happens when a customer needs a person. The simulator uses fictional data and sends no real texts.</p>
            <button type="button" className="btn-primary mt-5" onClick={() => setResetSignal((prev) => ({ mode: "missed_call", nonce: (prev?.nonce ?? 0) + 1 }))}>Trigger a missed call</button>
          </div>
          <EngineSimulator externalResetSignal={resetSignal} />
        </div>
      </section>

      {/* 4-TILE GUARDRAILS BENTO */}
      <section id="rules" className="lsr-rules hairline-b bg-[#0b202f]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#b54121]">
              Built-in guardrails
            </p>
            <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#102636] sm:text-4xl">
              Automation that knows when to step aside.
            </h2>
            <p className="mt-3 text-[#54636a]">
              Customers need clear, predictable answers, not invented prices or unsolicited check-ins at midnight. The rules are tested, and your team takes over when needed.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-12">
            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#e3ded3] bg-white p-6 sm:p-7 md:col-span-7">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#D97706]">
                  SAFETY &amp; PRICING
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#102636]">
                  No invented prices. Safety-aware handoff.
                </h3>
                <p className="mt-2 text-sm text-[#54636a]">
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

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#e3ded3] bg-white p-6 sm:p-7 md:col-span-5">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#b54121]">
                  QUIET HOURS
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#102636]">
                  Follow-ups only go out 8 a.m. to 8 p.m.
                </h3>
                <p className="mt-2 text-sm text-[#54636a]">
                  New customer inquiries can be handled day or night; up to three unanswered check-ins (24h, 72h, 168h) in your local time zone are
                  automatically held until 8:00 a.m. if a timer lands overnight, then stopped
                  permanently if they don&apos;t reply.
                </p>
              </div>
              <div className="font-mono-rule space-y-1 rounded-lg border border-[#e3ded3] bg-[#F4F4F5] p-3 text-xs text-[#3F3F46]">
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

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#e3ded3] bg-white p-6 sm:p-7 md:col-span-5">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#059669]">
                  CONSENT &amp; OPT-OUT
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#102636]">
                  Clean opt-in and instant STOP handling.
                </h3>
                <p className="mt-2 text-sm text-[#54636a]">
                  Web leads without checked SMS consent never receive a text — you get a callback
                  alert instead. Standard{" "}
                  <span className="font-mono-rule text-xs text-[#102636]">STOP</span> and
                  plain-English opt-outs halt texting immediately without tripping on phrases like
                  &quot;my water won&apos;t stop.&quot;
                </p>
              </div>
              <div className="font-mono-rule rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                &quot;my water won&apos;t stop&quot; &rarr;{" "}
                <span className="font-semibold">NOT an opt-out</span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#e3ded3] bg-white p-6 sm:p-7 md:col-span-7">
              <div>
                <span className="font-mono-rule text-xs font-medium text-[#54636a]">
                  INCLUDED IN YOUR WORKSPACE
                </span>
                <h3 className="mt-2 text-xl font-semibold text-[#102636]">
                  Shareable capture link + owner dashboard built in.
                </h3>
                <p className="mt-2 text-sm text-[#54636a]">
                  Every business account gets a hosted{" "}
                  <span className="font-mono-rule text-xs text-[#102636]">/capture</span> web form
                  with built-in SMS consent, a clean pipeline dashboard to track leads and booked
                  visits, and settings for your service ZIPs and open time slots.
                </p>
              </div>
              <div className="grid gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-[#e3ded3] bg-[#f9f6ef] p-3">
                  <p className="font-mono-rule text-[#71717A]">CAPTURE LINK</p>
                  <p className="mt-1 font-medium text-[#102636]">
                    Hosted form with SMS opt-in checkbox
                  </p>
                </div>
                <div className="rounded-lg border border-[#e3ded3] bg-[#f9f6ef] p-3">
                  <p className="font-mono-rule text-[#71717A]">PIPELINE</p>
                  <p className="mt-1 font-medium text-[#102636]">
                    Threads, owner alerts &amp; booked visits
                  </p>
                </div>
                <div className="rounded-lg border border-[#e3ded3] bg-[#f9f6ef] p-3">
                  <p className="font-mono-rule text-[#71717A]">YOUR RULES</p>
                  <p className="mt-1 font-medium text-[#102636]">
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
              <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#b54121]">
                Pricing
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#102636] sm:text-4xl">
                One plan. No surprises.
              </h2>
              <p className="text-[#54636a]">
                One straightforward monthly plan for missed-call and web lead intake, booking windows, and owner alerts. No per-seat fees.
              </p>
              <div className="pt-1">
                <Link
                  to="/pricing"
                  className="font-mono-rule text-xs font-medium text-[#b54121] hover:underline"
                >
                  See full pricing details &rarr;
                </Link>
              </div>
            </div>

            <div className="md:col-span-6">
              <div className="rounded-2xl border border-[#e3ded3] bg-[#f9f6ef] p-7 sm:p-8">
                <div className="hairline-b flex items-baseline justify-between gap-4 pb-5">
                  <div>
                    <p className="font-mono-rule text-xs uppercase text-[#71717A]">Standard plan</p>
                    <p className="mt-1 text-4xl font-semibold tracking-tight text-[#102636]">
                      $200<span className="text-base font-normal text-[#71717A]"> / month</span>
                    </p>
                  </div>
                  <span className="font-mono-rule rounded border border-[#e3ded3] bg-white px-2.5 py-1 text-xs text-[#3F3F46]">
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
      <section id="faq" className="hairline-b bg-[#f9f6ef]">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#b54121]">
            Questions
          </p>
          <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#102636]">
            Straight answers before you switch anything on.
          </h2>

          <div className="mt-8 divide-y divide-[#E4E4E7] border-y border-[#e3ded3]">
            {FAQS.map(({ q, a }, i) => (
              <details key={q} className="group py-5" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-[#102636]">
                  <span>{q}</span>
                  <span className="font-mono-rule shrink-0 text-[#71717A] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#54636a]">{a}</p>
              </details>
            ))}
          </div>

          <div className="mt-6">
            <Link
              to="/faq"
              className="font-mono-rule text-xs font-medium text-[#b54121] hover:underline"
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
              <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#b54121]">
                Get started
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#102636] sm:text-4xl">
                Want to set Lone Star Reply up for your business?
              </h2>
              <p className="text-[#54636a]">
                Leave your trade and contact info. We&apos;ll walk through your phone setup, service
                ZIPs, open visit windows, and standard text and voice flows together before turning anything on.
              </p>
              <p className="text-sm text-[#71717A]">
                Already have an account?{" "}
                <Link to="/login" className="font-medium text-[#b54121] hover:underline">
                  Sign in to your dashboard &rarr;
                </Link>
              </p>
            </div>

            <form
              onSubmit={onSubmit}
              className="space-y-4 rounded-2xl border border-[#e3ded3] bg-[#f9f6ef] p-6 sm:p-7 md:col-span-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#54636a]">
                    YOUR NAME *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Alex Ramirez"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#102636] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#54636a]">
                    TRADE
                  </label>
                  <select
                    value={form.service}
                    onChange={(e) => setForm({ ...form, service: e.target.value })}
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#102636] focus:border-[#1D4ED8] focus:outline-none"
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
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#54636a]">
                    PHONE
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="(713) 555-0192"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#102636] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#54636a]">
                    EMAIL *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="alex@lonestarhvac.com"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#102636] focus:border-[#1D4ED8] focus:outline-none"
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
                  Could not submit right now. Please try again in a few minutes.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}