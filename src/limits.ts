/**
 * Usage-limit data: the shape of OpenCode's usage meters, normalization of
 * the (experimental) server response, and the call that feeds the card.
 *
 * The server endpoint is `/api/experimental/usage/limits`; the generated
 * client exposes it as `client.usage.limits()`. The payload is treated as
 * untrusted input: every field is validated before it reaches the UI.
 */
import type { Plugin } from "@opencode/plugin/tui"
import { truncate } from "./format.ts"

/** One allowance meter, as reported by the server. */
export interface Meter {
  /** Share of the allowance already used, 0-100. */
  percent: number
  /** The allowance is exhausted. */
  limited: boolean
  /** When the window resets, in Unix epoch milliseconds. */
  resetsAt: number
}

export type WindowID = "rolling" | "weekly" | "monthly"

export interface WindowSpec {
  id: WindowID
  /** User-facing name, matching OpenCode's own usage page. */
  label: string
  /** Narrow label for the sidebar, where columns are scarce. */
  short: string
}

/** Order and labels of the three OpenCode Go allowance windows. */
export const WINDOWS: readonly WindowSpec[] = [
  { id: "rolling", label: "5-hour window", short: "5h" },
  { id: "weekly", label: "Weekly", short: "Week" },
  { id: "monthly", label: "Monthly", short: "Month" },
]

export interface UsageWindow extends WindowSpec {
  meter: Meter
}

export type LimitsState =
  | { kind: "ok"; windows: UsageWindow[]; usageURL?: string; fetchedAt: number }
  /** The location is not signed in to OpenCode Console. */
  | { kind: "signed-out" }
  | { kind: "unavailable"; message: string }

/** Validates one meter; undefined when the payload is unusable. */
export function meterFrom(raw: unknown): Meter | undefined {
  if (!raw || typeof raw !== "object") return undefined
  const meter = raw as { percent?: unknown; limited?: unknown; resetsAt?: unknown }
  if (typeof meter.resetsAt !== "number" || !Number.isFinite(meter.resetsAt)) return undefined
  const percent = typeof meter.percent === "number" && Number.isFinite(meter.percent) ? meter.percent : 0
  return {
    percent: Math.min(100, Math.max(0, percent)),
    limited: meter.limited === true,
    resetsAt: meter.resetsAt,
  }
}

/**
 * Normalizes the `data` field of the limits response. A null payload means
 * the workspace is not signed in; a payload without Go meters means the
 * allowance does not exist for this workspace.
 */
export function limitsFrom(data: unknown): LimitsState {
  if (data === null || data === undefined) return { kind: "signed-out" }
  if (typeof data !== "object") return { kind: "unavailable", message: "Unexpected usage response" }

  const info = data as {
    workspace?: { usageURL?: unknown }
    go?: Record<string, unknown> | null
  }
  const go = info.go
  const windows: UsageWindow[] = []
  if (go && typeof go === "object") {
    for (const spec of WINDOWS) {
      const meter = meterFrom(go[spec.id])
      if (meter) windows.push({ ...spec, meter })
    }
  }
  if (windows.length === 0) {
    return { kind: "unavailable", message: "This workspace has no OpenCode Go allowance" }
  }
  const usageURL = typeof info.workspace?.usageURL === "string" ? info.workspace.usageURL : undefined
  return { kind: "ok", windows, usageURL, fetchedAt: Date.now() }
}

type LimitsCall = (input?: { location?: { directory?: string } }) => Promise<{ data?: unknown } | undefined>

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return truncate(error.message, 160)
  if (typeof error === "string" && error.length > 0) return truncate(error, 160)
  return "Could not load usage limits"
}

/**
 * Reads the current limits from the connected server. Never throws: every
 * failure becomes a state the card can render.
 */
export async function loadLimits(context: Plugin.Context): Promise<LimitsState> {
  const usage = (context.client as unknown as { usage?: { limits?: LimitsCall } }).usage
  const call = usage?.limits
  if (!usage || typeof call !== "function") {
    return {
      kind: "unavailable",
      message: "This OpenCode version does not report usage limits (needs v2.4 or newer)",
    }
  }
  try {
    const directory = context.location?.directory
    const response = await call.call(usage, directory ? { location: { directory } } : undefined)
    return limitsFrom(response?.data)
  } catch (error) {
    return { kind: "unavailable", message: describeError(error) }
  }
}
