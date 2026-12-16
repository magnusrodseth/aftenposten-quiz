<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

## Project notes

- UI follows the taste canvas in `taste/aftenposten/index.html`. Read its `:root` values and header rules before UI work.
- Dev stack: `bun run dev` / `dev:status` / `dev:stop` (background, log in `.local/dev.log`). Dev logs in with `DEV_LOGIN_PASSWORD` from `.env.local`, which only the dev Convex deployment accepts. Seed dev data with `bun scripts/seed-dev.ts` (refuses non-dev deployments).
- Checks: `bun run typecheck`, `bun run lint`, `bun test`, `bun run build`.
- Every Convex function is public and must call `authorize(args.secret)` first. Every server function must call `requireOwner()` first, except `login` and `getSession`.
- Secrets: `ADMIN_MUTATION_SECRET` and `ADMIN_PASSWORD_HASH` (SHA-256 hex of the password in 1Password item `aftenposten-quiz.magnusrodseth.com`) live in Convex env. `CONVEX_URL`, `ADMIN_MUTATION_SECRET` and `SESSION_SECRET` live in Vercel env (production).
- Sessions last 30 days and renew daily. To sign out every device, rotate `SESSION_SECRET` in Vercel and redeploy.
- Deploy: pushing `main` deploys to Vercel. Changes in `convex/` also need `npx convex deploy -y`.
- README banner: edit `docs/banner/banner.html`, render it at 1280x640 with device scale 2, and save it as `docs/banner.png`.
