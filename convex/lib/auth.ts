import { ConvexError } from "convex/values"

export function sameSecret(actual: string, expected?: string) {
  if (!expected || expected.length < 32) return false
  let difference = actual.length ^ expected.length
  for (let i = 0; i < expected.length; i++)
    difference |= expected.charCodeAt(i) ^ (actual.charCodeAt(i) || 0)
  return difference === 0
}

/** Every function needs ADMIN_MUTATION_SECRET, which only the TanStack Start server holds. */
export function authorize(secret: string) {
  if (!sameSecret(secret, process.env.ADMIN_MUTATION_SECRET))
    throw new ConvexError("Unauthorized")
}
