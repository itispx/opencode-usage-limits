/**
 * Headless render check for the sidebar panel (dev tool, not part of the
 * plugin). Renders UsageSidebar through OpenTUI's test renderer with a stubbed
 * server call, so the panel's own fetch → state → layout path is exercised.
 *
 *   bun run scripts/sidebar-smoke.tsx
 *
 * Needs Bun: OpenTUI's native renderer (which OpenCode itself uses) is not
 * available on plain Node.
 */
import { testRender } from "@opentui/solid"
import { UsageSidebar } from "../src/ui/sidebar.tsx"

const theme = {
  text: {
    base: "#d4d4d4",
    muted: "#9a9a9a",
    faint: "#6a6a6a",
    feedback: {
      success: { base: "#7ee787" },
      error: { base: "#ff7b72" },
    },
  },
  border: { base: "#4b4b4b" },
} as never

const now = Date.now()
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const limits = {
  workspace: { usageURL: "https://opencode.ai/console/x/activity/overview" },
  go: {
    rolling: { percent: 1, limited: false, resetsAt: now + 4 * HOUR + 38 * MINUTE },
    weekly: { percent: 65, limited: false, resetsAt: now + 1 * DAY },
    monthly: { percent: 32, limited: false, resetsAt: now + 25 * DAY + 4 * HOUR },
  },
}

function fakeContext(data: unknown) {
  return {
    theme,
    location: undefined,
    data: { on: () => () => {} },
    client: { usage: { limits: async () => ({ data }) } },
  } as never
}

const WIDTH = 42
const setup = await testRender(() => <UsageSidebar context={fakeContext(limits)} open={() => {}} />, {
  width: WIDTH,
  height: 10,
})
const frame = await setup.waitForFrame((text) => text.includes("Week"))
await setup.renderOnce()
console.log(frame)

const expected = ["Usage limits", "5h", "Week", "Month", "1%", "65%", "32%", "/usage · View details"]
const missing = expected.filter((text) => !frame.includes(text))

// The panel is five lines tall: a header, one line per meter, a footer.
const lines = frame.split("\n").filter((line) => line.trim().length > 0)
const used = (label: string): number => {
  const line = lines.find((candidate) => candidate.trimStart().startsWith(label)) ?? ""
  return [...line].filter((char) => char === "\u2588").length
}
const rolling = used("5h")
const weekly = used("Week")
const monthly = used("Month")
await setup.dispose()

// Signed-out state renders the placeholder, not empty meters.
const signedOut = await testRender(
  () => <UsageSidebar context={fakeContext(null)} open={() => {}} />,
  { width: WIDTH, height: 6 },
)
const signedOutFrame = await signedOut.waitForFrame((text) => text.includes("Not signed in"))
await signedOut.dispose()

const failures: string[] = []
if (missing.length > 0) failures.push(`missing text: ${missing.join(", ")}`)
if (lines.length !== 5) failures.push(`expected a 5-line panel, found ${lines.length}`)
if (rolling < 1) failures.push("rolling meter fill is not visible")
if (!(rolling < monthly && monthly < weekly)) {
  failures.push(`fills are not proportional: ${rolling}, ${weekly}, ${monthly}`)
}
if (!signedOutFrame.includes("Usage limits")) failures.push("signed-out state lost the header")

if (failures.length > 0) {
  console.error(failures.join("\n"))
  process.exit(1)
}
console.log(`bars ok: ${rolling}/${weekly}/${monthly} filled cells — ${lines.length}-line sidebar ok`)
console.log("signed-out placeholder ok")
