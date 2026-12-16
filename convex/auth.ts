import { v } from "convex/values"
import { mutation } from "./_generated/server"
import type { MutationCtx } from "./_generated/server"
import { authorize, sameSecret } from "./lib/auth"

const CLIENT = { window: 15 * 60 * 1000, max: 8 }
/**
 * Caps guesses spread over many addresses. Never reset by a good login. An
 * attacker can hold it shut and block new logins; that is the chosen trade,
 * since the only user keeps a 30-day session and the cap fails closed.
 */
const GLOBAL = { key: "*", window: 60 * 60 * 1000, max: 100 }
const CLEANUP_BATCH = 20

async function bucket(ctx: MutationCtx, key: string, window: number, now: number) {
  const row = await ctx.db
    .query("loginAttempts")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique()
  const active = row !== null && now - row.startedAt < window
  return { row, count: active ? row.count : 0, startedAt: active ? row.startedAt : now }
}

async function save(ctx: MutationCtx, key: string, b: Awaited<ReturnType<typeof bucket>>, count: number) {
  const value = { key, count, startedAt: b.startedAt }
  if (b.row) await ctx.db.patch("loginAttempts", b.row._id, value)
  else await ctx.db.insert("loginAttempts", value)
}

// Password checking and throttling happen in the same database transaction.
export const checkPassword = mutation({
  args: { secret: v.string(), key: v.string(), hash: v.string() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    const now = Date.now()

    const expired = await ctx.db
      .query("loginAttempts")
      .withIndex("by_startedAt", (q) => q.lt("startedAt", now - GLOBAL.window))
      .take(CLEANUP_BATCH)
    for (const row of expired) await ctx.db.delete("loginAttempts", row._id)

    const global = await bucket(ctx, GLOBAL.key, GLOBAL.window, now)
    const client = await bucket(ctx, args.key, CLIENT.window, now)
    if (global.count >= GLOBAL.max || client.count >= CLIENT.max)
      return { success: false, limited: true }

    const success = sameSecret(args.hash, process.env.ADMIN_PASSWORD_HASH)
    if (success) {
      if (client.row) await save(ctx, args.key, client, 0)
    } else {
      await save(ctx, args.key, client, client.count + 1)
      await save(ctx, GLOBAL.key, global, global.count + 1)
    }
    return { success, limited: false }
  },
})
