/**
 * Matching engine: ranks every founder in the database for one user.
 *
 * Score = common ground (school, company, city/state, hometown)
 *       + relevance (user's skills vs what the company builds)
 *       + timing (the company has an open role that fits the user; see jobs.ts).
 *
 * It is deliberately rule-based (no AI): the same input always gives the
 * same ranking, every point has a human-readable reason, and it costs nothing.
 */
import { ALL_FOUNDERS } from "@/data/startups";
import { canonicalCompany, canonicalSchool, containsPhrase } from "./normalize";
import type { JobFit } from "./jobs";
import type { Founder, MatchReason, RankedPerson, Startup, UserFacts } from "./types";

export const WEIGHTS = {
  school: 40,
  company: 35,
  city: 12,
  state: 6,
  hometown: 10,
  sectorInterest: 12,
  conceptCap: 48,
  remoteBonus: 4,
  hiring: 10,
};

/** A "concept" links words on a CV to words that describe a company. */
type Concept = {
  id: string;
  label: string;
  /** How the concept reads mid-sentence ("open source", not "Open source"). */
  phrase?: string;
  weight: number;
  userTerms: string[];
  companyTerms: string[];
};

export const CONCEPTS: Concept[] = [
  { id: "otel", label: "OpenTelemetry", weight: 18, userTerms: ["opentelemetry", "otel"], companyTerms: ["opentelemetry"] },
  { id: "observability", label: "Observability", phrase: "observability", weight: 12, userTerms: ["prometheus", "grafana", "alertmanager", "observability", "cloudwatch", "monitoring", "alerting"], companyTerms: ["observability", "prometheus", "grafana", "sre", "tracing", "apm"] },
  { id: "k8s", label: "Kubernetes", weight: 12, userTerms: ["kubernetes", "k8s", "helm"], companyTerms: ["kubernetes"] },
  { id: "iac", label: "Infrastructure as code", phrase: "infrastructure as code", weight: 14, userTerms: ["terraform", "infrastructure as code", "pulumi", "cloudformation", "opentofu"], companyTerms: ["terraform", "infrastructure as code", "opentofu"] },
  { id: "cicd", label: "CI/CD", weight: 9, userTerms: ["github actions", "ci/cd", "jenkins", "gitlab ci", "pipelines"], companyTerms: ["ci/cd", "devops"] },
  { id: "payments", label: "Payments", phrase: "payments", weight: 14, userTerms: ["payments", "payment", "fintech", "upi", "payouts", "cross-border"], companyTerms: ["payments", "upi", "cross-border", "payroll", "eor", "payouts"] },
  { id: "security", label: "Cloud security", phrase: "cloud security", weight: 10, userTerms: ["least-privilege", "least privilege", "iam", "oauth", "jwt", "cognito", "security", "rbac"], companyTerms: ["security", "zero trust", "compliance", "soc 2"] },
  { id: "cloud", label: "Cloud", phrase: "cloud infrastructure", weight: 8, userTerms: ["aws", "gcp", "azure", "lambda", "serverless", "cloud"], companyTerms: ["cloud", "aws", "serverless", "paas", "gpu", "hosting"] },
  { id: "oss", label: "Open source", phrase: "open source", weight: 10, userTerms: ["open source", "open-source", "pull request", "contributor", "upstream"], companyTerms: ["open source"] },
  { id: "workflows", label: "Workflows & distributed systems", phrase: "workflow orchestration and distributed systems", weight: 8, userTerms: ["step functions", "sqs", "state machine", "workflow", "distributed"], companyTerms: ["workflows", "distributed systems"] },
  { id: "networking", label: "Networking", phrase: "networking", weight: 8, userTerms: ["networking", "vpn", "vpc", "wireguard"], companyTerms: ["networking", "wireguard", "api gateway", "service mesh"] },
  { id: "fullstack", label: "Full-stack", phrase: "full-stack products", weight: 8, userTerms: ["react", "next.js", "node.js", "full stack", "full-stack", "typescript", "javascript", "frontend"], companyTerms: ["full stack", "next.js", "frontend"] },
  { id: "ai", label: "AI / ML", phrase: "AI and ML", weight: 8, userTerms: ["llm", "machine learning", "deep learning", "pytorch", "ai ", "nlp"], companyTerms: ["ai", "llm", "mlops", "gpu", "conversational ai"] },
  { id: "api", label: "APIs & integrations", phrase: "APIs and integrations", weight: 6, userTerms: ["rest api", "apis", "webhook", "webhooks", "graphql"], companyTerms: ["api", "integrations", "webhooks", "graphql", "api gateway"] },
  { id: "data", label: "Databases", phrase: "databases", weight: 6, userTerms: ["postgres", "postgresql", "dynamodb", "sql", "database", "mongodb"], companyTerms: ["postgres", "data", "database"] },
  { id: "devtools", label: "Developer tools", phrase: "developer tools", weight: 6, userTerms: ["developer tools", "devtools", "sdk", "cli"], companyTerms: ["devtools", "developer tools"] },
  { id: "edu", label: "Education", phrase: "education", weight: 8, userTerms: ["teaching", "tutor", "tutoring", "edtech"], companyTerms: ["edtech"] },
  { id: "consumer", label: "Consumer products", phrase: "consumer products", weight: 6, userTerms: ["consumer", "growth", "b2c"], companyTerms: ["consumer", "d2c"] },
  { id: "space", label: "Space & deep tech", phrase: "space tech", weight: 10, userTerms: ["aerospace", "satellite", "rocket", "space"], companyTerms: ["space", "satellites", "deep tech"] },
];

