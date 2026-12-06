"use client";
import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ProfilePanel } from "@/components/ProfilePanel";
import { Avatar, Badge, Button, Card, Empty, LinkButton, PageHeader, cx } from "@/components/ui";
import { STATUS_LABEL, useApp, type RegionFilter } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { useRanked } from "@/lib/useRanked";

export default function PeoplePage() {
  const router = useRouter();
  const { cvText, region, setRegion, onePerCompany, setOnePerCompany, selected, toggleSelected, setSelected, outreach } = useApp();
  const { ranked } = useRanked();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<RankedPerson | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return ranked;
    return ranked.filter((p) =>
      [p.founder.name, p.startup.name, p.startup.sector, p.startup.city, ...p.startup.tags, ...p.reasons.map((r) => r.label)]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [ranked, q]);

  if (!cvText)
    return (
      <Empty title="Add your background first">
        <p className="text-sm text-muted">We rank founders by what they have in common with you, so we need your CV.</p>
        <LinkButton href="/background">Upload your CV</LinkButton>
      </Empty>
    );

  const topIds = rows.slice(0, 10).map((p) => p.founder.id);

  return (
    <div>
      <PageHeader
        title="People"
        subtitle={
          <>
            <span className="font-medium text-ink">{rows.length}</span> founders ranked for you, best match first.
          </>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSelected(Array.from(new Set([...selected, ...topIds])))}>
              Select top 10
            </Button>
            <Button size="sm" disabled={!selected.length} onClick={() => router.push("/emails")}>
              Write {selected.length || ""} email{selected.length === 1 ? "" : "s"} <ArrowRight size={14} />
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, company, sector, skill…"
            className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm">
          {(["all", "India", "Global"] as RegionFilter[]).map((r) => (
            <button
              key={r}
              onClick={() => setRegion(r)}
              className={cx("rounded-md px-3 py-1.5", region === r ? "bg-brand-soft font-medium text-brand" : "text-muted hover:text-ink")}
            >
              {r === "all" ? "All" : r === "Global" ? "Global (remote)" : "India"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onePerCompany} onChange={(e) => setOnePerCompany(e.target.checked)} className="accent-brand" />
          Best contact per company
        </label>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-canvas text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="w-10 px-4 py-3" />
                <th className="px-2 py-3">Rank</th>
                <th className="px-4 py-3">Person</th>
                <th className="hidden px-4 py-3 lg:table-cell">Role</th>
                <th className="px-4 py-3">Company</th>
                <th className="hidden px-4 py-3 md:table-cell">Location</th>
                <th className="px-4 py-3">Connection</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => {
                const isSel = selected.includes(p.founder.id);
                const status = outreach[p.founder.id]?.status;
                return (
                  <tr
                    key={p.founder.id}
                    onClick={() => setOpen(p)}
                    className={cx("cursor-pointer border-b border-line last:border-0 hover:bg-canvas", isSel && "bg-brand-soft/40")}
                  >
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.founder.name}`}
                        checked={isSel}
                        onChange={() => toggleSelected(p.founder.id)}
                        className="accent-brand"
                      />
                    </td>
                    <td className="px-2 py-3 font-medium text-muted">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={p.founder.name} size={32} />
                        <div>
                          <div className="font-medium">{p.founder.name}</div>
                          {status && status !== "not_contacted" && <div className="text-xs text-good">{STATUS_LABEL[status]}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-muted lg:table-cell">{p.founder.role}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.startup.name}</div>
                      <div className="text-xs text-muted">{p.startup.sector}</div>
                    </td>
                    <td className="hidden px-4 py-3 text-muted md:table-cell">{p.startup.city}</td>
                    <td className="px-4 py-3">
                      {p.reasons[0] ? (
                        <div className="flex items-center gap-1.5">
                          <Badge tone={["school", "company", "city", "hometown"].includes(p.reasons[0].kind) ? "good" : "brand"}>{p.reasons[0].label}</Badge>
                          {p.reasons.length > 1 && <span className="text-xs text-muted">+{p.reasons.length - 1}</span>}
                        </div>
                      ) : (
                        <span className="text-xs text-muted">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-xs text-muted">
        Green connections are personal (same college, company, city). Blue ones are relevance (your skills match what they build).
      </p>

      {open && (
        <ProfilePanel
          person={open}
          onClose={() => setOpen(null)}
          selected={selected.includes(open.founder.id)}
          onToggle={() => toggleSelected(open.founder.id)}
        />
      )}
    </div>
  );
}
