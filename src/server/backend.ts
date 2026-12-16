import { ConvexHttpClient } from "convex/browser"

export function backend() {
  const url = process.env.CONVEX_URL
  const secret = process.env.ADMIN_MUTATION_SECRET
  if (!url || !secret) throw new Error("The quiz backend is not configured.")
  return { client: new ConvexHttpClient(url), secret }
}
