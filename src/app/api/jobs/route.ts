/**
 * Live hiring signals. Re-reads every known public job board (see
 * src/data/job-boards.json, found by scripts/fetch-jobs.ts --discover) and
 * returns the engineering openings. The result is cached on the server for
 * 6 hours, so the job boards get at most a handful of requests a day.
 * If a board is down, the committed snapshot (src/data/jobs.json) fills in.
 */
import { NextResponse } from "next/server";
import boards from "@/data/job-boards.json";
import snapshot from "@/data/jobs.json";
import { STARTUPS } from "@/data/startups";
import { fetchBoard, toResult, type JobBoard, type JobsSnapshot } from "@/lib/jobs";

export const runtime = "nodejs";
export const revalidate = 21600; // 6 hours

export async function GET() {
  const known = boards as Record<string, JobBoard>;
  const fallback = snapshot as JobsSnapshot;
  const out: JobsSnapshot = {
    fetchedAt: new Date().toISOString(),
    boards: {},
    noBoard: STARTUPS.map((s) => s.id).filter((id) => !known[id]),
  };
  let live = 0;
  await Promise.all(
    Object.entries(known).map(async ([id, b]) => {
      try {
        const { raw, status } = await fetchBoard(b, { next: { revalidate } } as RequestInit);
        if (status === 200) {
          out.boards[id] = toResult(b, raw);
          live++;
          return;
        }
      } catch {
        /* fall through to the snapshot */
      }
      if (fallback.boards[id]) out.boards[id] = fallback.boards[id];
    }),
  );
  if (!live) return NextResponse.json({ ...fallback, source: "snapshot" });
  return NextResponse.json({ ...out, source: "live", liveBoards: live });
}
