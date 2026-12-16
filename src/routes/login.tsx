import { createFileRoute, redirect, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { Kicker, Wordmark } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { getSession, login } from "@/server/auth"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/login")({
  beforeLoad: async () => {
    const { authenticated } = await getSession()
    if (authenticated) throw redirect({ to: "/" })
  },
  head: () => pageHead({ title: "Logg inn", path: "/login" }),
  component: LoginPage,
})

function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get("password")
    setPending(true)
    setError("")
    try {
      const result = await login({ data: { password: typeof password === "string" ? password : "" } })
      if (result.error) {
        setError(result.error)
        return
      }
      await router.invalidate()
      await router.navigate({ to: "/" })
    } catch {
      setError("Kunne ikke logge inn. Sjekk nettet og prøv igjen.")
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-dvh flex-col px-5 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-16">
        <Wordmark className="h-9" />
        <div className="mt-10 border-t border-line pt-6">
          <Kicker section="Quiz" tag="Poengdagbok" />
          <h1 className="mt-3 font-display text-[2.25rem] leading-[2.5rem]">Logg inn</h1>
          <p className="mt-3 font-serif text-[1.1875rem] leading-[1.8125rem] text-ink-soft">
            Fjorten spørsmål hver dag. Her holder du styr på hvor mange du fikk til.
          </p>
        </div>
        <form onSubmit={onSubmit} className="mt-8 grid gap-3" noValidate>
          <label htmlFor="password" className="text-sm font-semibold">
            Passord
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={256}
            autoFocus
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
            className="h-12 w-full rounded-[4px] border border-input bg-white px-3.5 text-base outline-none focus-visible:border-ink focus-visible:ring-0 aria-invalid:border-signal"
          />
          <p id="login-error" role="alert" className="min-h-5 text-sm text-signal">
            {error}
          </p>
          <Button type="submit" size="lg" disabled={pending} className="h-12 rounded-full text-[0.9375rem] font-semibold">
            {pending ? "Logger inn …" : "Logg inn"}
          </Button>
        </form>
      </div>
    </main>
  )
}
