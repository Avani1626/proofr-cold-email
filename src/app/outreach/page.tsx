"use client";
import { Download } from "lucide-react";
import { useMemo } from "react";
import { Avatar, Badge, Button, Card, Empty, LinkButton, PageHeader, cx } from "@/components/ui";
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
      <Empty title="Nothing to track yet">
        <p className="text-sm text-muted">Once you draft or send an email it shows up here.</p>
        <LinkButton href="/people">Find people</LinkButton>
      </Empty>
    );

  return (
    <div>
      <PageHeader
        title="Outreach"
        subtitle={`${sent} sent · ${replied} replied${sent ? ` (${Math.round((replied / sent) * 100)}% reply rate)` : ""}`}
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {counts.map(({ s, n }) => (
          <Card key={s} className="p-4">
            <div className="text-xs text-muted">{STATUS_LABEL[s]}</div>
            <div className="mt-1 text-2xl font-semibold">{n}</div>
          </Card>
        ))}
      </div>

      {due.length > 0 && (
        <div className="mb-4 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">
          <span className="font-medium">{due.length} follow-up{due.length > 1 ? "s" : ""} due:</span>{" "}
          {due.map((r) => byId.get(r.founderId)?.founder.name).join(", ")}. A short, polite nudge 5 days after the first email roughly doubles replies.
        </div>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-canvas text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Person</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Sent</th>
              <th className="px-4 py-3">Follow up</th>
              <th className="px-4 py-3">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const p = byId.get(r.founderId)!;
              const overdue = r.status === "sent" && r.followUpAt && r.followUpAt <= Date.now();
              return (
                <tr key={r.founderId} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={p.founder.name} size={30} />
                      <div>
                        <div className="font-medium">{p.founder.name}</div>
                        <div className="text-xs text-muted">{p.startup.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Badge tone={TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                      <select
                        aria-label="Change status"
                        value={r.status}
                        onChange={(e) => setStatus(r.founderId, e.target.value as OutreachStatus)}
                        className="h-8 rounded-md border border-line bg-white px-2 text-xs"
                      >
                        {ORDER.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{fmt(r.sentAt)}</td>
                  <td className={cx("px-4 py-3", overdue ? "font-medium text-warn" : "text-muted")}>
                    <input
                      type="date"
                      aria-label="Follow-up date"
                      value={r.followUpAt ? new Date(r.followUpAt).toISOString().slice(0, 10) : ""}
                      onChange={(e) => setFollowUp(r.founderId, e.target.value ? new Date(e.target.value).getTime() + day / 2 : undefined)}
                      className="h-8 rounded-md border border-line bg-white px-2 text-xs"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      defaultValue={r.note ?? ""}
                      onBlur={(e) => setStatus(r.founderId, r.status, e.target.value)}
                      placeholder="Add a note"
                      className="h-8 w-full min-w-40 rounded-md border border-line bg-white px-2 text-xs"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
