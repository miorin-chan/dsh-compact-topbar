/**
 * Scoped stylesheet for `@miorin/dsh-compact-topbar`.
 *
 * Every rule sits behind `[data-dsh-compact-topbar]`, which is stamped on
 * `AppFrame` only while the compact bar is active. Embedded right-sidebar
 * conversations are excluded via `> :not([data-rightbar-col])`.
 *
 * Native DOM nodes are rearranged strictly with CSS Grid and `display: contents`
 * (never reparented via DOM moves), keeping React reconciliation, portaled menus,
 * and CSS anchor positioning intact.
 */

const FRAME = '[data-dsh-compact-topbar]'
const MAIN_HEADER = `${FRAME} > :not([data-rightbar-col]) [data-slot="conversation.header"] > header`
const SESSION_HEADER = `${MAIN_HEADER} > [data-slot="conversation.session.header"]`
const TITLE_ROW = `${SESSION_HEADER} > div:first-child:has(nav, [data-conversation-header-corner])`
const TABS_ROW = '> [data-slot="conversation.session.header"] > div:has(> [data-conversation-tabs])'
const ACTIONS_WRAP = 'div:has(> [data-slot="conversation.session.header.actions"])'
const UTILITIES_WRAP = 'div:has(> [data-slot="conversation.session.header.utilities"])'
const CORNER = `${MAIN_HEADER} [data-conversation-header-corner]`
const ISLAND_BTN = '[data-plugin="@deepseek-ai/dsh-client-ui-session-panel"] [data-session-panel-toggle]'
const NON_ISLAND_UTIL = '[data-slot="conversation.session.header.utilities"] > [data-slot-item]:not([data-plugin="@deepseek-ai/dsh-client-ui-session-panel"])'
const HEADER_MORE_BTN = '[data-slot="conversation.session.header.utilities"] ~ [data-slot-factory="contextMenu.button"]'

