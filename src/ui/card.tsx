/**
 * The usage card: one row per allowance window with its own meter bar, plus
 * loading / signed-out / error states. Reusable by any host surface (dialog and
 * sidebar today) because it takes plain props and reads no global state.
 */
import { For, Show, type Accessor } from "solid-js"
import { TextAttributes } from "@opentui/core"
import type { Plugin } from "@opencode/plugin/tui"
import { barPercent, percentLabel, resetLabel } from "../format.ts"
import type { LimitsState, UsageWindow } from "../limits.ts"

type Theme = Plugin.Context["theme"]

export interface UsageCardProps {
  theme: Theme
  /** undefined while the first request is in flight. */
  state: LimitsState | undefined
  /** Clock used for the reset countdowns (epoch ms). */
  now: number
  refreshing: boolean
}

export function UsageCard(props: UsageCardProps) {
  const theme = props.theme
  const ok = () => (props.state?.kind === "ok" ? props.state : undefined)

  return (
    <box width="100%" flexDirection="column" gap={1} paddingLeft={2} paddingRight={2} paddingBottom={1}>
      <Show when={props.state} fallback={<text fg={theme.text.muted}>Loading usage limits…</text>}>
        <Show when={ok()} fallback={<Unavailable theme={theme} state={props.state} />}>
          {(state: Accessor<Extract<LimitsState, { kind: "ok" }>>) => (
            <box flexDirection="column" gap={1}>
              <For each={state().windows}>
                {(window) => <WindowRow theme={theme} window={window} now={props.now} />}
              </For>
            </box>
          )}
        </Show>
      </Show>
      <text fg={theme.text.faint}>{props.refreshing ? "Refreshing…" : "r refresh  ·  esc close"}</text>
    </box>
  )
}

function WindowRow(props: { theme: Theme; window: UsageWindow; now: number }) {
  const theme = props.theme
  const meter = () => props.window.meter
  const tone = () =>
    meter().limited ? theme.text.feedback.error.base : theme.text.feedback.success.base
  const badge = () => (meter().limited ? "limit reached" : `${percentLabel(meter().percent)} used`)
  const fillWidth = (): `${number}%` => `${barPercent(meter().percent)}%`

  return (
    <box flexDirection="column" gap={0}>
      <box flexDirection="row" justifyContent="space-between" width="100%">
        <box flexDirection="row" gap={2}>
          <text fg={theme.text.base} attributes={TextAttributes.BOLD} wrapMode="none">
            {props.window.label}
          </text>
          <text fg={tone()} wrapMode="none">
            {badge()}
          </text>
        </box>
        <text fg={theme.text.muted} wrapMode="none">
          {resetLabel(meter().resetsAt, props.now)}
        </text>
      </box>
      {/* Track is the full row; the fill is a percentage of it, so the bar
          adapts to the dialog width without character math. */}
      <box width="100%" height={1} backgroundColor={theme.border.base}>
        <box
          width={fillWidth()}
          height={1}
          minWidth={meter().percent > 0 ? 1 : 0}
          backgroundColor={tone()}
        />
      </box>
    </box>
  )
}

function Unavailable(props: { theme: Theme; state: LimitsState | undefined }) {
  const theme = props.theme
  const signedOut = () => props.state?.kind === "signed-out"
  const message = () => {
    const state = props.state
    if (state?.kind === "unavailable") return state.message
    return signedOut() ? "Not signed in to OpenCode Console" : ""
  }

  return (
    <box flexDirection="column" gap={1}>
      <text fg={theme.text.base}>{message()}</text>
      <Show when={signedOut()}>
        <text fg={theme.text.muted}>
          Sign in at opencode.ai/console and retry with r.
        </text>
      </Show>
    </box>
  )
}
