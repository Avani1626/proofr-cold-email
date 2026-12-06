"use client";
import { AlertTriangle, Check, Cpu, Loader2, Mail, RotateCcw, Send, ShieldCheck, Wand2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Avatar, Badge, Button, Card, Empty, LinkButton, PageHeader, cx } from "@/components/ui";
import { buildLlmPrompt, draftFromTemplate, truthCheck } from "@/lib/email";
import { STARTUPS } from "@/data/startups";
import { testRecipientProblem } from "@/lib/emailFinder";
import { MODEL_LABEL, loadModel, rewriteEmail, webGpuAvailable } from "@/lib/llm";
import { STATUS_LABEL, useApp } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { useRanked } from "@/lib/useRanked";

const BLOCKED_DOMAINS = STARTUPS.map((s) => s.domain.toLowerCase());

export default function EmailsPage() {
  const { selected, drafts, setDraft, facts, outreach, setStatus, testEmail, setTestEmail, toggleSelected } = useApp();
  const { byId, text } = useRanked();
  const people = useMemo(() => selected.map((id) => byId.get(id)).filter(Boolean) as RankedPerson[], [selected, byId]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = people.find((p) => p.founder.id === activeId) ?? people[0];

  // Create template drafts for anyone selected who doesn't have one yet.
  useEffect(() => {
    for (const p of people) {
      if (!drafts[p.founder.id]) {
        const d = draftFromTemplate(p, facts);
        setDraft({ founderId: p.founder.id, ...d, source: "template", updatedAt: Date.now() });
      }
    }
  }, [people, drafts, facts, setDraft]);

  if (!people.length)
    return (
      <Empty title="No one selected yet">
        <p className="text-sm text-muted">Pick founders on the People page, then come back to review their emails.</p>
        <LinkButton href="/people">Go to People</LinkButton>
      </Empty>
    );

  return (
    <div>
      <PageHeader title="Review and send" subtitle="Every draft is built only from facts on your CV and the founder's profile. Edit anything, then send a test to yourself." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <Card className="h-fit overflow-hidden">
          <ul>
            {people.map((p) => {
              const st = outreach[p.founder.id]?.status ?? "not_contacted";
              return (
                <li key={p.founder.id}>
                  <button
                    onClick={() => setActiveId(p.founder.id)}
                    className={cx(
                      "flex w-full items-center gap-3 border-b border-line px-3 py-3 text-left last:border-0",
                      active?.founder.id === p.founder.id ? "bg-brand-soft/60" : "hover:bg-canvas",
                    )}
                  >
                    <Avatar name={p.founder.name} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.founder.name}</span>
                      <span className="block truncate text-xs text-muted">{p.startup.name}</span>
                    </span>
                    {st === "sent" || st === "replied" || st === "call_booked" ? <Check size={14} className="text-good" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        {active && (
          <Editor
            key={active.founder.id}
            person={active}
            profileText={text}
            testEmail={testEmail}
            setTestEmail={setTestEmail}
            onRemove={() => toggleSelected(active.founder.id)}
            statusLabel={STATUS_LABEL[outreach[active.founder.id]?.status ?? "not_contacted"]}
            onSent={() => setStatus(active.founder.id, "sent")}
          />
        )}
      </div>
    </div>
  );
}

function Editor({
  person,
  profileText,
  testEmail,
  setTestEmail,
  onSent,
  onRemove,
  statusLabel,
}: {
  person: RankedPerson;
  profileText: string;
  testEmail: string;
  setTestEmail: (v: string) => void;
  onSent: () => void;
  onRemove: () => void;
  statusLabel: string;
}) {
  const { drafts, setDraft, facts } = useApp();
  const draft = drafts[person.founder.id];
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [ai, setAi] = useState<{ state: "idle" | "loading" | "writing" | "error"; msg?: string }>({ state: "idle" });
  const [sendMsg, setSendMsg] = useState("");
  const [smtpReady, setSmtpReady] = useState(false);

  useEffect(() => {
    if (draft) {
      setSubject(draft.subject);
      setBody(draft.body);
    }
    // only when switching person / first draft arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft?.updatedAt]);

  useEffect(() => {
    fetch("/api/send")
      .then((r) => r.json())
      .then((j) => setSmtpReady(!!j.configured))
      .catch(() => setSmtpReady(false));
  }, []);

  const save = (s = subject, b = body, source = draft?.source ?? "template") =>
    setDraft({ founderId: person.founder.id, subject: s, body: b, source, updatedAt: Date.now() });

  const flags = useMemo(
    () => (draft?.source === "llm" ? truthCheck(body, person, facts, profileText) : []),
    [body, draft?.source, person, facts, profileText],
  );

  async function rewrite() {
    if (!webGpuAvailable()) {
      setAi({ state: "error", msg: "This browser has no WebGPU, so the in-browser model can't run. The template draft is still fully usable. Try desktop Chrome or Edge." });
      return;
    }
    try {
      setAi({ state: "loading", msg: "Loading model…" });
      await loadModel((p) => setAi({ state: "loading", msg: p.text }));
      setAi({ state: "writing", msg: "Writing…" });
      const template = draftFromTemplate(person, facts);
      const { system, user } = buildLlmPrompt(person, facts, template.body);
      const out = await rewriteEmail(system, user);
      if (!out || out.length < 40) throw new Error("The model returned an empty draft; keeping the template.");
      setBody(out);
      save(subject, out, "llm");
      setAi({ state: "idle" });
    } catch (e) {
      const m = (e as Error).message;
      setAi({
        state: "error",
        msg: /gpu|webgpu|adapter/i.test(m)
          ? "AI rewrite isn't available on this device (no compatible GPU for the in-browser model). Your template draft is unchanged and ready to send. Try desktop Chrome or Edge on a laptop with a GPU."
          : `AI rewrite failed: ${m}. Your template draft is unchanged.`,
      });
    }
  }

  function resetTemplate() {
    const t = draftFromTemplate(person, facts);
    setSubject(t.subject);
    setBody(t.body);
    save(t.subject, t.body, "template");
  }

  const recipientProblem = testRecipientProblem(testEmail, BLOCKED_DOMAINS);
  const canSend = !recipientProblem;
  const testSubject = `[TEST → ${person.founder.name}, ${person.startup.name}] ${subject}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(testEmail)}&su=${encodeURIComponent(testSubject)}&body=${encodeURIComponent(body)}`;

  async function sendViaServer() {
    setSendMsg("Sending…");
    const r = await fetch("/api/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: testEmail, subject: testSubject, text: body }),
    });
    const j = await r.json();
    if (r.ok) {
      setSendMsg(`Test email sent to ${j.to}.`);
      onSent();
    } else setSendMsg(j.error ?? "Send failed.");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Avatar name={person.founder.name} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{person.founder.name}</div>
            <div className="text-sm text-muted">
              {person.founder.role} at {person.startup.name}
            </div>
          </div>
          <Badge tone={draft?.source === "llm" ? "brand" : "neutral"}>{draft?.source === "llm" ? "AI-polished" : "Template"}</Badge>
          <Badge>{statusLabel}</Badge>
        </div>

        <label className="mb-1 block text-xs font-medium text-muted">Subject</label>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          onBlur={() => save()}
          className="mb-3 h-10 w-full rounded-lg border border-line px-3 text-sm"
        />
        <label className="mb-1 block text-xs font-medium text-muted">Email</label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onBlur={() => save()}
          rows={14}
          className="w-full rounded-lg border border-line px-3 py-2 text-sm leading-relaxed"
        />
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{body.split(/\s+/).filter(Boolean).length} words (aim for under 120)</span>
          <button onClick={onRemove} className="hover:text-warn">
            Remove from list
          </button>
        </div>

        {flags.length > 0 && (
          <div className="mt-3 flex gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div>
              <span className="font-medium">Truth check:</span> the AI used {flags.map((f) => `“${f}”`).join(", ")}, which isn't in your CV or this founder's profile.
              Check or remove before sending.
            </div>
          </div>
        )}
        {draft?.source === "llm" && flags.length === 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-good">
            <ShieldCheck size={14} /> Truth check passed: every name and number is from your facts.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={rewrite} disabled={ai.state === "loading" || ai.state === "writing"}>
            {ai.state === "loading" || ai.state === "writing" ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
            Rewrite with AI
          </Button>
          <Button variant="ghost" size="sm" onClick={resetTemplate}>
            <RotateCcw size={14} /> Reset to template
          </Button>
        </div>
        {ai.msg && (
          <p className={cx("mt-2 text-xs", ai.state === "error" ? "text-warn" : "text-muted")}>
            {ai.state !== "error" && <Cpu size={12} className="mr-1 inline" />}
            {ai.msg}
          </p>
        )}
        <p className="mt-1 text-xs text-muted">AI: {MODEL_LABEL}. First use downloads ~1 GB once; nothing is sent to a server.</p>

        {/* Send */}
        <div className="mt-6 rounded-lg border border-line bg-canvas p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Send size={14} /> Send (test mode)
          </div>
          <p className="mb-3 text-xs text-muted">
            During the assignment nothing goes to real founders. The email goes to your own address, with the founder's name in the subject.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="your own email (test mode)"
              aria-label="Your own email for test sends"
              className="h-9 min-w-56 flex-1 rounded-md border border-line bg-white px-2.5 text-sm"
            />
            <a
              href={canSend ? gmailUrl : undefined}
              target="_blank"
              rel="noreferrer"
              onClick={() => canSend && onSent()}
              className={cx(
                "inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm font-medium text-white",
                !canSend && "pointer-events-none opacity-50",
              )}
            >
              <Mail size={14} /> Open in Gmail
            </a>
            {smtpReady && (
              <Button size="sm" variant="secondary" onClick={sendViaServer} disabled={!canSend}>
                Send via server
              </Button>
            )}
          </div>
          {testEmail && recipientProblem && <p className="mt-2 text-xs text-warn">{recipientProblem}</p>}
          {sendMsg && <p className="mt-2 text-xs text-muted">{sendMsg}</p>}
        </div>
      </Card>

      {/* Why this email */}
      <Card className="h-fit p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Why this email</h3>
        <ul className="flex flex-col gap-2">
          {person.reasons.slice(0, 5).map((r) => (
            <li key={r.label} className="text-sm">
              <Badge tone={["school", "company", "city", "hometown"].includes(r.kind) ? "good" : "brand"}>{r.label}</Badge>
              <p className="mt-1 text-xs text-muted">{r.detail}.</p>
              {r.evidence && <p className="mt-1 border-l-2 border-line pl-2 text-xs italic text-muted">“{r.evidence}”</p>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
