/**
 * Headless registration check for the plugin (dev tool, not part of the
 * plugin): runs `setup()` against a fake host context and renders the sidebar
 * slot claim it registers, so the wiring — layers, slot path, panel render —
 * is verified without opening the TUI.
 *
 *   bun run scripts/plugin-smoke.tsx
 */
import { testRender } from "@opentui/solid"
import plugin from "../src/plugin.tsx"

const theme = {
  text: {
    base: "#d4d4d4",
    muted: "#9a9a9a",
    faint: "#6a6a6a",
    feedback: { success: { base: "#7ee787" }, error: { base: "#ff7b72" } },
  },
  border: { base: "#4b4b4b" },
} as never

const now = Date.now()
const limits = {
  go: {
    rolling: { percent: 12, limited: false, resetsAt: now + 3_600_000 },
    weekly: { percent: 40, limited: false, resetsAt: now + 86_400_000 },
    monthly: { percent: 8, limited: false, resetsAt: now + 2_592_000_000 },
  },
}

type Layer = { mode?: string; commands?: readonly { id?: string; slash?: { name: string } }[] }
const layers: Layer[] = []
let claim: { append?: string; render: (input: { sessionID: string }) => unknown } | undefined
let disposed = false

const context = {
  theme,
  location: undefined,
  data: { on: () => () => {} },
  client: { usage: { limits: async () => ({ data: limits }) } },
  keymap: {
    layer: (factory: () => Layer) => {
      layers.push(factory())
      return () => {}
    },
  },
  ui: {
    slot: (next: typeof claim) => {
      claim = next
      return () => {
        disposed = true
      }
    },
  },
} as never

const cleanup = plugin.setup(context)

const failures: string[] = []
if (layers.length !== 2) failures.push(`expected 2 keymap layers, got ${layers.length}`)
const global = layers.find((layer) => layer.mode === "global")
const open = global?.commands?.find((command) => command.id === "usage-limits.open")
if (!open) failures.push("no usage-limits.open command in the global layer")
if (open && open.slash?.name !== "usage") failures.push(`slash command is ${open.slash?.name}`)
if (!layers.some((layer) => layer.mode === "modal")) failures.push("no modal layer for the dialog")
if (!claim) failures.push("no slot claim registered")
if (claim && claim.append !== "sidebar.content") failures.push(`slot claimed at ${claim.append}`)

if (claim) {
  const setup = await testRender(
    // biome-ignore lint: the claim's render returns the host's element type
    () => claim!.render({ sessionID: "ses_smoke" }) as never,
    { width: 42, height: 18 },
  )
  const frame = await setup.waitForFrame((text) => text.includes("Week"))
  console.log(frame)
  for (const text of ["Usage limits", "12%", "40%", "8%", "/usage · View details"]) {
    if (!frame.includes(text)) failures.push(`slot render missing "${text}"`)
  }
  await setup.dispose()
}

if (typeof cleanup === "function") cleanup()
if (typeof cleanup === "function" && !disposed) failures.push("cleanup did not dispose the slot claim")

if (failures.length > 0) {
  console.error(failures.join("\n"))
  process.exit(1)
}
console.log("plugin wiring ok: 2 layers, sidebar.content claim, panel renders")
