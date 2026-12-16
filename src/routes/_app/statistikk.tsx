import { createFileRoute, getRouteApi } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import { Kicker } from "@/components/brand"
import {
  DistributionChart,
  HistoryChart,
  Legend,
  PeriodChart,
  WeekdayChart,
  swatch,
} from "@/components/charts"
import { CalendarHeatmap } from "@/components/heatmap"
import { useScoreDrawer } from "@/components/score-drawer"
import { StatTile } from "@/components/stat-tile"
import { EntriesTable, PeriodTable } from "@/components/tables"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  MONTHS,
  MONTHS_SHORT,
  WEEKDAYS,
  addDays,
  capitalize,
  formatDayMonth,
  formatLong,
  isoWeek,
  todayIso,
} from "@/lib/dates"
import { fmt1, fmtPct, plural, signed } from "@/lib/format"
import { MAX_SCORE } from "@/lib/quiz"
import { pageHead } from "@/lib/seo"
import {
  between,
  bestPeriod,
  compareWindows,
  coverage,
  histogram,
  periods,
  records,
  rolling,
  streaks,
  summarize,
  trendPer30,
  weekdays,
} from "@/lib/stats"
import type { Grain, PeriodRow, Streak } from "@/lib/stats"
import { cn } from "@/lib/utils"

const app = getRouteApi("/_app")

export const Route = createFileRoute("/_app/statistikk")({
  head: () => pageHead({ title: "Statistikk", path: "/statistikk" }),
  component: StatsPage,
})

const RANGES = [
  { value: "30", label: "30 d", days: 30, window: 7 },
  { value: "90", label: "90 d", days: 90, window: 7 },
  { value: "365", label: "1 år", days: 365, window: 30 },
  { value: "all", label: "Alt", days: null, window: 30 },
] as const

const GRAINS: Array<{ value: Grain; label: string; show: number }> = [
  { value: "week", label: "Uke", show: 26 },
  { value: "month", label: "Måned", show: 24 },
  { value: "year", label: "År", show: 50 },
]

function periodLabel(row: PeriodRow, grain: Grain, short = false) {
  if (grain === "year") return row.key
  if (grain === "month") {
    const m = +row.key.slice(5, 7) - 1
    return short ? `${MONTHS_SHORT[m]} ${row.key.slice(2, 4)}` : `${capitalize(MONTHS[m])} ${row.key.slice(0, 4)}`
  }
  const { week, year } = isoWeek(row.start)
  return short ? `u${week}` : `Uke ${week}, ${year}`
}

