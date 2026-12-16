import { useEffect, useRef } from "react"
import {
  MONTHS_SHORT,
  WEEKDAYS_SHORT,
  addDays,
  capitalize,
  formatLong,
  mondayOf,
  todayIso,
} from "@/lib/dates"
import { MAX_SCORE } from "@/lib/quiz"
import type { Entry } from "@/lib/stats"
import { cn } from "@/lib/utils"

/** One hue, light to dark: ink at rising opacity on white. */
const BINS = [
  { label: "0–6", max: 6, className: "bg-ink/15" },
  { label: "7–9", max: 9, className: "bg-ink/35" },
  { label: "10–11", max: 11, className: "bg-ink/55" },
  { label: "12–13", max: 13, className: "bg-ink/78" },
  { label: "14", max: 14, className: "bg-ink" },
] as const

function binFor(score: number) {
  return BINS.find((b) => score <= b.max)!
}

export function CalendarHeatmap({
  entries,
  year,
  onPick,
}: {
  entries: Array<Entry>
  year: string
  onPick: (date: string) => void
}) {
  const today = todayIso()
  const byDate = new Map(entries.map((e) => [e.date, e.score]))
  const first = mondayOf(`${year}-01-01`)
  const last = `${year}-12-31`
  const weeks: Array<Array<string>> = []
  for (let d = first; d <= last; d = addDays(d, 7))
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)))
  const scroller = useRef<HTMLDivElement>(null)

  // On a phone the year is wider than the screen; start at the most recent weeks.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [year])

  return (
    <div>
      <div ref={scroller} className="no-scrollbar -mx-1 overflow-x-auto p-1">
        <div className="inline-grid min-w-full grid-flow-col gap-[3px]" style={{ gridTemplateRows: "auto repeat(7, 1fr)" }}>
          <span />
          {WEEKDAYS_SHORT.map((w, i) => (
            <span key={w} className="pr-1.5 text-[0.625rem] leading-[13px] text-ink-faint">
              {i % 2 === 0 ? w : ""}
            </span>
          ))}
          {weeks.map((week) => {
            const monthStart = week.find((d) => d.slice(8, 10) === "01" && d.slice(0, 4) === year)
            return [
              <span key={`${week[0]}-m`} className="h-4 text-[0.625rem] leading-4 whitespace-nowrap text-ink-soft">
                {monthStart ? MONTHS_SHORT[+monthStart.slice(5, 7) - 1] : ""}
              </span>,
              ...week.map((d) => {
                const inYear = d.slice(0, 4) === year
                const future = d > today
                const score = byDate.get(d)
                const label = `${capitalize(formatLong(d, today))}: ${
                  score === undefined ? "ikke logget" : `${score} av ${MAX_SCORE}`
                }`
                if (!inYear) return <span key={d} className="size-[13px]" />
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={future}
                    onClick={() => onPick(d)}
                    title={label}
                    aria-label={label}
                    className={cn(
                      "size-[13px] rounded-[2px] outline-offset-1 hover:outline-2 hover:outline-ink focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none",
                      score === undefined
                        ? future
                          ? "bg-transparent"
                          : "bg-paper-soft ring-1 ring-line ring-inset"
                        : binFor(score).className,
                      d === today && "outline-2 outline-signal hover:outline-signal",
                    )}
                  />
                )
              }),
            ]
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] text-ink-soft">
        <span className="flex items-center gap-1">
          <span className="size-[11px] rounded-[2px] bg-paper-soft ring-1 ring-line ring-inset" /> Ikke logget
        </span>
        {BINS.map((b) => (
          <span key={b.label} className="flex items-center gap-1">
            <span className={cn("size-[11px] rounded-[2px]", b.className)} /> {b.label}
          </span>
        ))}
      </div>
    </div>
  )
}
