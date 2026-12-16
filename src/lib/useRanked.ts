"use client";
import { useMemo } from "react";
import { bestPerCompany, rankFounders } from "./match";
import { profileText, useApp } from "./store";
import { useJobFits } from "./useJobs";

/** Ranked founders for the current user, with the active filters applied. */
export function useRanked() {
  const { facts, cvText, answers, region, onePerCompany } = useApp();
  const text = useMemo(() => profileText(cvText, answers), [cvText, answers]);
  const { jobs, fits, hiring } = useJobFits(facts, text, answers.looking);
  const all = useMemo(() => rankFounders(facts, text, hiring), [facts, text, hiring]);
  const filtered = useMemo(() => {
    const byRegion = region === "all" ? all : all.filter((p) => (p.startup.region ?? "India") === region);
    return onePerCompany ? bestPerCompany(byRegion) : byRegion;
  }, [all, region, onePerCompany]);
  const byId = useMemo(() => new Map(all.map((p) => [p.founder.id, p])), [all]);
  return { all, ranked: filtered, byId, text, jobs, fits, hiring };
}