const STATE_OF: Record<string, string> = {
  pune: "Maharashtra", mumbai: "Maharashtra", kolhapur: "Maharashtra", nagpur: "Maharashtra", nashik: "Maharashtra", thane: "Maharashtra",
  bengaluru: "Karnataka", bangalore: "Karnataka", mysuru: "Karnataka",
  hyderabad: "Telangana", chennai: "Tamil Nadu", coimbatore: "Tamil Nadu",
  gurugram: "Haryana", gurgaon: "Haryana", noida: "Uttar Pradesh", delhi: "Delhi", "new delhi": "Delhi",
  kochi: "Kerala", jaipur: "Rajasthan", patna: "Bihar", ahmedabad: "Gujarat", kolkata: "West Bengal",
};
export const KNOWN_CITIES = Object.keys(STATE_OF);

const cityKey = (s: string) => {
  const v = s.toLowerCase();
  return KNOWN_CITIES.find((c) => containsPhrase(v, c));
};

function companyText(s: Startup) {
  return [s.sector, s.oneLiner, s.whyHere, ...s.tags].join(" | ").toLowerCase();
}

/** Split CV text into whole sentences (PDFs wrap lines mid-sentence). */
export function cvSentences(cvText: string): string[] {
  return cvText
    .replace(/\r/g, "")
    .replace(/\n+/g, " ")
    .split(/●|•|\u2022|▪|(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) =>
      s
        .replace(/\s+/g, " ")
        // drop SECTION HEADINGS glued to the front, e.g. "OPEN SOURCE OpenTelemetry..."
        .replace(/^((?:[A-Z]{2,}[A-Z&,/-]*\s+)+)(?=[A-Z][a-z])/, "")
        .trim(),
    )
    .filter((s) => s.length > 30 && s.length < 360);
}

