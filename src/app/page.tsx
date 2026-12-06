"use client";
import { ArrowRight, FileUser, Mail, Send, Users } from "lucide-react";
import { STARTUPS, ALL_FOUNDERS } from "@/data/startups";
import { Card, LinkButton } from "@/components/ui";
import { useApp } from "@/lib/store";

const STEPS = [
  { icon: FileUser, title: "Add your background", text: "Upload your CV. We pull out your colleges, companies, skills and interests, and you can correct anything." },
  { icon: Users, title: "Find the right founders", text: "Founders ranked by what you share: same college or company, same city, and how well your skills fit what they build." },
  { icon: Mail, title: "Review short, true emails", text: "Each draft opens with a real connection and quotes proof from your own CV. Nothing invented." },
  { icon: Send, title: "Send and track", text: "Send a test to yourself, then track who you contacted, who replied and when to follow up." },
];

export default function Home() {
  const { cvText } = useApp();
  const india = STARTUPS.filter((s) => (s.region ?? "India") === "India").length;
  return (
    <div className="mx-auto max-w-4xl py-6">
      <p className="mb-3 inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">Cold outreach for startup jobs</p>
      <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
        Find the founders worth emailing, and say something true.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Common Ground reads your CV, ranks {ALL_FOUNDERS.length} founders from {STARTUPS.length} startups ({india} in India) by what you genuinely have in common,
        and drafts a short personal email to each one.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton href="/background">
          {cvText ? "Continue" : "Upload your CV"} <ArrowRight size={16} />
        </LinkButton>
        <LinkButton href="/database" variant="secondary">
          Browse the startup database
        </LinkButton>
      </div>

      <div className="mt-14 grid gap-4 md:grid-cols-2">
        {STEPS.map((s, i) => (
          <Card key={s.title} className="p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <s.icon size={16} />
              </span>
              <span className="text-xs font-medium text-muted">Step {i + 1}</span>
            </div>
            <h3 className="font-medium">{s.title}</h3>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </Card>
        ))}
      </div>

      <p className="mt-10 text-xs text-muted">
        Free and private by design: your CV is read in your browser, matching runs in your browser, and the optional AI rewrite uses an open-source model
        (Qwen 2.5) that also runs in your browser. No API keys, no server costs.
      </p>
    </div>
  );
}
