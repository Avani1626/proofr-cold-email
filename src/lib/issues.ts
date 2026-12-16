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
 * Vercel's) can hit a "slow down" answer, so each search retries twice with
 * a growing wait. Repos whose search still fails are listed in failedRepos,
 * so the caller can keep their issues from the last good snapshot.
 */
export async function fetchIssues(token?: string, init?: RequestInit): Promise<IssuesSnapshot> {
  const out: IssuesSnapshot = { fetchedAt: new Date().toISOString(), issues: [], errors: [], failedRepos: [] };
  const queries = searchQueries();
  for (const [qi, q] of queries.entries()) {
    if (qi > 0) await sleep(token ? 300 : 1500);
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=40`;
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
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
      const wait = Number(res.headers.get("retry-after")) || 3 * (attempt + 1);
      await sleep(Math.min(wait, 10) * 1000);
    }
    const repos = [...q.matchAll(/repo:(\S+)/g)].map((m) => m[1]);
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

/** Words that link a CV skill to the way issues talk about it. */
const SYNONYMS: Record<string, string[]> = {
  kubernetes: ["kubernetes", "k8s", "helm", "kubectl", "operator", "pod"],
  helm: ["helm", "chart"],
  terraform: ["terraform", "hcl", "provider"],
  docker: ["docker", "dockerfile", "container", "image", "compose"],
  aws: ["aws", "s3", "lambda", "dynamodb", "sqs", "iam", "cloudwatch", "ec2"],
  "github actions": ["github actions", "workflow", "ci ", "ci/", "pipeline"],
  "ci/cd": ["ci/cd", "pipeline", "github actions", "workflow"],
  prometheus: ["prometheus", "metrics", "promql", "alertmanager", "alert"],
  grafana: ["grafana", "dashboard"],
  opentelemetry: ["opentelemetry", "otel", "otlp", "tracing", "traces", "span", "instrumentation"],
  python: ["python", ".py", "pytest", "django", "fastapi"],
  bash: ["bash", "shell", "script"],
  linux: ["linux"],
  security: ["security", "auth", "rbac", "permission", "oauth", "jwt"],
  oauth2: ["oauth", "oidc", "sso"],
  rbac: ["rbac", "role", "permission"],
  cloudwatch: ["cloudwatch"],
  logging: ["logging", "logs", "log "],
  typescript: ["typescript", ".ts", "tsx"],
  react: ["react", "component", ".tsx", "frontend", "ui"],
  go: ["golang", " go ", ".go"],
  postgres: ["postgres", "postgresql", "sql"],
  rest: ["rest", "api", "endpoint"],
};

export type IssueFit = { issue: Issue; score: number; matched: string[] };

export function fitIssues(issues: Issue[], skills: string[], stackOf: (repo: string) => string[]): IssueFit[] {
  const mine = skills.map((s) => s.toLowerCase());
  return issues
    .map((issue) => {
      const title = ` ${issue.title.toLowerCase()} ${issue.labels.join(" ").toLowerCase()} `;
      const body = ` ${issue.body.toLowerCase()} `;
      const matched = new Set<string>();
      let score = 0;
      for (const skill of mine) {
        const words = SYNONYMS[skill] ?? [skill];
        if (words.some((w) => title.includes(w))) {
          score += 4;
          matched.add(skill);
        } else if (words.some((w) => body.includes(w))) {
          score += 1;
          matched.add(skill);
        }
      }
      const stack = stackOf(issue.repo).map((s) => s.toLowerCase());
      if (stack.some((s) => mine.includes(s))) score += 1;
      if (issue.labels.some((l) => /good.first|beginner|first-timers/i.test(l))) score += 2;
      if (issue.comments <= 3) score += 1;
      if (/\bdocs?\b|documentation|typo|readme/i.test(issue.title)) score += 1; // approachable for anyone
      const pretty = [...matched].map((m) => skills.find((s) => s.toLowerCase() === m) ?? m);
      return { issue, score, matched: pretty };
    })
    .sort((a, b) => b.score - a.score || +new Date(b.issue.updatedAt) - +new Date(a.issue.updatedAt));
}
