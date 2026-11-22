# Contact form

The "Start a project" form (`/`, `/bg`, `/contact`) emails each brief to
**info@traionis.com**. It used to post to FormSubmit, which went down
(Cloudflare 522) and dropped every brief, so it now runs on our own code.

## How it works

1. `components/sections/ContactForm.tsx` validates the fields in the browser
   and calls `sendBrief()` in `lib/contact.ts`.
2. `sendBrief()` POSTs JSON to **`/api/contact`**:
   `{ name, email, project, _honey, _language }`.
3. `app/api/contact/route.ts` (a Next.js route handler on Vercel):
   - rejects other sites' `Origin` (403). It allows traionis.com, www, and the
     deployment's own host (localhost, `*.vercel.app` previews)
   - pretends success if the hidden honeypot `_honey` is filled (a bot)
   - validates: name required (max 200), valid email, brief at least 2
     characters, cut at 5,000 (422 if invalid)
   - rate-limits each IP to 5 an hour (429). This is only best effort, because
     separate Vercel instances don't share memory
   - sends the email over SMTP from the traionis.com mailbox in `SMTP_USER`.
     `Reply-To` is set to the visitor, so hitting Reply answers them
4. The form shows "Brief received" only if the response is OK **and** the JSON
   says `success: true`. Anything else shows the error message with a
   `mailto:` link to info@traionis.com, in English or Bulgarian.

Why SMTP and not PHP `mail()`: the site is on Vercel (no PHP), and the mailbox
is Namecheap Private Email (`mx1/mx2.privateemail.com`), not on the web server.

## Environment variables (server-only, set in Vercel)

| Variable | Value |
| --- | --- |
| `SMTP_HOST` | `mail.privateemail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | a mailbox on our domain, e.g. `noreply@traionis.com` (or `info@traionis.com`) |
| `SMTP_PASS` | that mailbox's password |
| `CONTACT_TO` | optional, defaults to `info@traionis.com` |

Never prefix these with `NEXT_PUBLIC_` and never commit them. If `SMTP_HOST`
is missing in production, the route returns `500 {error: "config"}`, the form
shows its error, and Vercel's logs show `[contact] SMTP_HOST is not set`.

## Deploying

1. In Namecheap Private Email, create the sending mailbox (or use info@).
2. In Vercel, open **Project, then Settings, then Environment Variables**. Add
   the variables above for **Production** (and Preview if you want previews to
   send).
3. Deploy: push to `master`. You can also redeploy from Vercel, which is
   needed after changing env vars, because existing deployments keep the old
   values.

The route is part of the Next.js build, so there is no separate file to upload.

## Testing

**Locally:** leave `SMTP_HOST` unset in `.env.local`, then run `npm run dev` (port 3000 by default).
Submitting the form prints the full email to the dev-server terminal instead of
sending it, after the same validation. To force the error state, stop the dev
server and submit again, or post invalid data:

```bash
curl -i -X POST http://localhost:3000/api/contact -H "Content-Type: application/json" -d '{"name":"x","email":"bad","project":"hi"}'
```

That should return `422 {"success":false,"error":"invalid"}`.

**Live:**

1. Submit a real brief on https://traionis.com/ and on https://traionis.com/bg.
   Both should show the success message, and two emails should reach
   info@traionis.com.
2. Hit Reply on one. It should go to the address you typed into the form.
3. If the form shows success but nothing arrives, check the Vercel logs
   (**Project, then Logs**, filter `/api/contact`), then the sending mailbox's
   Sent and the inbox's Spam folders.
4. If the form shows the error, the logs show `[contact] SMTP send failed:`
   with the SMTP reply. An auth error means a wrong `SMTP_USER` or
   `SMTP_PASS`.
