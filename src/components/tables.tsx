import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { useMemo, useState } from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { MONTHS, WEEKDAYS, capitalize, formatShort, weekdayIndex } from "@/lib/dates"
import { fmt1, plural } from "@/lib/format"
import { MAX_SCORE } from "@/lib/quiz"
import type { Entry, PeriodRow } from "@/lib/stats"
import { cn } from "@/lib/utils"

type Dir = "asc" | "desc"

function SortHeader<TKey extends string>({
  label,
  column,
  sort,
  onSort,
  className,
}: {
  label: string
  column: TKey
  sort: { key: TKey; dir: Dir }
  onSort: (key: TKey) => void
  className?: string
}) {
  const active = sort.key === column
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown
  return (
    <TableHead
      className={cn("h-11 px-2 first:pl-0 last:pr-0", className)}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex min-h-11 items-center gap-1 text-xs font-semibold",
          active ? "text-ink" : "text-ink-soft hover:text-ink",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden="true" />
      </button>
    </TableHead>
  )
}

function useSort<TKey extends string>(initial: { key: TKey; dir: Dir }) {
  const [sort, setSort] = useState(initial)
  const onSort = (key: TKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === initial.key ? initial.dir : "desc" },
    )
  return [sort, onSort] as const
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string }>
}) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-ink">
      {label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-11 w-full rounded-full border-line bg-white px-4 text-sm font-normal">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="start" className="max-h-72 rounded-[4px] ring-line">
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} className="min-h-10 rounded-[2px] pr-8 pl-3 text-sm">
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}

const SCORE_FILTERS = [
  { value: "all", label: "Alle poeng", test: () => true },
  { value: "14", label: "Full pott (14)", test: (s: number) => s === MAX_SCORE },
  { value: "12", label: "12 eller mer", test: (s: number) => s >= 12 },
  { value: "10", label: "10 eller mer", test: (s: number) => s >= 10 },
  { value: "low", label: "Under 10", test: (s: number) => s < 10 },
] as const

type EntryKey = "date" | "weekday" | "score"

