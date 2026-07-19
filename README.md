# Cabinet Dupont — Astro demo site

A fictional law firm website built as a hands-on demo of what a modern
[Astro](https://astro.build) site can look like once you go past "static
pages": a mini-CMS, an appointment scheduler, a Stripe-backed shop, an admin
dashboard, bilingual content, dark mode, and a security/performance/
accessibility pass to back it all up.

**Everything on the site — the firm, "Cabinet Dupont", its address, phone
number, client testimonials, pricing — is fictional.** It exists to
demonstrate the engineering, not to represent a real business.

> Live concept: an editorial, paper-and-ink-styled site for a digital-law
> attorney, with a working booking system and an online shop for a few
> fixed-price services, all backed by a small embedded database.

## Table of contents

- [What's actually in here](#whats-actually-in-here)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [The admin dashboard](#the-admin-dashboard)
- [The shop & Stripe integration](#the-shop--stripe-integration)
- [Deploying](#deploying)
- [Known limitations](#known-limitations)
- [Credits](#credits)

## What's actually in here

- **Marketing site**: home, practice areas, about, pricing, contact — in
  French and English (`/` and `/en`), sharing one design system (warm
  paper/ink/burgundy palette, serif headlines, a bespoke three.js "scales of
  justice" hero animation, scroll reveals, a scrolling marquee banner).
- **A mini-CMS**: a handful of editable text fields (hero title/subtitle,
  about-page intros, contact details) live in a SQLite table and can be
  edited from `/admin/content` — no redeploy needed to change copy.
- **An appointment scheduler**: a public booking calendar (`/rendez-vous`)
  with real availability checks, backed by an admin calendar view.
- **A shop with real Stripe checkout**: a small catalog of fixed-price
  services can be added to a cart and paid for via Stripe Checkout (or
  simulated end-to-end if no Stripe key is configured — see below).
- **An admin dashboard** (`/admin`): single-password-protected, showing
  contact messages, appointments, orders and revenue, plus the CMS editor.
- **Dark mode**, **bilingual i18n**, and a security/performance/accessibility
  pass (strict CSP with per-request nonces, WCAG-checked color contrast,
  Lighthouse scores in the high 90s/100, axe-core clean).

## Tech stack

- [Astro](https://astro.build) 7, `output: "server"` everywhere (so the
  security middleware applies to every page, not just API routes) with the
  [Node adapter](https://docs.astro.build/en/guides/integrations-guide/node/)
  in standalone mode.
- [Tailwind CSS](https://tailwindcss.com) v4 (CSS-first config, no
  `tailwind.config.js`).
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) — a single
  embedded database file, no separate DB server to run.
- [Stripe](https://stripe.com) (server SDK only — Checkout Sessions, no
  Stripe.js/Elements on the client).
- [three.js](https://threejs.org) for the homepage hero animation, lazily
  loaded so it never blocks page load.
- [Resend](https://resend.com) (optional) for outbound contact-form emails.
- No frontend framework (React/Vue/etc.) — plain Astro components and small
  vanilla-TS scripts (`src/scripts/`).

## Getting started

```sh
npm install
cp .env.example .env   # then fill in at least ADMIN_PASSWORD
npm run dev             # http://localhost:4321
```

Per this repo's `CLAUDE.md`, prefer running the dev server in the
background so it keeps running across commands:

```sh
astro dev --background
astro dev status   # or: astro dev stop / astro dev logs
```

Other scripts:

| Command         | What it does                                              |
| ---------------- | ---------------------------------------------------------- |
| `npm run build`  | Builds to `./dist/` (both a client bundle and a Node server) |
| `npm start`      | Runs the production build: `node ./dist/server/entry.mjs`  |
| `npm run preview`| Astro's own preview server for a built site                |

The SQLite database is created automatically on first run at
`data/cabinet.db` (gitignored). Deleting that file resets all messages,
appointments, CMS overrides and orders — there's no seed data beyond the
hard-coded defaults in `src/lib/content-fields.ts` and `src/lib/products.ts`.

## Environment variables

Copy `.env.example` to `.env` and fill in what you need. **Every one of
these is optional** — the site runs, and each feature falls back to a
"simulation mode" you can fully test, before you configure the real thing:

| Variable | Required for | Without it |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Logging into `/admin` | Login is disabled entirely (no password will ever match) |
| `RESEND_API_KEY` | Real emails from the contact form | The message is still saved to the DB and shown in `/admin/messages`; the API responds with `simulated: true` and no email is sent |
| `CONTACT_INBOX_EMAIL` | Choosing which inbox receives contact emails | Falls back to a placeholder address |
| `STRIPE_SECRET_KEY` | Real payments | Checkout marks the order "paid" immediately, no money moves, no Stripe account needed to test the full cart → order → admin flow |
| `STRIPE_WEBHOOK_SECRET` | Reliable payment confirmation | Only matters once `STRIPE_SECRET_KEY` is set — see below |

To go live with real payments:

1. Create a free [Stripe](https://dashboard.stripe.com/register) account
   (test mode is enough to try it end-to-end with
   [test card numbers](https://docs.stripe.com/testing)).
2. Copy the test secret key (`sk_test_...`) into `STRIPE_SECRET_KEY`.
3. For reliable payment confirmation, run
   `stripe listen --forward-to localhost:4321/api/stripe/webhook` locally
   (the [Stripe CLI](https://docs.stripe.com/stripe-cli) prints a `whsec_...`
   value — put that in `STRIPE_WEBHOOK_SECRET`), or configure a webhook
   endpoint in the Stripe dashboard once deployed.

Also update `site` in `astro.config.mjs` (currently a placeholder domain) —
it's used for canonical URLs, the sitemap, and Open Graph tags.

## Project structure

```text
src/
├── layouts/
│   ├── Layout.astro       # public-site shell: header/footer, dark mode,
│   │                        3D hero loader, cart badge, all scroll effects
│   └── AdminLayout.astro  # lighter shell for /admin/* pages
├── components/            # PageHeader, KineticText, Marquee, VideoBanner
├── lib/                    # framework-agnostic logic (no .astro here)
│   ├── db.ts               # SQLite connection + schema + typed repositories
│   ├── auth.ts              # single-admin session logic
│   ├── content.ts / content-fields.ts   # mini-CMS
│   ├── products.ts          # shop catalog (server-authoritative prices)
│   ├── stripe.ts            # lazy Stripe client
│   ├── scheduling.ts        # booking business rules
│   └── icons.ts             # shared SVG icon paths
├── scripts/                # client-side TS: cart.ts, particles.ts, seal3d.ts
├── i18n/dict.ts             # FR/EN UI strings for the shared layout
├── middleware.ts            # CSP + security headers + /admin auth gate
└── pages/
    ├── *.astro               # French pages (default locale)
    ├── en/                    # English pages, same structure
    ├── admin/                 # dashboard (protected by middleware.ts)
    └── api/                   # contact, appointments, checkout, Stripe webhook, admin actions
```

## The admin dashboard

`/admin` is gated by a single password (`ADMIN_PASSWORD`) — there's no user
table, no multi-account support, by design (see
[`src/lib/auth.ts`](src/lib/auth.ts)). It covers:

- **Vue d'ensemble** — counters + revenue at a glance.
- **Messages** — contact-form submissions, mark-as-read / delete.
- **Rendez-vous** — a month calendar plus a list, confirm/cancel bookings.
- **Commandes** — orders from the shop, with status and line items.
- **Contenu du site** — the mini-CMS text editor, one form per language.

## The shop & Stripe integration

The catalog lives in one place, [`src/lib/products.ts`](src/lib/products.ts).
The cart itself is entirely client-side (`localStorage`, see
[`src/scripts/cart.ts`](src/scripts/cart.ts)) — there's no server-side cart
or customer accounts.

The one rule that matters for a payment system:
**[`src/pages/api/checkout.ts`](src/pages/api/checkout.ts) never trusts a
price coming from the client.** The request only ever carries product ids
and quantities; every price is re-read from `products.ts` before a Stripe
Checkout Session (or a simulated order) is created. A payment is only ever
marked "paid" once Stripe's webhook confirms it (with signature
verification) — the success-page redirect is treated as a hint, not proof.

## Deploying

**This is not a serverless-friendly app.** It uses `better-sqlite3`, a
file-based database that needs a real, persistent, writable disk — it will
not work on platforms with ephemeral or read-only filesystems (Vercel/Netlify
serverless functions, Cloudflare Workers, etc.). You need a host that runs a
long-lived Node process with a persistent volume:

- A plain VPS (systemd or [pm2](https://pm2.keymetrics.io/) to keep
  `node ./dist/server/entry.mjs` running, plus Caddy or nginx in front for
  TLS).
- [Railway](https://railway.app), [Render](https://render.com) or
  [Fly.io](https://fly.io) — all support a long-running Node service with an
  attached persistent volume for the `data/` directory.
- A Docker container, as long as `data/` is a mounted volume (not baked into
  the image layer, or it'll reset on every redeploy).

General steps, wherever you host it:

```sh
npm install
npm run build
# ensure the `data/` directory persists across restarts/redeploys
npm start   # or a process manager pointed at ./dist/server/entry.mjs
```

Set every variable from [.env.example](.env.example) on the host itself
(most platforms have a "secrets"/"environment variables" panel — don't
commit a real `.env`). Point the Stripe webhook at
`https://your-domain/api/stripe/webhook` in the Stripe dashboard once live.

## Known limitations

Being upfront about what a "demo, but functional" scope leaves out:

- **Single admin account**, password-only, no 2FA — adequate for a demo or
  a one-person shop, not for a team.
- **In-memory rate limiting** (contact form, booking, checkout, login) resets
  if the process restarts and doesn't share state across multiple instances
  — fine for one server, not for a horizontally-scaled deployment.
- **i18n gaps**: server-side validation error messages (booking, checkout)
  are French-only; there's no localized 404 page for `/en`.
- **No automated tests** in the repo — this was verified interactively
  during development (Lighthouse, axe-core, manual Playwright scripts) but
  nothing runs in CI today.

## Credits

- Homepage background video: "Library shelf full of books", free stock
  footage from [Mixkit](https://mixkit.co/free-stock-video/library-shelf-full-of-books-50729/),
  used under the [Mixkit Free License](https://mixkit.co/license/).
