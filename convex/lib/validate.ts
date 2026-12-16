import { ConvexError } from "convex/values"

export const MAX_SCORE = 14

export function assertScore(score: number) {
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE)
    throw new ConvexError("Score must be an integer from 0 to 14")
}

/** A real calendar date in YYYY-MM-DD, not in the future (Oslo time, one day of slack). */
export function assertDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ConvexError("Invalid date")
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw new ConvexError("Invalid date")
  if (date < "2000-01-01" || parsed.getTime() > Date.now() + 36 * 3600 * 1000)
    throw new ConvexError("Date out of range")
}
