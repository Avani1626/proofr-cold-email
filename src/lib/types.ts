// Shared types for the whole app.

export type Education = { school: string; detail?: string };
export type Experience = { company: string; title?: string; detail?: string };

export type Founder = {
  id: string;
  name: string;
  role: string;
  location: string;
  education: Education[];
  experience: Experience[];
  /** Short public-facing notes (e.g. "founded X before this"). */
  highlights?: string[];
  /** Wikipedia page title, when one exists, used by scripts/verify-facts.ts */
  wiki?: string;
};

export type Region = "India" | "Global";
export type WorkMode = "remote-first" | "hybrid" | "onsite";

export type Startup = {
  id: string;
  /** India = core database required by the brief. Global = remote-friendly extras. */
  region?: Region;
  workMode?: WorkMode;
  /** Hiring notes (remote countries, visa). Treated as "check the careers page", never guessed. */
  hiringNote?: string;
  name: string;
  website: string;
  domain: string;
  city: string;
  sector: string;
  tags: string[];
  founded: number;
  stage: string;
  oneLiner: string;
  /** Why this company made the list: the selection judgement, in one line. */
  whyHere: string;
  founders: Founder[];
  wiki?: string;
};

/** Facts the tool extracted about the user (editable). */
export type UserFacts = {
  name: string;
  email: string;
  headline: string; // e.g. "Final-year CS student at VIT"
  schools: string[];
  companies: string[];
  skills: string[];
  interests: string[]; // sectors + personal interests
  hometown: string;
  city: string;
  goal: string; // what they want from outreach
};

export type MatchReason = {
  kind: "school" | "company" | "sector" | "city" | "hometown" | "skill" | "founderPath";
  label: string; // short chip, e.g. "IIT Delhi"
  detail: string; // sentence used in emails / tooltips
  weight: number;
  /** For skill matches: which concept matched (see CONCEPTS in match.ts). */
  conceptId?: string;
  /** Mid-sentence wording for skill concepts, e.g. "open source". */
  phrase?: string;
  /** A line quoted from the user's own CV that proves this link. */
  evidence?: string;
};

export type RankedPerson = {
  founder: Founder;
  startup: Startup;
  score: number;
  reasons: MatchReason[];
};

export type OutreachStatus =
  | "not_contacted"
  | "drafted"
  | "sent"
  | "replied"
  | "call_booked"
  | "no_reply";

export type Draft = {
  founderId: string;
  subject: string;
  body: string;
  source: "template" | "llm";
  updatedAt: number;
};

export type OutreachRecord = {
  founderId: string;
  status: OutreachStatus;
  sentAt?: number;
  followUpAt?: number;
  note?: string;
  history: { status: OutreachStatus; at: number }[];
};
