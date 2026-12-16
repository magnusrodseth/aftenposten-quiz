import { createHash, createHmac } from "node:crypto"
import { createServerFn } from "@tanstack/react-start"
import { getRequestHeader } from "@tanstack/react-start/server"
import { api } from "../../convex/_generated/api"
import { backend } from "./backend"
import { clientBucket } from "./client-bucket"
import {
  createSession,
  destroySession,
  isOwnerAndRefresh,
} from "./session"

export const getSession = createServerFn({ method: "GET" }).handler(
  async () => ({ authenticated: await isOwnerAndRefresh() }),
)

export const login = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const password =
      data && typeof data === "object" && "password" in data
        ? (data).password
        : undefined
    return { password: typeof password === "string" ? password : "" }
  })
  .handler(async ({ data }) => {
    const { password } = data
    if (!password || password.length > 256)
      return { error: "Skriv inn passordet." }
    try {
      const { client, secret } = backend()
      // Vercel overwrites this header; local clients share a bucket.
      const ip = process.env.VERCEL
        ? (getRequestHeader("x-vercel-forwarded-for") ?? "unknown")
        : "local"
      const key = createHmac("sha256", secret)
        .update(clientBucket(ip))
        .digest("hex")
      const hash = createHash("sha256").update(password).digest("hex")
      const result = await client.mutation(api.auth.checkPassword, {
        secret,
        key,
        hash,
      })
      if (result.limited)
        return { error: "For mange forsøk. Prøv igjen om 15 minutter." }
      if (!result.success) return { error: "Feil passord. Prøv igjen." }
      await createSession()
      return { error: "" }
    } catch {
      return { error: "Kunne ikke logge inn. Sjekk nettet og prøv igjen." }
    }
  })

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  destroySession()
})
