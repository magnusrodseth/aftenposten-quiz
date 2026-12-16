import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  Rectangle,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import type { BarShapeProps } from "recharts"
import type { ReactNode } from "react"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import type { ChartConfig } from "@/components/ui/chart"
import {
  MONTHS_SHORT,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  capitalize,
  formatLong,
  fromUtc,
  toUtc,
} from "@/lib/dates"
import { fmt1, plural } from "@/lib/format"
import { MAX_SCORE } from "@/lib/quiz"
import type { PeriodRow, WeekdayRow } from "@/lib/stats"

const INK = "var(--ink)"
const INK_MUTED = "rgb(0 7 36 / 0.28)"
const Y_TICKS = [0, 7, 14]

const axis = {
  tickLine: false,
  axisLine: false,
  tick: { fontSize: 12, fill: "var(--ink-soft)" },
} as const

function Tip({ title, rows }: { title: string; rows: Array<[string, ReactNode]> }) {
  return (
    <div className="min-w-36 rounded-[4px] border border-line bg-white px-3 py-2 text-xs shadow-[0_4px_10px_rgb(0_0_0/0.08)]">
      <p className="font-semibold text-ink">{title}</p>
      <dl className="mt-1 grid gap-0.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{k}</dt>
            <dd className="tabular font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function Legend({ items }: { items: Array<{ label: string; swatch: ReactNode }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.swatch}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

export const swatch = {
  dot: <span className="size-2 rounded-full bg-ink/30" />,
  line: <span className="h-[2px] w-4 rounded-full bg-ink" />,
}

const historyConfig = {
  score: { label: "Poeng", color: INK_MUTED },
  avg: { label: "Snitt", color: INK },
} satisfies ChartConfig

export function HistoryChart({
  data,
  window,
}: {
  data: Array<{ date: string; score: number; avg: number }>
  window: number
}) {
  const points = data.map((d) => ({ ...d, t: toUtc(d.date) }))
  const spanDays = points.length ? (points.at(-1)!.t - points[0].t) / 86_400_000 : 0
  const long = spanDays > 120
  return (
    <ChartContainer config={historyConfig} className="aspect-auto h-64 w-full sm:h-72">
      <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          {...axis}
          tickMargin={8}
          minTickGap={28}
          tickFormatter={(t: number) => {
            const iso = fromUtc(t)
            return long
              ? `${MONTHS_SHORT[+iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}`
              : `${+iso.slice(8, 10)}. ${MONTHS_SHORT[+iso.slice(5, 7) - 1]}`
          }}
        />
        <YAxis domain={[0, MAX_SCORE]} ticks={Y_TICKS} {...axis} />
        <ChartTooltip
          cursor={{ stroke: "var(--ink-faint)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            const p = active && payload.length ? payload[0].payload : null
            if (!p) return null
            return (
              <Tip
                title={capitalize(formatLong(p.date))}
                rows={[
                  ["Poeng", `${p.score} av ${MAX_SCORE}`],
                  [`Snitt ${window} d`, fmt1(p.avg)],
                ]}
              />
            )
          }}
        />
        <Line
          dataKey="score"
          stroke="none"
          isAnimationActive={false}
          dot={{ r: long ? 1.75 : 3, fill: INK_MUTED, stroke: "none" }}
          activeDot={{ r: 5, fill: INK, stroke: "#fff", strokeWidth: 2 }}
        />
        <Line
          dataKey="avg"
          type="monotone"
          stroke={INK}
          strokeWidth={2}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  )
}

const singleConfig = { count: { label: "Antall", color: INK } } satisfies ChartConfig

export function DistributionChart({
  data,
  mean,
}: {
  data: Array<{ score: number; count: number }>
  mean: number | null
}) {
  const total = data.reduce((s, d) => s + d.count, 0)
  return (
    <ChartContainer config={singleConfig} className="aspect-auto h-56 w-full">
      <BarChart data={data} margin={{ top: 16, right: 4, bottom: 0, left: -24 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="score" {...axis} tickMargin={6} interval={0} />
        <YAxis allowDecimals={false} {...axis} />
        {mean !== null ? (
          <ReferenceLine
            x={Math.round(mean)}
            stroke="var(--ink-faint)"
            strokeDasharray="3 3"
            label={{ value: `snitt ${fmt1(mean)}`, position: "top", fontSize: 11, fill: "var(--ink-soft)" }}
          />
        ) : null}
        <ChartTooltip
          cursor={{ fill: "rgb(0 7 36 / 0.05)" }}
          content={({ active, payload }) => {
            const p = active && payload.length ? payload[0].payload : null
            if (!p) return null
            return (
              <Tip
                title={`${p.score} av ${MAX_SCORE} riktige`}
                rows={[
                  ["Dager", String(p.count)],
                  ["Andel", total ? `${Math.round((p.count / total) * 100)} %` : "–"],
                ]}
              />
            )
          }}
        />
        <Bar dataKey="count" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  )
}

export function WeekdayChart({ data }: { data: Array<WeekdayRow> }) {
  const rows = data.map((d) => ({ ...d, name: WEEKDAYS_SHORT[d.index], value: d.mean ?? 0 }))
  const ranked = data.filter((d) => d.count > 0 && d.mean !== null)
  const best = ranked.length
    ? ranked.reduce((a, b) => ((b.mean ?? 0) > (a.mean ?? 0) ? b : a)).index
    : -1
  return (
    <ChartContainer config={singleConfig} className="aspect-auto h-56 w-full">
      <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="name" {...axis} tickMargin={6} />
        <YAxis domain={[0, MAX_SCORE]} ticks={Y_TICKS} {...axis} />
        <ChartTooltip
          cursor={{ fill: "rgb(0 7 36 / 0.05)" }}
          content={({ active, payload }) => {
            const p = active && payload.length ? payload[0].payload : null
            if (!p) return null
            return (
              <Tip
                title={capitalize(WEEKDAYS[p.index])}
                rows={[
                  ["Snitt", fmt1(p.mean)],
                  ["Runder", String(p.count)],
                  ["Full pott", String(p.perfect)],
                ]}
              />
            )
          }}
        />
        <Bar
          dataKey="value"
          radius={[4, 4, 0, 0]}
          maxBarSize={32}
          isAnimationActive={false}
          shape={(props: BarShapeProps) => (
            <Rectangle {...props} fill={props.index === best ? INK : INK_MUTED} />
          )}
        />
      </BarChart>
    </ChartContainer>
  )
}

export function PeriodChart({
  data,
  format,
}: {
  data: Array<PeriodRow>
  format: (row: PeriodRow) => string
}) {
  const rows = data.map((r) => ({ ...r, name: format(r) }))
  return (
    <ChartContainer config={singleConfig} className="aspect-auto h-60 w-full">
      <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="name" {...axis} tickMargin={6} minTickGap={12} />
        <YAxis domain={[0, MAX_SCORE]} ticks={Y_TICKS} {...axis} />
        <ChartTooltip
          cursor={{ fill: "rgb(0 7 36 / 0.05)" }}
          content={({ active, payload }) => {
            const p = active && payload.length ? payload[0].payload : null
            if (!p) return null
            return (
              <Tip
                title={p.label}
                rows={[
                  ["Snitt", fmt1(p.mean)],
                  ["Runder", plural(p.count, "runde", "runder")],
                  ["Beste / svakeste", `${p.best} / ${p.worst}`],
                ]}
              />
            )
          }}
        />
        <Bar dataKey="mean" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  )
}
