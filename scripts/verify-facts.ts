/**
 * Cross-checks founder facts (college, previous employer) against Wikipedia.
 *
 *   npm run verify:facts
 *
 * For every startup / founder that has a Wikipedia page, it downloads the
 * plain-text article (official MediaWiki API, 1 request per second, as their
 * API etiquette asks) and marks a fact "verified" when one of its spellings
 * appears near the founder's name. Output: src/data/fact-checks.json
 */
import { writeFileSync } from "node:fs";
import { STARTUPS } from "../src/data/startups";
import { SCHOOL_ALIASES, COMPANY_ALIASES } from "../src/lib/normalize";

const UA = "StartupResearchScript/0.1 (educational project)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function wikiText(title: string): Promise<string | null> {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=" +
    encodeURIComponent(title);
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429 || !res.headers.get("content-type")?.includes("json")) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    const json = (await res.json()) as { query?: { pages?: Record<string, { extract?: string; missing?: string }> } };
    const page = Object.values(json.query?.pages ?? {})[0];
    if (!page || page.missing !== undefined) return null;
    return page.extract ?? null;
  }
  return null;
}

function aliasesFor(fact: string, table: Record<string, string[]>): string[] {
  const list = table[fact] ?? [];
  return [fact.toLowerCase(), ...list.filter((a) => a.length > 3)];
}

/** Text windows around each mention of the founder in an article. */
function windowsAround(text: string, name: string, radius = 400): string[] {
  const lower = text.toLowerCase();
  const parts = name.toLowerCase().split(/\s+/);
  const needles = [name.toLowerCase(), parts[parts.length - 1]].filter((n) => n.length > 2);
  const out: string[] = [];
  for (const n of needles) {
    let i = lower.indexOf(n);
    while (i !== -1) {
      out.push(lower.slice(Math.max(0, i - radius), i + n.length + radius));
      i = lower.indexOf(n, i + n.length);
    }
  }
  return out;
}

type Check = { fact: string; kind: "school" | "company"; status: "verified" | "unverified"; source?: string };

async function main() {
  const cache = new Map<string, string | null>();
  const get = async (title?: string) => {
    if (!title) return null;
    if (!cache.has(title)) {
      cache.set(title, await wikiText(title));
      await sleep(1000);
    }
    return cache.get(title) ?? null;
  };

  const results: Record<string, Check[]> = {};
  let verified = 0;
  let total = 0;

  for (const s of STARTUPS) {
    const startupText = await get(s.wiki);
    for (const f of s.founders) {
      const founderText = await get(f.wiki);
      const facts: { fact: string; kind: "school" | "company" }[] = [
        ...f.education.map((e) => ({ fact: e.school, kind: "school" as const })),
        ...f.experience.map((e) => ({ fact: e.company, kind: "company" as const })),
      ];
      const checks: Check[] = [];
      for (const { fact, kind } of facts) {
        const aliases = aliasesFor(fact, kind === "school" ? SCHOOL_ALIASES : COMPANY_ALIASES);
        let source: string | undefined;
        if (founderText && aliases.some((a) => founderText.toLowerCase().includes(a))) {
          source = `https://en.wikipedia.org/wiki/${encodeURIComponent(f.wiki!.replace(/ /g, "_"))}`;
        } else if (startupText) {
          const wins = windowsAround(startupText, f.name);
          if (wins.some((w) => aliases.some((a) => w.includes(a)))) {
            source = `https://en.wikipedia.org/wiki/${encodeURIComponent(s.wiki!.replace(/ /g, "_"))}`;
          }
        }
        checks.push({ fact, kind, status: source ? "verified" : "unverified", source });
        total++;
        if (source) verified++;
      }
      results[f.id] = checks;
      const line = checks.map((c) => `${c.status === "verified" ? "✓" : "·"} ${c.fact}`).join(", ");
      console.log(`${s.name.padEnd(20)} ${f.name.padEnd(24)} ${line || "(no facts listed)"}`);
    }
  }

  const pagesFound = [...cache.values()].filter(Boolean).length;
  const out = {
    generatedAt: new Date().toISOString(),
    method: "Wikipedia plain-text article, fact spelling found within ~400 chars of the founder's name, or anywhere in the founder's own article",
    summary: { facts: total, verified, wikipediaPagesFound: pagesFound, wikipediaPagesTried: cache.size },
    founders: results,
  };
  writeFileSync("src/data/fact-checks.json", JSON.stringify(out, null, 2) + "\n");
  console.log(`\n${verified}/${total} facts verified against Wikipedia (${pagesFound}/${cache.size} pages found).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
