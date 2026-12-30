# Changelog

## 0.1.3 — 2026-12-30

- Support DSH 0.4.1 and align the installation range and build dependencies with this release line.

## 0.1.2 — 2026-12-29

- Reuse useMediaQuery from dsh-client-micro-ui.
- Pair round corner-shape on topbar status dots.

## 0.1.1 — 2026-12-28

- Sync the top bar layout with Atlas Profile through the shared device preference store.
- Reduce the size of the client bundle by minifying it.

## 0.1.0

- Consolidate sidebar toggles, the session title, and controls into a fixed single-row top bar on narrow screens,
  with a floating tray for view tabs, badges, and tools and a background session status dot.
- Offer a device-scoped setting (`narrow` by default, or `always` across all window widths) synced
  across plugin details, General settings, and Atlas Profile under **Layout and appearance**.
- Target the DSH 0.4.0 release line with localized metadata in eight languages.
