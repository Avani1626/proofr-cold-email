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
- **Result:** 28 of 106 facts verified at first; after fixing page names and adding the infra and global startups, **35 of 132**. Facts that can't be verified are shown as "public sources, not auto-verified".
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

## Step 12: Finding founder emails (`scripts/find-emails.ts`, `src/lib/emailFinder.ts`)
1. **Guess the format:** first@, first.last@, firstlast@, flast@… Founders at small startups most often use first@, so it's ranked first.
2. **Check the domain receives email:** a DNS "MX" lookup through Google's free DNS-over-HTTPS API. **Done for all 69 domains**: 59 Google Workspace, 5 Microsoft 365, 5 behind security gateways.
3. **Check the mailbox (SMTP):** connect to the mail server, ask "does this address exist?" (RCPT TO) without sending anything, and also ask about a random address to detect "catch-all" servers that say yes to everything.
- **Problem:** this needs internet port 25, which this cloud machine (and most home and cloud networks) blocks. **Decision:** the code is written (`--smtp` flag) but must run from a cheap VPS. We say so honestly rather than fake results.
- **Bug found:** Navi showed as "Google" and Skyroot as "Microsoft", but their *main* mail server is a security filter (Proofpoint, Fortinet). **Fix:** classify by the primary server only. Added a "Security gateway" category (these usually hide whether a mailbox exists).
- **Privacy:** domain-level results are committed; per-person verification results go to `private/` (never uploaded).

## Step 13: The screens (UI)
| Screen | What's on it |
|---|---|
| Home | What the tool does, the 4 steps |
| Background | CV drop zone, "try a fictional sample CV", 3 questions, editable "What we read" panel |
| People | Ranked table (Rank · Person · Role · Company · Location · Connection), filters, search, select, profile side panel |
| Emails | People list, editable draft, AI rewrite, truth check, "Why this email" panel, test-mode send |
| Outreach | Status counts, follow-ups due, status dropdown, notes, CSV export |
| Database | All startups, mail-server results, the email-finding method and costs |

- **The "store"** keeps everything in the browser's localStorage: no database server, no cost, and the CV never leaves the device.
- **Hydration problem (avoided):** the server renders the page without the user's saved data, the browser then loads it, and the two versions disagree. **Fix:** the app shell waits until the browser has loaded the saved data before drawing the page.

## Step 14: Checking quality
- **Type check** (TypeScript): 0 errors. **Lint** (style checker): initially 1,589 problems, almost all from pdf.js's minified file we copy into `public/`. **Fix:** skip that folder. Also turned off a pedantic apostrophe rule.
- **Production build** passes: every page about 130 KB.
- **End-to-end test** in a real (headless) browser: upload the CV → ranked people → profile → 10 drafts → "Open in Gmail" → outreach → database. **0 browser errors.**
- **The AI on a machine without a GPU:** the test browser has no GPU, so WebLLM can't start. The app shows a plain message and keeps the template draft, so **the flow never breaks**.
- **Text bugs found by reading screenshots:** "a observability company" → "an"; "works on Open source" → natural phrasing per concept; the city mentioned twice in one email → skip it in the intro when the city *is* the connection.

## Step 15: Making it safe to share publicly
- **Loophole found:** the "test mode" send box accepted *any* address, so a stranger could have typed a founder's email and used the tool to cold-email real people. **Fix:** any address at one of the 69 startup domains (or their subdomains) is rejected, in the browser *and* in the server route, so it can't be bypassed. Limitation: it can't stop someone typing a founder's personal Gmail. The real safeguard is that the tool never shows real addresses (next point).
- **Privacy:** the public profile panel showed guessed addresses of real people. **Fix:** it now shows only *formats* (`first.last@druva.com`) plus the mail-server check. Exact addresses are only produced offline by the script.

## Step 16: Redesign, so it doesn't look AI-generated
- **The problem:** the first UI used the look every AI app builder produces: Inter font, purple/blue accent, rounded cards with soft shadows, pill badges, sparkle icons, a gradient hero and a 5-box stats grid. It worked, but it looked like a template, not a product someone designed.
- **The idea:** this tool is about *writing letters to people*, so it should feel like paper and print, not a dashboard.
- **What changed:**
  - **Fonts:** Source Serif 4 for headings and for the email itself, IBM Plex Sans for text, IBM Plex Mono for small labels and numbers. All open-source, served from the app itself (no Google Fonts call).
  - **Colours:** warm off-white paper, near-black ink, one dark green for "personal" connections and a rust colour for warnings. No gradients, no shadows, corners of 2 to 4 px.
  - **Top bar with numbered steps** (01 Background, 02 People, 03 Emails, 04 Outreach). A tick replaces the number once a step is done.
  - **Home page:** instead of marketing claims, it shows a *real* example email, generated live from the fictional sample CV, with the connection and the CV proof highlighted and explained in margin notes.
  - **People:** a ruled table like a printed list: rank, person, company, location, strongest connection, and a thin score bar.
  - **Emails:** the draft is laid out like a letter (To / Subject header, serif body, word count), with "Why this person" notes beside it.
  - **Outreach and Database:** numbers in one row divided by thin lines, instead of five separate boxes.
  - **Wording:** "Rewrite with AI ✨" became "Polish the wording"; a claim that a follow-up "roughly doubles replies" was removed because I couldn't back it up.
