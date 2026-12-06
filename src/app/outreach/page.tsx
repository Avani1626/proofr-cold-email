"use client";
import { Download } from "lucide-react";
import { useMemo } from "react";
import { Badge, Button, Empty, LinkButton, PageHeader, cx } from "@/components/ui";
import { STATUS_LABEL, useApp } from "@/lib/store";
import type { OutreachStatus } from "@/lib/types";
import { useRanked } from "@/lib/useRanked";

const ORDER: OutreachStatus[] = ["drafted", "sent", "replied", "call_booked", "no_reply"];
const TONE: Record<OutreachStatus, "neutral" | "brand" | "good" | "warn"> = {
  not_contacted: "neutral",
  drafted: "neutral",
  sent: "brand",
  replied: "good",
  call_booked: "good",
  no_reply: "warn",
};

const day = 86400000;
const fmt = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "-");

export default function OutreachPage() {
  const { outreach, setStatus, setFollowUp } = useApp();
  const { byId } = useRanked();
  const rows = useMemo(
    () =>
      Object.values(outreach)
        .filter((o) => o.status !== "not_contacted" && byId.has(o.founderId))
        .sort((a, b) => (b.history.at(-1)?.at ?? 0) - (a.history.at(-1)?.at ?? 0)),
    [outreach, byId],
  );
  const counts = ORDER.map((s) => ({ s, n: rows.filter((r) => r.status === s).length }));
  const sent = rows.filter((r) => ["sent", "replied", "call_booked", "no_reply"].includes(r.status)).length;
  const replied = rows.filter((r) => ["replied", "call_booked"].includes(r.status)).length;
  const due = rows.filter((r) => r.status === "sent" && r.followUpAt && r.followUpAt <= Date.now());

  function exportCsv() {
    const header = ["Founder", "Company", "Status", "Sent", "Follow up", "Note"];
    const lines = rows.map((r) => {
      const p = byId.get(r.founderId)!;
      return [p.founder.name, p.startup.name, STATUS_LABEL[r.status], fmt(r.sentAt), fmt(r.followUpAt), r.note ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "outreach.csv";
    a.click();
  }

  if (!rows.length)
    return (
      <Empty title="Nothing to track yet.">
        <p className="text-sm text-muted">Once you draft or send an email, it shows up here.</p>
        <LinkButton href="/people">Find people</LinkButton>
      </Empty>
    );

  const field = "h-8 rounded-sm border border-transparent bg-transparent px-1.5 text-[13px] hover:border-line focus:border-ink focus:outline-none";

  return (
    <div>
      <PageHeader
        step="Step 04"
        title="Outreach"
        subtitle="Everyone you have drafted or written to, with what happened next. Saved in this browser only."
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </Button>
        }
      />

      <dl className="mb-8 grid grid-cols-3 border-y border-line md:grid-cols-6">
        {counts.map(({ s, n }) => (
          <div key={s} className="border-r border-line px-4 py-3 first:pl-0">
            <dt className="label">{STATUS_LABEL[s]}</dt>
            <dd className="serif mt-1 text-3xl tnum">{n}</dd>
          </div>
        ))}
        <div className="px-4 py-3">
          <dt className="label">Reply rate</dt>
          <dd className="serif mt-1 text-3xl tnum">{sent ? `${Math.round((replied / sent) * 100)}%` : "–"}</dd>
        </div>
      </dl>

      {due.length > 0 && (
        <p className="mb-6 border-l-2 border-warn pl-3 text-sm text-warn">
          <span className="font-medium">Follow-up due:</span> {due.map((r) => byId.get(r.founderId)?.founder.name).join(", ")}. One short, polite nudge is fine; more than
          two is too many.
        </p>
      )}

      <div className="overflow-x-auto border-t border-ink">
        <table className="w-full text-sm">
          <thead className="label border-b border-line text-left">
            <tr>
              <th className="py-2.5 pr-4 font-normal">Person</th>
              <th className="py-2.5 pr-4 font-normal">Status</th>
              <th className="py-2.5 pr-4 font-normal">Sent</th>
              <th className="py-2.5 pr-4 font-normal">Follow up</th>
              <th className="py-2.5 font-normal">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const p = byId.get(r.founderId)!;
              const overdue = r.status === "sent" && r.followUpAt && r.followUpAt <= Date.now();
              return (
                <tr key={r.founderId} className="border-b border-line align-middle">
                  <td className="py-3 pr-4">
                    <div className="font-medium">{p.founder.name}</div>
                    <div className="text-[13px] text-muted">{p.startup.name}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="flex items-center gap-1">
                      <Badge tone={TONE[r.status]}>{""}</Badge>
                      <select
                        aria-label="Change status"
                        value={r.status}
                        onChange={(e) => setStatus(r.founderId, e.target.value as OutreachStatus)}
                        className={cx(field, "cursor-pointer")}
                      >
                        {ORDER.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-muted tnum">{fmt(r.sentAt)}</td>
                  <td className={cx("py-3 pr-4", overdue ? "text-warn" : "text-muted")}>
                    <input
                      type="date"
                      aria-label="Follow-up date"
                      value={r.followUpAt ? new Date(r.followUpAt).toISOString().slice(0, 10) : ""}
                      onChange={(e) => setFollowUp(r.founderId, e.target.value ? new Date(e.target.value).getTime() + day / 2 : undefined)}
                      className={cx(field, "font-mono text-xs")}
                    />
                  </td>
                  <td className="py-3">
                    <input
                      defaultValue={r.note ?? ""}
                      onBlur={(e) => setStatus(r.founderId, r.status, e.target.value)}
                      placeholder="Add a note"
                      aria-label="Note"
                      className={cx(field, "w-full min-w-40 placeholder:text-faint")}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
