import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useRouter,
} from "@tanstack/react-router"
import { ChartColumn, LogOut, Newspaper, Plus } from "lucide-react"
import { Kicker, Wordmark } from "@/components/brand"
import { ScoreDrawerProvider, useScoreDrawer } from "@/components/score-drawer"
import { sortEntries } from "@/lib/stats"
import { cn } from "@/lib/utils"
import { getSession, logout } from "@/server/auth"
import { listScores } from "@/server/scores"

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const { authenticated } = await getSession()
    if (!authenticated) throw redirect({ to: "/login" })
  },
  loader: async () => sortEntries(await listScores()),
  staleTime: 30_000,
  component: AppLayout,
})

function AppLayout() {
  const entries = Route.useLoaderData()
  return (
    <ScoreDrawerProvider entries={entries}>
      <div className="flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto w-full max-w-[1024px] flex-1 px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] sm:px-6 md:pb-16">
          <Outlet />
        </main>
        <TabBar />
      </div>
    </ScoreDrawerProvider>
  )
}

function Header() {
  const router = useRouter()
  const drawer = useScoreDrawer()
  async function onLogout() {
    await logout()
    await router.invalidate()
    await router.navigate({ to: "/login" })
  }
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 pt-safe backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-14 max-w-[1024px] items-center gap-4 px-4 sm:h-[4.5rem] sm:px-6">
        <Link to="/" aria-label="Aftenposten Quiz, til forsiden" className="flex items-center gap-3">
          <Wordmark className="h-[1.375rem] sm:h-7" />
          <Kicker section="Quiz" className="mt-1 hidden min-[380px]:block" />
        </Link>
        <nav aria-label="Hovedmeny" className="ml-6 hidden items-center gap-7 md:flex">
          <NavLink to="/">I dag</NavLink>
          <NavLink to="/statistikk">Statistikk</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => drawer.open()}
            className="hidden h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1a203a] md:inline-flex"
          >
            <Plus className="size-4" /> Logg poeng
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-ink-soft transition-colors hover:text-ink"
          >
            <LogOut className="size-4" />
            <span className="sr-only sm:not-sr-only">Logg ut</span>
          </button>
        </div>
      </div>
    </header>
  )
}

function NavLink({ to, children }: { to: "/" | "/statistikk"; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true }}
      className="text-[0.9375rem] text-ink underline-offset-[6px] transition-colors hover:underline data-[status=active]:font-semibold"
    >
      {children}
    </Link>
  )
}

/** iOS-style tab bar on phones: two destinations and the one action that matters. */
function TabBar() {
  const drawer = useScoreDrawer()
  const tab =
    "flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-ink-faint transition-colors data-[status=active]:text-ink"
  return (
    <nav
      aria-label="Faner"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-safe backdrop-blur supports-[backdrop-filter]:bg-white/85 md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch px-4">
        <Link to="/" activeOptions={{ exact: true }} className={tab}>
          <Newspaper className="size-6" strokeWidth={1.6} />I dag
        </Link>
        <div className="flex flex-1 items-center justify-center">
          <button
            type="button"
            onClick={() => drawer.open()}
            aria-label="Logg dagens poeng"
            className={cn(
              "grid size-14 -translate-y-3 place-items-center rounded-full bg-ink text-white shadow-[0_6px_16px_rgb(0_7_36/0.25)] transition-transform active:scale-95",
            )}
          >
            <Plus className="size-7" strokeWidth={2} />
          </button>
        </div>
        <Link to="/statistikk" className={tab}>
          <ChartColumn className="size-6" strokeWidth={1.6} />
          Statistikk
        </Link>
      </div>
    </nav>
  )
}
