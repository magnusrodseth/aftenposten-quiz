import { createServerFn } from "@tanstack/react-start"
import { api } from "../../convex/_generated/api"
import { backend } from "./backend"
import { requireOwner } from "./session"
import { MAX_SCORE } from "@/lib/quiz"
import type { Entry } from "@/lib/stats"

const DATE = /^\d{4}-\d{2}-\d{2}$/

function parseDate(value: unknown) {
  if (typeof value !== "string" || !DATE.test(value)) throw new Error("Ugyldig dato")
  return value
}

function field(data: unknown, name: string) {
  return data && typeof data === "object" && name in data
    ? (data as Record<string, unknown>)[name]
    : undefined
}

export const listScores = createServerFn({ method: "GET" }).handler(
  async (): Promise<Array<Entry>> => {
    await requireOwner()
    const { client, secret } = backend()
    return client.query(api.scores.list, { secret })
  },
)

function parseEntry(data: unknown) {
  const score = field(data, "score")
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  )
    throw new Error("Ugyldig poengsum")
  return { date: parseDate(field(data, "date")), score }
}

export const saveScore = createServerFn({ method: "POST" })
  .validator(parseEntry)
  .handler(async ({ data }) => {
    await requireOwner()
    const { client, secret } = backend()
    await client.mutation(api.scores.upsert, { secret, ...data })
  })

export const restoreScore = createServerFn({ method: "POST" })
  .validator(parseEntry)
  .handler(async ({ data }): Promise<{ restored: boolean }> => {
    await requireOwner()
    const { client, secret } = backend()
    return client.mutation(api.scores.restore, { secret, ...data })
  })

export const deleteScore = createServerFn({ method: "POST" })
  .validator((data: unknown) => ({ date: parseDate(field(data, "date")) }))
  .handler(async ({ data }) => {
    await requireOwner()
    const { client, secret } = backend()
    await client.mutation(api.scores.remove, { secret, ...data })
  })
