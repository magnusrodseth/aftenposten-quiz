import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export default defineSchema({
  scores: defineTable({
    date: v.string(),
    score: v.number(),
    updatedAt: v.number(),
  }).index("by_date", ["date"]),
  loginAttempts: defineTable({
    key: v.string(),
    count: v.number(),
    startedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_startedAt", ["startedAt"]),
})
