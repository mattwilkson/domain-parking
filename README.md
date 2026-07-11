# Domain Parking & Sales

A single-owner domain parking and sales platform. Every domain in your
portfolio points at this one app; each serves a professional "this domain is
for sale" landing page that captures offers. A private admin dashboard on the
app's primary domain handles listings, negotiation, and (manual) escrow deals.

## How it works

The app resolves the incoming `Host` header in [proxy.ts](proxy.ts):

- **`APP_PRIMARY_HOST`** (e.g. `app.yourdomain.com`) serves the admin
  dashboard, gated by a session cookie. This is the only host that can ever
  reach `/admin`.
- **Any other host** is rewritten to `/parked/{host}` and renders that
  domain's for-sale page (offer form, buy-now CTA, SEO meta). Unknown hosts
  render a generic "parked" fallback with `noindex`.
- Hosts are normalized (case, port, leading `www.`), so `www.CoolName.com`
  and `coolname.com` resolve to the same listing.

Negotiation is a state machine ([lib/offers.ts](lib/offers.ts)):
`new → countered ↔ … → accepted / declined / expired`. Counters email the
buyer a magic link back to the thread on the parked domain itself. Accepting
creates a Transaction; you close the deal manually on Escrow.com and mark the
transaction closed, which flips the listing to **sold**.

No payment is ever taken on-site.

## Stack

Next.js (App Router, TypeScript) · Postgres via Neon (Drizzle ORM) · Tailwind
· Resend for email · Vercel for hosting. Local dev uses an embedded PGlite
database — no Postgres install needed.

## Running locally

```bash
npm install
cp .env.example .env.local   # then edit (see below); leave DATABASE_URL unset
npm run db:seed              # creates 3 sample listings + a demo offer
npm run dev
```

- Admin: http://localhost:3000/admin (login with `ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- Preview any parked page: http://localhost:3000/parked/sunsetcoffeeroasters.com
- Or exercise the real Host routing: `curl -H "Host: sunsetcoffeeroasters.com" http://localhost:3000/`

Without `RESEND_API_KEY`, every email is logged to the dev console instead of
sent (including buyer magic links) — watch the terminal.

```bash
npm test                     # host-routing + offer state machine + money tests
```

## Environment variables

| Var | Required | Purpose |
| --- | --- | --- |
| `APP_PRIMARY_HOST` | yes | Host serving the admin dashboard (`app.yourdomain.com`; `localhost:3000` in dev) |
| `ADMIN_EMAIL` | yes | Admin login email |
| `ADMIN_PASSWORD_HASH` | yes | scrypt hash of the admin password (`npm run hash-password -- 'pw'`) — never the plaintext |
| `SESSION_SECRET` | yes | 16+ random chars; signs the session cookie |
| `DATABASE_URL` | prod only | Neon Postgres URL. Unset locally → embedded PGlite in `.data/` (auto-migrates) |
| `RESEND_API_KEY` | no | Unset → emails logged to console |
| `EMAIL_FROM` | no | e.g. `Domain Sales <sales@yourdomain.com>` (domain must be verified in Resend) |

## Deploying to Vercel

1. Push this repo to GitHub and import it into Vercel.
2. Add the env vars above (with your Neon `DATABASE_URL`).
3. Apply migrations: `DATABASE_URL=postgres://… npm run db:migrate`
   (and optionally `npm run db:seed`).
4. In Vercel → Project → Settings → Domains, add your **primary** domain
   (whatever you set as `APP_PRIMARY_HOST`).

### Pointing a parked domain at the app

For each domain you want to park:

1. **Vercel**: Project → Settings → Domains → Add → `yourdomain.com`
   (add `www.yourdomain.com` too; the app treats them as one).
2. **DNS** at your registrar:
   - Apex/root (`yourdomain.com`): `A` record → `76.76.21.21`
   - `www` subdomain: `CNAME` → `cname.vercel-dns.com`
3. Wait for DNS + the automatic TLS certificate, then add the domain as a
   listing in the admin dashboard (or bulk import). Done — the domain now
   serves its for-sale page.

If your Vercel plan supports it, a wildcard domain (`*.yourdomain.com`) works
the same way, but each distinct parked domain still needs to be attached (or
proxied) so Vercel routes it to this project.

## Admin workflow

- **Listings**: add/edit/pause, or Bulk Import — one domain per line:
  `example.com` (make offer) · `example.com, 2500` (buy now $2,500) ·
  `example.com, min, 500` (min offer $500). CSV headers are skipped.
- **Offers**: inbox groups threads needing your response. Accept / counter /
  decline / expire. Counters email the buyer a magic link.
- **Buy-now**: creates an already-accepted offer at the buy-now price plus a
  pending transaction, and emails both parties.
- **Transactions**: shows a prefilled "Start transaction on Escrow.com" link
  (Escrow.com ignores params it doesn't support — the deal details are shown
  alongside for copy-paste). Close the deal there, then mark the transaction
  **closed** → listing flips to sold and its page shows "Sold".
- **Analytics**: views and offers per domain per day (last 30 days).

## Abuse protection

Offer forms have a honeypot field, server-side Zod validation, and a
DB-backed rate limit (5 offers/hour/IP, 10 thread responses/hour/IP,
10 login attempts/15 min) — no external CAPTCHA or Redis dependency.

## Phase 2 (not built)

Escrow.com API integration, multi-tenant signup + Stripe billing, DNS TXT
ownership verification, success fees, landing themes. The schema is ready:
listings already hang off an `owners` record.
