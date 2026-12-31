import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Loader2, Check } from "lucide-react";
import { friendlyError } from "@/lib/friendly-error";
import { captureLead } from "@/lib/leads.functions";

export const Route = createFileRoute("/capture/$orgId")({
  component: CapturePage,
  head: () => ({ meta: [{ title: "Request service — Lone Star Reply" }] }),
});

function CapturePage() {
  const { orgId } = Route.useParams();
  const send = useServerFn(captureLead);
  const [v, setV] = useState({
    name: "",
    email: "",
    phone: "",
    service: "",
    notes: "",
    sms_consent: false,
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await send({
        data: {
          org_id: orgId,
          name: v.name,
          email: v.email,
          phone: v.phone,
          service: v.service,
          notes: v.notes,
          sms_consent: v.sms_consent,
        },
      });
      setDone(true);
    } catch (e) {
      setErr(friendlyError(e, "Could not send your request. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#111827] font-mono-rule text-xs font-bold text-white">
            LS
          </span>
          <span className="text-base font-semibold tracking-tight text-[#111827]">
            Service request
          </span>
        </div>

        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-7 shadow-[0_1px_2px_rgba(17,24,39,0.04),0_12px_28px_rgba(17,24,39,0.05)] sm:p-8">
          {done ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                <Check className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#111827]">
                Request received.
              </h1>
              <p className="mt-2 text-sm text-[#52525B]">
                Thanks — we&apos;ve logged your details and will follow up shortly.
              </p>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
                Tell us what you need help with.
              </h1>
              <p className="mt-1.5 text-sm text-[#52525B]">
                Add a phone number or an email so we can reach you.
              </p>

              <form onSubmit={submit} className="mt-6 space-y-3.5">
                <div>
                  <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                    YOUR NAME *
                  </label>
                  <input
                    required
                    placeholder="Jordan Smith"
                    value={v.name}
                    onChange={(e) => setV({ ...v, name: e.target.value })}
                    className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                      PHONE
                    </label>
                    <input
                      type="tel"
                      placeholder="(713) 555-0148"
                      value={v.phone}
                      onChange={(e) => setV({ ...v, phone: e.target.value })}
                      className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                      EMAIL
                    </label>
                    <input
                      type="email"
                      placeholder="jordan@example.com"
                      value={v.email}
                      onChange={(e) => setV({ ...v, email: e.target.value })}
                      className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                    SERVICE NEEDED
                  </label>
                  <input
                    placeholder="e.g. AC not cooling, water heater leak"
                    value={v.service}
                    onChange={(e) => setV({ ...v, service: e.target.value })}
                    className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">
                    DETAILS (OPTIONAL)
                  </label>
                  <textarea
                    placeholder="ZIP code, urgency, or anything helpful to know..."
                    value={v.notes}
                    onChange={(e) => setV({ ...v, notes: e.target.value })}
                    className="min-h-[96px] w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#52525B]">
                  <input
                    type="checkbox"
                    checked={v.sms_consent}
                    onChange={(e) => setV({ ...v, sms_consent: e.target.checked })}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#1D4ED8]"
                  />
                  <span>
                    Text me about this request. Message and data rates may apply. Reply STOP to opt
                    out.
                  </span>
                </label>

                {err && (
                  <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                    {err}
                  </p>
                )}

                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send request"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
