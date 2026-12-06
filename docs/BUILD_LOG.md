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
