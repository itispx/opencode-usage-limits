/**
 * Usage Limits sidebar panel: the three OpenCode Go meters as one line each,
 * for the session sidebar. Same data path and refresh policy as the /usage
 * dialog (server poll, request events, ticking countdowns), so the two
 * surfaces never disagree.
 */
import { For, Show, createSignal, onCleanup, onMount } from "solid-js"
import { TextAttributes } from "@opentui/core"
import type { Plugin } from "@opencode/plugin/tui"
import { barCells, countdown, percentLabel, truncate } from "../format.ts"
import { loadLimits, type LimitsState, type UsageWindow } from "../limits.ts"

/**
 * The host renders `sidebar.content` in a fixed 42-column box; 37 columns are
 * usable. Mirrors the layout agent-analytics relies on.
 */
const CONTENT_WIDTH = 37
const LABEL_WIDTH = 5
const BAR_WIDTH = 16
const PERCENT_WIDTH = 4
const RESET_WIDTH = 7
const FILLED = "\u2588"
const EMPTY = "\u2591"
const CLOCK_MS = 30_000
const POLL_MS = 60_000

export interface UsageSidebarProps {
  context: Plugin.Context
  /** Opens the full /usage dialog, for the "View details" footer. */
  open: () => void
}

export function UsageSidebar(props: UsageSidebarProps) {
  const context = props.context
  const theme = context.theme
  const [state, setState] = createSignal<LimitsState | undefined>(undefined)
  const [now, setNow] = createSignal(Date.now())

  let closed = false
  let inFlight = false

  async function refresh(): Promise<void> {
    if (closed || inFlight) return
    inFlight = true
    setNow(Date.now())
    const next = await loadLimits(context)
    inFlight = false
    if (closed) return
    setState(next)
  }

  onMount(() => void refresh())

  const clock = setInterval(() => {
    if (!closed) setNow(Date.now())
  }, CLOCK_MS)
  const poll = setInterval(() => void refresh(), POLL_MS)
  // Allowance consumption changes with every completed request.
  const stopUsageEvents = context.data.on("session.usage.updated", () => void refresh())

  onCleanup(() => {
    closed = true
    clearInterval(clock)
    clearInterval(poll)
    stopUsageEvents()
  })

  const ok = () => (state()?.kind === "ok" ? state() : undefined)
  const windows = (): readonly UsageWindow[] => {
    const current = state()
    return current?.kind === "ok" ? current.windows : []
  }
  const placeholder = (): string => {
    const current = state()
    if (!current) return "Loading usage limits…"
    if (current.kind === "signed-out") return "Not signed in to OpenCode Console"
    if (current.kind === "unavailable") return current.message
    return ""
  }

  return (
    <box flexDirection="column">
      <text fg={theme.text.base} attributes={TextAttributes.BOLD}>
        Usage limits
      </text>
      <Show
        when={ok()}
        fallback={
          <text fg={theme.text.muted} wrapMode="none">
            {truncate(placeholder(), CONTENT_WIDTH)}
          </text>
        }
      >
        <For each={windows()}>
          {(window) => <MeterLine theme={theme} window={window} now={now()} />}
        </For>
      </Show>
      <text fg={theme.text.muted} wrapMode="none" onMouseUp={() => props.open()}>
        /usage · View details
      </text>
    </box>
  )
}

function MeterLine(props: { theme: Plugin.Context["theme"]; window: UsageWindow; now: number }) {
  const theme = props.theme
  const meter = () => props.window.meter
  const tone = () => (meter().limited ? theme.text.feedback.error.base : theme.text.feedback.success.base)
  const filled = () => barCells(meter().percent, BAR_WIDTH)
  const reset = () => {
    const remaining = meter().resetsAt - props.now
    return remaining > 0 ? countdown(remaining) : "now"
  }

  return (
    <text wrapMode="none">
      <span style={{ fg: theme.text.base }}>{pad(props.window.short, LABEL_WIDTH)}</span>
      <span> </span>
      <span style={{ fg: tone() }}>{FILLED.repeat(filled())}</span>
      <span style={{ fg: theme.border.base }}>{EMPTY.repeat(BAR_WIDTH - filled())}</span>
      <span>{"  "}</span>
      <span style={{ fg: tone() }}>{pad(percentLabel(meter().percent), PERCENT_WIDTH, true)}</span>
      <span>{"  "}</span>
      <span style={{ fg: theme.text.muted }}>{pad(reset(), RESET_WIDTH, true)}</span>
    </text>
  )
}

function pad(value: string, width: number, start = false): string {
  const text = truncate(value, width)
  if (text.length >= width) return text
  const spaces = " ".repeat(width - text.length)
  return start ? spaces + text : text + spaces
}