/** Pull the user's own words that prove a concept, used as email evidence. */
export function evidenceFor(cvText: string, terms: string[]): string | undefined {
  const hits = cvSentences(cvText).filter((s) => terms.some((t) => s.toLowerCase().includes(t.trim())));
  // Prefer concrete lines: an action verb, a number, "merged"/"built", and a readable length.
  const score = (s: string) =>
    (/^(Built|Designed|Deployed|Diagnosed|Instrumented|Authored|Implemented|Replaced|Provisioned|Configured|Containeri[sz]ed|Hardened|Led|Owned|Created|Wrote|Shipped|Migrated|Reduced|Improved)/.test(s) ? 3 : 0) +
    (/\d/.test(s) ? 2 : 0) +
    (/merged|built|deployed|reduced|replaced|production/i.test(s) ? 1 : 0) -
    (s.length > 220 ? 2 : 0) -
    (s.length < 50 ? 2 : 0);
  return hits.sort((a, b) => score(b) - score(a) || a.length - b.length)[0];
}

function conceptReasons(user: UserFacts, cvText: string, s: Startup): MatchReason[] {
  const userText = [cvText, ...user.skills, ...user.interests].join(" \n ").toLowerCase();
  const cText = companyText(s);
  const out: MatchReason[] = [];
  for (const c of CONCEPTS) {
    const userHit = c.userTerms.find((t) => (t.endsWith(" ") ? userText.includes(t) : containsPhrase(userText, t)));
    const companyHit = c.companyTerms.find((t) => containsPhrase(cText, t));
    if (userHit && companyHit) {
      out.push({
        kind: "skill",
        label: c.label,
        detail: `${s.name} works on ${c.phrase ?? c.label}, and you have hands-on experience with it`,
        phrase: c.phrase ?? c.label,
        weight: c.weight,
        conceptId: c.id,
        evidence: evidenceFor(cvText, c.userTerms),
      });
    }
  }
  out.sort((a, b) => b.weight - a.weight);
  // Diminishing returns: the strongest link counts fully, each extra link a bit
  // less, so one precise match (OpenTelemetry) beats many vague ones (cloud, APIs).
  const factors = [1, 0.6, 0.4, 0.3, 0.2];
  let budget = WEIGHTS.conceptCap;
  return out
    .map((r, i) => {
      const w = Math.min(Math.round(r.weight * (factors[i] ?? 0.1)), budget);
      budget -= w;
      return { ...r, weight: w };
    })
    .filter((r) => r.weight > 0);
}

/** Best open role per startup that this user could take, from fitJobs(). */
export type HiringMap = Map<string, JobFit>;

