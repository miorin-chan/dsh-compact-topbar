# Compact top bar

[中文说明](README.zh.md)

Consolidates DSH's sidebar toggles, session title, Dynamic Island, badges, view tabs,
and tools into a single 44 px top bar on narrow screens (drawer mode or widths up to 767 px),
with an on-demand popover tray and a cohesive 48 px header for global panels.

## Usage

- Tap the current session title to open or close the tray.
  With the title focused, press Enter or Space.
  Use the arrow beside a subagent title to switch subagents.
  Select an ancestor to return to that session.
- **Background attention dot**: while the left sidebar is collapsed, the top-left toggle shows a status dot
  when other non-archived sessions are waiting, running, or have unread completions.
- **Activation scope**: defaults to **Narrow only**.
  Switch between **Narrow only** and **Always on** from the plugin detail page or Atlas Profile.
  This choice is saved per browser or desktop app.
- **Global panels**: in Plugins, Schedules, and other global panels, the top bar displays the sidebar toggle,
  a **Back to conversation** button, and the panel title.

## Installation

Install from a local checkout after building with `pnpm install --frozen-lockfile`:

```sh
dsh plugin --profile web add /path/to/dsh-compact-topbar
```

Disable or uninstall the plugin at any time to restore the native header chrome.

## Limitations

- Rearrangement depends on DSH's header slot structure and DOM markers listed
  in [IMPLEMENTATION.md](docs/IMPLEMENTATION.md).
- On wide desktop windows under **Narrow only**, the plugin stays inactive and leaves the native title bar untouched.
- Disabling this plugin removes all slot overrides, styles, and listeners cleanly;
  the saved scope preference stays in `localStorage`.

[Design](DESIGN.md) · [Documentation index](docs/README.md)
