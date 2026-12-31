import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export const Route = createFileRoute("/faq")({
  component: FAQPage,
  head: () => ({
    meta: [
      { title: "FAQ — Lone Star Reply | Straight Answers for Contractors" },
      {
        name: "description",
        content:
          "Plain-English answers about Lone Star Reply rules-based SMS lead response, safety handoffs, quiet hours, STOP opt-outs, and pricing.",
      },
    ],
  }),
});

const FAQ_CATEGORIES = [
  {
    category: "How Lone Star Reply Works",
    questions: [
      {
        q: "Does Lone Star Reply use AI to write texts to my customers?",
        a: "No. Lone Star Reply uses plain deterministic rules — never an AI model improvising promises or inventing quotes. Every response follows a short, tested script you can try live right on the home page.",
      },
      {
        q: "Who is Lone Star Reply built for?",
        a: "Local home-service trades that miss calls while working on job sites: HVAC, plumbing, electrical, roofing, fencing, landscaping, and similar field-service businesses.",
      },
      {
        q: "What if a customer asks how much a job costs?",
        a: "Lone Star Reply never quotes a number. It replies that pricing depends on the job and your technician will go over it before any work starts, then returns to collecting the booking details.",
      },
      {
        q: "What if a customer mentions a gas leak, smoke, or sparking outlet?",
        a: "Emergency safety keywords immediately stop the booking script, advise the caller to leave the area and call 911 if anyone could be in danger (along with your phone number), and send an urgent owner alert.",
      },
    ],
  },
  {
    category: "Consent, Opt-Outs & Quiet Hours",
    questions: [
      {
        q: "What happens if a web lead doesn't agree to texts?",
        a: "If a homeowner submits your hosted /capture form without checking the SMS consent box, Lone Star Reply sends zero texts and flags an alert for you to call them instead.",
      },
      {
        q: "How are STOP and START handled?",
        a: "Replying STOP (or plain-English phrases like 'please stop texting me') opts the contact out immediately and cancels future follow-ups. Normal phrases like 'my water won't stop' are not misread as opt-outs. Replying START re-enables texts and preserves any already-booked visit.",
      },
      {
        q: "Does it text customers late at night?",
        a: "Once phone and SMS setup are live, after-hours missed calls and eligible incoming texts can receive replies right away. Scheduled follow-ups only go out between 8:00 a.m. and 8:00 p.m. in your business time zone and stop after three unanswered check-ins.",
      },
    ],
  },
  {
    category: "Setup, Pipeline & Pricing",
    questions: [
      {
        q: "What do I get inside the Lone Star Reply workspace?",
        a: "You get a multi-tenant owner dashboard showing your leads, SMS conversations, owner alerts, and booked visits — plus a hosted /capture form link with SMS consent and controls to configure your service ZIP codes and open time windows.",
      },
      {
        q: "How much does Lone Star Reply cost?",
        a: "$200/month flat, month-to-month, with no per-seat fees and no long-term contracts. You can cancel anytime.",
      },
      {
        q: "How do we connect live SMS for my business number?",
        a: "During onboarding we walk through your phone forwarding and Twilio messaging setup (including carrier registration) together before flipping live SMS on.",
      },
    ],
  },
];

function FAQPage() {
  return (
    <>
      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              FAQ
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-5xl">
              Frequently asked questions.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#52525B]">
              Plain-English answers about how Lone Star Reply works today. If you don&apos;t see your
              question here, reach out directly.
            </p>
          </div>
        </div>
      </section>

      {FAQ_CATEGORIES.map(({ category, questions }, idx) => (
        <section
          key={category}
          className={`hairline-b ${idx % 2 === 0 ? "bg-white" : "bg-[#FAF9F6]"}`}
        >
          <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
            <h2 className="font-mono-rule text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
              {category}
            </h2>
            <div className="mt-6 divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
              {questions.map(({ q, a }) => (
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
          </div>
        </section>
      ))}

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 md:py-20">
          <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Still have questions?
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-[#52525B]">
            Reach out and we&apos;ll answer straight — or test the live engine on the home page.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/contact" className="btn-primary">
              Contact us
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}