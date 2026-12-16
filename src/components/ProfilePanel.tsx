"use client";
import { BadgeCheck, Building2, ExternalLink, GraduationCap, Mail, X } from "lucide-react";
import checks from "@/data/fact-checks.json";
import emailChecks from "@/data/email-checks.json";
import { candidates, PROVIDER_NOTES, type DomainCheck } from "@/lib/emailFinder";
import { publicBoardPage, REACH_LABEL, type BoardResult, type JobFit } from "@/lib/jobs";
import type { RankedPerson } from "@/lib/types";
import { Avatar, Badge, Button } from "./ui";

type FactCheck = { fact: string; status: "verified" | "unverified"; source?: string };
const FACTS = (checks as { founders: Record<string, FactCheck[]> }).founders;
const DOMAINS = new Map((emailChecks as { domains: DomainCheck[] }).domains.map((d) => [d.domain, d]));

function factStatus(founderId: string, fact: string) {
  return FACTS[founderId]?.find((c) => c.fact === fact);
}

export function ProfilePanel({
  person,
  onClose,
  selected,
  onToggle,
  fits,
  board,
  jobsAsOf,
}: {
  person: RankedPerson;
  onClose: () => void;
  selected: boolean;
  onToggle: () => void;
  fits?: JobFit[];
  board?: BoardResult;
  jobsAsOf?: string;
}) {
  const { founder: f, startup: s, reasons } = person;
  const domain = DOMAINS.get(s.domain);
  // Formats only ("first.last@domain"): we never publish a real person's guessed address.
  const formats = candidates(f.name, s.domain, s.stage)
    .slice(0, 4)
    .map((c) => ({ pattern: c.pattern, label: `${c.pattern}@${s.domain}` }));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/25" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={`${f.name} profile`}
        className="h-full w-full max-w-md overflow-y-auto border-l border-ink bg-paper"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start gap-3 border-b border-line bg-paper p-6">
          <Avatar name={f.name} size={44} />
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-semibold">{f.name}</h2>
            <p className="text-sm text-muted">
              {f.role} at {s.name}
            </p>
            <p className="text-xs text-muted">{f.location}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-8 p-6">
          {/* What you share */}
          <section>
            <h3 className="label mb-3">What you have in common</h3>
            {reasons.length ? (
              <ul className="flex flex-col gap-4">
                {reasons.map((r) => (
                  <li key={r.label} className="border-l-2 border-ink/70 pl-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{r.label}</span>
                      <span className="font-mono text-xs text-muted">+{r.weight}</span>
                    </div>
                    <p className="mt-0.5 text-muted">{r.detail}.</p>
                    {r.evidence && <p className="mt-1.5 bg-mark/50 px-1.5 py-1 text-[13px] text-ink">“{r.evidence}” <span className="text-muted">(your CV)</span></p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No strong overlap found. This founder is in the list for completeness.</p>
            )}
          </section>

          <OpenRoles fits={fits ?? []} board={board} website={s.website} asOf={jobsAsOf} />

          {/* Company */}
          <section>
            <h3 className="label mb-3">Company</h3>
            <div>
              <div className="flex items-center justify-between gap-2">
                <a href={s.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium hover:underline">
                  {s.name} <ExternalLink size={12} />
                </a>
                <Badge tone={s.region === "Global" ? "warn" : "neutral"}>{s.region ?? "India"}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">{s.oneLiner}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge>{s.sector}</Badge>
                <Badge>{s.city}</Badge>
                <Badge>{s.stage}</Badge>
                <Badge>Founded {s.founded}</Badge>
                {s.workMode && <Badge tone="good">{s.workMode}</Badge>}
              </div>
              {s.hiringNote && <p className="mt-2 text-xs text-muted">{s.hiringNote}</p>}
              <p className="mt-2 text-xs text-muted">
                <span className="font-medium text-ink">Why it's on the list:</span> {s.whyHere}
              </p>
            </div>
          </section>

          {/* Background */}
          <section>
            <h3 className="label mb-3">Experience</h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li className="flex gap-2">
                <Building2 size={16} className="mt-0.5 shrink-0 text-muted" />
                <span>
                  <span className="font-medium">{f.role}</span>, {s.name} <span className="text-muted">· {s.founded} – present</span>
                </span>
              </li>
              {f.experience.map((x) => (
                <FactRow key={x.company} founderId={f.id} fact={x.company} icon="company" text={`${x.title ? x.title + ", " : ""}${x.company}${x.detail ? ` (${x.detail})` : ""}`} />
              ))}
              {f.highlights?.map((h) => (
                <li key={h} className="pl-6 text-muted">
                  {h}
                </li>
              ))}
            </ul>
            <h3 className="label mb-3 mt-6">Education</h3>
            {f.education.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {f.education.map((e) => (
                  <FactRow key={e.school} founderId={f.id} fact={e.school} icon="school" text={`${e.school}${e.detail ? ` (${e.detail})` : ""}`} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Not publicly documented well enough to include. We leave it blank rather than guess.</p>
            )}
          </section>

          {/* Email */}
          <section>
            <h3 className="label mb-3">Email</h3>
            <div className="text-sm">
              <p className="mb-2 text-xs text-muted">Likely address formats at {s.domain}, most likely first:</p>
              <ul className="flex flex-col gap-1">
                {formats.map((g, i) => (
                  <li key={g.pattern} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-mono text-xs">
                      <Mail size={12} className="text-muted" /> {g.label}
                    </span>
                    {i === 0 && <span className="text-xs text-muted">most likely</span>}
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-line pt-2 text-xs text-muted">
                {domain ? (
                  <>
                    <span className="font-medium text-ink">{s.domain}</span> mail is handled by <span className="font-medium text-ink">{domain.provider}</span>
                    {domain.spf && " · SPF ✓"}
                    {domain.dmarc && " · DMARC ✓"}. {PROVIDER_NOTES[domain.provider]}
                  </>
                ) : (
                  "Domain not checked yet."
                )}
                <p className="mt-1">We show formats, not personal addresses, on the public site. Finding and verifying the exact address is done offline with <code>npm run find:emails</code>. In test mode nothing is sent to this person.</p>
              </div>
            </div>
          </section>

          <Button variant={selected ? "secondary" : "primary"} onClick={onToggle}>
            {selected ? "Remove from email list" : "Add to email list"}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function FactRow({ founderId, fact, text, icon }: { founderId: string; fact: string; text: string; icon: "school" | "company" }) {
  const c = factStatus(founderId, fact);
  const Icon = icon === "school" ? GraduationCap : Building2;
  return (
    <li className="flex items-start gap-2">
      <Icon size={16} className="mt-0.5 shrink-0 text-muted" />
      <span className="flex-1">{text}</span>
      {c?.status === "verified" ? (
        <a href={c.source} target="_blank" rel="noreferrer" title="Found on Wikipedia near this founder's name">
          <Badge tone="good">
            <BadgeCheck size={12} /> verified
          </Badge>
        </a>
      ) : (
        <Badge title="From public sources (company site, press); not automatically verified">public source</Badge>
      )}
    </li>
  );
}

function OpenRoles({ fits, board, website, asOf }: { fits: JobFit[]; board?: BoardResult; website: string; asOf?: string }) {
  const reachable = fits.filter((f) => f.reach !== "elsewhere" && f.reach !== "remote-elsewhere");
  const elsewhere = fits.length - reachable.length;
  return (
    <section>
      <h3 className="label mb-3">Open roles for you</h3>
      {!board ? (
        <p className="text-sm text-muted">
          This company doesn't publish a public job feed we can read, so we can't tell what it's hiring for.{" "}
          <a href={website} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
            Check its careers page
          </a>
          .
        </p>
      ) : reachable.length ? (
        <ul className="flex flex-col gap-3">
          {reachable.slice(0, 5).map((f) => (
            <li key={f.job.url} className="text-sm">
              <a href={f.job.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
                {f.job.title} <ExternalLink size={11} />
              </a>
              <p className="text-[13px] text-muted">
                {f.job.location || "Location not listed"} · {f.why.join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          {board.jobs.length
            ? `${board.jobs.length} engineering opening${board.jobs.length === 1 ? "" : "s"}, but none that fit your profile and location right now.`
            : "No engineering openings right now."}
        </p>
      )}
      {board && (
        <p className="mt-3 text-xs text-faint">
          {elsewhere > 0 && `${elsewhere} more fit your skills but are ${REACH_LABEL.elsewhere.toLowerCase()} or remote only in other countries. `}
          From {cap(board.provider)} via{" "}
          <a href={publicBoardPage(board)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            their public job board
          </a>
          {asOf && `, checked ${new Date(asOf).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`}.
        </p>
      )}
    </section>
  );
}

const cap = (p: string) => p[0].toUpperCase() + p.slice(1);
