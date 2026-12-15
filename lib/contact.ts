/**
 * The project brief submission.
 *
 * The brief POSTs as JSON to our own route handler, `app/api/contact/route.ts`,
 * which emails it to the inbox over SMTP. It used to go to FormSubmit, which
 * went down (Cloudflare 522) and silently swallowed every brief - the reason
 * this is now ours. See docs/contact-form.md.
 *
 * A brief counts as sent only when the response is OK *and* the JSON says
 * `success: true`. Anything else is shown to the visitor as a failure, with a
 * direct email address to fall back on: a form that accepts a brief and drops
 * it is the worst bug this site could ship, on a site whose argument is craft.
 */

/** Root path, so the form works from `/`, `/bg` and `/contact` alike. */
export const CONTACT_ENDPOINT = "/api/contact";

/**
 * Direct lines, beside the form. Both optional: each one renders only once it
 * is set, so the page never shows an address or a link that goes nowhere.
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
/** Shown in the send-error message, so a failed brief always has somewhere to go. */
export const FALLBACK_EMAIL = CONTACT_EMAIL || "info@traionis.com";
/** Phone, shown with working hours. International format, e.g. +359888123456. */
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "";
/** A booking page for the discovery call (e.g. a Cal.com event link). */
export const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL ?? "";

/**
 * Budget ranges, as one optional click. The keys travel to the server; each
 * language labels them in its own copy, and the email always shows the English
 * label below so every brief reads the same in the inbox.
 */
export const BUDGET_KEYS = ["under-1k", "1k-3k", "3k-10k", "10k-plus"] as const;
export type BudgetKey = (typeof BUDGET_KEYS)[number];

export const BUDGET_EMAIL_LABELS: Record<BudgetKey, string> = {
  "under-1k": "Under EUR 1,000",
  "1k-3k": "EUR 1,000-3,000",
  "3k-10k": "EUR 3,000-10,000",
  "10k-plus": "Over EUR 10,000",
};

export function isBudgetKey(value: unknown): value is BudgetKey {
  return typeof value === "string" && (BUDGET_KEYS as readonly string[]).includes(value);
}

/**
 * Three typed fields and one optional click, on purpose: a short form gets
 * sent; a long one gets closed. `budget` is "" when nothing was picked.
 */
export interface ContactBrief {
  name: string;
  email: string;
  project: string;
  budget: BudgetKey | "";
}

/**
 * Deliberately permissive. The purpose is to catch a typo before the visitor
 * loses the brief they just wrote, not to adjudicate RFC 5322 - over-strict
 * client-side email rules reject real addresses and the server sees it anyway.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export async function sendBrief(
  brief: ContactBrief,
  extra: { honey: string; language: string },
): Promise<void> {
  const response = await fetch(CONTACT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      name: brief.name,
      email: brief.email,
      project: brief.project,
      budget: brief.budget,
      // The honeypot goes to the server, which answers a filled one with a
      // fake success and sends nothing.
      _honey: extra.honey,
      _language: extra.language,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    success?: unknown;
    error?: unknown;
  };
  if (!response.ok || data.success !== true) {
    throw new Error(String(data.error ?? response.status));
  }
}
