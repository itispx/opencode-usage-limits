/**
 * `/usage` dialog: mounts the card, keeps it fresh (server events, a
 * periodic poll and a ticking clock for the reset countdowns), and publishes
 * its key handlers so the plugin's modal keymap layer can drive it.
 */
import { createRoot, createSignal } from "solid-js"
import type { Plugin } from "@opencode/plugin/tui"
import { loadLimits, type LimitsState } from "../limits.ts"
import { UsageCard } from "./card.tsx"

export interface UsageDialogCommands {
  close: () => void
  refresh: () => void
}

export interface UsageDialogHost {
  context: Plugin.Context
  publish: (commands: UsageDialogCommands) => void
  /** Clears the published commands, but only if they are still the current ones. */
  unpublish: (commands: UsageDialogCommands) => void
}

const CLOCK_MS = 30_000
const POLL_MS = 60_000

export function openUsageDialog(host: UsageDialogHost): void {
  // Replace whatever dialog is open instead of stacking on top of it.
  host.context.ui.dialog.clear()
  createRoot((dispose) => mountUsageDialog(host, dispose))
}

function mountUsageDialog(host: UsageDialogHost, dispose: () => void): void {
  const context = host.context
  const [state, setState] = createSignal<LimitsState | undefined>(undefined)
  const [now, setNow] = createSignal(Date.now())
  const [refreshing, setRefreshing] = createSignal(false)

  let closed = false
  let inFlight = false

  async function refresh(): Promise<void> {
    if (closed || inFlight) return
    inFlight = true
    setRefreshing(true)
    setNow(Date.now())
    const next = await loadLimits(context)
    inFlight = false
    if (closed) return
    setState(next)
    setRefreshing(false)
  }

  const commands: UsageDialogCommands = {
    close: () => {
      if (!closed) context.ui.dialog.clear()
    },
    refresh: () => void refresh(),
  }
  host.publish(commands)
  void refresh()

  const clock = setInterval(() => {
    if (!closed) setNow(Date.now())
  }, CLOCK_MS)
  const poll = setInterval(() => void refresh(), POLL_MS)
  // Allowance consumption changes with every completed request.
  const stopUsageEvents = context.data.on("session.usage.updated", () => void refresh())

  context.ui.dialog.show(
    () => (
      <UsageCard theme={context.theme} state={state()} now={now()} refreshing={refreshing()} />
    ),
    () => {
      if (closed) return
      closed = true
      clearInterval(clock)
      clearInterval(poll)
      stopUsageEvents()
      host.unpublish(commands)
      dispose()
    },
  )
  context.ui.dialog.set({ size: "medium", centered: true })
}
