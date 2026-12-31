import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowRight, Mail, Send } from "lucide-react";
import { submitIntake } from "@/lib/leads.functions";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () => ({
    meta: [
      { title: "Contact — Velo-Sys" },
      {
        name: "description",
        content:
          "Request Velo-Sys onboarding or ask a question about rules-based lead response for your trade business.",
      },
    ],
  }),
});

function ContactPage() {
  const sendIntake = useServerFn(submitIntake);
  const [form, setForm] = useState({ name: "", email: "", phone: "", service: "HVAC", message: "" });
  const [status, setStatus] = useState<"idle" | "submitting" | "ok" | "fallback">("idle");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    try {
      await sendIntake({
        data: {
          name: form.name,
          email: form.email,
          phone: form.phone,
          service: form.message ? `${form.service} — ${form.message.slice(0, 90)}` : form.service,
        },
      });
      setStatus("ok");
      setForm({ name: "", email: "", phone: "", service: "HVAC", message: "" });
    } catch {
      const subject = encodeURIComponent(`Velo-Sys onboarding — ${form.service}`);
      const body = encodeURIComponent(
        `Name: ${form.name}\nEmail: ${form.email}\nPhone: ${form.phone}\nTrade: ${form.service}\n\nNotes:\n${form.message}`,
      );
      window.location.href = `mailto:ops@velosys.io?subject=${subject}&body=${body}`;
      setStatus("fallback");
    }
  }

  return (
    <>
      <section className="hairline-b bg-[#FAF9F6]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#1D4ED8]">
              Contact &amp; onboarding
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-5xl">
              Get in touch.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#52525B]">
              Tell us your trade and service area. We&apos;ll walk through your setup, ZIP codes,
              and open visit windows together before turning anything on.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-6 md:col-span-5">
              <div>
                <h2 className="text-xl font-semibold text-[#111827]">Direct email</h2>
                <p className="mt-2 text-sm text-[#52525B]">
                  Prefer email? Write straight to us with your trade, city, and how you currently
                  handle missed calls.
                </p>
                <a
                  href="mailto:ops@velosys.io"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#1D4ED8] hover:underline"
                >
                  <Mail className="h-4 w-4" />
                  ops@velosys.io
                </a>
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAF9F6] p-5">
                <p className="font-mono-rule text-xs font-medium uppercase text-[#71717A]">
                  Already set up?
                </p>
                <p className="mt-1.5 text-sm text-[#52525B]">
                  Sign in to configure your ZIPs, open visit slots, and shareable capture link.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link to="/login" className="btn-secondary">
                    Sign in
                  </Link>
                  <Link to="/pricing" className="btn-primary">
                    See pricing
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-[#FAF9F6] p-6 sm:p-8 md:col-span-7"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                    NAME *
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
                    EMAIL *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="alex@company.com"
                    className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  />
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

              <div>
                <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
                  NOTES (OPTIONAL)
                </label>
                <textarea
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Service area ZIPs, current phone provider, or questions..."
                  className="min-h-[100px] w-full resize-y rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={status === "submitting"}
                className="btn-primary w-full"
              >
                {status === "submitting" ? "Sending..." : "Send request"}
                <Send className="h-4 w-4" />
              </button>

              {status === "ok" && (
                <p className="text-center text-xs font-medium text-[#059669]">
                  Received — we&apos;ll follow up shortly.
                </p>
              )}
              {status === "fallback" && (
                <p className="text-center text-xs text-[#1D4ED8]">
                  Opened your email draft to ops@velosys.io.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}