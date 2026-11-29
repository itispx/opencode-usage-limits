import test from "node:test"
import assert from "node:assert/strict"
import { barCells, barPercent, countdown, percentLabel, resetLabel } from "../src/format.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

test("percentLabel rounds whole percentages", () => {
  assert.equal(percentLabel(0), "0%")
  assert.equal(percentLabel(1), "1%")
  assert.equal(percentLabel(32), "32%")
  assert.equal(percentLabel(65.4), "65%")
  assert.equal(percentLabel(99.6), "100%")
  assert.equal(percentLabel(150), "100%")
})

test("percentLabel never shows 0% for a nonzero share", () => {
  assert.equal(percentLabel(0.4), "1%")
  assert.equal(percentLabel(0.0001), "1%")
})

test("percentLabel treats invalid input as zero", () => {
  assert.equal(percentLabel(Number.NaN), "0%")
  assert.equal(percentLabel(-5), "0%")
})

test("countdown picks the largest useful units", () => {
  assert.equal(countdown(4 * HOUR + 38 * MINUTE), "4h 38m")
  assert.equal(countdown(38 * MINUTE), "38m")
  assert.equal(countdown(59 * MINUTE + 59_000), "59m")
  assert.equal(countdown(DAY), "1d 0h")
  assert.equal(countdown(25 * DAY + 4 * HOUR), "25d 4h")
  assert.equal(countdown(1 * DAY + 23 * HOUR + 59 * MINUTE), "1d 23h")
})

test("countdown floors, never overstating the remaining time", () => {
  assert.equal(countdown(HOUR + MINUTE - 1), "1h 0m")
  assert.equal(countdown(MINUTE - 1), "<1m")
  assert.equal(countdown(0), "now")
  assert.equal(countdown(-1000), "now")
})

test("resetLabel builds the countdown line", () => {
  const now = 1_700_000_000_000
  assert.equal(resetLabel(now + 4 * HOUR + 38 * MINUTE, now), "Resets in 4h 38m")
  assert.equal(resetLabel(now + 1 * DAY, now), "Resets in 1d 0h")
  assert.equal(resetLabel(now - 1, now), "Resetting now")
  assert.equal(resetLabel(0, now), "No reset scheduled")
  assert.equal(resetLabel(Number.NaN, now), "No reset scheduled")
})

test("barPercent clamps to the track", () => {
  assert.equal(barPercent(0), 0)
  assert.equal(barPercent(32), 32)
  assert.equal(barPercent(65.5), 65.5)
  assert.equal(barPercent(150), 100)
  assert.equal(barPercent(-1), 0)
  assert.equal(barPercent(Number.NaN), 0)
})

test("barCells fills a fixed-width meter proportionally", () => {
  assert.equal(barCells(0, 16), 0)
  assert.equal(barCells(25, 16), 4)
  assert.equal(barCells(50, 16), 8)
  assert.equal(barCells(100, 16), 16)
  assert.equal(barCells(150, 16), 16)
  assert.equal(barCells(Number.NaN, 16), 0)
  assert.equal(barCells(50, 0), 0)
})

test("barCells keeps a sliver for a nonzero share", () => {
  assert.equal(barCells(0.4, 16), 1)
  assert.equal(barCells(0.0001, 16), 1)
  assert.equal(barCells(3, 16), 1)
})
