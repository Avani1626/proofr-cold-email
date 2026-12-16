/**
 * Open issues at open-source startups in the database, for the "Contribute"
 * page. Uses GitHub's public search API: 8 searches per refresh, spaced out
 * and retried, and the answer is cached on Vercel's CDN for 6 hours.
 *
 * Any repo whose search fails keeps its issues from the committed snapshot
 * (src/data/issues.json, refreshed from this route), so a rate-limited
 * refresh never empties the page. An optional GITHUB_TOKEN env var raises
 * GitHub's limits; none is required.
 */
import { NextResponse } from "next/server";
import snapshot from "@/data/issues.json";
import { fetchIssues, type IssuesSnapshot } from "@/lib/issues";

export const runtime = "nodejs";
export const dynamic = "force-dynamic"; // fetch at request time, not during the build
export const maxDuration = 60;

const CACHE = { "cache-control": "public, s-maxage=21600, stale-while-revalidate=86400" };

export async function GET() {
  const snap = snapshot as IssuesSnapshot;
  let live: IssuesSnapshot | null = null;
  try {
    live = await fetchIssues(process.env.GITHUB_TOKEN, { cache: "no-store" });
  } catch {
    /* fall back below */
  }
  if (!live || !live.issues.length) {
    return NextResponse.json({ ...snap, source: "snapshot" }, { headers: { "cache-control": "public, s-maxage=600" } });
  }
  const failed = new Set((live.failedRepos ?? []).map((r) => r.toLowerCase()));
  const kept = snap.issues.filter((i) => failed.has(i.repo.toLowerCase()));
  const body = {
    ...live,
    issues: [...live.issues, ...kept],
    source: failed.size ? "mixed" : "live",
    fromSnapshot: [...failed],
  };
  // A partial answer is cached briefly so the next visitor triggers a fuller refresh.
  return NextResponse.json(body, { headers: failed.size ? { "cache-control": "public, s-maxage=900" } : CACHE });
}