export function EntriesTable({
  entries,
  onPick,
}: {
  entries: Array<Entry>
  onPick: (date: string) => void
}) {
  const years = useMemo(
    () => [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort().reverse(),
    [entries],
  )
  const [year, setYear] = useState("all")
  const [month, setMonth] = useState("all")
  const [weekday, setWeekday] = useState("all")
  const [score, setScore] = useState("all")
  const [limit, setLimit] = useState(30)
  const [sort, onSort] = useSort<EntryKey>({ key: "date", dir: "desc" })

  const rows = useMemo(() => {
    const test = SCORE_FILTERS.find((f) => f.value === score)!.test
    const filtered = entries.filter(
      (e) =>
        (year === "all" || e.date.startsWith(year)) &&
        (month === "all" || +e.date.slice(5, 7) === +month) &&
        (weekday === "all" || weekdayIndex(e.date) === +weekday) &&
        test(e.score),
    )
    const sign = sort.dir === "asc" ? 1 : -1
    return filtered.sort((a, b) => {
      const primary =
        sort.key === "score"
          ? a.score - b.score
          : sort.key === "weekday"
            ? weekdayIndex(a.date) - weekdayIndex(b.date)
            : 0
      return sign * (primary || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    })
  }, [entries, year, month, weekday, score, sort])

  const mean = rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : null
  const filtered = year !== "all" || month !== "all" || weekday !== "all" || score !== "all"

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <FilterSelect
          label="År"
          value={year}
          onChange={setYear}
          options={[{ value: "all", label: "Alle år" }, ...years.map((y) => ({ value: y, label: y }))]}
        />
        <FilterSelect
          label="Måned"
          value={month}
          onChange={setMonth}
          options={[
            { value: "all", label: "Alle måneder" },
            ...MONTHS.map((m, i) => ({ value: String(i + 1), label: capitalize(m) })),
          ]}
        />
        <FilterSelect
          label="Ukedag"
          value={weekday}
          onChange={setWeekday}
          options={[
            { value: "all", label: "Alle dager" },
            ...WEEKDAYS.map((w, i) => ({ value: String(i), label: capitalize(w) })),
          ]}
        />
        <FilterSelect
          label="Poeng"
          value={score}
          onChange={setScore}
          options={SCORE_FILTERS.map(({ value, label }) => ({ value, label }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="text-ink-soft" aria-live="polite">
          <span className="font-semibold text-ink">{plural(rows.length, "runde", "runder")}</span>
          {mean !== null ? ` · snitt ${fmt1(mean)}` : ""}
        </p>
        {filtered ? (
          <button
            type="button"
            className="min-h-11 text-sm underline underline-offset-4"
            onClick={() => {
              setYear("all")
              setMonth("all")
              setWeekday("all")
              setScore("all")
            }}
          >
            Nullstill filtre
          </button>
        ) : null}
      </div>

      <Table className="mt-1">
        <TableHeader>
          <TableRow className="border-line hover:bg-transparent">
            <SortHeader label="Dato" column="date" sort={sort} onSort={onSort} />
            <SortHeader label="Ukedag" column="weekday" sort={sort} onSort={onSort} />
            <SortHeader label="Poeng" column="score" sort={sort} onSort={onSort} className="text-right [&>button]:ml-auto" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(0, limit).map((e) => (
            <TableRow
              key={e.date}
              className="cursor-pointer border-line hover:bg-paper-soft"
              onClick={() => onPick(e.date)}
            >
              <TableCell className="tabular py-0 pl-0">
                <button
                  type="button"
                  className="min-h-11 text-left font-medium underline-offset-4 hover:underline"
                  aria-label={`Endre ${formatShort(e.date)}`}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onPick(e.date)
                  }}
                >
                  {formatShort(e.date)}
                </button>
              </TableCell>
              <TableCell className="px-2 text-ink-soft">{capitalize(WEEKDAYS[weekdayIndex(e.date)])}</TableCell>
              <TableCell className="tabular pr-0 text-right">
                <span className="font-semibold">{e.score}</span>
                <span className="text-ink-faint"> / {MAX_SCORE}</span>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={3} className="py-8 text-center font-serif text-base text-ink-soft">
                Ingen runder passer filtrene.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      {rows.length > limit ? (
        <button
          type="button"
          onClick={() => setLimit((l) => l + 60)}
          className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-full border border-line text-sm font-medium transition-colors hover:bg-paper-soft sm:w-auto sm:px-8"
        >
          Vis flere ({rows.length - limit} til)
        </button>
      ) : null}
    </div>
  )
}

type PeriodKey = "start" | "count" | "mean" | "best" | "worst" | "perfect"

export function PeriodTable({
  rows,
  format,
}: {
  rows: Array<PeriodRow>
  format: (row: PeriodRow) => string
}) {
  const [sort, onSort] = useSort<PeriodKey>({ key: "start", dir: "desc" })
  const sorted = useMemo(() => {
    const sign = sort.dir === "asc" ? 1 : -1
    return [...rows].sort((a, b) => {
      const av = a[sort.key]
      const bv = b[sort.key]
      const primary = typeof av === "number" && typeof bv === "number" ? av - bv : 0
      return sign * (primary || (a.start < b.start ? -1 : 1))
    })
  }, [rows, sort])
  const columns: Array<[PeriodKey, string]> = [
    ["count", "Antall"],
    ["mean", "Snitt"],
    ["best", "Best"],
    ["worst", "Min"],
    ["perfect", "14"],
  ]
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Table className="min-w-[22rem]">
        <TableHeader>
          <TableRow className="border-line hover:bg-transparent">
            <SortHeader label="Periode" column="start" sort={sort} onSort={onSort} />
            {columns.map(([key, label]) => (
              <SortHeader key={key} label={label} column={key} sort={sort} onSort={onSort} className="text-right [&>button]:ml-auto" />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((r) => (
            <TableRow key={r.key} className="border-line hover:bg-paper-soft">
              <TableCell className="h-11 pl-0 font-medium">{format(r)}</TableCell>
              <TableCell className="tabular px-2 text-right">{r.count}</TableCell>
              <TableCell className="tabular px-2 text-right font-semibold">{fmt1(r.mean)}</TableCell>
              <TableCell className="tabular px-2 text-right">{r.best}</TableCell>
              <TableCell className="tabular px-2 text-right">{r.worst}</TableCell>
              <TableCell className="tabular pr-0 text-right">{r.perfect}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
