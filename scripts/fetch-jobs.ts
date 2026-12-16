/**
 * Hiring signals for every startup in the database.
 *
 *   npm run fetch:jobs              -> refresh src/data/jobs.json from the known boards
 *   npm run fetch:jobs -- --discover -> first find which startups have a public board
 *
 * Discovery tries a few likely board names ("razorpay", "razorpaysoftware"…) on
 * Greenhouse, Lever and Ashby. A board only counts if the company's name or
 * domain appears in its job descriptions, so a different company that happens
 * to use the same short name can't slip in. Results: src/data/job-boards.json.
 *
 * Polite by design: one request at a time with a pause between them.
 * In this sandbox Node needs NODE_USE_ENV_PROXY=1 to use the network proxy.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { STARTUPS } from "../src/data/startups";
import { fetchBoard, parseBoard, toResult, boardUrl, type JobBoard, type JobsSnapshot, type Provider } from "../src/lib/jobs";

const BOARDS_FILE = "src/data/job-boards.json";
const JOBS_FILE = "src/data/jobs.json";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Hand-checked board names where the obvious guess is wrong. */
const EXTRA_SLUGS: Record<string, string[]> = {
  "grafana-labs": ["grafanalabs"],
  "remote-com": ["remote", "remotecom"],
  quizizz: ["wayground", "quizizz"],
  "fi-money": ["fi", "epifi"],
  "pocket-fm": ["pocketfm"],
  "sarvam-ai": ["sarvam", "sarvamai"],
  cashfree: ["cashfree", "cashfreepayments"],
  dehaat: ["dehaat", "agrevolution"],
  cultfit: ["cultfit", "curefit"],
  krutrim: ["krutrim", "olakrutrim"],
  devrev: ["devrev"],
  posthog: ["posthog"],
  zepto: ["zepto", "zeptonow"],
};

/**
 * Boards that pass the automatic check but belong to a different company with
 * the same short name. Found by reading the job titles; kept here so a
 * re-discovery can never bring them back.
 */
const REJECT: Record<string, string> = {
  "remote-com:greenhouse/remote": "General Assembly's remote-jobs board, not Remote.com",
  "navi:ashby/navi": "an aviation hardware startup, not Navi (fintech)",
  "scaler:ashby/scaler": "Scaler Energy, not Scaler (edtech)",
  "slice:greenhouse/slice": "Slice, the US pizza-ordering company, not slice (Indian fintech)",
};

function candidates(id: string, name: string, domain: string): string[] {
  const base = domain.split(".")[0];
  const n = name.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
  return [...new Set([...(EXTRA_SLUGS[id] ?? []), id.replace(/-/g, ""), n, base])].filter((s) => s.length > 1);
}

async function getJson(url: string) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) return { status: res.status, json: null };
  return { status: res.status, json: await res.json() };
}

/** Does this board belong to the startup? Look for its name/domain in the job text. */
function belongs(provider: Provider, json: unknown, name: string, domain: string, boardName?: string): boolean {
  const raw = parseBoard(provider, json);
  if (!raw.length) return false;
  const key = name.toLowerCase().replace(/\(.*?\)/g, "").trim();
  if (boardName && boardName.toLowerCase().includes(key)) return true;
  const hay = raw.map((r) => `${r.text ?? ""} ${r.url}`).join(" ").toLowerCase();
  return hay.includes(domain.toLowerCase()) || new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(hay);
}

async function discover() {
  const found: Record<string, JobBoard> = {};
  for (const s of STARTUPS) {
    let hit: JobBoard | null = null;
    for (const slug of candidates(s.id, s.name, s.domain)) {
      for (const provider of ["greenhouse", "lever", "ashby"] as Provider[]) {
        const url =
          provider === "greenhouse"
            ? `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`
            : provider === "ashby"
              ? `https://api.ashbyhq.com/posting-api/job-board/${slug}`
              : boardUrl({ provider, slug });
        const { json } = await getJson(url).catch(() => ({ json: null }));
        await sleep(350);
        if (!json) continue;
        let boardName: string | undefined;
        if (provider === "greenhouse") {
          const meta = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}`).catch(() => ({ json: null }));
          boardName = (meta.json as { name?: string } | null)?.name;
          await sleep(350);
        }
        const rejected = REJECT[`${s.id}:${provider}/${slug}`];
        if (rejected) {
          console.log(`  ✗ ${s.name}: ${provider}/${slug} is ${rejected}, skipped`);
          continue;
        }
        if (belongs(provider, json, s.name, s.domain, boardName)) {
          hit = { provider, slug };
          break;
        }
        console.log(`  ? ${s.name}: ${provider}/${slug} answered but doesn't look like the same company, skipped`);
      }
      if (hit) break;
    }
    console.log(hit ? `✓ ${s.name}: ${hit.provider}/${hit.slug}` : `– ${s.name}: no public board found`);
    if (hit) found[s.id] = hit;
  }
  writeFileSync(BOARDS_FILE, JSON.stringify(found, null, 2) + "\n");
  console.log(`\n${Object.keys(found).length}/${STARTUPS.length} startups have a public job board. Saved ${BOARDS_FILE}`);
}

async function refresh() {
  if (!existsSync(BOARDS_FILE)) throw new Error(`Run with --discover first (no ${BOARDS_FILE}).`);
  const boards = JSON.parse(readFileSync(BOARDS_FILE, "utf8")) as Record<string, JobBoard>;
  const snap: JobsSnapshot = { fetchedAt: new Date().toISOString(), boards: {}, noBoard: STARTUPS.map((s) => s.id).filter((id) => !boards[id]) };
  for (const [id, b] of Object.entries(boards)) {
    const { raw, status } = await fetchBoard(b).catch(() => ({ raw: [], status: 0 }));
    await sleep(350);
    if (status !== 200) {
      console.log(`! ${id}: ${b.provider}/${b.slug} answered ${status}`);
      continue;
    }
    snap.boards[id] = toResult(b, raw);
    const r = snap.boards[id];
    console.log(`${id.padEnd(16)} ${String(r.total).padStart(4)} open roles, ${String(r.jobs.length).padStart(3)} engineering`);
  }
  writeFileSync(JOBS_FILE, JSON.stringify(snap) + "\n");
  console.log(`\nSaved ${JOBS_FILE}`);
}

(process.argv.includes("--discover") ? discover().then(refresh) : refresh()).catch((e) => {
  console.error(e);
  process.exit(1);
});
