/**
 * Founder email finding: pattern guessing + domain checks.
 * Used by the UI (candidates) and by scripts/find-emails.ts (MX checks).
 *
 * Step 1: generate the common address formats for a name + domain.
 * Step 2: DNS MX lookup: does the domain accept email, and who hosts it?
 * Step 3 (scripts/find-emails.ts --smtp, needs a server with port 25 open):
 *         SMTP "RCPT TO" check of each candidate, plus a random address to
 *         detect catch-all servers (which say "yes" to everything).
 */

export type Candidate = { email: string; pattern: string; prior: number };

function clean(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // Ödegaard -> Odegaard
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

/**
 * Priors are heuristics, not measured statistics: at small startups founders
 * very often use first@domain; larger companies standardise on first.last@.
 */
export function candidates(fullName: string, domain: string, stage = ""): Candidate[] {
  const parts = fullName.trim().split(/\s+/).map(clean).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const big = /late|bootstrapped/i.test(stage);
  const list: Candidate[] = [
    { pattern: "first", email: `${first}@${domain}`, prior: big ? 0.3 : 0.45 },
    ...(last
      ? [
          { pattern: "first.last", email: `${first}.${last}@${domain}`, prior: big ? 0.35 : 0.2 },
          { pattern: "firstlast", email: `${first}${last}@${domain}`, prior: 0.1 },
          { pattern: "f.last", email: `${first[0]}.${last}@${domain}`, prior: 0.05 },
          { pattern: "flast", email: `${first[0]}${last}@${domain}`, prior: 0.08 },
          { pattern: "firstl", email: `${first}${last[0]}@${domain}`, prior: 0.05 },
          { pattern: "last", email: `${last}@${domain}`, prior: 0.02 },
        ]
      : []),
  ];
  return list.sort((a, b) => b.prior - a.prior);
}

export type DomainCheck = {
  domain: string;
  mx: string[];
  provider: "Google Workspace" | "Microsoft 365" | "Zoho" | "Security gateway" | "Other" | "None";
  spf: boolean;
  dmarc: boolean;
  checkedAt: string;
};

/** Classify by the PRIMARY (lowest-priority-number) MX: that's where mail lands first. */
export function providerFromMx(mx: string[]): DomainCheck["provider"] {
  if (!mx.length) return "None";
  const primary = mx[0].toLowerCase();
  if (/google\.com$|googlemail\.com$/.test(primary)) return "Google Workspace";
  if (/outlook\.com$|microsoft/.test(primary)) return "Microsoft 365";
  if (/zoho/.test(primary)) return "Zoho";
  if (/pphosted|mimecast|barracuda|trendmicro|fortimail|messagelabs|ironport|sophos|forcepoint/.test(primary)) return "Security gateway";
  return "Other";
}

/** What an SMTP check can and can't tell you, per provider (shown in the UI). */
export const PROVIDER_NOTES: Record<DomainCheck["provider"], string> = {
  "Google Workspace": "Google usually rejects unknown mailboxes at RCPT, so an SMTP check is meaningful (unless the domain has a catch-all routing rule).",
  "Microsoft 365": "Microsoft often accepts at RCPT and bounces later, so SMTP checks are weaker; combine with a public-source signal.",
  Zoho: "Zoho generally answers RCPT honestly; an SMTP check is meaningful.",
  "Security gateway": "A filtering gateway (Proofpoint, Mimecast, Barracuda…) sits in front of the mailbox and usually accepts everything at RCPT, so SMTP checks can't verify; rely on public-source evidence.",
  Other: "Self-hosted or security gateway: results vary; treat as unverified unless confirmed elsewhere.",
  None: "No MX record: this domain does not receive email; every guess will bounce.",
};

/**
 * Test-mode guard: the send box must never target a founder. Rejects invalid
 * addresses and any address at (or under) a startup domain in our database.
 */
export function testRecipientProblem(email: string, blockedDomains: string[]): string | null {
  const v = email.trim().toLowerCase();
  if (!v) return "Enter your own email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "That doesn't look like an email address.";
  const domain = v.split("@")[1];
  if (blockedDomains.some((d) => domain === d || domain.endsWith("." + d)))
    return `Test mode: you can't send to @${domain}. That's a startup in our database. Use your own address.`;
  return null;
}
