import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({
    meta: [
      { title: "Sign in — Lone Star Reply" },
      { name: "description", content: "Sign in to your Lone Star Reply workspace." },
    ],
  }),
});

// Google sign-in has to be switched on in Supabase first, so the button is hidden until then.
const GOOGLE_LOGIN = import.meta.env.VITE_GOOGLE_LOGIN === "true";

function LoginPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      navigate({ to: "/dashboard" });
    }
  }, [loading, session, navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + "/dashboard" },
        });
        if (error) throw error;
        setNotice("Check your email to confirm your account, then sign in.");
        setMode("signin");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    setNotice(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/dashboard",
        },
      });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5 text-[#111827]">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#111827] font-mono-rule text-xs font-bold text-white">
            LS
          </span>
          <span className="text-lg font-semibold tracking-tight">Lone Star Reply</span>
        </Link>

        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-7 shadow-[0_1px_2px_rgba(17,24,39,0.04),0_12px_28px_rgba(17,24,39,0.05)] sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            {mode === "signin" ? "Sign in to your workspace" : "Create your Lone Star Reply account"}
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            {mode === "signin"
              ? "Manage your leads, service ZIPs, open times, and capture link."
              : "Set up your business workspace in under a minute."}
          </p>

          {GOOGLE_LOGIN && (
            <>
              <button type="button" onClick={google} className="btn-secondary mt-6 w-full">
                <GoogleIcon /> Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-[#71717A]">
                <div className="h-px flex-1 bg-[#E4E4E7]" />
                <span>or</span>
                <div className="h-px flex-1 bg-[#E4E4E7]" />
              </div>
            </>
          )}

          <form onSubmit={submit} className={GOOGLE_LOGIN ? "space-y-3.5" : "mt-6 space-y-3.5"}>
            <div>
              <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">EMAIL</label>
              <input
                type="email"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="font-mono-rule mb-1 block text-xs text-[#52525B]">PASSWORD</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>

            {notice && (
              <p className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
                {notice}
              </p>
            )}
            {error && (
              <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === "signin" ? "Sign in" : "Create account"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#52525B]">
            {mode === "signin" ? (
              <>
                New here?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1S8.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.9 3.5 14.7 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}
