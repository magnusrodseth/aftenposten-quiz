const one = new Intl.NumberFormat("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 })

export function fmt1(value: number | null | undefined) {
  return value === null || value === undefined || Number.isNaN(value) ? "–" : one.format(value)
}

export function fmt0(value: number | null | undefined) {
  return value === null || value === undefined || Number.isNaN(value) ? "–" : whole.format(value)
}

export function fmtPct(value: number | null | undefined) {
  return value === null || value === undefined || Number.isNaN(value)
    ? "–"
    : `${whole.format(value * 100)} %`
}

export function signed(value: number | null) {
  if (value === null || Number.isNaN(value)) return "–"
  const text = one.format(Math.abs(value))
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text
}

export function plural(n: number, singular: string, pluralForm: string) {
  return `${fmt0(n)} ${n === 1 ? singular : pluralForm}`
}
