import { useCallback, useEffect, useLayoutEffect, useRef } from "react"
import { haptic } from "@/lib/haptics"
import { MAX_SCORE } from "@/lib/quiz"
import { cn } from "@/lib/utils"

const STEP = 56
const VALUES = Array.from({ length: MAX_SCORE + 1 }, (_, i) => i)

function clamp(n: number) {
  return Math.min(MAX_SCORE, Math.max(0, n))
}

/**
 * A horizontal scrub ruler, the pattern iOS uses for quick numeric entry (Health, Camera
 * zoom, Photos adjust): native momentum scrolling with snap points, a fixed centre
 * indicator and a tick per value. Horizontal motion never competes with the drawer's
 * vertical drag-to-dismiss.
 */
export function ScoreRuler({
  value,
  onChange,
  label,
}: {
  value: number
  onChange: (value: number) => void
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = useRef(value)
  const target = useRef<number | null>(null)
  const mounted = useRef(false)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  const scrollToValue = useCallback((v: number, smooth: boolean) => {
    const el = ref.current
    if (!el) return
    target.current = smooth ? v : null
    el.scrollTo({ left: v * STEP, behavior: smooth ? "smooth" : "instant" })
  }, [])

  // Follow outside changes (buttons, keys, another date); ignore the echo of our own scroll.
  useLayoutEffect(() => {
    if (shown.current === value && mounted.current) return
    shown.current = value
    scrollToValue(value, mounted.current)
  }, [value, scrollToValue])

  useEffect(() => {
    // The drawer animates in; place the ruler again once it has its final width.
    const id = requestAnimationFrame(() => {
      scrollToValue(shown.current, false)
      mounted.current = true
    })
    return () => cancelAnimationFrame(id)
  }, [scrollToValue])

  function onScroll() {
    const el = ref.current
    if (!el) return
    if (target.current !== null && Math.abs(el.scrollLeft - target.current * STEP) < 1)
      target.current = null
    const index = clamp(Math.round(el.scrollLeft / STEP))
    if (index === shown.current) return
    shown.current = index
    haptic()
    if (target.current !== null) {
      // A programmatic glide passes through values; only its destination counts.
      if (index === target.current) target.current = null
      return
    }
    onChange(index)
  }

  function step(delta: number) {
    const next = clamp(value + delta)
    if (next !== value) onChange(next)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const keys: Record<string, number> = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -3,
      PageUp: 3,
    }
    if (event.key in keys) {
      event.preventDefault()
      step(keys[event.key])
    } else if (event.key === "Home") {
      event.preventDefault()
      onChange(0)
    } else if (event.key === "End") {
      event.preventDefault()
      onChange(MAX_SCORE)
    }
  }

  /** The user took over from a programmatic glide: every value counts again. */
  function cancelGlide() {
    target.current = null
  }

  // Touch and trackpads scroll natively. A mouse has no horizontal drag, so add one.
  function onPointerDown(event: React.PointerEvent) {
    cancelGlide()
    if (event.pointerType !== "mouse" || !ref.current) return
    drag.current = { x: event.clientX, left: ref.current.scrollLeft, moved: false }
    ref.current.style.scrollSnapType = "none"
    ref.current.setPointerCapture(event.pointerId)
  }
  function onPointerMove(event: React.PointerEvent) {
    if (!drag.current || !ref.current) return
    const dx = event.clientX - drag.current.x
    if (Math.abs(dx) > 3) drag.current.moved = true
    ref.current.scrollLeft = drag.current.left - dx
  }
  function onPointerUp(event: React.PointerEvent) {
    if (!drag.current || !ref.current) return
    const el = ref.current
    const moved = drag.current.moved
    drag.current = null
    el.releasePointerCapture(event.pointerId)
    el.style.scrollSnapType = ""
    if (moved) {
      const index = clamp(Math.round(el.scrollLeft / STEP))
      suppressClick.current = true
      scrollToValue(index, true)
      cancelGlide()
      shown.current = index
      onChange(index)
    }
  }

  return (
    <div className="relative select-none">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={MAX_SCORE}
        aria-valuenow={value}
        aria-valuetext={`${value} av ${MAX_SCORE} riktige`}
        data-vaul-no-drag=""
        onScroll={onScroll}
        onWheel={cancelGlide}
        onTouchStart={cancelGlide}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="no-scrollbar flex h-24 snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[4px] outline-offset-4 [mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)] [touch-action:pan-x]"
        style={{ paddingInline: `calc(50% - ${STEP / 2}px)` }}
      >
        {VALUES.map((v) => {
          const active = v === value
          return (
            <button
              key={v}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                if (suppressClick.current) {
                  suppressClick.current = false
                  return
                }
                if (v !== value) onChange(v)
              }}
              className="flex shrink-0 snap-center flex-col items-center justify-end gap-2 pb-2"
              style={{ width: STEP }}
            >
              <span className="flex h-9 items-end gap-[9px]" aria-hidden="true">
                <span className="h-3 w-px bg-ink/25" />
                <span
                  className={cn(
                    "w-[2px] rounded-full transition-[height,background-color] duration-150",
                    active ? "h-9 bg-ink" : v % 7 === 0 ? "h-7 bg-ink/50" : "h-5 bg-ink/40",
                  )}
                />
                <span className="h-3 w-px bg-ink/25" />
              </span>
              <span
                className={cn(
                  "tabular text-[0.9375rem] leading-5 transition-colors duration-150",
                  active ? "font-semibold text-ink" : "text-ink-faint",
                )}
              >
                {v}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
