import wordmark from "@/assets/aftenposten-wordmark.svg?raw"
import { cn } from "@/lib/utils"

const markup = wordmark.replace('aria-hidden="true"', 'aria-hidden="true" focusable="false"')

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-block text-ink [&>svg]:h-full [&>svg]:w-auto", className)}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

/** "Section | tag" label, set the way the newspaper sets it above a headline. */
export function Kicker({
  section,
  tag,
  className,
}: {
  section: string
  tag?: string
  className?: string
}) {
  return (
    <p className={cn("text-xs leading-4 font-semibold text-ink", className)}>
      {section}
      {tag ? (
        <span className="ml-1.5 border-l border-line pl-2 font-normal text-ink-soft">{tag}</span>
      ) : null}
    </p>
  )
}
