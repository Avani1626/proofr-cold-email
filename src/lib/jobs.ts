/**
 * Hiring signals: which startups are hiring for the user's kind of role, right now.
 *
 * Many startups publish their openings through free, public job-board feeds
 * meant for exactly this (careers pages read them too). No API key is needed:
 *   Greenhouse  https://boards-api.greenhouse.io/v1/boards/{slug}/jobs
 *   Lever       https://api.lever.co/v0/postings/{slug}?mode=json
 *   Ashby       https://api.ashbyhq.com/posting-api/job-board/{slug}
 *
 * This file works both in Node (scripts/fetch-jobs.ts) and on the server
 * (src/app/api/jobs/route.ts), so the live site can refresh the snapshot.
 */
export type Provider = "greenhouse" | "lever" | "ashby";
export type JobBoard = { provider: Provider; slug: string };

export type Job = {
  title: string;
  location: string;
  url: string;
  team?: string;
  remote?: boolean;
  /** Role family from classifyRole(), or null when it is not an engineering role. */
  family: RoleFamily | null;
  level: "intern" | "early" | "mid" | "senior";
};

export type BoardResult = { provider: Provider; slug: string; total: number; jobs: Job[] };
export type JobsSnapshot = { fetchedAt: string; boards: Record<string, BoardResult>; noBoard: string[] };

export function boardUrl(b: JobBoard) {
  if (b.provider === "greenhouse") return `https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs`;
  if (b.provider === "lever") return `https://api.lever.co/v0/postings/${b.slug}?mode=json`;
  return `https://api.ashbyhq.com/posting-api/job-board/${b.slug}`;
}

export function publicBoardPage(b: JobBoard) {
  if (b.provider === "greenhouse") return `https://boards.greenhouse.io/${b.slug}`;
  if (b.provider === "lever") return `https://jobs.lever.co/${b.slug}`;
  return `https://jobs.ashbyhq.com/${b.slug}`;
}

type Raw = { title: string; location: string; url: string; team?: string; remote?: boolean; text?: string };

/** Normalise the three providers' JSON into one shape. */
export function parseBoard(provider: Provider, json: unknown): Raw[] {
  if (provider === "greenhouse") {
    const jobs = (json as { jobs?: { title: string; location?: { name?: string }; absolute_url: string; departments?: { name: string }[]; content?: string }[] }).jobs ?? [];
    return jobs.map((j) => ({ title: j.title, location: j.location?.name ?? "", url: j.absolute_url, team: j.departments?.[0]?.name, text: j.content }));
  }
  if (provider === "lever") {
    const jobs = (Array.isArray(json) ? json : []) as {
      text: string;
      hostedUrl: string;
      categories?: { location?: string; team?: string; allLocations?: string[] };
      workplaceType?: string;
      descriptionPlain?: string;
    }[];
    return jobs.map((j) => ({
      title: j.text,
      location: j.categories?.allLocations?.join(", ") || j.categories?.location || "",
      url: j.hostedUrl,
      team: j.categories?.team,
      remote: j.workplaceType === "remote",
      text: j.descriptionPlain,
    }));
  }
  const jobs = ((json as { jobs?: unknown[] }).jobs ?? []) as {
    title: string;
    location?: string;
    jobUrl: string;
    department?: string;
    team?: string;
    isRemote?: boolean;
    isListed?: boolean;
    secondaryLocations?: { location: string }[];
    descriptionPlain?: string;
  }[];
  return jobs
    .filter((j) => j.isListed !== false)
    .map((j) => ({
      title: j.title,
      location: [j.location, ...(j.secondaryLocations ?? []).map((l) => l.location)].filter(Boolean).join(", "),
      url: j.jobUrl,
      team: j.department || j.team,
      remote: j.isRemote,
      text: j.descriptionPlain,
    }));
}

export async function fetchBoard(b: JobBoard, init?: RequestInit): Promise<{ raw: Raw[]; status: number }> {
  const res = await fetch(boardUrl(b), { ...init, headers: { accept: "application/json", ...(init?.headers ?? {}) } });
  if (!res.ok) return { raw: [], status: res.status };
  return { raw: parseBoard(b.provider, await res.json()), status: res.status };
}

