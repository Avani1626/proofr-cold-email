"use client";
import { useEffect, useMemo, useState } from "react";
import snapshot from "@/data/jobs.json";
import { fitJobs, userFamilies, type JobFit, type JobsSnapshot } from "./jobs";
import type { HiringMap } from "./match";
import type { UserFacts } from "./types";

type Loaded = JobsSnapshot & { source?: "live" | "snapshot" };

// One fetch per page load, shared by every component that needs it.
let cache: Loaded | null = null;
let inflight: Promise<Loaded> | null = null;
function loadLive(): Promise<Loaded> {
  if (cache) return Promise.resolve(cache);
  inflight ??= fetch("/api/jobs")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: Loaded) => (cache = j))
    .catch(() => ({ ...(snapshot as JobsSnapshot), source: "snapshot" as const }));
  return inflight;
}

/** Open roles for every startup: the committed snapshot first, then the live list. */
export function useJobs() {
  const [data, setData] = useState<Loaded>(cache ?? { ...(snapshot as JobsSnapshot), source: "snapshot" });
  useEffect(() => {
    let alive = true;
    loadLive().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

export function isEarlyCareer(facts: UserFacts, cvText: string) {
  const yrs = cvText.match(/(\d+)\+?\s+years? of (?:professional |industry )?experience/i);
  return !(yrs && +yrs[1] >= 4) && !/\b(senior|staff|lead|principal|head)\b/i.test(facts.headline);
}

export const openToRemote = (text: string) => /remote|relocat|anywhere|visa/i.test(text);

/** For each startup, every role that fits this user, best first. */
export function useJobFits(facts: UserFacts, profileText: string, looking: string) {
  const jobs = useJobs();
  return useMemo(() => {
    const families = userFamilies(facts.skills, facts.headline, looking);
    const opts = { city: facts.city, openToRemote: openToRemote(profileText), earlyCareer: isEarlyCareer(facts, profileText) };
    const fits = new Map<string, JobFit[]>();
    for (const [id, b] of Object.entries(jobs.boards)) fits.set(id, fitJobs(b.jobs, families, opts));
    // Only roles the user can actually take count towards the ranking.
    const hiring: HiringMap = new Map();
    for (const [id, f] of fits) {
      // Reachable from where they live, a real fit, and not a senior/staff role for someone early in their career.
      const best = f.find((x) => x.reach !== "remote-elsewhere" && x.reach !== "elsewhere" && x.score >= 8 && !(opts.earlyCareer && x.job.level === "senior"));
      if (best) hiring.set(id, best);
    }
    return { jobs, fits, hiring };
  }, [jobs, facts, profileText, looking]);
}
