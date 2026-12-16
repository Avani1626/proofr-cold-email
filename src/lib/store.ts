"use client";
/**
 * The app's memory. Everything is saved in the browser (localStorage), so
 * there is no database server and the user's CV never leaves their device.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { emptyFacts } from "./extract";
import type { Draft, IssuePick, OutreachRecord, OutreachStatus, UserFacts } from "./types";

export type RegionFilter = "all" | "India" | "Global";
export type Answers = { hometown: string; outside: string; looking: string };

type State = {
  cvText: string;
  cvFileName: string;
  facts: UserFacts;
  answers: Answers;
  extractedAt?: number;
  drafts: Record<string, Draft>;
  outreach: Record<string, OutreachRecord>;
  selected: string[]; // founder ids picked for emailing
  region: RegionFilter;
  onePerCompany: boolean;
  testEmail: string; // every "send" goes here during the assignment
  issuePicks: Record<string, IssuePick>; // founder id -> the issue the email is about

  setCv: (text: string, fileName: string, facts: UserFacts) => void;
  setFacts: (f: Partial<UserFacts>) => void;
  setAnswers: (a: Partial<Answers>) => void;
  setDraft: (d: Draft) => void;
  setStatus: (founderId: string, status: OutreachStatus, note?: string) => void;
  setFollowUp: (founderId: string, at?: number) => void;
  toggleSelected: (founderId: string) => void;
  setSelected: (ids: string[]) => void;
  setRegion: (r: RegionFilter) => void;
  setOnePerCompany: (v: boolean) => void;
  setTestEmail: (v: string) => void;
  /** Attach an issue to a founder's email (or detach with null). The draft is rebuilt. */
  setIssuePick: (founderId: string, pick: IssuePick | null) => void;
  reset: () => void;
};

const initial = {
  cvText: "",
  cvFileName: "",
  facts: emptyFacts(),
  answers: { hometown: "", outside: "", looking: "" } as Answers,
  drafts: {},
  outreach: {},
  selected: [],
  region: "all" as RegionFilter,
  onePerCompany: true,
  testEmail: "",
  issuePicks: {} as Record<string, IssuePick>,
};

export const useApp = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setCv: (cvText, cvFileName, facts) =>
        set((s) => ({ cvText, cvFileName, facts, extractedAt: Date.now(), testEmail: s.testEmail || facts.email })),
      setFacts: (f) => set((s) => ({ facts: { ...s.facts, ...f } })),
      setAnswers: (a) =>
        set((s) => {
          const answers = { ...s.answers, ...a };
          return { answers, facts: { ...s.facts, hometown: answers.hometown, goal: answers.looking || s.facts.goal } };
        }),
      setDraft: (d) =>
        set((s) => {
          const prev = s.outreach[d.founderId];
          const outreach =
            !prev || prev.status === "not_contacted"
              ? { ...s.outreach, [d.founderId]: record(prev, d.founderId, "drafted") }
              : s.outreach;
          return { drafts: { ...s.drafts, [d.founderId]: d }, outreach };
        }),
      setStatus: (founderId, status, note) =>
        set((s) => ({ outreach: { ...s.outreach, [founderId]: record(s.outreach[founderId], founderId, status, note) } })),
      setFollowUp: (founderId, at) =>
        set((s) => {
          const r = s.outreach[founderId] ?? record(undefined, founderId, "not_contacted");
          return { outreach: { ...s.outreach, [founderId]: { ...r, followUpAt: at } } };
        }),
      toggleSelected: (id) =>
        set((s) => ({ selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id] })),
      setSelected: (ids) => set({ selected: ids }),
      setRegion: (region) => set({ region }),
      setOnePerCompany: (onePerCompany) => set({ onePerCompany }),
      setTestEmail: (testEmail) => set({ testEmail }),
      setIssuePick: (founderId, pick) =>
        set((s) => {
          const issuePicks = { ...s.issuePicks };
          if (pick) issuePicks[founderId] = pick;
          else delete issuePicks[founderId];
          const drafts = { ...s.drafts };
          delete drafts[founderId]; // the Emails page writes a fresh draft for the new context
          return { issuePicks, drafts, selected: s.selected.includes(founderId) ? s.selected : [...s.selected, founderId] };
        }),
      reset: () => set({ ...initial }),
    }),
    { name: "proofr-cold-email-v1", merge: (saved, cur) => ({ ...cur, ...(saved as object), issuePicks: (saved as Partial<State>)?.issuePicks ?? {} }) },
  ),
);

function record(prev: OutreachRecord | undefined, founderId: string, status: OutreachStatus, note?: string): OutreachRecord {
  const now = Date.now();
  return {
    founderId,
    status,
    note: note ?? prev?.note,
    sentAt: status === "sent" ? now : prev?.sentAt,
    // default follow-up: 5 days after sending
    followUpAt: status === "sent" ? now + 5 * 86400000 : prev?.followUpAt,
    history: [...(prev?.history ?? []), { status, at: now }],
  };
}

export const STATUS_LABEL: Record<OutreachStatus, string> = {
  not_contacted: "Not contacted",
  drafted: "Drafted",
  sent: "Sent",
  replied: "Replied",
  call_booked: "Call booked",
  no_reply: "No reply",
};

/** CV text plus the user's answers: everything matching and evidence may draw on. */
export function profileText(cvText: string, a: Answers) {
  return [cvText, a.outside && `Outside work: ${a.outside}`, a.looking && `Looking for: ${a.looking}`].filter(Boolean).join("\n");
}
