<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# domain-parking — project knowledge

Single-owner domain parking & sales platform. README.md covers architecture and
deploy; this section is working knowledge for AI/dev sessions. **Check
`ACTION_ITEMS.md` (local-only, gitignored) first — it's the running log of
pending operational tasks the owner must do** (env swaps, secret rotations,
redeploys).

## Current state (as of 2026-07-11)

- **Live** at https://domain-parking-swart.vercel.app (Vercel, auto-deploys from
  `main` on GitHub `mattwilkson/domain-parking`).
- Database: Neon Postgres (connection string in Vercel env; NOT in `.env.local`).
  Migrations in `drizzle/` are applied ahead of deploys via `npm run db:migrate`.
- Production DB is intentionally empty of demo data — the owner adds real
  domains via the admin UI. Do not seed production.
- **Pushing to `main` deploys to production immediately** (Vercel Git
  integration, auto-deploy on). Treat every push as a deploy.
- As of 2026-07-11 the live build already requires `ADMIN_PASSWORD_HASH`,
  which is not yet set in Vercel → **admin login is broken in production**
  until the owner does the env swap in ACTION_ITEMS.md. Public parked pages
  and offer submission are unaffected.

## Commands

- `npm run dev` — dev server (embedded PGlite when `DATABASE_URL` unset)
- `npm test` — Vitest (host routing, offer state machine, money, credentials)
- `npm run db:generate` / `db:migrate` / `db:seed` — Drizzle migrations + seed
- `npm run hash-password -- 'pw'` — produce an `ADMIN_PASSWORD_HASH` value

## Hard-won gotchas (each of these has already bitten us once)

1. **Only ONE dev server at a time.** Local PGlite is a single-process file DB
   in `.data/`; a second `next dev` corrupts it (`RuntimeError: Aborted()` from
   WASM, 500s on every DB page). Recovery: kill all dev servers, delete
   `.data/`, re-run `npm run db:seed`.
2. **`lib/auth.ts` must stay Edge-safe.** It is imported by `proxy.ts` (Edge
   runtime): no Node-only APIs (`crypto.scrypt`, `fs`, …). Password hashing
   lives in `lib/credentials.ts`, which the proxy must never import.
3. **Next 16: it's `proxy.ts`, not `middleware.ts`.** All host routing and the
   /admin gate live there. Any host ≠ `APP_PRIMARY_HOST` is rewritten to
   `/parked/{host}`; parked hosts may only reach `/` and `/offer/*`.
4. **Drizzle renders unqualified columns inside raw `sql` template subqueries**
   (`where "listing_id" = "id"` — silently wrong results, no error). Don't
   write correlated subqueries via `sql`; use a grouped query and merge in JS
   (see `app/admin/page.tsx`).
5. **`.gitignore` uses `.env*` with `!.env.example`.** Any other env-ish file
   that should be committed needs its own `!` rule or it silently drops out.
6. **tsx scripts can't resolve `@/` aliases** — anything under `lib/` that
   `scripts/*.ts` import must use relative imports.
7. **The iCloud path has spaces.** Fine for Next.js, but quote all shell paths.

## Security invariants — preserve these in any change

- Money is **integer cents** everywhere; `parseDollarsToCents` caps at $10M
  (32-bit column protection). Never floats.
- Every mutating server action independently checks `isAdminSession()` (admin)
  or thread token + `isThreadExpired` (buyer). Never rely on the proxy gate
  alone — it is one of three layers, not the only one.
- Buyer magic-link tokens expire (`offers.token_expires_at`, 30-day TTL,
  refreshed on every message by BOTH buyer and owner actions — keep that
  refresh when touching offer actions or live negotiations will break).
- Rate limiting keys on `x-real-ip` via `lib/client-ip.ts` (Vercel-trusted).
  Never key on `x-forwarded-for` — the leftmost value is client-spoofable.
- Public offer forms: honeypot field `website` + server-side Zod + DB-backed
  rate limit. No CAPTCHA by design.
- Admin password: scrypt hash in `ADMIN_PASSWORD_HASH`; plaintext exists only
  in the owner's password manager.
- `TODO(multi-tenant)` markers = required owner-scoping before any Phase 2
  multi-tenant work; skipping them creates IDOR holes.

## Working agreements with the owner (Matt)

- Non-expert owner ("vibe-coded") — explain findings in plain language, give
  exact click-paths for Vercel/Neon/GitHub steps, confirm before destructive
  or paid actions.
- Log anything Matt must do manually (env vars, rotations, redeploys, DNS) in
  `ACTION_ITEMS.md` — he batches them. Don't only say it in chat.
- Never print production secrets in chat; have him generate locally and paste
  into Vercel directly. Any secret that does transit chat goes on the
  rotation list in ACTION_ITEMS.md.
- Phase 2 (Escrow API, multi-tenant, Stripe) is explicitly out of scope until
  he says otherwise.
