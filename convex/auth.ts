import { v } from "convex/values"
import { mutation } from "./_generated/server"
import { authorize, sameSecret } from "./lib/auth"

const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 8

// Password checking and throttling happen in the same database transaction.
export const checkPassword = mutation({
  args: { secret: v.string(), key: v.string(), hash: v.string() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    const now = Date.now()
    const old = await ctx.db
      .query("loginAttempts")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique()
    const active = old && now - old.startedAt < WINDOW_MS
    if (active && old.count >= MAX_FAILURES) return { success: false, limited: true }
    const success = sameSecret(args.hash, process.env.ADMIN_PASSWORD_HASH)
    const value = {
      key: args.key,
      count: success ? 0 : (active ? old.count : 0) + 1,
      startedAt: active ? old.startedAt : now,
    }
    if (old) await ctx.db.patch(old._id, value)
    else await ctx.db.insert("loginAttempts", value)
    return { success, limited: false }
  },
})