export const COMPACT_TOPBAR_CSS = `
/* ---- Shared chrome buttons & left-toggle attention dot ---- */
${FRAME} .dsh-ctb-btn {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-md);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: background-color 120ms ease, color 120ms ease;
}
${FRAME} .dsh-ctb-btn svg {
  width: 16px;
  height: 16px;
}
@media (pointer: coarse), (max-width: 767px) {
  ${FRAME} .dsh-ctb-btn {
    width: 36px;
    height: 36px;
  }
}
@media (hover: hover) {
  ${FRAME} .dsh-ctb-btn:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary);
  }
}
${FRAME} .dsh-ctb-btn[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
${FRAME} .dsh-ctb-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
${FRAME} .dsh-ctb-btn:disabled {
  cursor: default;
  opacity: 0.45;
}
${FRAME} .dsh-ctb-right-icon {
  transform: scaleX(-1);
}
${FRAME} .dsh-ctb-dot-wrap {
  position: absolute;
  top: 4px;
  right: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-bg-base);
  box-shadow: 0 0 0 1.5px var(--dsw-alias-bg-base);
  pointer-events: none;
}
/* Keep the non-default view hint by the title while the tray is closed. */
${MAIN_HEADER}:has([data-conversation-tabs] [role='tab']:first-child[aria-selected='false']) nav > span:last-child::after {
  content: '';
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 1.5px var(--dsw-alias-bg-base);
  pointer-events: none;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] nav > span:last-child::after {
  visibility: hidden;
}
@media (pointer: coarse), (max-width: 767px) {
  ${FRAME} .dsh-ctb-dot-wrap {
    top: 5px;
    right: 5px;
  }
}

/* ---- Frame leading seat: conversation mode ---- */
/* The native title cluster resets the host inset. Keep our own through display: contents. */
${FRAME}:not([data-dsh-compact-topbar-global-panel]):has(> [data-shell-leading]) {
  --dsh-ctb-leading-clearance: 52px;
}
${FRAME}:not([data-dsh-compact-topbar-global-panel]) > [data-shell-leading] {
  top: 4px;
  left: 10px;
  height: 36px;
  display: flex;
  align-items: center;
}
html[data-platform='darwin']:not([data-fullscreen]) ${FRAME}:not([data-dsh-compact-topbar-global-panel]):has(> [data-shell-leading]) {
  --dsh-ctb-leading-clearance: 128px;
}
html[data-platform='darwin']:not([data-fullscreen]) ${FRAME}:not([data-dsh-compact-topbar-global-panel]) > [data-shell-leading] {
  left: 84px;
}

/* ---- Frame leading seat: cohesive global panel bar ---- */
${FRAME}[data-dsh-compact-topbar-global-panel] > [data-shell-leading] {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 48px;
  box-sizing: border-box;
  padding: 0 12px 0 10px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--dsw-alias-bg-base);
  border-bottom: 0.5px solid var(--dsw-alias-border-l3);
  z-index: 15;
}
html[data-platform='darwin']:not([data-fullscreen]) ${FRAME}[data-dsh-compact-topbar-global-panel] > [data-shell-leading] {
  padding-left: 84px;
  -webkit-app-region: drag;
}
${FRAME}[data-dsh-compact-topbar-global-panel]:has(> [data-shell-leading]) [data-global-panel] {
  padding-top: max(0px, calc(48px - var(--dsh-frame-top-clearance, 0px)));
}
${FRAME} .dsh-ctb-panel-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  min-width: 0;
}
${FRAME} .dsh-ctb-panel-title {
  flex: 1;
  min-width: 0;
  margin-inline-start: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}

/* ---- Single-row conversation <header> (44px fixed, overflow visible for tray) ---- */
${MAIN_HEADER} {
  position: relative;
  z-index: 14;
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  grid-template-rows: 44px auto auto;
  align-items: center;
  height: 44px;
  min-height: 44px;
  max-height: 44px;
  --dsh-ctb-inset: 10px;
  --dsh-ctb-island-gap: 4px;
  padding: 0 var(--dsh-ctb-inset);
  box-sizing: border-box;
  overflow: visible;
  border-bottom: 0.5px solid var(--dsw-alias-border-l3);
}
${MAIN_HEADER}:not(:has(nav)) {
  border-bottom: none;
}

/* Flatten intermediate wrappers so nav, tray rows, and corner share header grid. */
${MAIN_HEADER} [data-conversation-header-leading],
${TITLE_ROW},
${MAIN_HEADER} div:has(> nav + div > [data-slot="conversation.session.header.actions"]) {
  display: contents;
}

/* ---- Row 1: Center session title & ancestry ---- */
${MAIN_HEADER} nav {
  grid-row: 1;
  grid-column: 1;
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  flex-shrink: 1 !important;
  padding-inline-start: max(4px, calc(var(--dsh-ctb-leading-clearance, 0px) - var(--dsh-ctb-inset)));
  padding-inline-end: 6px;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] nav {
  /* Span the tray grid so its tools cannot take space from the title. */
  grid-column: 1 / -1;
  margin-inline-end: calc(var(--dsh-ctb-corner-width) + var(--dsh-ctb-island-gap) + var(--dsh-ctb-island-width));
}
${MAIN_HEADER} nav span,
${MAIN_HEADER} nav button {
  max-width: 100%;
}
${MAIN_HEADER} nav > span:not(:last-child) > button,
${MAIN_HEADER} nav > span:not(:last-child) > span {
  max-width: 120px;
}
${MAIN_HEADER} nav > span:last-child {
  flex: 1 1 auto;
  min-width: 0;
}
${MAIN_HEADER} nav[data-dsh-topbar-title-interactive] > span:last-child:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
  border-radius: var(--dsw-radius-md);
}
${MAIN_HEADER} nav > span:last-child > span:not([aria-hidden]) {
  max-width: 100%;
}
${MAIN_HEADER} nav[data-dsh-topbar-title-interactive] > span:last-child > span:not([aria-hidden]) {
  cursor: pointer;
  border-radius: var(--dsw-radius-md);
  -webkit-app-region: no-drag;
  transition: background-color 120ms ease;
}
@media (hover: hover) {
  ${MAIN_HEADER} nav[data-dsh-topbar-title-interactive] > span:last-child > span:not([aria-hidden]):hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

/* ---- Row 1: Far-right sidebar toggle ---- */
${CORNER} {
  grid-row: 1;
  grid-column: 3;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin: 0 !important;
  justify-self: end;
}
${CORNER} > [data-dsh-blank-header-anchor] {
  display: none !important;
}
${FRAME} .dsh-ctb-corner {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

/* ---- Tray closed: only Dynamic Island remains in Row 1 column 2 ---- */
${MAIN_HEADER}:not([data-dsh-topbar-tray='open']) ${ACTIONS_WRAP} {
  display: none !important;
}
/* Keep the tab row's inline width intact while closed so ConversationSession's
   ResizeObserver does not fold active tabs into its More menu on a 0 px box. */
${MAIN_HEADER}:not([data-dsh-topbar-tray='open']) ${TABS_ROW} {
  position: absolute;
  top: 0;
  left: 10px;
  right: 10px;
  width: auto;
  height: 0;
  margin: 0 !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  overflow: hidden;
  visibility: hidden;
  pointer-events: none;
}
${MAIN_HEADER}:not([data-dsh-topbar-tray='open']) ${UTILITIES_WRAP} {
  grid-row: 1;
  grid-column: 2;
  display: inline-flex;
  align-items: center;
  gap: 0;
  margin: 0 var(--dsh-ctb-island-gap) 0 0 !important;
}
${MAIN_HEADER}:not([data-dsh-topbar-tray='open']) ${NON_ISLAND_UTIL},
${MAIN_HEADER}:not([data-dsh-topbar-tray='open']) ${HEADER_MORE_BTN} {
  display: none !important;
}

/* ---- Tray open: floating elevated card with rows 2 (tabs), 3 (actions), 4 (utilities) ---- */
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${ISLAND_BTN} {
  position: absolute;
  top: 22px;
  right: calc(var(--dsh-ctb-inset) + var(--dsh-ctb-corner-width) + var(--dsh-ctb-island-gap));
  transform: translateY(-50%);
  z-index: 3;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] .dsh-ctb-tray-card {
  grid-column: 1 / -1;
  grid-row: 2 / 4;
  align-self: stretch;
  justify-self: stretch;
  margin-top: 6px;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-prominent);
  z-index: 0;
  pointer-events: none;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${TABS_ROW} {
  grid-column: 1 / -1;
  grid-row: 2;
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  width: auto;
  margin: 6px 0 0 !important;
  padding: 6px 12px 0 !important;
  box-sizing: border-box;
  -webkit-app-region: no-drag;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open']:is([data-dsh-ctb-row-actions='1'], [data-dsh-ctb-row-utils='1']) ${TABS_ROW} {
  border-bottom: 0.5px solid var(--dsw-alias-border-l3);
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-actions='0'][data-dsh-ctb-row-utils='0'] ${TABS_ROW} {
  padding-bottom: 6px !important;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${TABS_ROW} [role='tablist'] {
  gap: 20px;
  min-height: 30px;
  align-items: stretch;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${TABS_ROW} [role='tab'] {
  margin-top: 0;
  padding-top: 6px;
  padding-bottom: 8px;
  min-height: 30px;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${TABS_ROW} > :not([role='tablist']) button {
  margin-top: 0;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${ACTIONS_WRAP} {
  grid-column: 1 / 3;
  grid-row: 3;
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
  padding: 8px 6px 8px 12px;
  box-sizing: border-box;
  -webkit-app-region: no-drag;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-utils='0'] ${ACTIONS_WRAP} {
  grid-column: 1 / -1;
  padding-right: 12px;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-actions='0'] ${ACTIONS_WRAP} {
  display: none !important;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'] ${UTILITIES_WRAP} {
  grid-column: 3;
  grid-row: 3;
  justify-self: end;
  align-self: center;
  position: static;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin: 0 !important;
  padding: 8px 12px 8px 6px;
  box-sizing: border-box;
  -webkit-app-region: no-drag;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-actions='0'][data-dsh-ctb-row-utils='1'] ${UTILITIES_WRAP} {
  grid-column: 1 / -1;
  padding-left: 12px;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-tabs='0'] ${ACTIONS_WRAP},
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-tabs='0'][data-dsh-ctb-row-utils='1'] ${UTILITIES_WRAP} {
  margin-top: 6px !important;
}
/* Keep the pinned Dynamic Island visible even when no other utility items exist. */
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-utils='0'] ${UTILITIES_WRAP} {
  display: contents !important;
}
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-utils='0'] ${NON_ISLAND_UTIL},
${MAIN_HEADER}[data-dsh-topbar-tray='open'][data-dsh-ctb-row-utils='0'] ${HEADER_MORE_BTN} {
  display: none !important;
}

@media (prefers-reduced-motion: reduce) {
  ${FRAME} .dsh-ctb-btn,
  ${MAIN_HEADER} nav[data-dsh-topbar-title-interactive] > span:last-child > span:not([aria-hidden]) {
    transition: none;
  }
}
`