export function toResult(b: JobBoard, raw: Raw[]): BoardResult {
  const jobs: Job[] = raw.map((r) => ({
    title: r.title.trim(),
    location: r.location.trim(),
    url: r.url,
    team: r.team,
    remote: r.remote || /remote/i.test(r.location),
    family: classifyRole(r.title, r.team),
    level: levelOf(r.title),
  }));
  // Keep every engineering role; a board can have hundreds of sales roles we don't need.
  return { provider: b.provider, slug: b.slug, total: raw.length, jobs: jobs.filter((j) => j.family) };
}

// ---------------------------------------------------------------- role families

export type RoleFamily = "platform" | "backend" | "fullstack" | "frontend" | "data" | "ml" | "security" | "mobile" | "software";

export const FAMILY_LABEL: Record<RoleFamily, string> = {
  platform: "Platform, DevOps, SRE, cloud",
  backend: "Backend",
  fullstack: "Full stack",
  frontend: "Frontend",
  data: "Data engineering",
  ml: "Machine learning, AI",
  security: "Security engineering",
  mobile: "Mobile",
  software: "Software engineering (general)",
};

// Order matters: the first family whose words appear wins.
const FAMILY_WORDS: [RoleFamily, RegExp][] = [
  ["security", /\b(security engineer|appsec|application security|cloud security|product security|infosec|detection engineer)\b/i],
  ["platform", /\b(?<!embedded )(platform|devops|dev ops|sre|site reliability|(?<!embedded )infrastructure|infra\b|cloud engineer|cloud infrastructure|reliability|production engineer|kubernetes|observability engineer|release engineer|build engineer|devex|developer productivity)\b/i],
  ["ml", /\b(machine learning|ml engineer|ml\b|ai engineer|applied scientist|research engineer|llm|deep learning|computer vision|nlp)\b/i],
  ["data", /\b(data engineer|analytics engineer|data platform|big data|etl)\b/i],
  ["mobile", /\b(android|ios|mobile|react native|flutter)\b/i],
  ["fullstack", /\b(full[\s-]?stack)\b/i],
  ["frontend", /\b(front[\s-]?end|ui engineer|web engineer|design engineer)\b/i],
  ["backend", /\b(back[\s-]?end|server[\s-]?side|api engineer|distributed systems|golang|go engineer|java engineer)\b/i],
  ["software", /\b(software engineer|software developer|sde\b|sde[-\s]?(i|ii|iii|1|2|3)\b|swe\b|member of technical staff|mts\b|programmer|engineer,? (product|core|growth))\b/i],
];

const NOT_ENGINEERING = /\b(sales|account executive|marketing|recruit|talent|designer(?! engineer)|product manager|program manager|customer success|support specialist|solutions? (consultant|architect)|sales engineer|pre-?sales|finance|legal|counsel|hr\b|people partner|operations|business development|partnerships?|writer|content|analyst|manager|architect|product lead|support engineer|customer reliability|head of|vp\b|vice president|director)\b/i;

export function classifyRole(title: string, team?: string): RoleFamily | null {
  if (NOT_ENGINEERING.test(title)) return null;
  for (const [fam, re] of FAMILY_WORDS) if (re.test(title)) return fam;
  if (team && /engineering|technology|r&d/i.test(team) && /engineer|developer/i.test(title)) return "software";
  return null;
}

export function levelOf(title: string): Job["level"] {
  if (/\bintern(ship)?\b|\btrainee\b|apprentice/i.test(title)) return "intern";
  if (/\b(staff|principal|lead|senior|sr\.?|architect|distinguished|iii|iv|3|4)\b/i.test(title)) return "senior";
  if (/\b(junior|jr\.?|associate|new grad|graduate|entry|early career|sde[-\s]?(i|1)\b|engineer i\b|engineer 1\b|level 1)\b/i.test(title)) return "early";
  return "mid";
}

