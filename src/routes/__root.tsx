import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/hooks/use-auth";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
      <div className="max-w-md text-center">
        <p className="font-mono-rule text-xs uppercase tracking-[0.14em] text-[#1D4ED8]">
          Error 404
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#111827]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#52525B]">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link to="/" className="btn-primary">
            Back to Velo-Sys
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
      <div className="max-w-md text-center">
        <p className="font-mono-rule text-xs uppercase tracking-[0.14em] text-[#DC2626]">
          Runtime error
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#111827]">
          This page didn&apos;t load
        </h1>
        <p className="mt-2 text-sm text-[#52525B]">
          Something went wrong on our end. Try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-primary"
          >
            Try again
          </button>
          <a href="/" className="btn-secondary">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Velo-Sys — Rules-Based Lead Response for Local Trades" },
      {
        name: "description",
        content:
          "Rules-only SMS lead response, service-area ZIP checks, open slot booking, and emergency handoffs for local home-service trades.",
      },
      { name: "author", content: "Velo-Sys" },
      { property: "og:title", content: "Velo-Sys — Lead Response for Local Trades" },
      {
        property: "og:description",
        content:
          "Missed calls and web leads handled by plain rules — not AI guesswork.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
] as const;

function Nav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E4E7] bg-[#FAF9F6]/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-[#111827] no-underline">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#111827] font-mono-rule text-xs font-bold text-white">
            VS
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Velo-Sys</span>
          <span className="hidden border-l border-[#E4E4E7] pl-2.5 font-mono-rule text-xs text-[#71717A] sm:inline-block">
            For local trades
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive =
              location.pathname === item.to ||
              (item.to !== "/" && location.pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  isActive
                    ? "font-medium text-[#111827]"
                    : "text-[#52525B] transition-colors hover:text-[#111827]"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/login"
            className="hidden items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            to="/contact"
            className="hidden items-center justify-center rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] sm:inline-flex"
          >
            Request access
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#111827] md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E4E4E7] bg-[#FAF9F6] md:hidden">
          <div className="space-y-1 px-4 py-4">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? "bg-white text-[#111827] border border-[#E4E4E7]"
                      : "text-[#52525B] hover:bg-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#E4E4E7] pt-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary w-full"
              >
                Sign in
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="btn-primary w-full"
              >
                Request access
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-[#E4E4E7] bg-[#FAF9F6]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2.5 text-[#111827]">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#111827] font-mono-rule text-xs font-bold text-white">
                VS
              </span>
              <span className="text-[15px] font-semibold tracking-tight">Velo-Sys</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#52525B]">
              Rules-based missed-call text-back, web lead intake, service-area checks, and owner
              alerts built for local home-service trades.
            </p>
          </div>

          <div>
            <h4 className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#71717A]">
              Pages
            </h4>
            <ul className="mt-3 space-y-2.5">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-sm text-[#52525B] transition-colors hover:text-[#111827]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-mono-rule text-xs font-medium uppercase tracking-[0.14em] text-[#71717A]">
              Account &amp; Contact
            </h4>
            <ul className="mt-3 space-y-2.5 text-sm text-[#52525B]">
              <li>
                <Link to="/login" className="transition-colors hover:text-[#111827]">
                  Owner sign in
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition-colors hover:text-[#111827]">
                  Dashboard
                </Link>
              </li>
              <li>
                <a
                  href="mailto:ops@velosys.io"
                  className="text-[#1D4ED8] transition-colors hover:underline"
                >
                  ops@velosys.io
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E4E4E7] pt-6 text-xs text-[#71717A] sm:flex-row">
          <p>&copy; 2026 Velo-Sys &middot; Rules-based lead response for local trades</p>
          <p className="font-mono-rule">Plain rules &middot; No AI guesswork</p>
        </div>
      </div>
    </footer>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const location = useLocation();
  const hideChrome =
    location.pathname.startsWith("/dashboard") ||
    location.pathname.startsWith("/capture/") ||
    location.pathname.startsWith("/login");

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <div className="min-h-screen bg-[#FAF9F6] text-[#111827]">
          {!hideChrome && <Nav />}
          <main>
            <Outlet />
          </main>
          {!hideChrome && <Footer />}
        </div>
      </AuthProvider>
    </QueryClientProvider>
  );
}