import { Link, createFileRoute, getRouteApi, useNavigate } from "@tanstack/react-router"
import { ArrowRight, ChevronRight, Plus } from "lucide-react"
import { useEffect, useMemo } from "react"
import { Kicker } from "@/components/brand"
import { useScoreDrawer } from "@/components/score-drawer"
import { StatTile } from "@/components/stat-tile"
import {
  WEEKDAYS_SHORT,
  addDays,
  capitalize,
  formatDayMonth,
  formatLong,
  relativeDay,
  todayIso,
  weekdayIndex,
} from "@/lib/dates"
import { fmt1, plural } from "@/lib/format"
import { MAX_SCORE } from "@/lib/quiz"
import { pageHead } from "@/lib/seo"
import { compareWindows, streaks, summarize } from "@/lib/stats"
import type { Entry } from "@/lib/stats"
import { cn } from "@/lib/utils"

const app = getRouteApi("/_app")

export const Route = createFileRoute("/_app/")({
  validateSearch: (search: Record<string, unknown>): { logg?: 1 } =>
    search.logg === 1 || search.logg === "1" ? { logg: 1 } : {},
  head: () => pageHead({ title: "I dag", path: "/" }),
  component: TodayPage,
})

function TodayPage() {
  const entries = app.useLoaderData()
  const drawer = useScoreDrawer()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const today = todayIso()

  // The home-screen shortcut opens straight into the drawer.
  useEffect(() => {
    if (search.logg) {
      drawer.open()
      void navigate({ to: "/", search: {}, replace: true })
    }
  }, [search.logg, drawer, navigate])

  const todays = entries.find((e) => e.date === today) ?? null
  const earlier = useMemo(() => entries.filter((e) => e.date !== today), [entries, today])
  const summary = useMemo(() => summarize(entries), [entries])
  const before = useMemo(() => summarize(earlier), [earlier])
  const streak = useMemo(() => streaks(entries, today), [entries, today])
  const month = useMemo(() => compareWindows(entries, 30, today), [entries, today])

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <section aria-labelledby="today-heading" className="grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-end">
        <div>
          <Kicker section="I dag" tag={capitalize(formatLong(today, today))} />
          {todays ? (
            <>
              <h1 id="today-heading" className="sr-only">
                Dagens resultat
              </h1>
              <p className="mt-5 flex items-baseline gap-3">
                <span className="tabular font-display text-[6.5rem] leading-[0.8] tracking-[-0.035em] sm:text-[8rem]">
                  {todays.score}
                </span>
                <span className="font-serif text-3xl text-ink-faint">av {MAX_SCORE}</span>
              </p>
              <p className="mt-4 max-w-md font-serif text-[1.1875rem] leading-[1.8125rem] text-ink-soft">
                {verdict(todays, before.mean, before.best?.score ?? null)}
              </p>
              <button
                type="button"
                onClick={() => drawer.open({ date: today })}
                className="mt-5 inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium transition-colors hover:bg-paper-soft"
              >
                Endre dagens poeng
              </button>
            </>
          ) : (
            <>
              <h1 id="today-heading" className="mt-3 font-display text-[2.25rem] leading-[2.5rem] sm:text-[2.75rem] sm:leading-[3rem]">
                Hvor mange fikk du riktig i dag?
              </h1>
              <p className="mt-3 max-w-md font-serif text-[1.1875rem] leading-[1.8125rem] text-ink-soft">
                {streak.current.length > 0
                  ? `Du har logget ${plural(streak.current.length, "dag", "dager")} på rad. Ikke bryt rekken.`
                  : "Fjorten spørsmål. Logg resultatet når du er ferdig."}
              </p>
              <button
                type="button"
                onClick={() => drawer.open({ date: today })}
                className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink px-8 text-base font-semibold text-white transition-colors hover:bg-[#1a203a] active:bg-ink-soft sm:w-auto"
              >
                <Plus className="size-5" /> Logg dagens poeng
              </button>
            </>
          )}
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-line bg-line">
          <StatTile label="Rekke" value={plural(streak.current.length, "dag", "dager")} hint={`Lengste: ${streak.longest.length}`} />
          <StatTile
            label="Snitt 30 dager"
            value={fmt1(month.recent)}
            hint={month.delta === null ? plural(month.count, "runde", "runder") : `${month.delta >= 0 ? "+" : "−"}${fmt1(Math.abs(month.delta))} mot forrige 30`}
          />
          <StatTile label="Snitt totalt" value={fmt1(summary.mean)} hint={plural(summary.count, "runde", "runder")} />
          <StatTile
            label="Full pott"
            value={String(summary.perfect)}
            hint={summary.best ? `Beste: ${summary.best.score} av ${MAX_SCORE}` : "Ingen runder ennå"}
          />
        </div>
      </section>

      <LastTwoWeeks entries={entries} today={today} onPick={(date) => drawer.open({ date })} />

      <RecentList entries={entries} today={today} onPick={(date) => drawer.open({ date })} />

      <Link
        to="/statistikk"
        className="group flex items-center justify-between border-y border-line py-5 font-display text-2xl"
      >
        All statistikk
        <ArrowRight className="size-6 transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  )
}

function verdict(today: Entry, mean: number | null, previousBest: number | null) {
  if (today.score === MAX_SCORE) return "Full pott. Alle fjorten riktige."
  if (previousBest === null) return "Første runde er logget. Statistikken starter her."
  if (today.score > previousBest) return `Ny personlig rekord. Forrige beste var ${previousBest}.`
  if (mean === null) return ""
  const diff = today.score - mean
  if (Math.abs(diff) < 0.5) return `Helt på snittet ditt på ${fmt1(mean)}.`
  return diff > 0
    ? `${fmt1(diff)} over snittet ditt på ${fmt1(mean)}.`
    : `${fmt1(-diff)} under snittet ditt på ${fmt1(mean)}.`
}

/** Fourteen days as columns. Empty days are one tap from a backfill. */
function LastTwoWeeks({
  entries,
  today,
  onPick,
}: {
  entries: Array<Entry>
  today: string
  onPick: (date: string) => void
}) {
  const byDate = new Map(entries.map((e) => [e.date, e.score]))
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const missing = days.filter((d) => !byDate.has(d)).length
  return (
    <section aria-labelledby="two-weeks">
      <div className="flex items-baseline justify-between border-t border-line pt-5">
        <h2 id="two-weeks" className="font-display text-[1.4375rem] leading-[1.6875rem]">
          Siste to uker
        </h2>
        <p className="text-xs text-ink-soft">
          {missing === 0 ? "Alle dager logget" : `${plural(missing, "dag", "dager")} mangler. Trykk for å fylle inn.`}
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-14 gap-1 sm:gap-2" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
        {days.map((d) => {
          const score = byDate.get(d)
          const label = `${capitalize(formatLong(d, today))}: ${score === undefined ? "ikke logget" : `${score} av ${MAX_SCORE}`}`
          return (
            <li key={d}>
              <button
                type="button"
                onClick={() => onPick(d)}
                aria-label={label}
                title={label}
                className="group flex w-full flex-col items-center gap-1.5 rounded-[4px] py-1 transition-colors hover:bg-paper-soft"
              >
                <span className="tabular text-[0.6875rem] font-semibold text-ink sm:text-xs">
                  {score ?? ""}
                </span>
                <span className="relative flex h-24 w-full items-end justify-center">
                  {score === undefined ? (
                    <span className="mb-0.5 size-2 rounded-full border border-dashed border-ink-faint group-hover:border-ink" />
                  ) : (
                    <span
                      className={cn("w-full max-w-5 rounded-t-[4px]", d === today ? "bg-ink" : "bg-ink/35")}
                      style={{ height: `${Math.max(4, (score / MAX_SCORE) * 100)}%` }}
                    />
                  )}
                </span>
                <span className={cn("text-[0.625rem] sm:text-[0.6875rem]", d === today ? "font-semibold text-ink" : "text-ink-faint")}>
                  {WEEKDAYS_SHORT[weekdayIndex(d)].slice(0, 1).toUpperCase()}
                  <span className="hidden sm:inline">{WEEKDAYS_SHORT[weekdayIndex(d)].slice(1)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function RecentList({
  entries,
  today,
  onPick,
}: {
  entries: Array<Entry>
  today: string
  onPick: (date: string) => void
}) {
  const recent = entries.slice(-8).reverse()
  return (
    <section aria-labelledby="recent">
      <div className="flex items-baseline justify-between border-t border-line pt-5">
        <h2 id="recent" className="font-display text-[1.4375rem] leading-[1.6875rem]">
          Siste runder
        </h2>
        <button
          type="button"
          onClick={() => onPick(addDays(today, -1))}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-4 text-sm font-medium transition-colors hover:bg-paper-soft"
        >
          <Plus className="size-4" /> Annen dag
        </button>
      </div>
      {recent.length === 0 ? (
        <p className="mt-4 font-serif text-lg text-ink-soft">Ingen runder ennå.</p>
      ) : (
        <ul className="mt-3">
          {recent.map((e, i) => (
            <li key={e.date} className={cn(i > 0 && "border-t border-line")}>
              <button
                type="button"
                onClick={() => onPick(e.date)}
                className="flex min-h-16 w-full items-center gap-4 py-3 text-left"
                aria-label={`Endre ${formatLong(e.date, today)}: ${e.score} av ${MAX_SCORE}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs leading-4 text-ink-soft">
                    <span className={cn("mr-1.5 font-semibold", e.date === today ? "text-signal" : "text-ink")}>
                      {relativeDay(e.date, today)}
                    </span>
                    {formatDayMonth(e.date)}
                  </span>
                  <span className="mt-1 block text-[0.9375rem] leading-5 font-semibold">
                    {e.score} av {MAX_SCORE} riktige
                  </span>
                </span>
                <ScoreDots score={e.score} />
                <ChevronRight className="size-4 shrink-0 text-ink-faint" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ScoreDots({ score }: { score: number }) {
  return (
    <span aria-hidden="true" className="hidden gap-[3px] min-[420px]:flex">
      {Array.from({ length: MAX_SCORE }, (_, i) => (
        <span key={i} className={cn("h-3 w-[5px] rounded-full", i < score ? "bg-ink" : "bg-ink/12")} />
      ))}
    </span>
  )
}
