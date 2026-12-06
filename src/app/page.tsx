"use client";
import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { LinkButton } from "@/components/ui";
import { SAMPLE_CV } from "@/data/sample-cv";
import { ALL_FOUNDERS, STARTUPS } from "@/data/startups";
import { draftFromTemplate } from "@/lib/email";
import { extractFacts } from "@/lib/extract";
import { rankFounders } from "@/lib/match";
import { useApp } from "@/lib/store";

const STEPS = [
  ["Add your background", "Upload a CV. We read your colleges, companies, skills and interests, and you correct anything we got wrong."],
  ["See who to write to", "Founders ranked by what you share with them: same college, company or city, and how closely your work fits what they build."],
  ["Review a short, true email", "Each draft opens with a real connection and quotes proof from your own CV. Nothing is invented."],
  ["Send and keep track", "Send a test to yourself, then track replies, calls and follow-ups."],
];

export default function Home() {
  const { cvText } = useApp();
  const india = STARTUPS.filter((s) => (s.region ?? "India") === "India").length;

  // A real example, generated live from the fictional sample CV.
  const example = useMemo(() => {
    const facts = extractFacts(SAMPLE_CV);
    const top = rankFounders(facts, SAMPLE_CV).find((p) => p.reasons[0]?.kind === "company") ?? rankFounders(facts, SAMPLE_CV)[0];
    return { person: top, draft: draftFromTemplate(top, facts) };
  }, []);
  const [greeting, ...rest] = example.draft.body.split("\n\n");
  const reason = example.person.reasons[0];
  const proof = example.person.reasons.find((r) => r.evidence);

  return (
    <div>
      <section className="grid gap-12 border-b border-line pb-14 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="pt-4">
          <p className="label mb-5">A cold-email tool for startup jobs</p>
          <h1 className="text-[44px] font-semibold leading-[1.08] md:text-[52px]">
            Write to the founders you actually have something in common with.
          </h1>
          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-muted">
            Common Ground reads your CV and ranks {ALL_FOUNDERS.length} founders from {STARTUPS.length} startups ({india} in India) by what you share with each of them.
            Then it drafts a short email that opens with that connection, and nothing it can't back up.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <LinkButton href="/background">
              {cvText ? "Continue where you left off" : "Start with your CV"} <ArrowRight size={15} />
            </LinkButton>
            <a href="/database" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              See the startup database
            </a>
          </div>
        </div>

        {/* The example letter, with margin notes */}
        <figure>
          <div className="rounded-md border border-line bg-paper p-6 md:p-7">
            <div className="mb-4 space-y-1 border-b border-line pb-4 font-mono text-xs text-muted">
              <div>
                To: {example.person.founder.name}, {example.person.founder.role}, {example.person.startup.name}
              </div>
              <div className="text-ink">Subject: {example.draft.subject}</div>
            </div>
            <div className="space-y-3 text-[15px] leading-relaxed">
              <p>{greeting}</p>
              {rest.map((para, i) => {
                const isHook = i === 0;
                const isProof = proof?.evidence && para.includes(proof.evidence.slice(0, 30));
                return (
                  <p key={i} className="whitespace-pre-line">
                    {isHook || isProof ? <mark className="bg-mark px-0.5">{para}</mark> : para}
                  </p>
                );
              })}
            </div>
          </div>
          <figcaption className="mt-4 grid gap-3 text-[13px] leading-snug text-muted sm:grid-cols-2">
            <p>
              <span className="font-mono text-ink">①</span> Opens with a real connection: <span className="text-ink">{reason?.detail}</span>.
            </p>
            {proof && (
              <p>
                <span className="font-mono text-ink">②</span> The proof line is quoted from the sender's CV, so it can't be made up.
              </p>
            )}
            <p className="sm:col-span-2 text-faint">Generated live from the fictional sample CV. Nobody was emailed.</p>
          </figcaption>
        </figure>
      </section>

      <section className="grid gap-8 pt-10 md:grid-cols-4">
        {STEPS.map(([title, text], i) => (
          <div key={title} className="border-t-2 border-ink pt-4">
            <p className="font-mono text-xs text-muted">0{i + 1}</p>
            <h3 className="mt-2 font-medium">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </section>

      <p className="mt-12 max-w-2xl text-[13px] leading-relaxed text-muted">
        Free and private. Your CV is read in your browser, matching runs in your browser, and the optional rewrite uses an open-source model (Qwen 2.5) that also runs in
        your browser. No accounts, no API keys, no server costs.
      </p>
    </div>
  );
}
