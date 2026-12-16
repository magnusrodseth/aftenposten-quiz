import { ConvexError, v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { authorize } from "./lib/auth"
import { assertDate, assertScore } from "./lib/validate"

export const list = query({
  args: { secret: v.string() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    const rows = await ctx.db.query("scores").withIndex("by_date").collect()
    return rows.map((r) => ({ date: r.date, score: r.score }))
  },
})

export const upsert = mutation({
  args: { secret: v.string(), date: v.string(), score: v.number() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    assertDate(args.date)
    assertScore(args.score)
    const existing = await ctx.db
      .query("scores")
      .withIndex("by_date", (q) => q.eq("date", args.date))
      .unique()
    const value = { date: args.date, score: args.score, updatedAt: Date.now() }
    if (existing) await ctx.db.replace("scores", existing._id, value)
    else await ctx.db.insert("scores", value)
  },
})

/** Undo of a delete: puts the score back unless the day was logged again meanwhile. */
export const restore = mutation({
  args: { secret: v.string(), date: v.string(), score: v.number() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    assertDate(args.date)
    assertScore(args.score)
    const existing = await ctx.db
      .query("scores")
      .withIndex("by_date", (q) => q.eq("date", args.date))
      .unique()
    if (existing) return { restored: false }
    await ctx.db.insert("scores", {
      date: args.date,
      score: args.score,
      updatedAt: Date.now(),
    })
    return { restored: true }
  },
})

export const remove = mutation({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, args) => {
    authorize(args.secret)
    assertDate(args.date)
    const existing = await ctx.db
      .query("scores")
      .withIndex("by_date", (q) => q.eq("date", args.date))
      .unique()
    if (!existing) throw new ConvexError("Not found")
    await ctx.db.delete("scores", existing._id)
  },
})