- **Checks:** lint and build pass, the full end-to-end test still passes with 0 browser errors, and phone-size screenshots look right.

## Step 17: Hiring signals ("who is hiring for me right now")
- **Why:** the CEO asked for a meaningful addition. The first idea in my own "Beyond the product" list was hiring signals: an email about a real open role gets far more replies than a general "are you hiring?".
- **Where the data comes from:** many startups publish their openings through free, public job feeds (Greenhouse, Lever, Ashby). Their own careers pages read from them, and no key is needed. I allowed those three hosts in the build environment.
- **Finding each startup's board** (`npm run fetch:jobs -- --discover`): the script tries likely board names ("razorpay", "zeptonow"…) on all three, one request at a time. **21 of 69** startups have a public board; the rest say "no public feed" instead of guessing.
- **Problem: same name, different company.** "Remote" matched General Assembly's board, "Navi" an aviation startup, "Scaler" Scaler Energy, and "slice" the US pizza-ordering company. **Fix:** a board only counts if the company's own name or domain appears in its job descriptions, and those four are rejected by name so a re-run can't bring them back.
- **Sorting the jobs:** each title is put in a role family (platform/DevOps/SRE, backend, full stack, frontend, data, ML, security, mobile) and a level (intern, early, mid, senior). Sales, recruiting, managers and support engineers are dropped.
- **Problem: "remote" isn't always remote.** Most remote roles at US companies are "Remote (US only)". **Fix:** a role counts only if it's in your city, in India, or remote and open internationally.
- **Problem: a Senior Staff role in an email.** For an early-career engineer the tool first picked "Senior Staff Engineer" at Druva and wrote "exactly the kind of work I want to do". **Fix:** senior and staff roles still show in the profile, labelled "Senior level", but don't count as "hiring for you" and never go into an email.
- **What changes in the app:** a startup hiring for you gets +10 points and a green "hiring · role" line, the People page has a "Hiring for you" filter, the profile lists the open roles with links, and the email names the role ("I also saw the Software Engineer 2 opening…" and asks about that role).
- **Keeping it fresh:** the live site re-reads the 21 boards every 6 hours (`/api/jobs`), with a saved snapshot as backup.

## Step 18: "Contribute first": open-source issues, then email the founder
- **Why:** the strongest cold email has work attached. 15 startups in the database build in the open (SigNoz, Grafana, Supabase, Tailscale, Temporal, Hasura, Juspay's Hyperswitch, Appsmith, ToolJet, Hoppscotch, PostHog, Pulumi, Kong, Harness, Postman's Newman…). I checked every repo exists before adding it.
- **The issues:** GitHub's public search finds open issues labelled "good first issue", "help wanted" or "beginner friendly" that are **unassigned and have no pull request yet**, so you don't pick something someone else is already doing.
- **Problem: GitHub's limits.** This sandbox can't call GitHub's API, so the live site does it. Its first run was refused 5 times out of 8, because Vercel's servers share IP addresses. **Fix:** fewer, shorter searches run one at a time, one retry, stop early if GitHub says "slow down", and fill gaps from a saved snapshot. After that, all 8 searches succeeded.
- **Problem: some projects show nothing.** SigNoz has 7 "good first issue" issues, but every one is already assigned or has a PR. The filter is right; the page now explains it.
- **Matching issues to your CV:** an issue that names your skill in its title counts more than one that mentions it in passing. **Problem:** "workflow" (from GitHub Actions) matched every Temporal issue, because workflows *are* Temporal's product. **Fix:** only specific terms count (Kubernetes, Terraform, Docker, AWS, OpenTelemetry…), and issues untouched for over a year rank lower.
- **The email:** one click attaches the issue to the right founder's email. Before you start, it says "I'd like to take #1361… and plan to open a pull request this week". It **doesn't say "I'm working on it"**, because that isn't true yet. Paste your PR link and it becomes "I've opened a pull request for #1361: link". The proof line quotes the CV line that matches the issue (a Docker issue quotes your Docker work).
- **Still test mode:** nothing goes to real founders.
