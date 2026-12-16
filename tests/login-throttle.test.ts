import { beforeEach, describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { checkPassword } from "../convex/auth"
import { clientBucket } from "../src/server/client-bucket"

const SECRET = "s".repeat(40)
const GOOD = "a".repeat(64)

type Row = { _id: string; key: string; count: number; startedAt: number }

/** In-memory stand-in for the slice of ctx.db that checkPassword uses. */
function memoryDb() {
  const rows = new Map<string, Row>()
  let n = 0
  const query = () => {
    let list = [...rows.values()]
    const chain = {
      withIndex: (_name: string, f?: (q: any) => any) => {
        if (f) {
          const q: any = {
            eq: (field: keyof Row, value: unknown) => {
              list = list.filter((r) => r[field] === value)
              return q
            },
            lt: (field: keyof Row, value: number) => {
              list = list.filter((r) => (r[field] as number) < value)
              return q
            },
          }
          f(q)
        }
        return chain
      },
      unique: async () => list[0] ?? null,
      take: async (k: number) => list.slice(0, k),
    }
    return chain
  }
  return {
    rows,
    db: {
      query,
      insert: async (_t: string, v: Omit<Row, "_id">) => {
        const _id = `id${n++}`
        rows.set(_id, { _id, ...v })
        return _id
      },
      patch: async (_t: string, id: string, v: Partial<Row>) => {
        rows.set(id, { ...rows.get(id)!, ...v })
      },
      delete: async (_t: string, id: string) => {
        rows.delete(id)
      },
    },
  }
}

const run = (ctx: any, args: { key: string; hash: string }) =>
  (checkPassword as any)._handler(ctx, { secret: SECRET, ...args })

const keyFor = (ip: string) =>
  createHmac("sha256", SECRET).update(clientBucket(ip)).digest("hex")

beforeEach(() => {
  process.env.ADMIN_MUTATION_SECRET = SECRET
  process.env.ADMIN_PASSWORD_HASH = GOOD
})

describe("login throttle", () => {
  test("addresses in one IPv6 /64 share a bucket", async () => {
    const { db } = memoryDb()
    let limited = 0
    for (let i = 0; i < 20; i++) {
      const r = await run({ db }, { key: keyFor(`2001:db8:1:2::${i.toString(16)}`), hash: "x" })
      if (r.limited) limited++
    }
    expect(limited).toBeGreaterThan(0)
  })

  test("a global cap stops guesses spread over many networks", async () => {
    const { db } = memoryDb()
    let limited = 0
    for (let i = 0; i < 300; i++) {
      const r = await run({ db }, { key: keyFor(`10.0.${i >> 8}.${i & 255}`), hash: "x" })
      if (r.limited) limited++
    }
    expect(limited).toBeGreaterThan(0)
  })

  test("the right password still works from a fresh address", async () => {
    const { db } = memoryDb()
    const r = await run({ db }, { key: keyFor("192.0.2.1"), hash: GOOD })
    expect(r).toEqual({ success: true, limited: false })
  })

  test("expired rows are removed", async () => {
    const { db, rows } = memoryDb()
    const old = Date.now() - 2 * 60 * 60 * 1000
    for (let i = 0; i < 5; i++) await db.insert("loginAttempts", { key: `k${i}`, count: 1, startedAt: old })
    await run({ db }, { key: keyFor("192.0.2.9"), hash: "x" })
    expect([...rows.values()].filter((r) => r.startedAt === old)).toHaveLength(0)
  })
})

describe("clientBucket", () => {
  test("keeps IPv4 as is and cuts IPv6 to its /64", () => {
    expect(clientBucket("203.0.113.7")).toBe("203.0.113.7")
    expect(clientBucket("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64")
    expect(clientBucket("2001:db8::1")).toBe("2001:db8:0:0::/64")
    expect(clientBucket("::ffff:203.0.113.7")).toBe("203.0.113.7")
    expect(clientBucket(" 203.0.113.7, 10.0.0.1")).toBe("203.0.113.7")
  })
})