export function scoreFounder(user: UserFacts, cvText: string, founder: Founder, s: Startup, hiring?: HiringMap): RankedPerson {
  const reasons: MatchReason[] = [];

  // 1. Same college
  const userSchools = new Set(user.schools.map(canonicalSchool));
  for (const e of founder.education) {
    const canon = canonicalSchool(e.school);
    if (userSchools.has(canon)) {
      reasons.push({ kind: "school", label: canon, detail: `You both studied at ${canon}`, weight: WEIGHTS.school });
    }
  }

  // 2. Same company (founder worked there before, or it is the founder's own startup)
  const userCompanies = new Set(user.companies.map(canonicalCompany));
  for (const x of founder.experience) {
    const canon = canonicalCompany(x.company);
    if (userCompanies.has(canon)) {
      reasons.push({ kind: "company", label: canon, detail: `You have both worked at ${canon}`, weight: WEIGHTS.company });
    }
  }

  // 3. City / state
  const uCity = cityKey(user.city) ?? cityKey(user.hometown);
  const fCity = cityKey(s.city) ?? cityKey(founder.location);
  if (uCity && fCity) {
    if (uCity === fCity) {
      reasons.push({ kind: "city", label: titleCase(uCity), detail: `${s.name} is based in ${titleCase(uCity)}, where you are`, weight: WEIGHTS.city });
    } else if (STATE_OF[uCity] === STATE_OF[fCity]) {
      reasons.push({ kind: "city", label: STATE_OF[uCity], detail: `${s.name} is in ${titleCase(fCity)}, also in ${STATE_OF[uCity]}`, weight: WEIGHTS.state });
    }
  }

  // 4. Hometown
  const home = cityKey(user.hometown);
  if (home && cityKey(founder.location) === home && home !== uCity) {
    reasons.push({ kind: "hometown", label: titleCase(home), detail: `${founder.name.split(" ")[0]} is in ${titleCase(home)}, your hometown`, weight: WEIGHTS.hometown });
  }

  // 5. Sector the user said they care about
  const sectorHit = user.interests.find(
    (i) => i.length > 2 && (containsPhrase(s.sector.toLowerCase(), i.toLowerCase()) || s.tags.some((t) => sameish(t, i))),
  );
  if (sectorHit) {
    reasons.push({ kind: "sector", label: s.sector, detail: `You're interested in ${lowerish(sectorHit)}, and ${s.name} is ${article(s.sector)} ${lowerish(s.sector)} company`, weight: WEIGHTS.sectorInterest });
  }

  // 6. Skills vs. product
  reasons.push(...conceptReasons(user, cvText, s));

  // 7. Small nudge for remote-first companies when the user is open to remote
  if (s.workMode === "remote-first" && /remote/i.test(user.goal + " " + cvText)) {
    reasons.push({ kind: "founderPath", label: "Remote-first", detail: `${s.name} is remote-first, and you're open to remote work`, weight: WEIGHTS.remoteBonus });
  }

  // 8. Timing: the company is hiring for the user's kind of role, somewhere they can work
  const fit = hiring?.get(s.id);
  if (fit) {
    const j = fit.job;
    reasons.push({
      kind: "hiring",
      label: `Hiring: ${shortTitle(j.title)}`,
      detail: `${s.name} has an open ${j.title} role (${j.location || "location not listed"})`,
      weight: WEIGHTS.hiring,
      job: { title: j.title, url: j.url, location: j.location, reach: fit.reach },
    });
  }

  // One reason per label: "Observability" as a sector and as a skill shouldn't count twice
  reasons.sort((a, b) => b.weight - a.weight);
  const seen = new Set<string>();
  const unique = reasons.filter((r) => {
    const k = r.label.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  reasons.length = 0;
  reasons.push(...unique);
  const score = reasons.reduce((sum, r) => sum + r.weight, 0);
  return { founder, startup: s, score, reasons };
}

/** "Software Development Engineer 2, Model API Platform" -> "Software Development Engineer 2" for a chip. */
export function shortTitle(t: string) {
  const cut = t.split(/\s[|(]|,\s|\s[-–]\s/)[0].trim();
  return cut.length > 38 ? cut.slice(0, 36).replace(/\s+\S*$/, "") + "…" : cut;
}

export function rankFounders(user: UserFacts, cvText: string, hiring?: HiringMap): RankedPerson[] {
  return ALL_FOUNDERS.map(({ founder, startup }) => scoreFounder(user, cvText, founder, startup, hiring))
    .sort((a, b) => b.score - a.score || personalWeight(b) - personalWeight(a) || a.founder.name.localeCompare(b.founder.name));
}

/**
 * One founder per company (the best-matched one). Emailing every co-founder the
 * same note looks like spam; the others stay available in the UI.
 */
export function bestPerCompany(ranked: RankedPerson[]): RankedPerson[] {
  const seen = new Set<string>();
  return ranked.filter((p) => (seen.has(p.startup.id) ? false : (seen.add(p.startup.id), true)));
}

/** Personal links (school/company/city) break ties ahead of skill links. */
function personalWeight(p: RankedPerson) {
  return p.reasons.filter((r) => r.kind !== "skill").reduce((s, r) => s + r.weight, 0);
}

function sameish(a: string, b: string) {
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  return x === y || x === y + "s" || y === x + "s";
}

export function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "an observability company", "a fintech company" */
export function article(word: string) {
  return /^[aeiou]/i.test(word) && !/^(uni|use|eu)/i.test(word) ? "an" : "a";
}

/** Lower-case a sector name but keep acronyms like AI, SaaS, D2C. */
export function lowerish(s: string) {
  return s
    .split(" ")
    .map((w) => (/[A-Z].*[A-Z]|\d/.test(w) ? w : w.toLowerCase()))
    .join(" ");
}
