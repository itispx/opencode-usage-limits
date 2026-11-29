/**
 * Usage Limits plugin.
 *
 * Registers `/usage` (also in the command palette) with a modal key layer, and
 * appends the same meters as a panel to the session sidebar. All data comes
 * from the connected server's own `/api/experimental/usage/limits` endpoint;
 * the plugin stores nothing and sends nothing anywhere.
 */
import { createSignal } from "solid-js"
import { Plugin } from "@opencode/plugin/tui"
import { openUsageDialog, type UsageDialogCommands } from "./ui/dialog.tsx"
import { UsageSidebar } from "./ui/sidebar.tsx"

export default Plugin.define({
  id: "usage-limits",
  setup(context) {
    const [commands, setCommands] = createSignal<UsageDialogCommands | undefined>(undefined)

    // Shared by the /usage command and the sidebar panel's "View details".
    const open = () =>
      openUsageDialog({
        context,
        publish: (next) => setCommands(next),
        unpublish: (previous) => {
          setCommands((current) => (current === previous ? undefined : current))
        },
      })

    // Modal layer for the open dialog. Registered once here, at plugin level:
    // a layer created while opening the dialog would die with the dispatch
    // scope that opened it.
    context.keymap.layer(() => {
      const current = commands()
      return {
        mode: "modal",
        priority: 10,
        enabled: current !== undefined,
        commands: [
          { bind: "escape", title: "Usage limits: close", run: () => current?.close() },
          { bind: "r", title: "Usage limits: refresh", run: () => current?.refresh() },
        ],
      }
    })

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "usage-limits.open",
          title: "Usage limits",
          description: "OpenCode Go allowance: 5-hour, weekly and monthly windows",
          group: "Plugins",
          slash: { name: "usage" },
          palette: true,
          run() {
            open()
          },
        },
      ],
    }))

    // The sidebar panel: same meters, always visible while the sidebar is open.
    // It appends to `sidebar.content`, so its position among the other panels
    // is plugin enable order — that is why the install directory is named so it
    // sorts right after the host's own panels and before other plugins (see the
    // README); the slot API only offers first/last anchors, not "after MCP".
    const disposeSidebar = context.ui.slot({
      append: "sidebar.content",
      render: () => <UsageSidebar context={context} open={open} />,
    })

    return () => {
      disposeSidebar()
    }
  },
})
