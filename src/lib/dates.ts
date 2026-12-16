const OSLO = "Europe/Oslo"
const DAY = 86_400_000

/** Today's date in Oslo as YYYY-MM-DD. */
export function todayIso(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: OSLO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

/** Dates are calendar days; UTC midnight keeps arithmetic free of DST jumps. */
export function toUtc(iso: string) {
  return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))
}

export function fromUtc(ms: number) {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number) {
  return fromUtc(toUtc(iso) + days * DAY)
}

export function daysBetween(a: string, b: string) {
  return Math.round((toUtc(b) - toUtc(a)) / DAY)
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(iso: string) {
  return (new Date(toUtc(iso)).getUTCDay() + 6) % 7
}

export const WEEKDAYS = [
  "mandag",
  "tirsdag",
  "onsdag",
  "torsdag",
  "fredag",
  "lørdag",
  "søndag",
] as const
export const WEEKDAYS_SHORT = ["man", "tir", "ons", "tor", "fre", "lør", "søn"] as const
export const MONTHS = [
  "januar",
  "februar",
  "mars",
  "april",
  "mai",
  "juni",
  "juli",
  "august",
  "september",
  "oktober",
  "november",
  "desember",
] as const
export const MONTHS_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "mai",
  "jun",
  "jul",
  "aug",
  "sep",
  "okt",
  "nov",
  "des",
] as const

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "onsdag 16. desember" (year added when it differs from the current one). */
export function formatLong(iso: string, today = todayIso()) {
  const day = +iso.slice(8, 10)
  const month = MONTHS[+iso.slice(5, 7) - 1]
  const year = iso.slice(0, 4) === today.slice(0, 4) ? "" : ` ${iso.slice(0, 4)}`
  return `${WEEKDAYS[weekdayIndex(iso)]} ${day}. ${month}${year}`
}

/** "16.12.2026" */
export function formatShort(iso: string) {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`
}

/** "16. des" */
export function formatDayMonth(iso: string) {
  return `${+iso.slice(8, 10)}. ${MONTHS_SHORT[+iso.slice(5, 7) - 1]}`
}

export function relativeDay(iso: string, today = todayIso()) {
  const diff = daysBetween(iso, today)
  if (diff === 0) return "I dag"
  if (diff === 1) return "I går"
  return capitalize(WEEKDAYS[weekdayIndex(iso)])
}

/** ISO 8601 week, e.g. { year: 2026, week: 51 }. */
export function isoWeek(iso: string) {
  const date = new Date(toUtc(iso))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((date.getTime() - yearStart) / DAY + 1) / 7)
  return { year: date.getUTCFullYear(), week }
}

export function mondayOf(iso: string) {
  return addDays(iso, -weekdayIndex(iso))
}
