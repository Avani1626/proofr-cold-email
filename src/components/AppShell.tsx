"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { cx } from "./ui";

const STEPS = [
  { href: "/background", label: "Background", n: "01" },
  { href: "/people", label: "People", n: "02" },
  { href: "/emails", label: "Emails", n: "03" },
  { href: "/outreach", label: "Outreach", n: "04" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [hydrated, setHydrated] = useState(false);
  const { cvText, selected, outreach } = useApp();

  // The store is read from localStorage in the browser; wait for it so the
  // server-rendered HTML and the first browser render match.
  useEffect(() => setHydrated(true), []);

  const done: Record<string, boolean> = {
    "/background": !!cvText,
    "/people": selected.length > 0,
    "/emails": Object.values(outreach).some((o) => !["not_contacted", "drafted"].includes(o.status)),
    "/outreach": Object.values(outreach).some((o) => ["replied", "call_booked"].includes(o.status)),
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 md:px-8">
          <Link href="/" className="serif shrink-0 text-[19px] font-semibold tracking-tight">
            Common Ground
          </Link>
          <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            {STEPS.map((s) => {
              const active = path.startsWith(s.href);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  className={cx(
                    "flex shrink-0 items-baseline gap-1.5 border-b-2 px-2.5 py-4 text-sm transition-colors",
                    active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  <span className={cx("font-mono text-[11px]", hydrated && done[s.href] ? "text-good" : "text-faint")}>
                    {hydrated && done[s.href] ? "✓" : s.n}
                  </span>
                  {s.label}
                </Link>
              );
            })}
          </nav>
          <Link
            href="/open-source"
            className={cx("hidden shrink-0 text-sm md:block", path.startsWith("/open-source") ? "text-ink underline underline-offset-4" : "text-muted hover:text-ink")}
          >
            Contribute
          </Link>
          <Link
            href="/database"
            className={cx("hidden shrink-0 text-sm md:block", path.startsWith("/database") ? "text-ink underline underline-offset-4" : "text-muted hover:text-ink")}
          >
            Database
          </Link>
          <span className="hidden shrink-0 border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted lg:inline" title="No email ever goes to a real founder">
            Test mode
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8">
        {hydrated ? children : <div className="h-40 animate-pulse bg-line/40" />}
      </main>

      <footer className="mx-auto max-w-6xl px-4 md:px-8">
        <p className="border-t border-line py-6 text-xs text-muted">
          Runs in your browser: your CV never leaves this device. Test mode: every send goes to your own address, never to a founder.
        </p>
      </footer>
    </div>
  );
}
