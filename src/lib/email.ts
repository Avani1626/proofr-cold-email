/**
 * Email drafting.
 *
 * 1. draftFromTemplate(): always works, uses ONLY facts from the user's CV,
 *    the founder's profile and the match reasons, so it can never invent things.
 * 2. buildLlmPrompt(): the same facts handed to an open-source model running in
 *    the browser (see llm.ts) to make the wording more natural.
 * 3. truthCheck(): flags any names/numbers in an AI draft that are not in the
 *    facts we gave it, so the user can fix them before sending.
 */
import { lowerish } from "./match";
import type { IssuePick, MatchReason, RankedPerson, UserFacts } from "./types";

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? "";

function cleanEvidence(e?: string) {
  if (!e) return "";
  let s = e.replace(/\s+/g, " ").replace(/^[-•●*\s]+/, "").trim();
  if (s.length > 190) s = s.slice(0, 187).replace(/\s+\S*$/, "") + "…";
  // turn "Built X" into "I built X" style when it starts with a verb
  if (/^(Built|Designed|Deployed|Diagnosed|Instrumented|Authored|Implemented|Replaced|Provisioned|Configured|Used|Containerised|Containerized|Hardened|Led|Owned|Created|Wrote|Shipped|Migrated|Reduced|Improved)/.test(s)) {
    s = "I " + s[0].toLowerCase() + s.slice(1);
  }
  else if (!/^I\b/.test(s)) s = "For example: " + s;
  if (!/[.!?…]$/.test(s)) s += ".";
  return s;
}

/** The opening line: the strongest true thing the two people share. */
export function hookSentence(r: MatchReason, p: RankedPerson, user: UserFacts): string {
  const s = p.startup;
  switch (r.kind) {
    case "school":
      return `I noticed you also studied at ${r.label}, so I wanted to reach out to a fellow alum.`;
    case "company":
      return user.companies.includes(r.label)
        ? `I saw you were at ${r.label} before starting ${s.name}; I've worked there too.`
        : `We have ${r.label} in common.`;
    case "city":
      return /Maharashtra|Karnataka|Tamil|Telangana|Haryana|Delhi|Kerala|Gujarat|Rajasthan|Bihar|Bengal|Uttar/.test(r.label)
        ? `I'm also based in ${r.label}, and I've been following what ${s.name} is building.`
        : `${s.name} is in ${r.label}, where I'm based, and I've been following what you're building.`;
    case "hometown":
      return `${r.label} is my hometown too.`;
    case "sector":
      return `I've been following ${s.name} closely; ${lowerish(s.sector)} is the space I most want to work in.`;
    case "skill":
      return `${s.name} works on ${r.phrase ?? r.label}, which is close to my day-to-day work.`;
    case "hiring":
      return `I saw the ${r.job?.title ?? "engineering"} opening at ${s.name}, and it's exactly the kind of work I do.`;
    default:
      return `${s.name} is ${s.workMode === "remote-first" ? "remote-first" : "building something I care about"}, which is a big part of why I'm reaching out.`;
  }
}

