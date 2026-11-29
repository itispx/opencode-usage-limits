/**
 * Live data check (dev tool): feeds the real server response through the
 * same normalization the card uses, so the shape can be verified without
 * opening the TUI.
 *
 *   opencode api get /api/experimental/usage/limits | bun run scripts/live-check.ts
 */
import { limitsFrom } from "../src/limits.ts"

const body = await new Response(Bun.stdin.stream()).text()
const response = JSON.parse(body) as { data?: unknown }
const state = limitsFrom(response.data)
console.log(JSON.stringify(state, null, 2))
if (state.kind !== "ok") process.exit(1)
