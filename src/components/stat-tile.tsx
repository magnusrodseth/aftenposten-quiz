import { cn } from "@/lib/utils"

/** A number is the chart: label, value, one line of context. */
export function StatTile({
  label,
  value,
  hint,
  className,
}: {
  label: string
  value: string
  hint?: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col bg-white p-4", className)}>
      <span className="text-xs leading-4 font-semibold text-ink">{label}</span>
      <span className="tabular mt-2 font-display text-[1.75rem] leading-8">{value}</span>
      {hint ? <span className="mt-1 text-xs leading-4 text-ink-soft">{hint}</span> : null}
    </div>
  )
}
