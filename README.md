# Aftenposten Quiz Tracker

<p align="center">
  <img src="docs/banner.png" alt="The app on two phones: today's score of 13 out of 14 with streak and average tiles, and the statistics page with a 90-day score chart" width="800">
</p>

A private daily score log for [Aftenposten Quiz](https://www.aftenposten.no/quiz). You log
today's result (0–14) with one drag, backfill or edit any past day, and read it all back as
statistics: averages, streaks, a histogram, weekdays, rolling averages and a calendar heatmap.

**[aftenposten-quiz.magnusrodseth.com](https://aftenposten-quiz.magnusrodseth.com)**: it is
password-gated, since it is one person's log. Clone it and run your own copy.

The UI is in Norwegian.

## Features

- **One-drag logging.** A bottom drawer with a horizontal scrub ruler, snap points, haptics and
  ± buttons. You can pick any past date in the drawer to backfill it.
- **Edit and delete.** Tap any day in the last-two-weeks strip, the calendar or the table.
  Deleting a day gives you an undo, which never overwrites a day logged again in the meantime.
- **Statistics.** Mean, median, mode, spread, accuracy, perfect days, current and longest
  streaks, 7- and 30-day comparisons, a trend per 30 days, best weekday, and best
  week/month/year.
- **Charts.** A daily score chart with a 7-day rolling line (30 d, 90 d, 1 year, all), a
  distribution histogram, weekday averages, per-period bars and a yearly calendar heatmap.
- **Tables.** All rounds with year, month, weekday and score filters plus sortable columns,
  and a per-period table.
- **Installable PWA.** Manifest, icons, `standalone` display, safe areas, and no zoom on
  input focus on iOS.

## Tech stack

| Layer | Choice |
|---|---|
| App | [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions) on Vite |
| Data | [Convex](https://convex.dev): scores and the login throttle |
| UI | [shadcn/ui](https://ui.shadcn.com) (Radix), Tailwind CSS v4, [vaul](https://vaul.emilkowal.ski) drawer |
| Charts | shadcn charts on [Recharts](https://recharts.org) |
| Fonts | Newsreader and Schibsted Grotesk, via Fontsource |
| Hosting | Vercel, through the Nitro Vercel preset |
| Tooling | Bun, TypeScript, ESLint, Prettier, `bun test` |

## How it works

```mermaid
flowchart LR
  B[Browser] -- "server functions<br/>session cookie" --> S[TanStack Start<br/>on Vercel]
  S -- "ConvexHttpClient<br/>+ shared secret" --> C[(Convex)]
```

The browser never talks to Convex. Every read and write goes through a TanStack Start server
function, which checks the session cookie first. The server then calls Convex with a shared
secret that never leaves the server.

### Security model

- **One password, no accounts.** `login` hashes the password with SHA-256 and sends the hash to
  the `auth.checkPassword` mutation. That mutation compares it with `ADMIN_PASSWORD_HASH` in
  constant time and updates the throttle in the same transaction.
- **Brute-force limits.** At most 8 failures per 15 minutes per client, keyed by an HMAC of the
  IP (an IPv6 address counts per /64). On top of that, a global cap of 100 failures per hour
  that a good login never resets.
- **Session.** A signed HS256 JWT in a `__Host-` cookie that is HttpOnly, Secure and SameSite=Lax.
  It lasts 30 days and renews daily. To sign out every device, rotate `SESSION_SECRET`.
- **Convex functions are public endpoints.** Each one calls `authorize(secret)` before it touches
  the database, so they are useless without `ADMIN_MUTATION_SECRET`.
- **CSRF.** TanStack Start's CSRF middleware runs on every server function.
- **Headers.** `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`, HSTS, `nosniff`, plus strict
  referrer and permissions policies.

## Getting started

You need [Bun](https://bun.sh) and a free [Convex](https://convex.dev) account.

```bash
bun install
npx convex dev --once      # log in, create a dev deployment, push the schema
```

That writes `CONVEX_DEPLOYMENT` to `.env.local`. Add the rest of the server's variables there:

```bash
# .env.local
CONVEX_URL=https://<your-dev-deployment>.convex.cloud
ADMIN_MUTATION_SECRET=<openssl rand -hex 32>
SESSION_SECRET=<openssl rand -hex 32>
DEV_LOGIN_PASSWORD=<any password for local use>
```

Give the Convex dev deployment the same secret, and the hash of your password:

```bash
npx convex env set ADMIN_MUTATION_SECRET "<the same value as above>"
npx convex env set ADMIN_PASSWORD_HASH "$(printf %s '<your password>' | shasum -a 256 | cut -d' ' -f1)"
```

Then seed some sample data and start the app:

```bash
bun scripts/seed-dev.ts    # ~150 days of sample scores; refuses non-dev deployments
bun run dev                # starts in the background on http://localhost:3000
bun run dev:status
bun run dev:stop
```

`bun run dev:fg` runs Vite in the foreground instead.

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `CONVEX_URL` | App server | The Convex deployment URL |
| `ADMIN_MUTATION_SECRET` | App server and Convex | Shared secret that every Convex function requires (32+ characters) |
| `SESSION_SECRET` | App server | Signs the session JWT |
| `ADMIN_PASSWORD_HASH` | Convex | SHA-256 hex of the login password |
| `DEV_LOGIN_PASSWORD` | `.env.local` only | A note to yourself for the dev login; the app does not read it |

None of these use the `VITE_` prefix, so none of them reach the client bundle.

## Scripts

| Command | What it does |
|---|---|
| `bun run dev` / `dev:status` / `dev:stop` | Background dev server with idempotent status and stop; logs to `.local/dev.log` |
| `bun run typecheck` | Generates the route tree, then type-checks the app and `convex/` |
| `bun run lint` | ESLint |
| `bun test` | Unit tests (the login throttle and IP bucketing) |
| `bun run build` | Production build |
| `bun run assets` | Regenerates favicons, app icons and the OG image with Satori |
| `bun run convex:push` / `convex:deploy` | Push to the dev deployment / deploy to production |

## Project structure

```text
convex/
  schema.ts          scores and loginAttempts tables
  scores.ts          list, upsert, restore and remove
  auth.ts            password check plus login throttle, in one transaction
  lib/               shared-secret check and input validation
src/
  routes/            login, the _app layout, today (index) and statistikk
  server/            server functions: auth, session, scores, Convex client
  components/        score drawer and ruler, charts, heatmap, tables
  lib/               stats, Oslo-time dates, formatting, haptics, SEO
scripts/             dev launcher, seed script, asset generator
taste/aftenposten/   the design reference canvas the UI follows
docs/banner/         the source of the README banner
tests/               bun tests
```

## Deploying

1. Deploy the Convex functions: `npx convex deploy -y`. Set `ADMIN_MUTATION_SECRET` and
   `ADMIN_PASSWORD_HASH` on the production deployment with `npx convex env set --prod`.
2. On Vercel, set `CONVEX_URL`, `ADMIN_MUTATION_SECRET` and `SESSION_SECRET` for Production.
3. Push to `main`. Vercel builds and deploys it. Changes in `convex/` still need step 1.

## Design

The look follows a taste canvas extracted from aftenposten.no: navy-black ink `#000724` on
white, 10% hairlines and pill buttons. Newsreader and Schibsted Grotesk stand in for
Aftenposten's licensed fonts. Open `taste/aftenposten/index.html` to see the values and the rules.

The banner is HTML and CSS in `docs/banner/banner.html`, rendered at 1280×640 with a device
scale of 2.

## Disclaimer

This is an unofficial personal project. It is not affiliated with or endorsed by Aftenposten or
Schibsted. The Aftenposten name and logo belong to their owners.

## Author

**Magnus Rødseth**: [GitHub](https://github.com/magnusrodseth) / [LinkedIn](https://www.linkedin.com/in/magnus-rodseth/)
