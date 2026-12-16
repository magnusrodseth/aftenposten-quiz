/**
 * Fills the DEV Convex deployment with sample scores for local testing.
 * Refuses to run against anything but a dev deployment.
 *   bun scripts/seed-dev.ts [days]
 */
import { ConvexHttpClient } from "convex/browser"
import { api } from "../convex/_generated/api"
import { addDays, todayIso } from "../src/lib/dates"

const deployment = process.env.CONVEX_DEPLOYMENT ?? ""
if (!deployment.startsWith("dev:")) throw new Error(`Refusing to seed ${deployment || "an unknown deployment"}`)
const client = new ConvexHttpClient(process.env.CONVEX_URL!)
const secret = process.env.ADMIN_MUTATION_SECRET!
const days = Number(process.argv[2] ?? 170)
const today = todayIso()

let seed = 42
const random = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)

const jobs: Array<Promise<unknown>> = []
for (let i = days; i >= 1; i--) {
  if (random() < 0.12) continue
  const drift = (days - i) / days // improves slowly over time
  const raw = 8.6 + drift * 2.2 + (random() + random() + random() - 1.5) * 3.2
  const score = Math.max(2, Math.min(14, Math.round(raw)))
  jobs.push(client.mutation(api.scores.upsert, { secret, date: addDays(today, -i), score }))
}
await Promise.all(jobs)
console.log(`Seeded ${jobs.length} days on ${deployment.split(" ")[0]}`)
