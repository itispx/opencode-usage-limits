import test from "node:test"
import assert from "node:assert/strict"
import { WINDOWS, limitsFrom, meterFrom } from "../src/limits.ts"

const now = 1_700_000_000_000

function payload(overrides: Record<string, unknown> = {}) {
  return {
    workspace: { id: "wrk_1", name: "Default", usageURL: "https://opencode.ai/console/wrk_1" },
    go: {
      rolling: { percent: 6, limited: false, resetsAt: now + 1_000 },
      weekly: { percent: 67, limited: false, resetsAt: now + 2_000 },
      monthly: { percent: 33, limited: false, resetsAt: now + 3_000 },
    },
    budgets: [],
    ...overrides,
  }
}

test("WINDOWS keeps the server order and display labels", () => {
  assert.deepEqual(
    WINDOWS.map((window) => window.id),
    ["rolling", "weekly", "monthly"],
  )
  assert.deepEqual(
    WINDOWS.map((window) => window.label),
    ["5-hour window", "Weekly", "Monthly"],
  )
  assert.deepEqual(
    WINDOWS.map((window) => window.short),
    ["5h", "Week", "Month"],
  )
})

test("limitsFrom maps all three meters", () => {
  const state = limitsFrom(payload())
  assert.equal(state.kind, "ok")
  if (state.kind !== "ok") return
  assert.equal(state.windows.length, 3)
  assert.deepEqual(
    state.windows.map((window) => [window.id, window.meter.percent]),
    [
      ["rolling", 6],
      ["weekly", 67],
      ["monthly", 33],
    ],
  )
  assert.equal(state.usageURL, "https://opencode.ai/console/wrk_1")
  assert.ok(state.fetchedAt > 0)
})

test("limitsFrom reports a null payload as signed out", () => {
  assert.equal(limitsFrom(null).kind, "signed-out")
  assert.equal(limitsFrom(undefined).kind, "signed-out")
})

test("limitsFrom reports a workspace without a Go allowance", () => {
  assert.equal(limitsFrom({}).kind, "unavailable")
  assert.equal(limitsFrom({ go: null }).kind, "unavailable")
  assert.equal(limitsFrom({ go: {} }).kind, "unavailable")
  assert.equal(limitsFrom("nope").kind, "unavailable")
})

test("limitsFrom skips unusable meters and keeps the rest", () => {
  const state = limitsFrom(
    payload({
      go: {
        rolling: { percent: 4, limited: false, resetsAt: now + 1_000 },
        weekly: { percent: "half", limited: false },
        monthly: { percent: 12, limited: true, resetsAt: now + 3_000 },
      },
    }),
  )
  assert.equal(state.kind, "ok")
  if (state.kind !== "ok") return
  assert.deepEqual(
    state.windows.map((window) => window.id),
    ["rolling", "monthly"],
  )
  assert.equal(state.windows[1]!.meter.limited, true)
})

test("meterFrom clamps and validates", () => {
  assert.deepEqual(meterFrom({ percent: 150, limited: false, resetsAt: 1 }), {
    percent: 100,
    limited: false,
    resetsAt: 1,
  })
  assert.deepEqual(meterFrom({ percent: -3, limited: true, resetsAt: 1 }), {
    percent: 0,
    limited: true,
    resetsAt: 1,
  })
  assert.equal(meterFrom({ percent: 10 }), undefined)
  assert.equal(meterFrom({ percent: 10, resetsAt: Number.NaN }), undefined)
  assert.equal(meterFrom(null), undefined)
})