function Section({
  id,
  title,
  description,
  actions,
  children,
  className,
}: {
  id: string
  title: string
  description?: string
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section aria-labelledby={id} className={cn("border-t border-line pt-5", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={id} className="font-display text-[1.4375rem] leading-[1.6875rem]">
            {title}
          </h2>
          {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: ReadonlyArray<{ value: T; label: string }>
  label: string
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className="rounded-full border border-line p-0.5"
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          className="h-9 min-w-12 rounded-full px-3 text-[0.8125rem] font-medium text-ink-soft first:rounded-l-full last:rounded-r-full data-[state=on]:bg-ink data-[state=on]:text-white"
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function streakText(s: Streak) {
  if (!s.length || !s.start || !s.end) return "–"
  return s.start === s.end ? formatDayMonth(s.start) : `${formatDayMonth(s.start)} – ${formatDayMonth(s.end)}`
}

function StatsPage() {
  const entries = app.useLoaderData()
  const drawer = useScoreDrawer()
  const today = todayIso()
  const [range, setRange] = useState<(typeof RANGES)[number]["value"]>("90")
  const [grain, setGrain] = useState<Grain>("month")
  const years = useMemo(
    () => [...new Set([today.slice(0, 4), ...entries.map((e) => e.date.slice(0, 4))])].sort().reverse(),
    [entries, today],
  )
  const [year, setYear] = useState(today.slice(0, 4))

  const s = useMemo(() => {
    const summary = summarize(entries)
    const weekdayRows = weekdays(entries)
    const counted = weekdayRows.filter((w) => w.count > 0)
    const ranked = weekdayRows.filter((w) => w.count >= 2 && w.mean !== null)
    const monthRows = periods(entries, "month")
    const weekRows = periods(entries, "week")
    const yearRows = periods(entries, "year")
    return {
      summary,
      streak: streaks(entries, today),
      hist: histogram(entries),
      weekdayRows,
      mostActive: counted.length ? counted.reduce((a, b) => (b.count > a.count ? b : a)) : null,
      bestDay: ranked.length ? ranked.reduce((a, b) => (b.mean! > a.mean! ? b : a)) : null,
      worstDay: ranked.length ? ranked.reduce((a, b) => (b.mean! < a.mean! ? b : a)) : null,
      week: compareWindows(entries, 7, today),
      month: compareWindows(entries, 30, today),
      trend: trendPer30(between(entries, addDays(today, -89), today)),
      coverage: coverage(entries, today),
      records: records(entries),
      bestWeek: bestPeriod(weekRows, 5),
      bestMonth: bestPeriod(monthRows, 10),
      bestYear: bestPeriod(yearRows, 30),
      byGrain: { week: weekRows, month: monthRows, year: yearRows },
    }
  }, [entries, today])

  const r = RANGES.find((x) => x.value === range)!
  const history = useMemo(() => {
    const series = rolling(entries, r.window)
    return r.days === null ? series : series.filter((p) => p.date >= addDays(today, -(r.days - 1)))
  }, [entries, r, today])

  const grainCfg = GRAINS.find((g) => g.value === grain)!
  const periodRows = s.byGrain[grain]

  if (!entries.length) {
    return (
      <div className="py-10">
        <Kicker section="Statistikk" />
        <h1 className="mt-3 font-display text-[2.25rem] leading-[2.5rem]">Ingen runder ennå</h1>
        <p className="mt-3 max-w-md font-serif text-[1.1875rem] leading-[1.8125rem] text-ink-soft">
          Logg den første quizen, så fyller statistikken seg opp her.
        </p>
        <button
          type="button"
          onClick={() => drawer.open()}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-7 font-semibold text-white"
        >
          Logg dagens poeng
        </button>
      </div>
    )
  }

  const { summary } = s
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <header>
        <Kicker
          section="Statistikk"
          tag={`${plural(summary.count, "runde", "runder")} siden ${formatLong(entries[0].date, today)}`}
        />
        <h1 className="mt-3 font-display text-[2.25rem] leading-[2.5rem] sm:text-[2.75rem] sm:leading-[3rem]">
          Snittet ditt er {fmt1(summary.mean)} av {MAX_SCORE}
        </h1>
        <p className="mt-3 max-w-2xl font-serif text-[1.1875rem] leading-[1.8125rem] text-ink-soft">
          {s.trend === null
            ? "Logg noen flere dager, så viser vi hvilken vei det går."
            : Math.abs(s.trend) < 0.1
              ? "Stødig de siste 90 dagene."
              : s.trend > 0
                ? `På vei opp: ${signed(s.trend)} poeng per måned de siste 90 dagene.`
                : `Litt ned: ${signed(s.trend)} poeng per måned de siste 90 dagene.`}{" "}
          {s.streak.current.length > 1 ? `Du har logget ${s.streak.current.length} dager på rad.` : ""}
        </p>
      </header>

      <section aria-label="Nøkkeltall">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-3 lg:grid-cols-4">
          <StatTile label="Snitt" value={fmt1(summary.mean)} hint={`Median ${fmt1(summary.median)} · typetall ${summary.mode ?? "–"}`} />
          <StatTile label="Treffsikkerhet" value={fmtPct(summary.accuracy)} hint={`${summary.totalCorrect} av ${summary.count * MAX_SCORE} spørsmål`} />
          <StatTile label="Full pott" value={String(summary.perfect)} hint={summary.count ? `${fmtPct(summary.perfect / summary.count)} av rundene` : undefined} />
          <StatTile label="Spredning" value={`± ${fmt1(summary.stdev)}`} hint="Standardavvik" />
          <StatTile label="Rekke nå" value={plural(s.streak.current.length, "dag", "dager")} hint={s.streak.current.length ? `Siden ${formatDayMonth(s.streak.current.start!)}` : "Logg i dag for å starte"} />
          <StatTile label="Lengste rekke" value={plural(s.streak.longest.length, "dag", "dager")} hint={streakText(s.streak.longest)} />
          <StatTile label="Snitt 7 dager" value={fmt1(s.week.recent)} hint={s.week.delta === null ? plural(s.week.count, "runde", "runder") : `${signed(s.week.delta)} mot uka før`} />
          <StatTile label="Snitt 30 dager" value={fmt1(s.month.recent)} hint={s.month.delta === null ? plural(s.month.count, "runde", "runder") : `${signed(s.month.delta)} mot 30 dager før`} />
          <StatTile label="Beste" value={summary.best ? `${summary.best.score}` : "–"} hint={summary.best ? `Første gang ${formatDayMonth(summary.best.date)}` : undefined} />
          <StatTile label="Svakeste" value={summary.worst ? `${summary.worst.score}` : "–"} hint={summary.worst ? formatDayMonth(summary.worst.date) : undefined} />
          <StatTile label="Dekning" value={fmtPct(s.coverage)} hint="Dager logget siden start" />
          <StatTile label="Trend" value={s.trend === null ? "–" : signed(s.trend)} hint="Poeng per 30 dager, siste 90" />
        </div>
      </section>

      <Section
        id="utvikling"
        title="Utvikling"
        description={`Hver prikk er én dag. Linjen er snittet over ${r.window} dager.`}
        actions={<Segmented label="Tidsrom" value={range} onChange={setRange} options={RANGES} />}
      >
        <Legend
          items={[
            { label: "Dagens poeng", swatch: swatch.dot },
            { label: `Snitt ${r.window} dager`, swatch: swatch.line },
          ]}
        />
        <div className="mt-3">
          {history.length ? (
            <HistoryChart data={history} window={r.window} />
          ) : (
            <p className="py-10 text-center font-serif text-ink-soft">Ingen runder i dette tidsrommet.</p>
          )}
        </div>
      </Section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2">
        <Section id="fordeling" title="Fordeling" description="Hvor ofte du får hvert antall riktige.">
          <DistributionChart data={s.hist} mean={summary.mean} />
        </Section>

        <Section id="ukedager" title="Ukedager" description="Snitt per ukedag. Den beste dagen er uthevet.">
          <WeekdayChart data={s.weekdayRows} />
          <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] border border-line bg-line">
            <StatTile className="p-3" label="Mest aktiv" value={s.mostActive ? capitalize(WEEKDAYS[s.mostActive.index]) : "–"} hint={s.mostActive ? plural(s.mostActive.count, "runde", "runder") : undefined} />
            <StatTile className="p-3" label="Best" value={s.bestDay ? capitalize(WEEKDAYS[s.bestDay.index]) : "–"} hint={s.bestDay ? `Snitt ${fmt1(s.bestDay.mean)}` : "Trenger 2 runder"} />
            <StatTile className="p-3" label="Svakest" value={s.worstDay ? capitalize(WEEKDAYS[s.worstDay.index]) : "–"} hint={s.worstDay ? `Snitt ${fmt1(s.worstDay.mean)}` : "Trenger 2 runder"} />
          </div>
        </Section>
      </div>

      <Section
        id="perioder"
        title="Per periode"
        description="Snitt per uke, måned eller år. Sorter tabellen ved å trykke på en kolonne."
        actions={<Segmented label="Periode" value={grain} onChange={setGrain} options={GRAINS} />}
      >
        <PeriodChart data={periodRows.slice(-grainCfg.show)} format={(row) => periodLabel(row, grain, true)} />
        <div className="mt-6">
          <PeriodTable rows={periodRows} format={(row) => periodLabel(row, grain)} />
        </div>
      </Section>

      <Section
        id="kalender"
        title="Kalender"
        description="Hver rute er én dag. Trykk på en dag for å logge eller endre."
        actions={
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger aria-label="Velg år" className="h-10 w-28 rounded-full border-line px-4">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start" className="max-h-72 rounded-[4px] ring-line">
              {years.map((y) => (
                <SelectItem key={y} value={y} className="min-h-10 rounded-[2px] pr-8 pl-3 text-sm">
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        <CalendarHeatmap entries={entries} year={year} onPick={(date) => drawer.open({ date })} />
      </Section>

      <Section id="rekorder" title="Rekorder">
        <dl className="grid gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-2">
          <Record label="Lengste rekke logget" value={plural(s.streak.longest.length, "dag", "dager")} detail={streakText(s.streak.longest)} />
          <Record label="Lengste rekke med 10 eller mer" value={plural(s.streak.longestTenPlus.length, "dag", "dager")} detail={streakText(s.streak.longestTenPlus)} />
          <Record label="Flest full pott på rad" value={plural(s.streak.longestPerfect.length, "dag", "dager")} detail={streakText(s.streak.longestPerfect)} />
          <Record label="Beste uke (minst 5 runder)" value={s.bestWeek ? fmt1(s.bestWeek.mean) : "–"} detail={s.bestWeek ? periodLabel(s.bestWeek, "week") : "Ikke nok data"} />
          <Record label="Beste måned (minst 10 runder)" value={s.bestMonth ? fmt1(s.bestMonth.mean) : "–"} detail={s.bestMonth ? periodLabel(s.bestMonth, "month") : "Ikke nok data"} />
          <Record label="Beste år (minst 30 runder)" value={s.bestYear ? fmt1(s.bestYear.mean) : "–"} detail={s.bestYear ? s.bestYear.key : "Ikke nok data"} />
        </dl>
        <h3 className="mt-6 text-xs font-semibold">Personlige rekorder over tid</h3>
        <ol className="mt-2 flex flex-wrap gap-2">
          {s.records.map((rec) => (
            <li key={rec.date} className="rounded-full border border-line px-3 py-1.5 text-xs">
              <span className="tabular font-semibold">{rec.score}</span>
              <span className="text-ink-soft"> · {formatDayMonth(rec.date)} {rec.date.slice(0, 4)}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="alle" title="Alle runder" description="Filtrer og sorter. Trykk på en rad for å endre eller slette.">
        <EntriesTable entries={entries} onPick={(date) => drawer.open({ date })} />
      </Section>
    </div>
  )
}

function Record({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 bg-white p-4">
      <div>
        <dt className="text-xs font-semibold">{label}</dt>
        <dd className="mt-1 text-xs text-ink-soft">{detail}</dd>
      </div>
      <dd className="tabular font-display text-2xl">{value}</dd>
    </div>
  )
}
