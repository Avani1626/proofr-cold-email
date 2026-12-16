"use client";
import { useMemo, useState } from "react";
import { Badge, PageHeader, cx } from "@/components/ui";
import checks from "@/data/fact-checks.json";
import emailChecks from "@/data/email-checks.json";
import { STARTUPS } from "@/data/startups";
import { PROVIDER_NOTES, type DomainCheck } from "@/lib/emailFinder";
import { publicBoardPage } from "@/lib/jobs";
import { useJobs } from "@/lib/useJobs";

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
  const jobs = useJobs();
  const withBoard = Object.keys(jobs.boards).length;
  const engRoles = Object.values(jobs.boards).reduce((n, b) => n + b.jobs.length, 0);

  return (
    <div>
      <PageHeader
        title="The startup database"
        subtitle="The companies and founders the tool recommends from. Picked by hand from public sources, and fact-checked where a public record exists."
      />

      <dl className="mb-10 grid grid-cols-2 border-y border-line md:grid-cols-5">
        <Stat label="Startups" value={STARTUPS.length} note={`${india} in India, ${STARTUPS.length - india} global`} />
        <Stat label="Founders" value={founders} />
        <Stat label="Facts checked on Wikipedia" value={`${SUMMARY.verified}/${SUMMARY.facts}`} note="The rest come from company sites and press." />
        <Stat
          label="Public job boards"
          value={`${withBoard}/${STARTUPS.length}`}
          note={`${engRoles} engineering openings, ${jobs.source === "live" ? "live" : "snapshot"} as of ${new Date(jobs.fetchedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`}
        />
        <Stat label="Domains that accept mail" value={`${DOMAINS.size}/${STARTUPS.length}`} note={Object.entries(PROVIDERS).map(([k, v]) => `${v} ${k}`).join(", ")} />
      </dl>

      <section className="mb-10 grid gap-8 md:grid-cols-[220px_1fr]">
        <h2 className="text-xl font-semibold leading-snug">How founder emails are found and checked</h2>
        <div className="max-w-2xl text-[15px] leading-relaxed">
          <ol className="space-y-3">
            {[
              ["Domain", "Taken from the company's own website, stored for every startup."],
              ["Mail server check", "A DNS lookup of the domain's MX record through Google's public DNS-over-HTTPS. No MX record means the domain takes no email. It also tells us the mail provider, which decides how far the next steps can be trusted. Free, and already done for every startup."],
              ["Pattern guesses", "first@, first.last@, firstlast@, flast@ and so on, ordered by how often founders at small companies use them. first@ is the most common."],
              ["Mailbox check", "Connect to the mail server and ask whether each guessed address exists (RCPT TO), without sending anything. We also ask about a made-up address: if that is accepted too, the server accepts everything and can confirm nothing. Written in scripts/find-emails.ts --smtp. It needs port 25, which home and cloud networks block, so it has to run from a small VPS."],
              ["Public confirmation", "For servers that accept everything: the founder's address as published on the company site, a talk, a GitHub profile or a press release."],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[28px_1fr]">
                <span className="font-mono text-xs leading-6 text-faint">0{i + 1}</span>
                <span>
                  <span className="font-medium">{t}.</span> <span className="text-muted">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-l-2 border-ink pl-3 text-sm text-muted">
            <span className="font-medium text-ink">Cost per 1,000 founders:</span> about $0 for DNS and patterns, plus about $5 a month for a VPS that runs the mailbox
            checks slowly. Paid finders and verifiers (Hunter, NeverBounce, ZeroBounce) cost from a few dollars to tens of dollars per 1,000. The methodology doc compares them.
          </p>
        </div>
      </section>

      <section className="mb-10 grid gap-8 md:grid-cols-[220px_1fr]">
        <h2 className="text-xl font-semibold leading-snug">How hiring signals work</h2>
        <div className="max-w-2xl space-y-3 text-[15px] leading-relaxed text-muted">
          <p>
            Many startups publish their openings through free, public job feeds (Greenhouse, Lever and Ashby) that their own careers pages read from. A script tried
            likely board names for all {STARTUPS.length} startups and kept a board only if the company's own name or domain appears in its job descriptions. Four
            same-name boards belonging to other companies were rejected by hand.
          </p>
          <p>
            Each opening is sorted into a role family (platform, backend, full stack…) and a level, then matched to your CV and to where you can work from. A role that
            is "remote" but only inside the US does not count. When a startup is hiring for you, it ranks higher and your email names the role. The site re-reads the
            feeds every 6 hours; startups without a public feed say so instead of guessing.
          </p>
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <div className="flex items-center gap-4">
          {(["all", "India", "Global"] as const).map((r) => (
            <button key={r} onClick={() => setRegion(r)} className={cx("pb-0.5", region === r ? "border-b border-ink text-ink" : "text-muted hover:text-ink")}>
              {r === "all" ? "All" : r}
            </button>
          ))}
        </div>
        <select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          aria-label="Sector"
          className="h-9 rounded-md border border-line bg-paper px-2 text-sm"
        >
          <option value="all">All sectors</option>
          {sectors.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="font-mono text-xs text-muted tnum">{list.length} startups</span>
      </div>

      <div className="overflow-x-auto border-t border-ink">
        <table className="w-full text-sm">
          <thead className="label border-b border-line text-left">
            <tr>
              <th className="py-2.5 pr-4 font-normal">Startup</th>
              <th className="py-2.5 pr-4 font-normal">Sector</th>
              <th className="hidden py-2.5 pr-4 font-normal md:table-cell">City, stage</th>
              <th className="py-2.5 pr-4 font-normal">Founders</th>
              <th className="hidden py-2.5 pr-4 font-normal lg:table-cell">Why it's on the list</th>
              <th className="py-2.5 pr-4 font-normal">Hiring</th>
              <th className="py-2.5 font-normal">Mail</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const d = DOMAINS.get(s.domain);
              return (
                <tr key={s.id} className="border-b border-line align-top">
                  <td className="py-3 pr-4">
                    <a href={s.website} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
                      {s.name}
                    </a>
                    <div className="mt-0.5 font-mono text-[11px] text-muted">
                      {s.region ?? "India"}
                      {s.workMode === "remote-first" && <span className="text-good"> · remote-first</span>}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-muted">{s.sector}</td>
                  <td className="hidden py-3 pr-4 text-muted md:table-cell">
                    {s.city}
                    <div className="text-[13px] text-faint">{s.stage}</div>
                  </td>
                  <td className="py-3 pr-4">{s.founders.map((f) => f.name).join(", ")}</td>
                  <td className="hidden max-w-xs py-3 pr-4 text-[13px] leading-snug text-muted lg:table-cell">{s.whyHere}</td>
                  <td className="py-3 pr-4 text-[13px]">
                    {jobs.boards[s.id] ? (
                      <a href={publicBoardPage(jobs.boards[s.id])} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                        <span className="font-mono tnum">{jobs.boards[s.id].jobs.length}</span> eng. roles
                      </a>
                    ) : (
                      <span className="text-faint">no public feed</span>
                    )}
                  </td>
                  <td className="py-3">
                    {d ? (
                      <span title={PROVIDER_NOTES[d.provider]}>
                        <Badge tone={d.provider === "Google Workspace" || d.provider === "Zoho" ? "good" : "warn"}>{d.provider}</Badge>
                      </span>
                    ) : (
                      <Badge>not checked</Badge>
                    )}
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

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="border-r border-line px-4 py-4 first:pl-0 last:border-r-0">
      <dt className="label">{label}</dt>
      <dd className="serif mt-1 text-3xl tnum">{value}</dd>
      {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
    </div>
  );
}
