/**
 * Founder email finder: domain checks for the whole database.
 *
 *   npm run find:emails              # DNS checks (MX, SPF, DMARC) for every startup domain
 *   npm run find:emails -- --smtp    # ALSO run SMTP mailbox checks (needs outbound port 25,
 *                                    # i.e. a small VPS; blocked on most home/cloud networks)
 *
 * DNS uses Google's public DNS-over-HTTPS API (free, no key).
 * Domain-level results go to src/data/email-checks.json (committed).
 * Per-person SMTP results go to private/email-verification.json (gitignored:
 * we don't publish people's addresses).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import { STARTUPS } from "../src/data/startups";
import { candidates, providerFromMx, type DomainCheck } from "../src/lib/emailFinder";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function doh(name: string, type: "MX" | "TXT"): Promise<string[]> {
  const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`);
  const json = (await res.json()) as { Answer?: { type: number; data: string }[] };
  const want = type === "MX" ? 15 : 16;
  return (json.Answer ?? []).filter((a) => a.type === want).map((a) => a.data.replace(/^"|"$/g, ""));
}

async function checkDomain(domain: string): Promise<DomainCheck> {
  const mxRaw = await doh(domain, "MX");
  const mx = mxRaw
    .map((d) => d.split(" "))
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map((p) => (p[1] ?? "").replace(/\.$/, ""))
    .filter(Boolean);
  const txt = await doh(domain, "TXT");
  const dmarc = await doh(`_dmarc.${domain}`, "TXT");
  return {
    domain,
    mx,
    provider: providerFromMx(mx),
    spf: txt.some((t) => t.toLowerCase().startsWith("v=spf1")),
    dmarc: dmarc.some((t) => t.toLowerCase().startsWith("v=dmarc1")),
    checkedAt: new Date().toISOString(),
  };
}

/** Minimal SMTP conversation: EHLO, MAIL FROM, RCPT TO. Sends no email. */
function smtpProbe(mxHost: string, rcpts: string[], heloDomain = "example.com"): Promise<Record<string, number>> {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection(25, mxHost);
    const results: Record<string, number> = {};
    const queue = [`EHLO ${heloDomain}`, `MAIL FROM:<probe@${heloDomain}>`, ...rcpts.map((r) => `RCPT TO:<${r}>`), "QUIT"];
    let step = -1; // -1 = waiting for the server greeting
    let buf = "";
    sock.setTimeout(15000, () => {
      sock.destroy();
      reject(new Error("timeout (port 25 probably blocked)"));
    });
    sock.on("error", reject);
    sock.on("data", (d) => {
      buf += d.toString();
      if (!/\r?\n$/.test(buf)) return;
      const lines = buf.trim().split(/\r?\n/);
      const last = lines[lines.length - 1];
      if (/^\d{3}-/.test(last)) return; // multi-line reply not finished
      buf = "";
      const code = Number(last.slice(0, 3));
      if (step >= 2 && step < 2 + rcpts.length) results[rcpts[step - 2]] = code;
      step++;
      if (step < queue.length) sock.write(queue[step] + "\r\n");
      else {
        sock.end();
        resolve(results);
      }
    });
  });
}

async function main() {
  const smtp = process.argv.includes("--smtp");
  const domains: DomainCheck[] = [];
  for (const s of STARTUPS) {
    try {
      const c = await checkDomain(s.domain);
      domains.push(c);
      console.log(`${s.domain.padEnd(20)} ${c.provider.padEnd(17)} SPF:${c.spf ? "yes" : "no "} DMARC:${c.dmarc ? "yes" : "no "} MX:${c.mx[0] ?? "-"}`);
    } catch (e) {
      console.log(`${s.domain.padEnd(20)} error: ${(e as Error).message}`);
    }
    await sleep(150);
  }
  const summary = domains.reduce<Record<string, number>>((acc, d) => ((acc[d.provider] = (acc[d.provider] ?? 0) + 1), acc), {});
  writeFileSync(
    "src/data/email-checks.json",
    JSON.stringify({ generatedAt: new Date().toISOString(), source: "dns.google DNS-over-HTTPS", summary, domains }, null, 2) + "\n",
  );
  console.log("\nProviders:", summary);

  if (!smtp) {
    console.log("\nSMTP mailbox checks skipped (run with --smtp from a server with port 25 open).");
    return;
  }
  const out: Record<string, unknown> = {};
  for (const s of STARTUPS) {
    const d = domains.find((x) => x.domain === s.domain);
    if (!d?.mx.length) continue;
    const random = `zz-${Math.random().toString(36).slice(2, 10)}@${s.domain}`;
    for (const f of s.founders) {
      const cands = candidates(f.name, s.domain, s.stage).map((c) => c.email);
      try {
        const res = await smtpProbe(d.mx[0], [random, ...cands]);
        const catchAll = res[random] === 250;
        const accepted = cands.filter((c) => res[c] === 250);
        out[f.id] = { catchAll, accepted, codes: res };
        console.log(`${f.name.padEnd(24)} ${catchAll ? "catch-all (can't verify)" : accepted.join(", ") || "none accepted"}`);
      } catch (e) {
        console.log(`${f.name.padEnd(24)} SMTP error: ${(e as Error).message}`);
      }
      await sleep(2000); // be gentle: mail servers rate-limit and blocklist aggressive probers
    }
  }
  mkdirSync("private", { recursive: true });
  writeFileSync("private/email-verification.json", JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
