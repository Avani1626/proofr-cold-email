"use client";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button, LinkButton, PageHeader, cx } from "@/components/ui";
import snapshot from "@/data/issues.json";
import { OPEN_SOURCE, REPO_BY_NAME } from "@/data/open-source";
import { STARTUPS } from "@/data/startups";
import { fitIssues, plain, type IssueFit, type IssuesSnapshot } from "@/lib/issues";
import { useApp } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { evidenceFor } from "@/lib/match";
import { useRanked } from "@/lib/useRanked";

type Loaded = IssuesSnapshot & { source?: "live" | "snapshot" | "mixed" };
const STARTUP = new Map(STARTUPS.map((s) => [s.id, s]));

function ago(iso: string) {
  const d = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 86400000));
  return d === 0 ? "today" : d === 1 ? "yesterday" : d < 30 ? `${d} days ago` : d < 365 ? `${Math.round(d / 30)} mo ago` : `${Math.round(d / 365)} yr ago`;
}

export default function OpenSourcePage() {
  const router = useRouter();
  const { cvText, facts, issuePicks, setIssuePick } = useApp();
  const { all, text } = useRanked();
  // Show the saved snapshot at once; swap in the live list when it arrives.
  const [data, setData] = useState<Loaded | null>(() =>
    (snapshot as IssuesSnapshot).issues.length ? { ...(snapshot as IssuesSnapshot), source: "snapshot" } : null,
  );
  const [repo, setRepo] = useState("all");
  const [fitsOnly, setFitsOnly] = useState(true);

  useEffect(() => {
    fetch("/api/issues")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Loaded) => d.issues?.length && setData(d))
      .catch(() => setData((cur) => cur ?? { ...(snapshot as IssuesSnapshot), source: "snapshot" }));
  }, []);

  // The founder to write to at each company: the one you have most in common with.
  const founderFor = useMemo(() => {
    const m = new Map<string, RankedPerson>();
    for (const p of all) if (!m.has(p.startup.id)) m.set(p.startup.id, p);
    return m;
  }, [all]);

  const fits: IssueFit[] = useMemo(() => {
    if (!data) return [];
    const list = fitIssues(data.issues, facts.skills, (r) => REPO_BY_NAME.get(r.toLowerCase())?.stack ?? []);
    return list.filter((f) => (repo === "all" || f.issue.repo.toLowerCase() === repo) && (!fitsOnly || !cvText || f.matched.length > 0));
  }, [data, facts.skills, repo, fitsOnly, cvText]);

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const i of data?.issues ?? []) c.set(i.repo.toLowerCase(), (c.get(i.repo.toLowerCase()) ?? 0) + 1);
    return c;
  }, [data]);

  function writeAbout(f: IssueFit) {
    const os = REPO_BY_NAME.get(f.issue.repo.toLowerCase());
    const person = os && founderFor.get(os.startupId);
    if (!person) return;
    // Quote the CV line that proves the skills this issue needs (e.g. Docker for a container issue).
    const evidence = f.matched.length ? evidenceFor(text, f.matched.map((m) => m.toLowerCase())) : undefined;
    setIssuePick(person.founder.id, {
      repo: f.issue.repo,
      number: f.issue.number,
      title: f.issue.title,
      url: f.issue.url,
      skills: f.matched,
      evidence,
    });
    router.push(`/emails?founder=${person.founder.id}`);
  }

  return (
    <div>
      <PageHeader
        title="Contribute first"
        subtitle="The strongest cold email comes with work attached. Pick an open issue at a startup you'd like to join, fix it, then write to the founder with the link."
      />

      <ol className="mb-10 grid gap-6 md:grid-cols-3">
        {[
          ["Pick an issue that fits you", "Open issues that the company has marked for newcomers, unassigned and with no pull request yet, ranked by how well they match your CV."],
          ["Say you're taking it, then fix it", "Comment on the issue so the maintainers know, and open a pull request. Small and finished beats big and half-done."],
          ["Write to the founder", "The email opens with your contribution and the link. Paste your pull request link on the Emails page and the draft updates."],
        ].map(([t, d], i) => (
          <li key={t} className="border-t-2 border-ink pt-3">
            <p className="font-mono text-xs text-muted">0{i + 1}</p>
            <p className="mt-1 font-medium">{t}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
          </li>
        ))}
      </ol>

      {!cvText && (
        <p className="mb-6 border-l-2 border-ink pl-3 text-sm text-muted">
          Add your CV first and issues will be ranked by your skills, and each one will know which founder to write to.{" "}
          <LinkButton href="/background" variant="secondary" className="ml-2 !h-8 !px-3 !text-[13px]">
            Add your CV
          </LinkButton>
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <select value={repo} onChange={(e) => setRepo(e.target.value)} aria-label="Project" className="h-9 rounded-md border border-line bg-paper px-2 text-sm">
          <option value="all">All {OPEN_SOURCE.length} projects</option>
          {OPEN_SOURCE.map((r) => (
            <option key={r.repo} value={r.repo.toLowerCase()}>
              {STARTUP.get(r.startupId)?.name}: {r.repo} ({counts.get(r.repo.toLowerCase()) ?? 0})
            </option>
          ))}
        </select>
        {cvText && (
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" checked={fitsOnly} onChange={(e) => setFitsOnly(e.target.checked)} className="accent-ink" />
            Only issues that mention my skills
          </label>
        )}
        <span className="font-mono text-xs text-muted tnum">
          {data ? `${fits.length} issues` : "Loading issues from GitHub…"}
          {data?.fetchedAt && data.issues.length > 0 && ` · ${data.source === "snapshot" ? "saved snapshot" : "live from GitHub"}, checked ${ago(data.fetchedAt)}`}
        </span>
      </div>

      {data && data.issues.length === 0 && (
        <p className="border-t border-line py-10 text-sm text-muted">
          GitHub didn't answer just now (it limits how often anyone can search without a key). Try again in a few minutes.
        </p>
      )}

      <ul className="border-t border-ink">
        {fits.slice(0, 60).map((f) => {
          const os = REPO_BY_NAME.get(f.issue.repo.toLowerCase());
          const s = os && STARTUP.get(os.startupId);
          const person = os && founderFor.get(os.startupId);
          const picked = person && issuePicks[person.founder.id]?.url === f.issue.url;
          return (
            <li key={f.issue.url} className="grid gap-3 border-b border-line py-4 md:grid-cols-[1fr_220px]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] text-muted">
                  {s?.name} · {f.issue.repo}#{f.issue.number} · updated {ago(f.issue.updatedAt)} · {f.issue.comments} comment{f.issue.comments === 1 ? "" : "s"}
                </p>
                <a href={f.issue.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-start gap-1 font-medium leading-snug underline-offset-4 hover:underline">
                  {f.issue.title} <ExternalLink size={12} className="mt-1 shrink-0" />
                </a>
                {f.issue.body && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{plain(f.issue.body)}</p>}
                <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                  {f.matched.length > 0 && <span className="text-good">Fits you: {f.matched.join(", ")}</span>}
                  {f.issue.labels.slice(0, 4).map((l) => (
                    <span key={l} className="font-mono text-faint">
                      {l}
                    </span>
                  ))}
                </p>
              </div>
              <div className="flex flex-col items-start gap-1 md:items-end md:text-right">
                {person ? (
                  <>
                    <Button size="sm" variant={picked ? "secondary" : "primary"} onClick={() => writeAbout(f)} disabled={!cvText}>
                      {picked ? "Open the draft" : `Write to ${person.founder.name.split(" ")[0]}`} <ArrowRight size={13} />
                    </Button>
                    <span className="text-xs text-muted">
                      {person.founder.role}, {s?.name}
                    </span>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {fits.length > 60 && <p className="mt-3 text-xs text-muted">Showing the 60 best matches. Pick a project above to see all of its issues.</p>}

      <p className={cx("mt-8 max-w-2xl text-xs leading-relaxed text-faint")}>
        Issues come from GitHub's public search: open, unassigned, labelled "good first issue", "help wanted" or "beginner friendly", with no linked pull request. The site
        refreshes them every 6 hours. A project with no issues listed has none free right now: its newcomer issues are already assigned or have a pull request. Read
        the project's contributing guide before you start.
      </p>
    </div>
  );
}
