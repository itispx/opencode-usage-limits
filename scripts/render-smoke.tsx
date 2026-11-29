/**
 * Headless render check for the usage card (dev tool, not part of the
 * plugin). Renders the card through OpenTUI's test renderer, prints the
 * character frame and checks the meters paint their fills.
 *
 *   bun run scripts/render-smoke.tsx
 *
 * Needs Bun: OpenTUI's native renderer (which OpenCode itself uses) is not
 * available on plain Node.
 */
import { rgbToHex } from "@opentui/core"
import { testRender } from "@opentui/solid"
import { UsageCard } from "../src/ui/card.tsx"
import type { LimitsState } from "../src/limits.ts"

const GREEN = "#7ee787"
const RED = "#ff7b72"
const TRACK = "#4b4b4b"

const theme = {
  text: {
    base: "#d4d4d4",
    muted: "#9a9a9a",
    faint: "#6a6a6a",
    feedback: {
      success: { base: GREEN },
      error: { base: RED },
    },
  },
  border: { base: TRACK },
} as never

const now = Date.now()
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const state: LimitsState = {
  kind: "ok",
  fetchedAt: now,
  windows: [
    {
      id: "rolling",
      label: "5-hour window",
      meter: { percent: 1, limited: false, resetsAt: now + 4 * HOUR + 38 * MINUTE },
    },
    {
      id: "weekly",
      label: "Weekly",
      meter: { percent: 65, limited: false, resetsAt: now + 1 * DAY },
    },
    {
      id: "monthly",
      label: "Monthly",
      meter: { percent: 32, limited: false, resetsAt: now + 25 * DAY + 4 * HOUR },
    },
  ],
}

const setup = await testRender(() => <UsageCard theme={theme} state={state} now={now} refreshing={false} />, {
  width: 62,
  height: 11,
})
await setup.renderOnce()
const frame = setup.captureCharFrame()
console.log(frame)

const expected = [
  "5-hour window",
  "1% used",
  "Resets in 4h 38m",
  "Weekly",
  "65% used",
  "Resets in 1d 0h",
  "Monthly",
  "32% used",
  "Resets in 25d 4h",
]
const missing = expected.filter((text) => !frame.includes(text))

// Meter bars are background-painted boxes: measure the filled (green) and
// track cells per line instead of relying on characters.
const captured = setup.captureSpans()
const bars = captured.lines
  .map((line) => {
    let filled = 0
    let track = 0
    for (const span of line.spans) {
      const hex = rgbToHex(span.bg).toLowerCase()
      if (hex === GREEN) filled += span.width
      else if (hex === TRACK) track += span.width
    }
    return { filled, track }
  })
  .filter((line) => line.filled + line.track > 20)

await setup.dispose()

const failures: string[] = []
if (missing.length > 0) failures.push(`missing text: ${missing.join(", ")}`)
if (bars.length !== 3) failures.push(`expected 3 meter bars, found ${bars.length}`)
if (bars.length === 3) {
  const [rolling, weekly, monthly] = bars
  if (rolling!.filled < 1) failures.push("rolling meter fill is not visible")
  if (!(rolling!.filled < monthly!.filled && monthly!.filled < weekly!.filled)) {
    failures.push(`fill widths are not proportional: ${bars.map((bar) => bar.filled).join(", ")}`)
  }
  if (bars.some((bar) => bar.track < 10)) failures.push("meter track is not drawn")
}
if (failures.length > 0) {
  console.error(failures.join("\n"))
  process.exit(1)
}
console.log(
  `bars ok: ${bars.map((bar) => `${bar.filled}/${bar.filled + bar.track}`).join("  ")} — layout ok`,
)


