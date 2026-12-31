import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { EngineSimulator } from "@/components/EngineSimulator";

export const Route = createFileRoute("/how-it-works")({
  component: HowItWorksPage,
  head: () => ({
    meta: [
      { title: "How It Works — Lone Star Reply" },
      {
        name: "description",
        content:
          "See the exact deterministic decision tree Lone Star Reply uses to handle missed calls, web requests, ZIP filtering, quiet-hours follow-ups, and safety handoffs.",
      },
    ],
  }),
});

const STEPS = [
  {
    code: "01 / TRIGGER",
    title: "A missed call or web form starts the thread",
    desc: "When you can't pick up on a job — or a homeowner submits your hosted /capture form with SMS consent checked — Lone Star Reply sends one clear opening text introducing your business with STOP opt-out instructions.",
    points: [
      "Web forms without checked SMS consent send zero texts and alert you to call instead",
      "Skips questions the customer already answered in their first message",
      "Runs on plain rules you can inspect before turning anything on",
    ],
  },
  {
    code: "02 / QUALIFY",
    title: "Collects need, urgency, and checks your service ZIPs",
    desc: "Lone Star Reply asks only what is missing: what they need help with, whether it's urgent, and the 5-digit ZIP code. Outside-area ZIPs get a polite close so you don't waste drive time.",
    points: [
      "Detects urgent phrasing ('today', 'ASAP', 'can't wait') automatically",
      "Defers all pricing questions to your technician on site — never invents a quote",
      "Triggers an immediate 911 message and urgent owner alert on gas, smoke, CO, or electrical danger words",
    ],
  },
  {
    code: "03 / BOOK OR HAND OFF",
    title: "Holds an open visit window or hands straight to you",
    desc: "Once in your service area, the homeowner picks one of your configured open time slots and provides their name and street address. If none work — or they ask for a person — Lone Star Reply stops texting and alerts you.",
    points: [
      "Booked visits and captured details appear inside your owner dashboard",
      "Up to three follow-ups (24h, 72h, 168h) strictly between 8 a.m. and 8 p.m. local time",
      "STOP / START / HELP handled immediately without tripping on normal messages like 'water won't stop'",
    ],
  },
];

function HowItWorksPage() {
  return (
    <>
      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              How it works
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-5xl">
              Every message follows a clear rule, start to finish.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#52525B]">
              No black-box AI improvising with your customers. Here is the exact flow Lone Star Reply runs
              from first inquiry to booked visit or owner handoff.
            </p>
          </div>
        </div>
      </section>

      <section className="hairline-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="space-y-6">
            {STEPS.map((step) => (
              <div
                key={step.code}
                className="grid gap-6 rounded-2xl border border-[#E4E4E7] bg-[#FAF9F6] p-6 sm:p-8 md:grid-cols-12"
              >
                <div className="md:col-span-5">
                  <span className="font-mono-rule text-xs font-semibold text-[#1D4ED8]">
                    {step.code}
                  </span>
                  <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-[#111827]">
                    {step.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#52525B]">{step.desc}</p>
                </div>
                <ul className="space-y-3 md:col-span-7 md:border-l md:border-[#E4E4E7] md:pl-8">
                  {step.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm text-[#27272A]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 md:py-20">
          <div className="mb-8 max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              Interactive sandbox
            </p>
            <h2 className="mt-2.5 text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
              Try every edge case yourself.
            </h2>
            <p className="mt-2 text-sm text-[#52525B]">
              Type your own replies or use the quick buttons below to see how Lone Star Reply handles
              emergencies, price questions, out-of-area ZIPs, opt-outs, and follow-up timers.
            </p>
          </div>
          <EngineSimulator />
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 md:py-20">
          <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Ready to test Lone Star Reply with your own ZIPs and open times?
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-[#52525B]">
            Create an account to set up your business workspace, or reach out and we&apos;ll walk
            through setup with you.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/contact" className="btn-primary">
              Request onboarding
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/pricing" className="btn-secondary">
              View pricing
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}