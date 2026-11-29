# opencode-usage-limits

An OpenCode **TUI plugin** that shows your OpenCode Go allowance as a card
inside the terminal: the 5-hour window, the weekly window and the monthly
window, each with the percentage used, the reset countdown and a meter bar.

```
 ┌────────────────────────────────────────────────────────┐
 │  5-hour window  11% used             Resets in 4h 38m  │
 │  ██████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
 │                                                        │
 │  Weekly  69% used                      Resets in 1d 0h │
 │  ████████████████████████████████████░░░░░░░░░░░░░░░░  │
 │                                                        │
 │  Monthly  34% used                    Resets in 25d 4h │
 │  ██████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
 │                                                        │
 │  r refresh  ·  esc close                               │
 └────────────────────────────────────────────────────────┘
```

## What it does

- A compact **Usage limits** panel in the session sidebar: one line per meter
  (`5h`, `Week`, `Month`) with a bar, the percentage and the reset countdown,
  so the numbers are visible without opening anything. It sits between the
  built-in MCP panel and other plugin panels such as Agent Usage.
- `/usage` (also in the command palette as **Usage limits**) opens the full card.
  The panel's `/usage · View details` footer opens it too.
- `r` re-fetches, `esc` closes. A request completion (`session.usage.updated`)
  and a one-minute poll refresh the numbers on both surfaces, open or not; the
  reset countdowns tick every 30 seconds.
- A meter that is exhausted renders in the error color with `limit reached`
  instead of a percentage.
- Not signed in? The card says so instead of showing zeros.

Everything is read-only: the plugin fetches the numbers, renders them and
stores nothing. No telemetry, no LLM requests.

## Requirements

- OpenCode **v2.4 or newer** (the dialog uses the `usage/limits` endpoint that
  arrived with it).
- The location must be signed in to OpenCode Console. The endpoint returns
  `null` otherwise, which the card reports as "Not signed in".

## Install

OpenCode discovers TUI plugins under the global config directory, so a
directory with `tui.tsx` at its root is enough. The **directory name decides
the panel's place in the sidebar**: panels are appended to `sidebar.content` in
plugin enable order, and plugins load in directory-path order.

```text
<global-config>/plugins/a-usage-limits/tui.tsx
```

The `a-` prefix is deliberate: it loads after the built-in panels (Context,
MCP, …) but before `agent-analytics`, which puts the Usage limits panel right
under MCP and above Agent Usage. Rename the directory to move the panel; a name
that sorts after a plugin's directory places it below that plugin's panel.

From this checkout, on Windows:

```powershell
New-Item -ItemType Junction `
  -Path "$env:USERPROFILE\.config\opencode\plugins\a-usage-limits" `
  -Target "D:\dev\opencode-usage-limits"
```

Confirm discovery with `opencode plugin list`, then open `/usage` in the TUI.
Edits to the checkout apply on the next TUI start (or after `/reload`).

## Data source

`GET /api/experimental/usage/limits` returns the workspace's OpenCode Go
meters (`rolling`, `weekly`, `monthly`), each with `percent`, `limited` and
`resetsAt` (epoch ms), plus Console budgets. This plugin renders the three Go
meters and ignores budgets. The payload is validated before display: meters
with a missing/invalid `resetsAt` are skipped, percentages are clamped to
0-100, and a null payload is shown as signed out.

The meter bar is a percentage-width box, not a string of block characters, so
it adapts to the dialog width without character math.

## Development

```sh
npm install
npm run typecheck
npm test
```

Three extra dev tools need [Bun](https://bun.sh) (OpenTUI's native renderer is
Bun-only; this is also what OpenCode itself runs on):

```sh
# renders the card headlessly and checks labels + bar proportions
bun run scripts/render-smoke.tsx

# same for the sidebar panel, including the signed-out state
bun run scripts/sidebar-smoke.tsx

# runs setup() against a fake host: layers, slot claim, panel render
bun run scripts/plugin-smoke.tsx

# pipes the live server response through the card's normalization
opencode api get /api/experimental/usage/limits | bun run scripts/live-check.ts
```

Without a Bun install, OpenCode's own binary can stand in for it:

```sh
# PowerShell
$env:BUN_BE_BUN = "1"
& "$env:APPDATA\npm\node_modules\@opencode\cli\bin\opencode.exe" run scripts/sidebar-smoke.tsx
```

`bunfig.toml` only preloads the Solid runtime for the headless render check.

## Layout

| File | Purpose |
| --- | --- |
| `tui.tsx` | entry point discovered by OpenCode |
| `src/plugin.tsx` | `/usage` command, the dialog's modal key layer, the sidebar claim |
| `src/limits.ts` | meter types, response validation, the server call |
| `src/format.ts` | percentage, countdown and bar math (pure, tested) |
| `src/ui/dialog.tsx` | dialog lifecycle, polling, refresh |
| `src/ui/sidebar.tsx` | sidebar panel: same meters, its own poll and countdowns |
| `src/ui/card.tsx` | the card and its meter rows |

## Known limits

- The plugin is TUI-only; `opencode run` and the web UI do not get a `/usage`
  command from it.
- Budgets (`UsageLimits.Budget`) are not rendered yet.
- Panel order follows the plugin directory name (see Install); the slot API
  only offers first/last anchors, so "directly after MCP" is an ordering
  convention rather than a slot path.
- The endpoint is marked experimental upstream; `loadLimits` detects a missing
  `client.usage.limits` and shows a version message instead of failing.

## License

MIT — see [LICENSE](LICENSE).
