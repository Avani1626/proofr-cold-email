"use client";
import { AlertTriangle, ArrowUpRight, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, Empty, LinkButton, PageHeader, cx } from "@/components/ui";
import { buildLlmPrompt, draftFromTemplate, truthCheck } from "@/lib/email";
import { STARTUPS } from "@/data/startups";
import { testRecipientProblem } from "@/lib/emailFinder";
import { MODEL_LABEL, loadModel, rewriteEmail, webGpuAvailable } from "@/lib/llm";
import { STATUS_LABEL, useApp } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { useRanked } from "@/lib/useRanked";

const BLOCKED_DOMAINS = STARTUPS.map((s) => s.domain.toLowerCase());

export default function EmailsPage() {
  const { selected, drafts, setDraft, facts, outreach, setStatus, testEmail, setTestEmail, toggleSelected, issuePicks } = useApp();
  const { byId, text } = useRanked();
  const people = useMemo(() => selected.map((id) => byId.get(id)).filter(Boolean) as RankedPerson[], [selected, byId]);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Arriving from the Contribute page: open that founder's draft.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("founder");
    if (id) setActiveId(id);
  }, []);
  const active = people.find((p) => p.founder.id === activeId) ?? people[0];

  // Create template drafts for anyone selected who doesn't have one yet.
  useEffect(() => {
    for (const p of people) {
      if (!drafts[p.founder.id]) {
        const d = draftFromTemplate(p, facts, issuePicks[p.founder.id]);
        setDraft({ founderId: p.founder.id, ...d, source: "template", updatedAt: Date.now() });
      }
    }
  }, [people, drafts, facts, setDraft, issuePicks]);

  if (!people.length)
    return (
      <Empty title="No one selected yet.">
        <p className="text-sm text-muted">Pick founders on the People page, then come back to review their emails.</p>
        <LinkButton href="/people">Go to People</LinkButton>
      </Empty>
    );

  return (
    <div>
      <PageHeader step="Step 03" title="Emails" subtitle="Each draft uses only facts from your CV and the founder's profile. Read it, change what you like, then send a test to yourself." />
      <div className="grid gap-6 lg:grid-cols-[190px_1fr]">
        <nav className="h-fit border-t border-ink">
          <ul>
            {people.map((p) => {
              const st = outreach[p.founder.id]?.status ?? "not_contacted";
              return (
                <li key={p.founder.id}>
                  <button
                    onClick={() => setActiveId(p.founder.id)}
                    className={cx(
                      "flex w-full items-baseline gap-3 border-b border-line py-2.5 pl-2 pr-1 text-left",
                      active?.founder.id === p.founder.id ? "-ml-px border-l-2 border-l-ink bg-paper" : "hover:bg-paper",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.founder.name}</span>
                      <span className="block truncate text-[13px] text-muted">{p.startup.name}</span>
                    </span>
                    {st === "sent" || st === "replied" || st === "call_booked" ? <span className="font-mono text-[11px] text-good">sent</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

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
  const { drafts, setDraft, facts, issuePicks, setIssuePick } = useApp();
  const issue = issuePicks[person.founder.id];
  const [prDraft, setPrDraft] = useState(issue?.prUrl ?? "");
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
    () => (draft?.source === "llm" ? truthCheck(body, person, facts, profileText, issue) : []),
    [body, draft?.source, person, facts, profileText, issue],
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
      const template = draftFromTemplate(person, facts, issue);
      const { system, user } = buildLlmPrompt(person, facts, template.body, issue);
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
    const t = draftFromTemplate(person, facts, issue);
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

  const words = body.split(/\s+/).filter(Boolean).length;
  const isPersonal = (k: string) => ["school", "company", "city", "hometown"].includes(k);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_250px]">
      <div>
        {issue && (
          <div className="mb-4 border-l-2 border-good bg-paper px-4 py-3 text-sm">
            <p className="label mb-1">Proof of work</p>
            <p>
              <a href={issue.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
                {issue.repo}#{issue.number}
              </a>{" "}
              <span className="text-muted">{issue.title}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                value={prDraft}
                onChange={(e) => setPrDraft(e.target.value)}
                placeholder="Paste your pull request link once it's open"
                aria-label="Your pull request link"
                className="h-9 min-w-64 flex-1 rounded-md border border-line bg-canvas px-2.5 text-[13px] placeholder:text-faint"
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={prDraft.trim() === (issue.prUrl ?? "") || (!!prDraft.trim() && !/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(prDraft.trim()))}
                onClick={() => setIssuePick(person.founder.id, { ...issue, prUrl: prDraft.trim() || undefined })}
              >
                Update the email
              </Button>
              <button onClick={() => setIssuePick(person.founder.id, null)} className="text-[13px] text-muted underline underline-offset-4 hover:text-ink">
                Write a normal email instead
              </button>
            </div>
            {prDraft.trim() && !/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(prDraft.trim()) && (
              <p className="mt-1 text-[13px] text-warn">That doesn't look like a GitHub pull request link (github.com/owner/repo/pull/123).</p>
            )}
            <p className="mt-2 text-xs text-faint">
              The email is much stronger with a real pull request. Comment on the issue, open the PR, then paste the link here.
            </p>
          </div>
        )}

        {/* The letter */}
        <div className="border border-line bg-paper">
          <div className="space-y-2 border-b border-line px-6 py-4 font-mono text-[13px]">
            <div className="flex gap-3">
              <span className="w-16 shrink-0 text-faint">To</span>
              <span>
                {person.founder.name} <span className="text-muted">· {person.founder.role}, {person.startup.name}</span>
              </span>
            </div>
            <label className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-faint">Subject</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                onBlur={() => save()}
                aria-label="Subject"
                className="h-8 min-w-0 flex-1 border-b border-transparent bg-transparent font-sans text-sm font-medium hover:border-line focus:border-ink focus:outline-none"
              />
            </label>
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onBlur={() => save()}
            rows={15}
            aria-label="Email body"
            className="block w-full resize-y bg-transparent px-6 py-5 font-serif text-[15.5px] leading-[1.65] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-2.5 font-mono text-xs text-muted">
            <span>
              <span className={cx("tnum", words > 120 && "text-warn")}>{words}</span> words · aim for under 120
            </span>
            <span>
              {draft?.source === "llm" ? "Rewritten by the in-browser model" : "Built from your CV"} · {statusLabel}
            </span>
          </div>
        </div>

        {flags.length > 0 && (
          <div className="mt-3 flex gap-2 border-l-2 border-warn py-1 pl-3 text-sm text-warn">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div>
              <span className="font-medium">Check this:</span> the model wrote {flags.map((f) => `“${f}”`).join(", ")}, which isn't in your CV or this founder's profile.
              Fix or remove it before sending.
            </div>
          </div>
        )}
        {draft?.source === "llm" && flags.length === 0 && (
          <p className="mt-3 border-l-2 border-good pl-3 text-[13px] text-good">Every name and number in this draft comes from your facts.</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <Button variant="secondary" size="sm" onClick={rewrite} disabled={ai.state === "loading" || ai.state === "writing"}>
            {(ai.state === "loading" || ai.state === "writing") && <Loader2 size={14} className="animate-spin" />}
            Polish the wording
          </Button>
          <button onClick={resetTemplate} className="text-muted underline underline-offset-4 hover:text-ink">
            Back to the original draft
          </button>
          <button onClick={onRemove} className="text-muted underline underline-offset-4 hover:text-warn">
            Remove from list
          </button>
        </div>
        {ai.msg && <p className={cx("mt-2 text-[13px]", ai.state === "error" ? "text-warn" : "text-muted")}>{ai.msg}</p>}
        <p className="mt-1 text-xs text-faint">
          Uses {MODEL_LABEL}. The first run downloads about 1 GB, once. Nothing is sent to a server.
        </p>

        {/* Send */}
        <section className="mt-8 border-t-2 border-ink pt-4">
          <h3 className="label mb-1">Send a test to yourself</h3>
          <p className="mb-3 max-w-xl text-[13px] text-muted">
            Nothing goes to real founders during the assignment. The email goes to your own address, with the founder's name in the subject line.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="your own email"
              aria-label="Your own email for test sends"
              className="h-10 min-w-56 flex-1 rounded-md border border-line bg-paper px-3 text-sm placeholder:text-faint"
            />
            <a
              href={canSend ? gmailUrl : undefined}
              target="_blank"
              rel="noreferrer"
              onClick={() => canSend && onSent()}
              className={cx(
                "inline-flex h-10 items-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-brand",
                !canSend && "pointer-events-none opacity-40",
              )}
            >
              Open in Gmail <ArrowUpRight size={14} />
            </a>
            {smtpReady && (
              <Button variant="secondary" onClick={sendViaServer} disabled={!canSend}>
                Send from server
              </Button>
            )}
          </div>
          {testEmail && recipientProblem && <p className="mt-2 text-[13px] text-warn">{recipientProblem}</p>}
          {sendMsg && <p className="mt-2 text-[13px] text-muted">{sendMsg}</p>}
        </section>
      </div>

      {/* Why this email */}
      <aside className="h-fit">
        <h3 className="label mb-3 border-b border-line pb-2">Why this person</h3>
        <ol className="space-y-4">
          {person.reasons.slice(0, 5).map((r) => (
            <li key={r.label} className={cx("border-l-2 pl-3", isPersonal(r.kind) ? "border-good" : "border-ink")}>
              <p className="text-sm font-medium">{r.label}</p>
              <p className="mt-0.5 text-[13px] text-muted">{r.detail}.</p>
              {r.evidence && <p className="mt-1.5 font-serif text-[13px] italic leading-snug">“{r.evidence}”</p>}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
