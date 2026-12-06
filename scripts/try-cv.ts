// Usage: npm run try-cv -- path/to/cv.pdf   (prints extracted facts + top 15 founders)
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractFacts } from "../src/lib/extract";
import { rankFounders, bestPerCompany } from "../src/lib/match";
(async () => {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(process.argv[2] ?? "private/resume.pdf")) }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    let lastY: number | null = null;
    for (const it of c.items as { str: string; transform: number[] }[]) { const y = it.transform[5]; if (lastY !== null && Math.abs(y - lastY) > 2) text += "\n"; text += it.str; lastY = y; }
    text += "\n";
  }
  const facts = extractFacts(text);
  console.log(JSON.stringify(facts, null, 1));
  const ranked = rankFounders(facts, text);
  for (const p of ranked.slice(0, 15)) console.log(String(p.score).padStart(3), p.founder.name.padEnd(22), p.startup.name.padEnd(18), p.reasons.map(r => r.label).join(", "));
  const { draftFromTemplate } = await import("../src/lib/email");
  for (const p of bestPerCompany(ranked).slice(0, 3).concat(ranked.find((x) => x.startup.region === "India" && x.reasons.some((r) => r.kind === "city"))!)) {
    const d = draftFromTemplate(p, facts);
    console.log(`\n=== ${p.founder.name} (${p.startup.name})\nSubject: ${d.subject}\n\n${d.body}`);
  }
})();