// ---------------------------------------------------------------- fit for one user

/** Which role families fit this user, from their skills and what they say they want. */
export function userFamilies(skills: string[], headline: string, looking: string): RoleFamily[] {
  const t = [headline, looking, ...skills].join(" ").toLowerCase();
  const out = new Set<RoleFamily>();
  if (/terraform|kubernetes|devops|sre|cloud|aws|gcp|azure|platform|infra|helm|prometheus|ci\/cd|github actions|docker/.test(t)) out.add("platform");
  if (/node|express|django|flask|fastapi|spring|golang|\bgo\b|java\b|postgres|api|backend|lambda|dynamodb|sqs/.test(t)) out.add("backend");
  if (/react|next\.js|vue|angular|frontend|typescript|tailwind/.test(t)) out.add("frontend");
  if (out.has("frontend") && out.has("backend")) out.add("fullstack");
  if (/full[\s-]?stack/.test(t)) out.add("fullstack");
  if (/pytorch|tensorflow|machine learning|\bml\b|llm|nlp|deep learning/.test(t)) out.add("ml");
  if (/spark|airflow|dbt|data engineer|kafka|etl/.test(t)) out.add("data");
  if (/security|iam|oauth|appsec|siem|soc 2/.test(t)) out.add("security");
  if (/android|kotlin|swift|ios|flutter|react native/.test(t)) out.add("mobile");
  out.add("software"); // a general "Software Engineer" opening fits any engineer
  return [...out];
}

export type Reach = "city" | "india" | "remote-global" | "remote-elsewhere" | "elsewhere";

const INDIA = /india|bengaluru|bangalore|mumbai|pune|hyderabad|delhi|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad/;
/** Remote roles that are open across borders, not "remote, but only inside Germany". */
const OPEN_REMOTE = /global|anywhere|worldwide|apac|asia|international|all locations/;

/** Can someone in this city actually take this job? */
export function reachOf(job: Job, city: string): Reach {
  const loc = job.location.toLowerCase();
  if (city && loc.includes(city.toLowerCase())) return "city";
  if (INDIA.test(loc)) return "india";
  if (job.remote && (OPEN_REMOTE.test(loc) || loc.replace(/remote/g, "").replace(/[^a-z]/g, "") === "")) return "remote-global";
  if (job.remote) return "remote-elsewhere";
  return "elsewhere";
}

export const REACH_LABEL: Record<Reach, string> = {
  city: "In your city",
  india: "In India",
  "remote-global": "Remote, open internationally",
  "remote-elsewhere": "Remote, but limited to other countries",
  elsewhere: "Office outside India",
};

export type JobFit = { job: Job; score: number; why: string[]; reach: Reach };

/**
 * Score each engineering opening for this user: right family, right level,
 * and a location they can actually work from. Senior roles stay in the list
 * (still worth knowing about) but rank lower for early-career users.
 */
export function fitJobs(jobs: Job[], families: RoleFamily[], opts: { city: string; openToRemote: boolean; earlyCareer: boolean }): JobFit[] {
  return jobs
    .map((job) => {
      const why: string[] = [];
      let score = 0;
      if (job.family && families.includes(job.family)) {
        const primary = job.family !== "software";
        score += primary ? 10 : 6;
        why.push(primary ? FAMILY_LABEL[job.family] : "General engineering");
      } else return { job, score: 0, why, reach: "elsewhere" as Reach };
      const reach = reachOf(job, opts.city);
      if (reach === "city") score += 5;
      else if (reach === "india") score += 3;
      else if (reach === "remote-global" && opts.openToRemote) score += 3;
      else score -= 6;
      why.push(reach === "city" ? `In ${opts.city}` : REACH_LABEL[reach]);
      if (opts.earlyCareer) {
        if (job.level === "senior") {
          score -= 5;
          why.push("Senior level");
        }
        if (job.level === "early" || job.level === "intern") {
          score += 2;
          why.push(job.level === "intern" ? "Internship" : "Early-career level");
        }
      }
      return { job, score, why, reach };
    })
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score);
}
