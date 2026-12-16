# Common Ground: a cold-email tool for startup jobs

Upload your CV → get startup founders ranked by what you genuinely have in common → review a short, true, personal email for each → send (test mode) → track replies.

Built for the Proofr founding-engineer assignment, with [Mapped](https://mpped.com) as the reference. Mapped is for investment banking. This tool is for **startups in India** (plus an optional global, remote-first list), using **our own hand-built database** and **only free / open-source tools**.

## What it does

| Step | Screen | How |
|---|---|---|
| 1. Add your background | `/background` | CV PDF is read **in the browser** (pdf.js). Rules extract name, city, colleges, companies, skills and interests. Three short questions. Every fact is editable on the "What we read" panel. |
| 2. Find the right people | `/people` | 131 founders from 69 startups ranked by **common ground** (same college, company, city/state) plus **relevance** (your skills vs what the company builds). Each row shows the strongest connection. Filters: India / Global, one contact per company. |
| 3. Profile view | side panel | Founder's experience and education (with **Wikipedia-verified** badges), what you share (with the line from your CV that proves it), company details, and best-guess email addresses with the domain's mail-server check. |
| 4. Review & send | `/emails` | Template draft built **only from facts**, optional rewrite by an **open-source LLM running in your browser** (Qwen2.5-1.5B via WebLLM), and a **truth check** that flags any name or number the AI added. Sends go to **your own address** (test mode). |
| Hiring signals | `/people`, profile, emails | Open roles read from the startups' **public job boards** (Greenhouse, Lever, Ashby; 21 of 69 have one). Each opening is sorted into a role family and level and matched to your CV and to where you can work from. A startup hiring for you ranks higher, shows "hiring · role", and the email names the role. Refreshed by the site every 6 hours (`/api/jobs`). |
| Contribute first | `/open-source` | Open, unassigned **"good first issue" / "help wanted"** issues with no linked PR, in the main repos of 15 open-source startups, ranked by your skills. One click attaches the issue to that founder's email; paste your PR link and the draft becomes a proof-of-work email. From GitHub's public search, cached 6 hours (`/api/issues`). |
| 5. Track outreach | `/outreach` | Drafted → Sent → Replied → Call booked / No reply, follow-up dates (default +5 days), notes, CSV export. |
| Database | `/database` | The startup list, fact-check and mail-server results, and the email-finding method. |

## Run it locally

Requires Node.js 20+.

```bash
git clone https://github.com/Avani1626/proofr-cold-email.git
cd proofr-cold-email
npm install
npm run dev
```

Open http://localhost:3000. No API keys needed. Click **"Try a fictional sample CV"** if you don't want to upload your own.

The AI rewrite needs a browser with WebGPU (desktop Chrome/Edge). The first use downloads the model (~1 GB) once. Without WebGPU the template draft is used, and the flow still works end to end.

### Optional: real test sends through SMTP

By default "Open in Gmail" opens a pre-filled draft addressed to you, so no passwords are needed. To send from the server instead, copy `.env.example` to `.env.local` and fill it in (e.g. Gmail with an [app password](https://support.google.com/accounts/answer/185833)). The server **forces every email to `TEST_RECIPIENT`**, so it cannot email a real founder.

## Scripts

| Command | What it does |
|---|---|
| `npm run try-cv -- path/to/cv.pdf` | Prints extracted facts, the top 15 founders and sample emails in the terminal |
| `npm run verify:facts` | Cross-checks founder facts against Wikipedia → `src/data/fact-checks.json` |
| `npm run find:emails` | DNS MX / SPF / DMARC checks for every startup domain → `src/data/email-checks.json` |
| `npm run fetch:jobs` | Re-reads every known public job board → `src/data/jobs.json` (the site's fallback snapshot) |
| `npm run fetch:jobs -- --discover` | Finds which startups have a public Greenhouse / Lever / Ashby board, keeping a board only if the company's name or domain appears in its job descriptions → `src/data/job-boards.json` |
| `npm run find:emails -- --smtp` | Also runs SMTP mailbox checks (needs outbound port 25, e.g. a small VPS). Per-person results go to `private/` (gitignored) |

> In some sandboxed networks Node's `fetch` ignores `HTTPS_PROXY`. Prefix with `NODE_USE_ENV_PROXY=1` (Node ≥ 22.21).

## How it's built

```
src/
  data/startups.ts         India core database (55 startups)
  data/global-startups.ts  Global remote-first extras (14)
  data/*.json              Fact-check and mail-server check results (generated)
  lib/extract.ts           CV text → facts (rules, no AI)
  lib/normalize.ts         "IITB" = "IIT Bombay" = "Indian Institute of Technology Bombay"
  lib/match.ts             Ranking: common ground + skills relevance, every point explained
  lib/email.ts             Template drafts, LLM prompt, truth check
  lib/llm.ts               WebLLM (open-source model in the browser)
  lib/emailFinder.ts       Address patterns, provider detection
  lib/store.ts             Browser storage (zustand + localStorage)
  app/…                    Next.js pages; app/api/send is the only server code
scripts/                   Fact checking, email finding, CLI test
docs/BUILD_LOG.md          Plain-language diary of every step and problem
```

**Stack:** Next.js 15 (App Router) + TypeScript + Tailwind CSS 4, zustand, pdf.js, WebLLM, nodemailer. Everything except the optional SMTP route runs in the browser, so hosting is free on Vercel's hobby tier.

## Safety and privacy

- **No real founder is emailed.** Every send goes to your own test address, with the founder's name in the subject.
- **Your CV never leaves your browser.** Parsing, matching and the AI model all run locally.
- **No secrets in the repo.** `.env*` and `private/` are gitignored.
- **No scraping against site rules.** Data comes from public pages and the official Wikipedia API (rate-limited, 1 request/second) and Google's public DNS API.
- **Facts are never guessed.** If a founder's college isn't well documented, it's left blank. Visa sponsorship is never claimed for global companies.

## Deploy

Import the repo on [vercel.com](https://vercel.com/new) and accept the defaults. No environment variables are required.
