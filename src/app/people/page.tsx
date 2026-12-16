"use client";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ProfilePanel } from "@/components/ProfilePanel";
import { Badge, Button, Empty, LinkButton, PageHeader, ScoreBar, cx } from "@/components/ui";
import { shortTitle } from "@/lib/match";
import { STATUS_LABEL, useApp, type RegionFilter } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { useRanked } from "@/lib/useRanked";

const PERSONAL = ["school", "company", "city", "hometown"];

export default function PeoplePage() {
  const router = useRouter();
  const { cvText, region, setRegion, onePerCompany, setOnePerCompany, selected, toggleSelected, setSelected, outreach } = useApp();
  const { ranked: rankedAll, jobs, fits, hiring } = useRanked();
  const [q, setQ] = useState("");
  const [hiringOnly, setHiringOnly] = useState(false);
  const ranked = useMemo(() => (hiringOnly ? rankedAll.filter((p) => hiring.has(p.startup.id)) : rankedAll), [rankedAll, hiring, hiringOnly]);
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
      <Empty title="Add your background first.">
        <p className="text-sm text-muted">Founders are ranked by what they have in common with you, so we need your CV.</p>
        <LinkButton href="/background">Upload your CV</LinkButton>
      </Empty>
    );

  const max = ranked[0]?.score ?? 1;
  const topIds = rows.slice(0, 10).map((p) => p.founder.id);

  return (
    <div>
      <PageHeader
        step="Step 02"
        title="People"
        subtitle={
          <>
            <span className="font-mono text-ink tnum">{rows.length}</span> founders, ranked by what you share with them. Click a row to see why.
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

      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by name, company, sector or skill"
          aria-label="Filter people"
          className="h-9 w-full max-w-sm rounded-md border border-line px-3 text-sm placeholder:text-faint"
        />
        <div className="flex items-center gap-4">
          {(["all", "India", "Global"] as RegionFilter[]).map((r) => (
            <button
              key={r}
              onClick={() => setRegion(r)}
              className={cx("pb-0.5", region === r ? "border-b border-ink text-ink" : "text-muted hover:text-ink")}
            >
              {r === "all" ? "All" : r === "Global" ? "Global, remote" : "India"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" checked={hiringOnly} onChange={(e) => setHiringOnly(e.target.checked)} className="accent-ink" />
          Hiring for you <span className="font-mono text-xs text-faint tnum">{new Set(rankedAll.filter((p) => hiring.has(p.startup.id)).map((p) => p.startup.id)).size}</span>
        </label>
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" checked={onePerCompany} onChange={(e) => setOnePerCompany(e.target.checked)} className="accent-ink" />
          One contact per company
        </label>
      </div>

      <div className="overflow-x-auto border-t border-ink">
        <table className="w-full text-sm">
          <thead className="label border-b border-line text-left">
            <tr>
              <th className="w-8 py-2.5 pr-2" />
              <th className="w-10 py-2.5 pr-2 font-normal">#</th>
              <th className="py-2.5 pr-4 font-normal">Person</th>
              <th className="py-2.5 pr-4 font-normal">Company</th>
              <th className="hidden py-2.5 pr-4 font-normal md:table-cell">Location</th>
              <th className="py-2.5 pr-4 font-normal">Strongest connection</th>
              <th className="hidden py-2.5 font-normal sm:table-cell">Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => {
              const isSel = selected.includes(p.founder.id);
              const status = outreach[p.founder.id]?.status;
              const top = p.reasons.find((r) => r.kind !== "hiring"); // the hiring line has its own spot
              return (
                <tr
                  key={p.founder.id}
                  onClick={() => setOpen(p)}
                  className={cx("cursor-pointer border-b border-line align-top transition-colors hover:bg-paper", isSel && "bg-paper")}
                >
                  <td className="py-3 pr-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${p.founder.name}`}
                      checked={isSel}
                      onChange={() => toggleSelected(p.founder.id)}
                      className="mt-0.5 accent-ink"
                    />
                  </td>
                  <td className="py-3 pr-2 font-mono text-xs text-muted tnum">{String(i + 1).padStart(2, "0")}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium">{p.founder.name}</div>
                    <div className="text-[13px] text-muted">
                      {p.founder.role}
                      {status && status !== "not_contacted" && <span className="ml-2 text-good">· {STATUS_LABEL[status]}</span>}
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <div>{p.startup.name}</div>
                    <div className="text-[13px] text-muted">{p.startup.sector}</div>
                    {hiring.get(p.startup.id) && (
                      <div className="mt-1 font-mono text-[11px] text-good" title={hiring.get(p.startup.id)!.job.title}>
                        hiring · {shortTitle(hiring.get(p.startup.id)!.job.title)}
                      </div>
                    )}
                  </td>
                  <td className="hidden py-3 pr-4 text-muted md:table-cell">{p.startup.city}</td>
                  <td className="py-3 pr-4">
                    {top ? (
                      <span className="flex flex-wrap items-center gap-x-2">
                        <Badge tone={PERSONAL.includes(top.kind) ? "good" : "brand"}>{top.label}</Badge>
                        {p.reasons.length > 1 && <span className="font-mono text-xs text-faint">+{p.reasons.length - 1} more</span>}
                      </span>
                    ) : (
                      <span className="text-faint">None found</span>
                    )}
                  </td>
                  <td className="hidden py-3 sm:table-cell">
                    <ScoreBar value={p.score} max={max} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-muted">
        <Badge tone="good">Personal: same college, company or city</Badge>
        <Badge tone="brand">Relevance: your work matches what they build</Badge>
        <span className="font-mono text-xs text-good">hiring · open role that fits you, from their public job board</span>
      </p>

      {open && (
        <ProfilePanel
          person={open}
          onClose={() => setOpen(null)}
          selected={selected.includes(open.founder.id)}
          onToggle={() => toggleSelected(open.founder.id)}
          fits={fits.get(open.startup.id)}
          board={jobs.boards[open.startup.id]}
          jobsAsOf={jobs.fetchedAt}
        />
      )}
    </div>
  );
}
