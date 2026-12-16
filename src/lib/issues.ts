/**
 * Open-source issues a newcomer can take, at startups in the database.
 * Fetched with GitHub's public search API (no key needed): a few searches
 * cover every repo, asking for open, unassigned issues labelled for newcomers
 * that nobody has linked a pull request to yet.
 */
import { OPEN_SOURCE } from "@/data/open-source";

export type Issue = {
  repo: string;
  number: number;
  title: string;
  url: string;
  labels: string[];
  comments: number;
  updatedAt: string;
  createdAt: string;
  body: string;
};

export type IssuesSnapshot = { fetchedAt: string; issues: Issue[]; errors: string[]; failedRepos?: string[] };

const LABELS = `label:"good first issue","help wanted","beginner friendly"`;
/** Busy repos get a search of their own so they can't crowd out the small ones. */
const SOLO = new Set(["vercel/next.js", "grafana/grafana", "PostHog/posthog", "supabase/supabase", "appsmithorg/appsmith"]);

/** A handful of searches that together cover every repo, each under GitHub's query-length limit. */
export function searchQueries(): string[] {
  const groups: string[][] = [];
  let cur: string[] = [];
  for (const { repo } of OPEN_SOURCE) {
    if (SOLO.has(repo)) {
      groups.push([repo]);
      continue;
    }
    if (cur.length && [...cur, repo].map((r) => `repo:${r}`).join(" ").length > 120) {
      groups.push(cur);
      cur = [];
    }
    cur.push(repo);
  }
  if (cur.length) groups.push(cur);
  return groups.map((g) => `${g.map((r) => `repo:${r}`).join(" ")} is:issue is:open no:assignee -linked:pr ${LABELS}`);
}

type SearchItem = {
  number: number;
  title: string;
  html_url: string;
  repository_url: string;
  labels: { name: string }[];
  comments: number;
  updated_at: string;
  created_at: string;
  body: string | null;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs the searches one at a time with a pause between them. GitHub allows
 * about 10 searches a minute without a key, and shared server IPs (like
 * Vercel's) can hit a "slow down" answer. A refused search is retried once;
 * if it's refused again we stop for this refresh instead of hammering GitHub.
 * Repos whose search didn't run or failed are listed in failedRepos, so the
 * caller can keep their issues from the last good snapshot.
 */
export async function fetchIssues(token?: string, init?: RequestInit): Promise<IssuesSnapshot> {
  const out: IssuesSnapshot = { fetchedAt: new Date().toISOString(), issues: [], errors: [], failedRepos: [] };
  const queries = searchQueries();
  let limited = false;
  for (const [qi, q] of queries.entries()) {
    const repos = [...q.matchAll(/repo:(\S+)/g)].map((m) => m[1]);
    if (limited) {
      out.failedRepos!.push(...repos); // GitHub asked us to slow down: don't keep knocking
      continue;
    }
    if (qi > 0) await sleep(token ? 300 : 1500);
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=40`;
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetch(url, {
        ...init,
        headers: {
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
          "user-agent": "common-ground-cold-email-tool",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.status !== 403 && res.status !== 429) break;
      if (attempt === 0) await sleep(Math.min(Number(res.headers.get("retry-after")) || 3, 5) * 1000);
    }
    if (res && (res.status === 403 || res.status === 429)) limited = true;
    if (!res || !res.ok) {
      out.errors.push(`GitHub search for ${repos.join(", ")} answered ${res?.status ?? "nothing"}`);
      out.failedRepos!.push(...repos);
      continue;
    }
    const json = (await res.json()) as { items: SearchItem[] };
    for (const it of json.items) {
      out.issues.push({
        repo: it.repository_url.replace("https://api.github.com/repos/", ""),
        number: it.number,
        title: it.title,
        url: it.html_url,
        labels: it.labels.map((l) => l.name),
        comments: it.comments,
        updatedAt: it.updated_at,
        createdAt: it.created_at,
        body: (it.body ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").slice(0, 700),
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- fit for one user

/**
 * Specific words that link a CV skill to the way issues talk about it.
 * Only unambiguous terms: "workflow" would match every Temporal issue and
 * "role" every permissions issue, so words like that are left out.
 */
const SYNONYMS: Record<string, string[]> = {
  kubernetes: ["kubernetes", "k8s", "kubectl", "helm"],
  helm: ["helm", "helm chart"],
  terraform: ["terraform"],
  docker: ["docker", "dockerfile", "docker compose", "docker-compose", "container image"],
  aws: ["aws", "amazon web services", "s3", "lambda", "dynamodb", "sqs", "cloudwatch", "ec2", "eks", "ecs"],
  "github actions": ["github actions", "github action"],
  "ci/cd": ["ci/cd", "ci pipeline", "github actions"],
  prometheus: ["prometheus", "promql", "alertmanager"],
  opentelemetry: ["opentelemetry", "otel", "otlp"],
  python: ["python", "pytest"],
  bash: ["bash", "shell script"],
  linux: ["linux", "systemd"],
  security: ["security", "vulnerability", "cve"],
  oauth2: ["oauth", "oidc"],
  rbac: ["rbac"],
  cloudwatch: ["cloudwatch"],
  "step functions": ["step functions"],
  postgres: ["postgres", "postgresql"],
};

const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const hit = (text: string, words: string[]) => words.some((w) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`, "i").test(text));

/** GitHub issue text without markdown symbols, for a one-line preview. */
export const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)?/g, " ") // images
    .replace(/<[^>]*>?/g, " ") // html tags, including ones cut off at the end
    .replace(/\[([^\]]*)\]\([^)]*\)?/g, "$1") // [text](link) -> text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*`>_~|!]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

export type IssueFit = { issue: Issue; score: number; matched: string[] };

export function fitIssues(issues: Issue[], skills: string[], stackOf: (repo: string) => string[]): IssueFit[] {
  // Skills too generic to tell anything from an issue ("Git", "REST", "LLM") are skipped.
  const GENERIC = new Set(["git", "rest", "llm", "jwt", "pkce", "api", "cloud", "ai", "sns", "iam"]);
  const mine = skills.map((s) => s.toLowerCase()).filter((s) => !GENERIC.has(s));
  const now = Date.now();
  return issues
    .map((issue) => {
      const repoName = issue.repo.split("/")[1]?.toLowerCase() ?? "";
      const title = `${issue.title} ${issue.labels.join(" ")}`;
      const body = plain(issue.body);
      const matched = new Set<string>();
      let score = 0;
      for (const skill of mine) {
        if (repoName.includes(skill)) continue; // every Grafana issue mentions Grafana
        const words = SYNONYMS[skill] ?? [skill];
        if (hit(title, words)) {
          score += 4;
          matched.add(skill);
        } else if (hit(body, words)) {
          score += 1;
          matched.add(skill);
        }
      }
      const stack = stackOf(issue.repo).map((s) => s.toLowerCase());
      if (stack.some((s) => mine.includes(s))) score += 1;
      if (issue.labels.some((l) => /good.first|beginner|first-timers/i.test(l))) score += 2;
      if (issue.comments <= 3) score += 1;
      const days = (now - +new Date(issue.updatedAt)) / 86400000;
      if (days < 90) score += 1;
      else if (days > 365) score -= 2; // probably abandoned
      const pretty = [...matched].map((m) => skills.find((s) => s.toLowerCase() === m) ?? m);
      return { issue, score, matched: pretty };
    })
    .sort((a, b) => b.score - a.score || +new Date(b.issue.updatedAt) - +new Date(a.issue.updatedAt));
}
