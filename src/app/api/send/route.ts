/**
 * Optional server-side send through SMTP (e.g. Gmail with an app password).
 *
 * Safety: TEST MODE ONLY. The recipient is forced to TEST_RECIPIENT (or the
 * SMTP account itself), whatever the browser asks for, so the tool cannot
 * email a real founder during the assignment.
 *
 * Configure with environment variables (never commit them):
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, TEST_RECIPIENT
 */
import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import { STARTUPS } from "@/data/startups";
import { testRecipientProblem } from "@/lib/emailFinder";

export const runtime = "nodejs";

const configured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function GET() {
  return NextResponse.json({ configured: configured() });
}

export async function POST(req: Request) {
  if (!configured()) return NextResponse.json({ error: "SMTP is not configured on this server. Use 'Open in Gmail' instead." }, { status: 501 });
  const { subject, text } = (await req.json()) as { to?: string; subject?: string; text?: string };
  if (!subject || !text || text.length > 5000) return NextResponse.json({ error: "Missing or too-long subject/body." }, { status: 400 });

  const to = process.env.TEST_RECIPIENT || process.env.SMTP_USER!;
  // Belt and braces: even a misconfigured TEST_RECIPIENT can't point at a founder.
  const problem = testRecipientProblem(to, STARTUPS.map((s) => s.domain));
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: Number(process.env.SMTP_PORT ?? 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  try {
    await transport.sendMail({ from: process.env.SMTP_USER, to, subject, text });
    return NextResponse.json({ ok: true, to });
  } catch (e) {
    return NextResponse.json({ error: `SMTP error: ${(e as Error).message}` }, { status: 502 });
  }
}
