# Build log: in plain language

A step-by-step diary of how this tool was built, the problems we hit and how they were fixed.

---

## Step 1: Where the code lives
- We worked on a temporary cloud computer. It is wiped after a while, so **GitHub is the permanent home** of the code. Every finished step is uploaded ("pushed") there.
- **Problem:** the first upload was refused (no permission on the repo).
  **Fix:** connected the GitHub account to Claude and installed the Claude GitHub App on this one repo.

## Step 2: The starter app
- Used **Next.js** (a popular framework for building websites) with **TypeScript** (JavaScript plus type checks that catch mistakes early).
- **Tailwind** for styling: short class names like `text-sm` instead of separate CSS files.
- Why: one project holds both the website and the small server parts, and it can be hosted for free on Vercel.

## Step 3: Network access problems
The cloud computer can only reach websites on an approved list. These were blocked at first:
| Needed | Why | Fix |
|---|---|---|
| mpped.com | To study the reference tool | Added to the allowed list |
| huggingface.co | Where free open-source AI models are stored | Added to the allowed list |
| dns.google | To look up a company's mail server (the MX record), used to check emails | Added to the allowed list |
| en.wikipedia.org | To cross-check founder facts | Added. Got one "too many requests" error (shared server address), waited 20 s and it worked |

Also: **Mapped needs a US account to sign up**, so we studied its public pages and the full interactive demo on its homepage instead.

## Step 4: Libraries (ready-made code we reuse)
| Library | Job |
|---|---|
| pdf.js | Reads the text inside the uploaded CV PDF |
| WebLLM | Runs a small free AI model (Qwen 2.5, 1.5B) **inside the browser**: no server, no API key, no cost |
| zustand | Remembers the user's data in the browser (survives refresh) |
| nodemailer | Sends an email. Only used for test sends to yourself |
| lucide-react | Icons |

**Why not Ollama?** Ollama runs AI on your own laptop, so reviewers opening the hosted link couldn't use it. WebLLM runs on the **viewer's** device, so the hosted demo works for anyone, for free.

## Step 5: Data shapes (`src/lib/types.ts`)
Describes what every item looks like, like choosing spreadsheet columns before filling them in:
- **Startup**: name, website, city, sector, stage, founders, and *why it made the list*
- **Founder**: role, education, past companies
- **UserFacts**: what we read from the user's CV (colleges, companies, skills, interests, hometown)
- **MatchReason**: one thing the user and a founder have in common, with a weight (points)
- **Draft** and **OutreachRecord**: the email and what happened after sending

## Step 6: The startup database (`src/data/`)
- **69 startups, 131 founders.** 55 in India (the brief's core), 14 global remote-first companies as an extra (the user asked for remote and visa options too).
- Facts are limited to what's widely published: college and previous employer. If unsure, the field is left **empty** rather than guessed.
- Chosen to fit the owner's profile (cloud and infra engineer in Pune): observability (SigNoz, Last9, Grafana), infrastructure as code (Pulumi, Spacelift), payments infra (Juspay, Cashfree, Deel), security (Sprinto, CloudSEK) and Pune and Maharashtra companies (Druva, Neysa).
- Visa sponsorship is **never claimed**: hiring policies change, so each global company says "check the careers page".

## Step 7: Fact checking against Wikipedia (`scripts/verify-facts.ts`)
- Downloads each company's and founder's Wikipedia article and checks whether a fact (e.g. "IIT Delhi") appears **near the founder's name**.
- **Result:** 28 of 106 facts verified. Facts that can't be verified are shown as "public sources, not auto-verified".
- **Problem 1:** Node's built-in `fetch` ignored the machine's proxy. **Fix:** run with `NODE_USE_ENV_PROXY=1`.
- **Problem 2:** Wikipedia said "too many requests" (the cloud machine shares an internet address). **Fix:** batch 50 page lookups into one request, wait 1 s between pages.
- **Problem 3:** about half the startups (Razorpay, Zetwerk…) have **no Wikipedia page at all**. Honest limitation. At scale we'd add Wikidata, company Team pages and the YC directory.

## Step 8: Spelling dictionary (`src/lib/normalize.ts`)
- "IITB", "IIT-Bombay" and "Indian Institute of Technology Bombay" are the same college. Same for companies.
- Used by the CV reader, the matcher and the fact checker.

## Step 9: Reading the CV (`src/lib/extract.ts`)
- pdf.js pulls the text out of the PDF. Simple rules then find name, email, city, colleges, companies (lines with dates in Experience) and ~120 known skills.
- No AI here: instant, free, predictable. The user corrects anything on the "What we read" panel.
- **Bug found:** "Edtech" appeared as an interest because the CV's **EDUCATION** heading matched the word "education". **Fix:** removed that word from the edtech list.

## Step 10: Ranking founders (`src/lib/match.ts`)
Score = **common ground** + **relevance**:
| Signal | Points |
|---|---|
| Same college | 40 |
| Same past company | 35 |
| Same city / same state | 12 / 6 |
| Sector you said you care about | 12 |
| Skill ↔ what the company builds (e.g. Terraform ↔ infrastructure as code) | 6–18 each, diminishing |
| Remote-first and you're open to remote | 4 |

- **Why both:** Mapped mostly matches on shared college or company. For most candidates (e.g. a KIT Kolhapur grad) no founder shares those, so pure alumni matching returns nothing. Skills-to-product relevance fixes that.
- **Bug found:** Kong ranked #1 just by matching many *vague* things (cloud, APIs). **Fix:** diminishing returns. The strongest link counts 100%, the next 60%, then 40%… so one precise link (OpenTelemetry) beats many vague ones.
- **Bug found:** "Observability" was counted twice (as a sector and as a skill). **Fix:** one reason per label.
- **Bug found:** every co-founder got the identical email. **Fix:** the best contact per company by default.
- Test it from the terminal: `npm run try-cv -- path/to/cv.pdf`

## Step 11: Writing the email (`src/lib/email.ts`)
- **Template first (always works):** who you are + the strongest shared link + one proof line **quoted from your own CV** + one clear ask.
- **AI second:** an open-source model in the browser rewrites it more naturally, using only a "fact sheet".
- **Truth check:** any name or number in the AI draft that isn't in the facts is highlighted before sending.
- **Bugs found while reading the drafts:** "I upstream contributor…" (bad grammar from a verb rule), a broken fragment because PDFs wrap lines mid-sentence, "opentelemetry" in lowercase. **Fixes:** rejoin wrapped lines into sentences, prefer concrete proof lines (with a verb, a number, "merged"), keep proper names as written.
