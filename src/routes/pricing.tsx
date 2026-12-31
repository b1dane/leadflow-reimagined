import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
  head: () => ({
    meta: [
      { title: "Pricing — Lone Star Reply | $200/month, One Flat Plan" },
      {
        name: "description",
        content:
          "Simple pricing for local trades. $200/month flat, month-to-month, cancel anytime. No contracts or per-seat surprises.",
      },
    ],
  }),
});

const INCLUDED = [
  "Rules-based missed-call text-back & web lead intake engine",
  "Hosted per-business capture form (/capture) with SMS opt-in consent",
  "Service-area ZIP filtering and configurable open visit windows",
  "Quiet-hours follow-up cadence (8 a.m.–8 p.m. local time, max 3)",
  "Instant emergency 911 guardrails and human-request owner alerts",
  "Built-in STOP / START / HELP opt-out compliance",
  "Owner pipeline dashboard with conversation & booked-visit tracking",
  "Month-to-month — no long-term contracts",
];

const PRICING_FAQS = [
  {
    q: "Are there tiers or per-user fees?",
    a: "No. One flat plan at $200/month with no seat fees or hidden tier gates.",
  },
  {
    q: "Am I locked into a contract?",
    a: "No. Lone Star Reply is month-to-month and you can cancel anytime without penalty.",
  },
  {
    q: "How does onboarding and phone setup work?",
    a: "Before turning live SMS on, we walk through your business phone forwarding/Twilio setup, service ZIP codes, open time windows, and exact text wording with you.",
  },
  {
    q: "Can I see how it behaves before paying?",
    a: "Yes — try the live interactive conversation engine on the home page or How It Works page right now, or reach out for a walkthrough.",
  },
];

function PricingPage() {
  return (
    <>
      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              Pricing
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-5xl">
              One plan. One flat price.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#52525B]">
              No tiers, no per-seat math, and no long-term lock-in. Built to pay for itself off a
              single recovered service job.
            </p>
          </div>
        </div>
      </section>

      <section className="hairline-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="mx-auto max-w-xl rounded-2xl border border-[#E4E4E7] bg-[#FAF9F6] p-7 sm:p-10">
            <div className="hairline-b flex flex-wrap items-baseline justify-between gap-4 pb-6">
              <div>
                <p className="font-mono-rule text-xs uppercase text-[#71717A]">Standard plan</p>
                <p className="mt-1 text-5xl font-semibold tracking-tight text-[#111827]">
                  $200<span className="text-lg font-normal text-[#71717A]"> / month</span>
                </p>
              </div>
              <span className="font-mono-rule rounded border border-[#E4E4E7] bg-white px-3 py-1 text-xs text-[#3F3F46]">
                Month-to-month
              </span>
            </div>

            <ul className="mt-6 space-y-3 text-sm text-[#27272A]">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/contact" className="btn-primary flex-1">
                Request onboarding
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#FAF9F6]">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <h2 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl">
            Pricing questions
          </h2>
          <div className="mt-6 divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
            {PRICING_FAQS.map(({ q, a }) => (
              <details key={q} className="group py-5">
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
              See all FAQs &rarr;
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}