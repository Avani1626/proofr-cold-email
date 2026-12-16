/**
 * Open issues at open-source startups in the database, for the "Contribute"
 * page. Uses GitHub's public search API: a few requests per refresh, cached on
 * the server for 6 hours. An optional GITHUB_TOKEN env var raises GitHub's
 * rate limit; none is needed. If GitHub is unreachable, the committed
 * snapshot (src/data/issues.json) is served instead.
 */
import { NextResponse } from "next/server";
import snapshot from "@/data/issues.json";
import { fetchIssues, type IssuesSnapshot } from "@/lib/issues";

export const runtime = "nodejs";
export const revalidate = 21600; // 6 hours

export async function GET() {
  try {
    const live = await fetchIssues(process.env.GITHUB_TOKEN, { next: { revalidate } } as RequestInit);
    if (live.issues.length) return NextResponse.json({ ...live, source: "live" });
  } catch {
    /* fall back below */
  }
  return NextResponse.json({ ...(snapshot as IssuesSnapshot), source: "snapshot" });
}
