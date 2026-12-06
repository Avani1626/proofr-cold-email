"use client";
import { useMemo, useState } from "react";
import { Badge, Card, PageHeader, cx } from "@/components/ui";
import checks from "@/data/fact-checks.json";
import emailChecks from "@/data/email-checks.json";
import { STARTUPS } from "@/data/startups";
import { PROVIDER_NOTES, type DomainCheck } from "@/lib/emailFinder";

const DOMAINS = new Map((emailChecks as { domains: DomainCheck[] }).domains.map((d) => [d.domain, d]));
const SUMMARY = (checks as { summary: { facts: number; verified: number } }).summary;
const PROVIDERS = (emailChecks as { summary: Record<string, number> }).summary;

export default function DatabasePage() {
  const [region, setRegion] = useState<"all" | "India" | "Global">("all");
  const [sector, setSector] = useState("all");
  const sectors = useMemo(() => [...new Set(STARTUPS.map((s) => s.sector))].sort(), []);
  const list = STARTUPS.filter((s) => (region === "all" || (s.region ?? "India") === region) && (sector === "all" || s.sector === sector));
  const founders = STARTUPS.reduce((n, s) => n + s.founders.length, 0);
  const india = STARTUPS.filter((s) => (s.region ?? "India") === "India").length;

  return (
    <div>
      <PageHeader
        title="Startup database & email method"
        subtitle="The pool of companies and founders the tool recommends from. Hand-curated from public sources, fact-checked where possible."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Startups" value={STARTUPS.length} note={`${india} India · ${STARTUPS.length - india} global`} />
        <Stat label="Founders" value={founders} />
        <Stat label="Facts verified on Wikipedia" value={`${SUMMARY.verified}/${SUMMARY.facts}`} note="others: public sources" />
        <Stat label="Domains with working mail (MX)" value={`${DOMAINS.size}/${STARTUPS.length}`} note={Object.entries(PROVIDERS).map(([k, v]) => `${v} ${k}`).join(" · ")} />
      </div>

      <Card className="mb-6 p-5 text-sm leading-relaxed">
        <h2 className="mb-2 font-medium">How founder emails are found and checked</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-muted">
          <li>
            <span className="text-ink">Domain</span>: from the company's own website (stored for every startup).
          </li>
          <li>
            <span className="text-ink">Mail server check (done, free)</span>: a DNS lookup of the domain's MX record via Google's public DNS-over-HTTPS. No MX means no email at all.
            It also tells us the provider, which decides how reliable the next step is.
          </li>
          <li>
            <span className="text-ink">Pattern guesses</span>: first@, first.last@, firstlast@, flast@… ranked by how common they are for founders (first@ is most common at small startups).
          </li>
          <li>
            <span className="text-ink">Mailbox check (SMTP, needs port 25)</span>: connect to the mail server, ask whether each guessed address exists (RCPT TO), and send nothing. We also ask about a random
            address: if that's "accepted" too, the server is a catch-all and can't confirm anything. Implemented in <code>scripts/find-emails.ts --smtp</code>; it must run from a small VPS because home and cloud networks block port 25.
          </li>
          <li>
            <span className="text-ink">Public-source confirmation</span> for catch-all and gateway domains: the founder's address published on the company site, a talk, a GitHub profile or a press release.
          </li>
        </ol>
        <p className="mt-3 text-muted">
          <span className="font-medium text-ink">Cost per 1,000 founders:</span> about $0 for DNS + patterns; ~$5 a month for a VPS running SMTP checks (thousands per day,
          rate-limited). Commercial finders/verifiers (Hunter, NeverBounce, ZeroBounce…) typically cost tens of dollars per 1,000 lookups: see the methodology doc for the comparison.
        </p>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm">
          {(["all", "India", "Global"] as const).map((r) => (
            <button key={r} onClick={() => setRegion(r)} className={cx("rounded-md px-3 py-1.5", region === r ? "bg-brand-soft font-medium text-brand" : "text-muted")}>
              {r === "all" ? "All" : r}
            </button>
          ))}
        </div>
        <select value={sector} onChange={(e) => setSector(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2 text-sm">
          <option value="all">All sectors</option>
          {sectors.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="text-sm text-muted">{list.length} startups</span>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-canvas text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Startup</th>
              <th className="px-4 py-3">Sector</th>
              <th className="hidden px-4 py-3 md:table-cell">City · stage</th>
              <th className="px-4 py-3">Founders</th>
              <th className="hidden px-4 py-3 lg:table-cell">Why it's on the list</th>
              <th className="px-4 py-3">Mail</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const d = DOMAINS.get(s.domain);
              return (
                <tr key={s.id} className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-3">
                    <a href={s.website} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                      {s.name}
                    </a>
                    <div className="mt-1 flex gap-1">
                      <Badge tone={s.region === "Global" ? "warn" : "neutral"}>{s.region ?? "India"}</Badge>
                      {s.workMode === "remote-first" && <Badge tone="good">remote-first</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{s.sector}</td>
                  <td className="hidden px-4 py-3 text-muted md:table-cell">
                    {s.city}
                    <div className="text-xs">{s.stage}</div>
                  </td>
                  <td className="px-4 py-3">{s.founders.map((f) => f.name).join(", ")}</td>
                  <td className="hidden max-w-xs px-4 py-3 text-xs text-muted lg:table-cell">{s.whyHere}</td>
                  <td className="px-4 py-3">
                    {d ? (
                      <span title={PROVIDER_NOTES[d.provider]}>
                        <Badge tone={d.provider === "Google Workspace" || d.provider === "Zoho" ? "good" : "warn"}>{d.provider}</Badge>
                      </span>
                    ) : (
                      <Badge>unchecked</Badge>
                    )}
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

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {note && <div className="mt-1 text-xs text-muted">{note}</div>}
    </Card>
  );
}
