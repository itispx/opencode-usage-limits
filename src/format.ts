/**
 * Display formatting for the usage card. Pure functions only, so the
 * automated tests can import this module without a renderer.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * Percentage display: whole numbers. A tiny nonzero share never rounds down
 * to a misleading "0%" (0.4% -> "1%"), values are clamped to 0-100, and
 * non-finite input renders as "0%".
 */
export function percentLabel(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return "0%"
  const clamped = Math.min(100, percent)
  const rounded = Math.round(clamped)
  return `${rounded < 1 ? 1 : rounded}%`
}

/**
 * Compact remaining time: "4h 38m", "1d 0h", "38m", "<1m". The largest unit
 * is days, then hours; smaller units are floored so the countdown never
 * overstates the remaining time.
 */
export function countdown(remainingMs: number): string {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return "now"
  if (remainingMs < MINUTE) return "<1m"
  const days = Math.floor(remainingMs / DAY)
  const hours = Math.floor((remainingMs % DAY) / HOUR)
  const minutes = Math.floor((remainingMs % HOUR) / MINUTE)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

/** "Resets in 4h 38m" / "Resetting now" / "No reset scheduled". */
export function resetLabel(resetsAt: number, now: number): string {
  if (!Number.isFinite(resetsAt) || resetsAt <= 0) return "No reset scheduled"
  const remaining = resetsAt - now
  if (remaining <= 0) return "Resetting now"
  return `Resets in ${countdown(remaining)}`
}

/**
 * Bar fill as a percentage of the track width, clamped to 0-100. The value
 * stays fractional so a 0.4% share keeps its tiny sliver of track.
 */
export function barPercent(percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0
  return Math.min(100, percent)
}

/**
 * Cells filled in a fixed-width character meter (compact surfaces such as the
 * sidebar, where a background-filled box would cost a whole line). A nonzero
 * share always fills at least one cell so "in use" never looks empty.
 */
export function barCells(percent: number, width: number): number {
  if (!Number.isFinite(width) || width <= 0) return 0
  if (!Number.isFinite(percent) || percent <= 0) return 0
  const cells = Math.round((Math.min(100, percent) / 100) * width)
  return Math.min(width, Math.max(1, cells))
}

export function truncate(value: string, width: number): string {
  return value.length <= width ? value : value.slice(0, Math.max(0, width - 1)) + "\u2026"
}
