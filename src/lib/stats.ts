import { MAX_SCORE } from "./quiz"
import {
  addDays,
  daysBetween,
  isoWeek,
  mondayOf,
  todayIso,
  weekdayIndex,
} from "./dates"

export type Entry = { date: string; score: number }

export type Summary = {
  count: number
  mean: number | null
  median: number | null
  mode: number | null
  stdev: number | null
  best: Entry | null
  worst: Entry | null
  perfect: number
  accuracy: number | null
  totalCorrect: number
}

export type Streak = { length: number; start: string | null; end: string | null }

export type PeriodRow = {
  key: string
  label: string
  start: string
  count: number
  mean: number
  best: number
  worst: number
  perfect: number
}

export type WeekdayRow = {
  index: number
  count: number
  mean: number | null
  perfect: number
}

export function sortEntries(entries: Array<Entry>) {
  return [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

function mean(values: Array<number>) {
  if (!values.length) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

function median(values: Array<number>) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function summarize(entries: Array<Entry>): Summary {
  const scores = entries.map((e) => e.score)
  const avg = mean(scores)
  const counts = histogram(entries)
  const top = Math.max(0, ...counts.map((c) => c.count))
  // Ties go to the higher score.
  const mode = scores.length
    ? [...counts].reverse().find((c) => c.count === top)!.score
    : null
  const stdev =
    scores.length > 1 && avg !== null
      ? Math.sqrt(scores.reduce((s, v) => s + (v - avg) ** 2, 0) / (scores.length - 1))
      : null
  let best: Entry | null = null
  let worst: Entry | null = null
  for (const e of entries) {
    // Earliest date wins ties, so "best" is when the record was first set.
    if (!best || e.score > best.score) best = e
    if (!worst || e.score < worst.score) worst = e
  }
  const totalCorrect = scores.reduce((s, v) => s + v, 0)
  return {
    count: scores.length,
    mean: avg,
    median: median(scores),
    mode,
    stdev,
    best,
    worst,
    perfect: scores.filter((s) => s === MAX_SCORE).length,
    accuracy: scores.length ? totalCorrect / (scores.length * MAX_SCORE) : null,
    totalCorrect,
  }
}

export function histogram(entries: Array<Entry>) {
  const rows = Array.from({ length: MAX_SCORE + 1 }, (_, score) => ({ score, count: 0 }))
  for (const e of entries) rows[e.score].count++
  return rows
}

/** Runs of consecutive calendar days that satisfy `keep`. Entries must be sorted. */
function runs(entries: Array<Entry>, keep: (e: Entry) => boolean) {
  const result: Array<Streak> = []
  let current: Streak | null = null
  let previous: string | null = null
  for (const e of entries) {
    const consecutive = previous !== null && daysBetween(previous, e.date) === 1
    if (keep(e)) {
      if (current && consecutive) {
        current.length++
        current.end = e.date
      } else {
        current = { length: 1, start: e.date, end: e.date }
        result.push(current)
      }
    } else {
      current = null
    }
    previous = e.date
  }
  return result
}

function longest(list: Array<Streak>): Streak {
  return list.reduce<Streak>(
    (best, s) => (s.length >= best.length ? s : best),
    { length: 0, start: null, end: null },
  )
}

/** Logged days in a row. Today not yet logged does not break the streak. */
export function streaks(entries: Array<Entry>, today = todayIso()) {
  const all = runs(entries, () => true)
  const last = all.at(-1)
  const alive = last?.end && daysBetween(last.end, today) <= 1
  return {
    current: alive ? last : { length: 0, start: null, end: null },
    longest: longest(all),
    longestTenPlus: longest(runs(entries, (e) => e.score >= 10)),
    longestPerfect: longest(runs(entries, (e) => e.score === MAX_SCORE)),
  }
}

export function weekdays(entries: Array<Entry>): Array<WeekdayRow> {
  const groups = Array.from({ length: 7 }, () => [] as Array<number>)
  for (const e of entries) groups[weekdayIndex(e.date)].push(e.score)
  return groups.map((scores, index) => ({
    index,
    count: scores.length,
    mean: mean(scores),
    perfect: scores.filter((s) => s === MAX_SCORE).length,
  }))
}

export type Grain = "week" | "month" | "year"

export function periods(entries: Array<Entry>, grain: Grain): Array<PeriodRow> {
  const map = new Map<string, { start: string; label: string; scores: Array<number> }>()
  for (const e of entries) {
    let key: string
    let start: string
    let label: string
    if (grain === "week") {
      const { year, week } = isoWeek(e.date)
      key = `${year}-W${String(week).padStart(2, "0")}`
      start = mondayOf(e.date)
      label = `Uke ${week}, ${year}`
    } else if (grain === "month") {
      key = e.date.slice(0, 7)
      start = `${key}-01`
      label = key
    } else {
      key = e.date.slice(0, 4)
      start = `${key}-01-01`
      label = key
    }
    const group = map.get(key) ?? { start, label, scores: [] }
    group.scores.push(e.score)
    map.set(key, group)
  }
  return [...map.entries()]
    .map(([key, g]) => ({
      key,
      label: g.label,
      start: g.start,
      count: g.scores.length,
      mean: mean(g.scores)!,
      best: Math.max(...g.scores),
      worst: Math.min(...g.scores),
      perfect: g.scores.filter((s) => s === MAX_SCORE).length,
    }))
    .sort((a, b) => (a.key < b.key ? -1 : 1))
}

/**
 * Trailing mean over the last `window` calendar days, including the day itself,
 * evaluated on each logged day. Missing days are skipped, not counted as zero.
 */
export function rolling(entries: Array<Entry>, window: number) {
  const out: Array<{ date: string; score: number; avg: number }> = []
  let from = 0
  let sum = 0
  for (let i = 0; i < entries.length; i++) {
    sum += entries[i].score
    while (daysBetween(entries[from].date, entries[i].date) >= window) {
      sum -= entries[from].score
      from++
    }
    out.push({ date: entries[i].date, score: entries[i].score, avg: sum / (i - from + 1) })
  }
  return out
}

export function between(entries: Array<Entry>, from: string, to: string) {
  return entries.filter((e) => e.date >= from && e.date <= to)
}

/** Mean of the last `days` days compared with the `days` before them. */
export function compareWindows(entries: Array<Entry>, days: number, today = todayIso()) {
  const recent = between(entries, addDays(today, -(days - 1)), today)
  const before = between(entries, addDays(today, -(2 * days - 1)), addDays(today, -days))
  const a = mean(recent.map((e) => e.score))
  const b = mean(before.map((e) => e.score))
  return { recent: a, before: b, delta: a !== null && b !== null ? a - b : null, count: recent.length }
}

/** Least-squares slope, in points per 30 days. */
export function trendPer30(entries: Array<Entry>) {
  if (entries.length < 3) return null
  const xs = entries.map((e) => daysBetween(entries[0].date, e.date))
  const ys = entries.map((e) => e.score)
  const mx = mean(xs)!
  const my = mean(ys)!
  let num = 0
  let den = 0
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    den += (xs[i] - mx) ** 2
  }
  return den === 0 ? null : (num / den) * 30
}

/** Share of calendar days from the first entry to today that have a score. */
export function coverage(entries: Array<Entry>, today = todayIso()) {
  if (!entries.length) return null
  const span = daysBetween(entries[0].date, today) + 1
  return Math.min(1, entries.length / Math.max(1, span))
}

/** Each time the best score so far was beaten. */
export function records(entries: Array<Entry>) {
  const out: Array<Entry> = []
  let best = -1
  for (const e of entries) {
    if (e.score > best) {
      out.push(e)
      best = e.score
    }
  }
  return out
}

export function bestPeriod(rows: Array<PeriodRow>, minCount: number) {
  return rows
    .filter((r) => r.count >= minCount)
    .reduce<PeriodRow | null>((best, r) => (!best || r.mean > best.mean ? r : best), null)
}
