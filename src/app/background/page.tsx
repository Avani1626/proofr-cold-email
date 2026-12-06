"use client";
import { ArrowRight, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { SAMPLE_CV } from "@/data/sample-cv";
import { extractFacts } from "@/lib/extract";
import { pdfToText } from "@/lib/pdf";
import { useApp } from "@/lib/store";
import type { UserFacts } from "@/lib/types";

export default function BackgroundPage() {
  const router = useRouter();
  const { cvText, cvFileName, facts, answers, setCv, setFacts, setAnswers, reset } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function handleFile(file?: File) {
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return setError("Please upload a PDF.");
    if (file.size > 5 * 1024 * 1024) return setError("Please upload a PDF under 5 MB.");
    setBusy(true);
    try {
      const text = await pdfToText(file);
      if (text.trim().length < 100) throw new Error("We couldn't read text from this PDF. Is it a scanned image? Try exporting it from Word or Google Docs.");
      setCv(text, file.name, extractFacts(text));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        step="Step 01"
        title="Your background"
        subtitle="Upload your CV and answer three short questions. Everything listed under What we read is what we use, and only that."
        actions={
          cvText ? (
            <Button variant="ghost" size="sm" onClick={() => confirm("Clear your CV, drafts and outreach?") && reset()}>
              Start over
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          {/* 1. CV upload */}
          <Card className="p-6">
            <h2 className="label mb-3">a. Your CV</h2>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              onClick={() => input.current?.click()}
              className={`flex cursor-pointer flex-col items-start gap-1 rounded-md border border-dashed px-5 py-8 transition-colors ${
                dragging ? "border-ink bg-canvas" : "border-faint hover:border-ink"
              }`}
            >
              {busy && <Loader2 size={18} className="mb-1 animate-spin" />}
              <p className="serif text-lg">
                {busy ? "Reading your CV…" : cvText ? `✓ ${cvFileName || "CV loaded"}` : "Drop your CV here, or click to choose a file"}
              </p>
              <p className="text-[13px] text-muted">{cvText ? "Drop another PDF to replace it." : "PDF, under 5 MB. It is read on this device and never uploaded."}</p>
              <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            </div>
            {error && <p className="mt-3 text-sm text-warn">{error}</p>}
            {!cvText && (
              <button
                className="mt-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
                onClick={() => setCv(SAMPLE_CV, "Sample CV (fictional)", extractFacts(SAMPLE_CV))}
              >
                No CV to hand? Use a fictional sample CV
              </button>
            )}
          </Card>

          {/* 2. Questions */}
          <Card className="p-6">
            <h2 className="label mb-4">b. A little about you</h2>
            <label className="mb-1.5 block text-sm font-medium">Where did you grow up?</label>
            <input
              value={answers.hometown}
              onChange={(e) => setAnswers({ hometown: e.target.value })}
              placeholder="e.g. Kolhapur"
              className="mb-4 h-10 w-full rounded-md border border-line px-3 text-sm"
            />
            <label className="mb-1.5 block text-sm font-medium">What do you spend real time on outside school or work?</label>
            <textarea
              value={answers.outside}
              onChange={(e) => setAnswers({ outside: e.target.value })}
              placeholder="Open-source projects, a sport, teaching, a community you run…"
              rows={3}
              className="mb-4 w-full rounded-md border border-line px-3 py-2 text-sm"
            />
            <label className="mb-1.5 block text-sm font-medium">What are you looking for?</label>
            <textarea
              value={answers.looking}
              onChange={(e) => setAnswers({ looking: e.target.value })}
              placeholder="e.g. Platform / infra roles at early-stage startups, remote or Pune/Bengaluru, open to relocating with visa sponsorship"
              rows={2}
              className="w-full rounded-md border border-line px-3 py-2 text-sm"
            />
          </Card>

          <div className="flex justify-end">
            <Button disabled={!cvText} onClick={() => router.push("/people")}>
              See founders ranked for you <ArrowRight size={16} />
            </Button>
          </div>
        </div>

        {/* What we read */}
        <WhatWeRead facts={facts} setFacts={setFacts} hasCv={!!cvText} />
      </div>
    </div>
  );
}

function WhatWeRead({ facts, setFacts, hasCv }: { facts: UserFacts; setFacts: (f: Partial<UserFacts>) => void; hasCv: boolean }) {
  return (
    <Card className="h-fit p-6 lg:sticky lg:top-20">
      <h2 className="text-xl font-semibold">What we read</h2>
      <p className="mb-5 mt-1 text-[13px] text-muted">Matching and emails use only what is on this list. Remove anything wrong, add anything missing.</p>
      {!hasCv ? (
        <p className="border-t border-line pt-4 text-sm text-muted">Nothing yet. Upload a CV and the facts appear here.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <TextField label="Name" value={facts.name} onChange={(v) => setFacts({ name: v })} />
          <TextField label="Headline" value={facts.headline} onChange={(v) => setFacts({ headline: v })} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="City" value={facts.city} onChange={(v) => setFacts({ city: v })} />
            <TextField label="Your email" value={facts.email} onChange={(v) => setFacts({ email: v })} />
          </div>
          <ChipField label="Colleges" values={facts.schools} onChange={(v) => setFacts({ schools: v })} tone="brand" />
          <ChipField label="Companies" values={facts.companies} onChange={(v) => setFacts({ companies: v })} tone="brand" />
          <ChipField label="Interests" values={facts.interests} onChange={(v) => setFacts({ interests: v })} />
          <ChipField label="Skills" values={facts.skills} onChange={(v) => setFacts({ skills: v })} />
        </div>
      )}
    </Card>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label mb-1 block">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-md border border-line px-2.5 text-sm" />
    </label>
  );
}

function ChipField({ label, values, onChange, tone = "neutral" }: { label: string; values: string[]; onChange: (v: string[]) => void; tone?: "neutral" | "brand" }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  return (
    <div>
      <span className="label mb-1.5 block">
        {label} <span className="text-faint">{values.length}</span>
      </span>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <Chip key={v} className={tone === "brand" ? "border-ink/40 bg-paper" : ""}>
            {v}
            <button aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="text-faint hover:text-ink">
              <X size={12} />
            </button>
          </Chip>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
          onBlur={add}
          placeholder="+ add"
          className="h-6 w-20 rounded-sm border border-dashed border-faint px-1.5 text-xs placeholder:text-faint"
        />
      </div>
    </div>
  );
}
