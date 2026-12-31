import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Building2 } from "lucide-react";
import { createOrganization } from "@/lib/organizations";
import { useOrg } from "@/hooks/use-org";
import { friendlyError } from "@/lib/friendly-error";

export function Onboarding({ onComplete }: { onComplete?: () => void }) {
  const create = useServerFn(createOrganization);
  const { refetch, setActiveOrgId } = useOrg();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: (payload: { name: string }) => create({ data: payload as never }),
    onSuccess: (org) => {
      refetch();
      if (org?.id) setActiveOrgId(org.id);
      onComplete?.();
    },
    onError: (e) => {
      setError(friendlyError(e, "Could not create business"));
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Business name is required");
      return;
    }
    mut.mutate({ name: name.trim() });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#111827] font-mono-rule text-sm font-bold text-white">
            LS
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#111827]">
            Set up your business
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Create your Lone Star Reply workspace. You can set your service ZIPs and open times next.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-white p-7 shadow-[0_1px_2px_rgba(17,24,39,0.04),0_12px_28px_rgba(17,24,39,0.05)]"
        >
          <div>
            <label className="font-mono-rule mb-1.5 block text-xs text-[#52525B]">
              BUSINESS NAME *
            </label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Bayou City HVAC"
                className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] py-2.5 pl-10 pr-3 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
              {error}
            </p>
          )}

          <button type="submit" disabled={mut.isPending} className="btn-primary w-full">
            {mut.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Creating...
              </>
            ) : (
              "Create business & continue"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
