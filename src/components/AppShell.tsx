"use client";
import { Database, FileUser, Mail, Send, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { cx } from "./ui";

const NAV = [
  { href: "/background", label: "Background", icon: FileUser, step: 1 },
  { href: "/people", label: "People", icon: Users, step: 2 },
  { href: "/emails", label: "Emails", icon: Mail, step: 3 },
  { href: "/outreach", label: "Outreach", icon: Send, step: 4 },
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
    "/emails": Object.values(outreach).some((o) => o.status !== "not_contacted" && o.status !== "drafted"),
    "/outreach": Object.values(outreach).some((o) => ["replied", "call_booked"].includes(o.status)),
  };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-white px-3 py-5 md:flex">
        <Link href="/" className="mb-8 flex items-center gap-2 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-white">CG</span>
          <span className="font-semibold tracking-tight">Common Ground</span>
          <span className="ml-auto rounded bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line">test mode</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => {
            const active = path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                  active ? "bg-brand-soft font-medium text-brand" : "text-muted hover:bg-canvas hover:text-ink",
                )}
              >
                <n.icon size={16} />
                <span>{n.label}</span>
                {hydrated && done[n.href] ? (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-good" aria-label="done" />
                ) : (
                  <span className="ml-auto text-xs text-muted/60">{n.step}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 border-t border-line pt-4">
          <Link
            href="/database"
            className={cx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
              path.startsWith("/database") ? "bg-brand-soft font-medium text-brand" : "text-muted hover:bg-canvas hover:text-ink",
            )}
          >
            <Database size={16} /> Database & emails
          </Link>
        </div>
        <p className="mt-auto px-2 text-xs leading-relaxed text-muted">
          Runs fully in your browser. Your CV never leaves this device. No emails go to real founders: every send goes to your own test address.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* mobile nav */}
        <nav className="flex gap-1 overflow-x-auto border-b border-line bg-white px-3 py-2 md:hidden">
          {[...NAV, { href: "/database", label: "Database", icon: Database, step: 5 }].map((n) => (
            <Link key={n.href} href={n.href} className={cx("rounded-md px-3 py-1.5 text-sm", path.startsWith(n.href) ? "bg-brand-soft text-brand" : "text-muted")}>
              {n.label}
            </Link>
          ))}
        </nav>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">{hydrated ? children : <div className="h-40 animate-pulse rounded-xl bg-white" />}</main>
      </div>
    </div>
  );
}