export function draftFromTemplate(p: RankedPerson, user: UserFacts, issue?: IssuePick): { subject: string; body: string } {
  if (issue) return proofOfWorkDraft(p, user, issue);
  const top = p.reasons[0];
  const proof = p.reasons.find((r) => r.evidence)?.evidence;
  const you = user.name || "a fellow engineer";
  const role = user.headline ? user.headline.replace(/\s*·\s*/g, ", ").replace(/\b([A-Z]{3,})\b/g, (w) => w[0] + w.slice(1).toLowerCase()) : "";
  const current = user.companies[0];

  const sayCity = user.city && top?.kind !== "city"; // don't mention the city twice
  const intro = `I'm ${you}${role ? `, a ${role.split(",")[0].toLowerCase()}` : ""}${current ? ` at ${current}` : ""}${sayCity ? `, based in ${user.city}` : ""}.`;
  const hook = top ? hookSentence(top, p, user) : `I've been following what ${p.startup.name} is building.`;
  const proofLine = cleanEvidence(proof);
  const second = p.reasons.find((r) => r !== top && r.kind !== "founderPath");
  const bridge = second && top?.kind !== "skill" && second.kind === "skill"
    ? ` Your work on ${second.phrase ?? second.label} is also close to what I do day to day.`
    : "";

  // Timing: an open role that fits. Mention it once, by its real title.
  const hiring = p.reasons.find((r) => r.kind === "hiring" && r.job);
  const roleLine = hiring && top !== hiring ? ` I also saw the ${hiring.job!.title} opening on your careers page, which is exactly the kind of work I want to do.` : "";
  const ask = hiring
    ? `Would you be open to a 15-minute call about the ${hiring.job!.title} role, or could you point me to the hiring manager? I've attached my CV for context.`
    : `Would you be open to a 15-minute call, or could you point me to the right person on the engineering team at ${p.startup.name}? I've attached my CV for context.`;

  const subjectBits = hiring
    ? [user.headline ? user.headline.split(/[·|,]/)[0].trim() : "", `${hiring.job!.title.split(/,|\s[-–|(]\s?/)[0].trim()} role at ${p.startup.name}`].filter(Boolean)
    : [top?.label, user.headline ? user.headline.split(/[·|,]/)[0].trim() : "", `interested in ${p.startup.name}`].filter(Boolean);
  const subject = subjectBits.join(" | ").replace(/\b([A-Z]{3,})\b/g, (w) => (w.length > 4 ? w[0] + w.slice(1).toLowerCase() : w));

  const body = [
    `Hi ${firstName(p.founder.name)},`,
    "",
    `${intro} ${hook}${bridge}${roleLine}`,
    proofLine ? `\n${proofLine}` : "",
    "",
    ask,
    "",
    "Best,",
    firstName(you) || "",
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

  return { subject, body };
}

const repoName = (repo: string) => repo.split("/")[1] ?? repo;
const quoteTitle = (t: string) => (t.length > 80 ? t.slice(0, 77).replace(/\s+\S*$/, "") + "…" : t).replace(/"/g, "'");

/**
 * "Proof of work" email: the user picked an open issue in the company's own
 * repo. Before the PR exists, the email says they're taking it; once they add
 * the PR link, it points to the work. Every fact comes from the issue itself,
 * the CV and the founder's profile.
 */
export function proofOfWorkDraft(p: RankedPerson, user: UserFacts, issue: IssuePick): { subject: string; body: string } {
  const you = user.name || "a fellow engineer";
  const role = user.headline ? user.headline.split(/[·|,]/)[0].trim().replace(/\b([A-Z]{3,})\b/g, (w) => w[0] + w.slice(1).toLowerCase()) : "";
  const current = user.companies[0];
  const intro = `I'm ${you}${role ? `, a ${role.toLowerCase()}` : ""}${current ? ` at ${current}` : ""}${user.city ? `, based in ${user.city}` : ""}.`;
  const ref = `#${issue.number} in ${repoName(issue.repo)} ("${quoteTitle(issue.title)}")`;
  const work = issue.prUrl
    ? `I've opened a pull request for ${ref}: ${issue.prUrl}`
    : `I'd like to take ${ref} and plan to open a pull request for it this week: ${issue.url}`;
  // Prefer the CV line about the skills this issue needs; fall back to the strongest skill link.
  const skill = p.reasons.find((r) => r.kind === "skill" && r.evidence) ?? p.reasons.find((r) => r.evidence);
  const evidence = issue.evidence ?? skill?.evidence;
  const lead = issue.evidence && issue.skills?.length ? `It's close to my day-to-day work with ${issue.skills.slice(0, 2).join(" and ")}. ` : "";
  const proofLine = evidence ? lead + cleanEvidence(evidence).replace(/^For example: /, lead ? "" : "It's close to my day-to-day work: ") : "";
  const hiring = p.reasons.find((r) => r.kind === "hiring" && r.job);
  const ask = hiring
    ? `${issue.prUrl ? "If the PR is useful" : "Once it's up"}, would you be open to a 15-minute call about the ${hiring.job!.title} role? I've attached my CV for context.`
    : `${issue.prUrl ? "If the PR is useful" : "Once it's up"}, would you be open to a 15-minute call about engineering roles at ${p.startup.name}? I've attached my CV for context.`;
  const body = [
    `Hi ${firstName(p.founder.name)},`,
    "",
    `${intro} ${work}`,
    proofLine ? `\n${proofLine}` : "",
    "",
    ask,
    "",
    "Best,",
    firstName(you) || "",
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
  const subject = `${issue.prUrl ? "PR for" : "Taking"} ${repoName(issue.repo)}#${issue.number}: ${quoteTitle(issue.title)}`;
  return { subject, body };
}

/** Facts the model is allowed to use, nothing else. */
export function factSheet(p: RankedPerson, user: UserFacts, issue?: IssuePick) {
  return {
    sender: {
      name: user.name,
      headline: user.headline,
      city: user.city,
      schools: user.schools,
      companies: user.companies,
      topSkills: user.skills.slice(0, 12),
    },
    recipient: {
      name: p.founder.name,
      role: p.founder.role,
      company: p.startup.name,
      companyDoes: p.startup.oneLiner,
      education: p.founder.education.map((e) => e.school),
      pastCompanies: p.founder.experience.map((e) => e.company),
    },
    whatTheyShare: p.reasons.slice(0, 3).map((r) => r.detail),
    proofFromSendersCV: p.reasons.map((r) => r.evidence).filter(Boolean).slice(0, 2),
    openRole: p.reasons.find((r) => r.kind === "hiring")?.job?.title ?? null,
    proofOfWork: issue ? { repo: issue.repo, issue: issue.number, title: issue.title, issueUrl: issue.url, pullRequest: issue.prUrl ?? null } : null,
  };
}

export function buildLlmPrompt(p: RankedPerson, user: UserFacts, templateDraft: string, issue?: IssuePick) {
  const facts = factSheet(p, user, issue);
  const system =
    "You write short, warm, specific cold emails from a job-seeker to a startup founder. " +
    "Use ONLY the facts provided. Never invent achievements, numbers, names, schools, companies or opinions. " +
    "Under 120 words. Open with the strongest shared connection (or, if proofOfWork is set, with that contribution, keeping its links exactly). One clear ask: a 15-minute call or a referral to the right person. " +
    "No flattery, no buzzwords, no subject line, no placeholders. Return only the email body.";
  const userMsg =
    `FACTS (JSON):\n${JSON.stringify(facts, null, 2)}\n\n` +
    `A correct but plain draft you should improve (keep every fact, change wording only):\n---\n${templateDraft}\n---`;
  return { system, user: userMsg };
}

/**
 * Truth check: find capitalised names / numbers in the AI draft that don't
 * appear anywhere in the facts we provided. Not perfect, but it catches the
 * classic failure (the model invents a university, a metric or a project).
 */
export function truthCheck(draft: string, p: RankedPerson, user: UserFacts, cvText: string, issue?: IssuePick): string[] {
  const allowed = [
    JSON.stringify(factSheet(p, user, issue)),
    cvText,
    p.startup.name,
    p.startup.oneLiner,
    p.startup.sector,
    p.founder.name,
    ...p.startup.tags,
  ]
    .join(" ")
    .toLowerCase();
  const COMMON = new Set([
    "hi", "hello", "dear", "best", "thanks", "thank", "regards", "cheers", "i", "i'm", "i've", "i'd", "would", "could", "your", "you", "my", "we", "our",
    "the", "a", "an", "and", "but", "as", "at", "in", "on", "it", "if", "this", "that", "looking", "happy", "warm", "sincerely", "cv", "resume", "ps",
    "monday", "tuesday", "wednesday", "thursday", "friday", "next", "week", "also", "since", "while", "after", "given", "having", "with", "so",
  ]);
  const flagged = new Set<string>();
  const tokens = draft.match(/\b[A-Z][A-Za-z0-9&.+-]*(?:\s+[A-Z][A-Za-z0-9&.+-]*)*|\b\d[\d,.]*%?/g) ?? [];
  for (const t of tokens) {
    const words = t.split(/\s+/).filter((w) => !COMMON.has(w.toLowerCase()));
    for (const w of words) {
      const clean = w.replace(/[.,]+$/, "").toLowerCase();
      if (clean.length < 2 || COMMON.has(clean)) continue;
      if (!allowed.includes(clean)) flagged.add(w.replace(/[.,]+$/, ""));
    }
  }
  return [...flagged];
}
