import { useRouter } from "@tanstack/react-router"
import { Minus, Plus } from "lucide-react"
import { createContext, useCallback, useContext, useMemo, useState } from "react"
import { toast } from "sonner"
import { Kicker } from "@/components/brand"
import { ScoreRuler } from "@/components/score-ruler"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { capitalize, daysBetween, formatLong, todayIso } from "@/lib/dates"
import { haptic } from "@/lib/haptics"
import { MAX_SCORE } from "@/lib/quiz"
import type { Entry } from "@/lib/stats"
import { deleteScore, restoreScore, saveScore } from "@/server/scores"

type OpenOptions = { date?: string }
type DrawerApi = { open: (options?: OpenOptions) => void }

const DrawerContext = createContext<DrawerApi | null>(null)

export function useScoreDrawer() {
  const api = useContext(DrawerContext)
  if (!api) throw new Error("useScoreDrawer needs ScoreDrawerProvider")
  return api
}

export function ScoreDrawerProvider({
  entries,
  children,
}: {
  entries: Array<Entry>
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(todayIso())
  const byDate = useMemo(() => new Map(entries.map((e) => [e.date, e.score])), [entries])
  const fallback = entries.at(-1)?.score ?? 10
  const [score, setScore] = useState(fallback)

  const openDrawer = useCallback(
    (options?: OpenOptions) => {
      const d = options?.date ?? todayIso()
      setDate(d)
      setScore(byDate.get(d) ?? fallback)
      setOpen(true)
    },
    [byDate, fallback],
  )

  const api = useMemo(() => ({ open: openDrawer }), [openDrawer])

  return (
    <DrawerContext.Provider value={api}>
      {children}
      <Drawer open={open} onOpenChange={setOpen} repositionInputs={false}>
        <DrawerContent className="pb-[max(env(safe-area-inset-bottom),1rem)]">
          {open ? (
            <ScoreForm
              date={date}
              score={score}
              existing={byDate.get(date) ?? null}
              onDate={(d) => {
                setDate(d)
                setScore(byDate.get(d) ?? score)
              }}
              onScore={setScore}
              onDone={() => setOpen(false)}
            />
          ) : null}
        </DrawerContent>
      </Drawer>
    </DrawerContext.Provider>
  )
}

function ScoreForm({
  date,
  score,
  existing,
  onDate,
  onScore,
  onDone,
}: {
  date: string
  score: number
  existing: number | null
  onDate: (date: string) => void
  onScore: (score: number) => void
  onDone: () => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<"save" | "delete" | null>(null)
  const today = todayIso()

  async function save() {
    setBusy("save")
    try {
      await saveScore({ data: { date, score } })
      await router.invalidate()
      onDone()
      toast.success(`${score} av ${MAX_SCORE} lagret for ${date === todayIso() ? "i dag" : formatLong(date)}`)
    } catch {
      toast.error("Kunne ikke lagre. Prøv igjen.")
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    if (existing === null) return
    const removed = existing
    setBusy("delete")
    try {
      await deleteScore({ data: { date } })
      await router.invalidate()
      onDone()
      toast(`Slettet ${formatLong(date)}`, {
        action: {
          label: "Angre",
          onClick: async () => {
            try {
              const { restored } = await restoreScore({
                data: { date, score: removed },
              })
              if (!restored) toast("Dagen er allerede logget på nytt.")
              await router.invalidate()
            } catch {
              toast.error("Kunne ikke angre. Logg dagen på nytt.")
            }
          },
        },
      })
    } catch {
      toast.error("Kunne ikke slette. Prøv igjen.")
    } finally {
      setBusy(null)
    }
  }

  function nudge(delta: number) {
    const next = Math.min(MAX_SCORE, Math.max(0, score + delta))
    if (next !== score) {
      haptic()
      onScore(next)
    }
  }

  const heading = date === today ? "Dagens quiz" : capitalize(formatLong(date, today))

  return (
    <div className="mx-auto w-full max-w-md px-5">
      <DrawerHeader className="px-0 pt-5 pb-2 text-left md:text-left">
        <Kicker
          section={existing === null ? "Ny runde" : "Endre runde"}
          tag={date === today ? capitalize(formatLong(date, today)) : agoText(date, today)}
        />
        <DrawerTitle className="mt-2 font-display text-[1.75rem] leading-8 font-medium">
          {heading}
        </DrawerTitle>
        <DrawerDescription className="sr-only">
          Dra i linjalen eller trykk på et tall for å velge hvor mange av {MAX_SCORE} du fikk riktig.
        </DrawerDescription>
      </DrawerHeader>

      <div className="flex items-center justify-between gap-3 border-y border-line py-2">
        <label className="relative flex min-h-11 items-center gap-2 text-sm">
          <span className="text-ink-soft">Dato</span>
          <input
            type="date"
            value={date}
            max={today}
            min="2000-01-01"
            onChange={(e) => {
              if (e.target.value && e.target.value <= today) onDate(e.target.value)
            }}
            className="tabular min-h-11 rounded-[4px] bg-transparent px-1 font-semibold text-ink underline decoration-line underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ink"
            aria-label="Velg dato"
          />
        </label>
        {existing !== null ? (
          <span className="text-xs text-ink-soft">Lagret: {existing} av {MAX_SCORE}</span>
        ) : null}
      </div>

      <div className="flex items-center justify-between pt-5">
        <RoundButton label="Ett poeng mindre" onClick={() => nudge(-1)} disabled={score === 0}>
          <Minus className="size-5" />
        </RoundButton>
        <p className="flex items-baseline gap-2" aria-live="polite">
          <span className="tabular font-display text-[5.5rem] leading-none tracking-[-0.03em]">
            {score}
          </span>
          <span className="font-serif text-2xl text-ink-faint">av {MAX_SCORE}</span>
        </p>
        <RoundButton label="Ett poeng mer" onClick={() => nudge(1)} disabled={score === MAX_SCORE}>
          <Plus className="size-5" />
        </RoundButton>
      </div>

      <div className="mt-3">
        <ScoreRuler value={score} onChange={onScore} label="Antall riktige" />
      </div>

      <div className="mt-5 grid gap-2">
        <Button
          size="lg"
          onClick={save}
          disabled={busy !== null || existing === score}
          className="h-14 rounded-full text-base font-semibold"
        >
          {busy === "save"
            ? "Lagrer …"
            : existing === score
              ? "Ingen endringer"
              : existing === null
                ? "Lagre"
                : `Endre til ${score}`}
        </Button>
        {existing !== null ? (
          <Button
            variant="ghost"
            size="lg"
            onClick={remove}
            disabled={busy !== null}
            className="h-12 rounded-full text-[0.9375rem] font-medium text-signal hover:bg-signal/5 hover:text-signal"
          >
            {busy === "delete" ? "Sletter …" : "Slett denne dagen"}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function RoundButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-12 place-items-center rounded-full border border-line text-ink transition-colors hover:bg-paper-soft active:bg-muted disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function agoText(date: string, today: string) {
  const days = daysBetween(date, today)
  return days === 1 ? "I går" : `${days} dager siden`
}
