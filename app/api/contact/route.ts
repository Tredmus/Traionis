/**
 * POST /api/contact - the project brief, delivered by our own mailbox.
 *
 * Replaces FormSubmit (down with Cloudflare 522 in Nov 2026). The site is on
 * Vercel and the inbox is Namecheap Private Email, so there is no local mail
 * server to hand off to: the brief goes out over authenticated SMTP from a
 * mailbox on traionis.com. Credentials are server-only env vars (no
 * NEXT_PUBLIC_ prefix), so they never reach the browser. See
 * docs/contact-form.md.
 *
 * Request:  JSON { name, email, project, budget?, _honey, _language }
 *           budget is one of BUDGET_KEYS in lib/contact.ts, or "" when not picked.
 * Response: JSON { success: true } or { success: false, error } with a 4xx/5xx.
 *
 * Without SMTP_HOST outside production (local dev), the brief is validated the
 * same way and printed to the server console instead of emailed.
 */
import nodemailer from "nodemailer";

import { BUDGET_EMAIL_LABELS, isBudgetKey } from "@/lib/contact";

const TO = process.env.CONTACT_TO || "info@traionis.com";
const FROM_NAME = "Traionis website";
const MAX_BODY = 20_000; // bytes of raw JSON accepted
const MAX_NAME = 200;
const MAX_MSG = 5_000;
const RATE_MAX = 5; // submissions per IP ...
const RATE_WIN = 60 * 60 * 1000; // ... per hour

/** Origins allowed to post here besides the deployment's own host. */
const ALLOWED_ORIGIN = /^https?:\/\/(www\.)?traionis\.com$/i;

// filter_var-style check: no whitespace (so no CR/LF), one @, a dot in the domain.
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

/**
 * Best-effort only: serverless instances do not share memory, so this caps a
 * burst against one warm instance, not the whole deployment. The honeypot and
 * the origin check do most of the work.
 */
const hits = new Map<string, number[]>();

function reply(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // same-origin form posts and curl may omit it
  if (ALLOWED_ORIGIN.test(origin)) return true;
  // The deployment's own host: localhost in dev, *.vercel.app previews.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return host !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => t > now - RATE_WIN);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

/** One line, no control characters - safe in a subject or a display name. */
function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
}

export async function POST(request: Request): Promise<Response> {
  if (!originAllowed(request)) return reply(403, { success: false, error: "origin" });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return reply(413, { success: false, error: "size" });

  let data: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    return reply(400, { success: false, error: "json" });
  }

  // Bot: pretend success, so it does not learn to try again.
  if (String(data._honey ?? "") !== "") return reply(200, { success: true });

  const name = oneLine(String(data.name ?? ""));
  const email = String(data.email ?? "").trim();
  let project = String(data.project ?? "").trim();
  const language = data._language === "bg" ? "bg" : "en";
  // Optional and from a fixed list: anything else is treated as not picked.
  const budget = isBudgetKey(data.budget) ? BUDGET_EMAIL_LABELS[data.budget] : "Not given";

  if (
    !name ||
    name.length > MAX_NAME ||
    email.length > 254 ||
    !EMAIL.test(email) ||
    project.length < 2
  ) {
    return reply(422, { success: false, error: "invalid" });
  }
  if (project.length > MAX_MSG) project = `${project.slice(0, MAX_MSG)} [...]`;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  if (rateLimited(ip)) return reply(429, { success: false, error: "rate" });

  const subject = `Project brief - ${name}`;
  const text = [
    "New project brief from traionis.com",
    "",
    `Name:     ${name}`,
    `Email:    ${email}`,
    `Budget:   ${budget}`,
    `Language: ${language === "bg" ? "Bulgarian" : "English"}`,
    `Sent:     ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
    "",
    "Brief:",
    project.replace(/\r\n?/g, "\n"),
    "",
    "-",
    "Reply to this email to answer the visitor directly.",
  ].join("\n");

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST) {
    if (process.env.NODE_ENV === "production") {
      console.error("[contact] SMTP_HOST is not set - brief NOT delivered.");
      return reply(500, { success: false, error: "config" });
    }
    // Local stand-in: same validation, printed instead of emailed.
    console.log(
      `\n[contact] DEV - not emailed (SMTP_HOST unset)\nTo: ${TO}\nReply-To: ${email}\nSubject: ${subject}\n\n${text}\n`,
    );
    return reply(200, { success: true });
  }

  const port = Number(SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465, // 465 = TLS from the start; 587 = STARTTLS
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  try {
    await transport.sendMail({
      // Private Email only relays mail From the mailbox that logged in.
      from: { name: FROM_NAME, address: process.env.CONTACT_FROM || SMTP_USER || TO },
      to: TO,
      replyTo: { name, address: email },
      subject,
      text,
    });
  } catch (error) {
    console.error("[contact] SMTP send failed:", error);
    return reply(502, { success: false, error: "mail" });
  }

  return reply(200, { success: true });
}
