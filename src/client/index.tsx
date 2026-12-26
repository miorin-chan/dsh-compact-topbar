/**
 * Browser half of `@miorin/dsh-compact-topbar`.
 *
 * Consolidates DSH's fragmented top-bar chrome into a single 44 px row on
 * narrow screens (or at every window width when set to `'always'`), keeping
 * React-owned header nodes in place and rearranging them via CSS Grid so
 * badges, menus, Dynamic Island, and view tabs stay live inside an on-demand
 * popover tray.
 *
 * Host DOM markers verified against DSH `ui-layout` and `ui-conversation`:
 * `[data-shell-overlay]`, `[data-shell-leading]`, `[data-sidebar-drawer]`,
 * `[data-sidebar-collapsed]`, `[data-rightbar-col]`, `[data-rightbar-collapsed]`,
 * `[data-slot="conversation.header"]`, `[data-slot="conversation.session.header"]`,
 * `[data-slot="conversation.session.header.actions"]`,
 * `[data-slot="conversation.session.header.utilities"]`,
 * `[data-conversation-header-corner]`, `[data-conversation-tabs]`,
 * `[data-session-panel-toggle]`, and `[data-dsh-blank-header-anchor]`.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { SessionListState } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-shortcuts/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  IconChevronLeftOutlineRegular,
  IconEllipsisOutlineRegular,
  IconPanelLeftOutlineRegular,
  StateDot,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { ISidebarRight } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { PropsLocale, PropsRuntime, SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { summarizeBackgroundAttention, type SessionStatusMap } from './attention.js'
import { LABELS, NS } from './labels.js'
import {
  TOPBAR_SCOPE_STORAGE_KEY,
  createTopbarPreferences,
  type TopbarPreferences,
  type TopbarScope,
} from './preferences.js'
import { GeneralSettings, PACKAGE_NAME, PluginDetailSettings } from './settings.js'
import { COMPACT_TOPBAR_CSS } from './styles.js'

const NARROW_QUERY = '(max-width: 767px)'
const FRAME_ATTR = 'data-dsh-compact-topbar'
const GLOBAL_PANEL_ATTR = 'data-dsh-compact-topbar-global-panel'
const TRAY_ATTR = 'data-dsh-topbar-tray'
const INTERACTIVE_TITLE_ATTR = 'data-dsh-topbar-title-interactive'
const SHADOW_PRIORITY = -10
const DEFAULT_VIEW_TAB_INDEX = 0
const ISLAND_PLUGIN = '@deepseek-ai/dsh-client-ui-session-panel'

interface TraySnapshot {
  readonly open: boolean
  readonly hasContent: boolean
  readonly nonDefaultView: boolean
}

const INITIAL_TRAY: TraySnapshot = {
  open: false,
  hasContent: false,
  nonDefaultView: false,
}

function createTrayStore() {
  let state: TraySnapshot = INITIAL_TRAY
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of [...listeners]) listener()
  }
  return {
    getSnapshot: (): TraySnapshot => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    setOpen(open: boolean): void {
      if (state.open === open) return
      state = { ...state, open }
      emit()
    },
    toggle(): void {
      if (!state.hasContent) return
      state = { ...state, open: !state.open }
      emit()
    },
    setMeta(hasContent: boolean, nonDefaultView: boolean): void {
      const nextOpen = hasContent ? state.open : false
      if (
        state.hasContent === hasContent
        && state.nonDefaultView === nonDefaultView
        && state.open === nextOpen
      ) return
      state = { open: nextOpen, hasContent, nonDefaultView }
      emit()
    },
    reset(): void {
      if (state === INITIAL_TRAY) return
      state = INITIAL_TRAY
      emit()
    },
  }
}

type TrayStore = ReturnType<typeof createTrayStore>

interface FrameSnapshot {
  readonly drawer: boolean
  readonly sidebarCollapsed: boolean
  readonly rightbarExpanded: boolean
}

const DEFAULT_FRAME: FrameSnapshot = {
  drawer: false,
  sidebarCollapsed: false,
  rightbarExpanded: false,
}

function sameFrame(left: FrameSnapshot, right: FrameSnapshot): boolean {
  return left.drawer === right.drawer
    && left.sidebarCollapsed === right.sidebarCollapsed
    && left.rightbarExpanded === right.rightbarExpanded
}

function findAppFrame(element: Element | null | undefined): HTMLElement | null {
  const fromEl = element?.closest?.('[data-shell-overlay]')?.parentElement
  if (fromEl) return fromEl
  if (typeof document === 'undefined') return null
  return document.querySelector<HTMLElement>('[data-shell-overlay]')?.parentElement ?? null
}

function readFrameState(frame: HTMLElement | null): FrameSnapshot {
  if (frame === null) return DEFAULT_FRAME
  const drawer = frame.hasAttribute('data-sidebar-drawer')
  const sidebarCollapsed = frame.hasAttribute('data-sidebar-collapsed')
  const rightbarExpanded = !frame.hasAttribute('data-rightbar-collapsed')
    || frame.hasAttribute('data-rightbar-fullscreen')
  return { drawer, sidebarCollapsed, rightbarExpanded }
}

function useFrameState(anchorRef?: { readonly current: HTMLElement | null }): FrameSnapshot {
  const [snapshot, setSnapshot] = useState<FrameSnapshot>(() => readFrameState(findAppFrame(anchorRef?.current)))
  useLayoutEffect(() => {
    const frame = findAppFrame(anchorRef?.current)
    if (frame === null) return
    const sync = () => {
      const next = readFrameState(frame)
      setSnapshot(prev => (sameFrame(prev, next) ? prev : next))
    }
    sync()
    const Observer = frame.ownerDocument?.defaultView?.MutationObserver
      ?? (typeof MutationObserver === 'function' ? MutationObserver : undefined)
    if (Observer === undefined) return
    const observer = new Observer(sync)
    observer.observe(frame, {
      attributes: true,
      attributeFilter: [
        'data-sidebar-drawer',
        'data-sidebar-collapsed',
        'data-rightbar-collapsed',
        'data-rightbar-fullscreen',
      ],
    })
    return () => { observer.disconnect() }
  }, [anchorRef])
  return snapshot
}

function useNarrowMedia(): boolean {
  const [narrow, setNarrow] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia(NARROW_QUERY).matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(NARROW_QUERY)
    const sync = () => { setNarrow(mql.matches) }
    sync()
    mql.addEventListener?.('change', sync)
    return () => { mql.removeEventListener?.('change', sync) }
  }, [])
  return narrow
}

function readableStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

const EMPTY_STATUSES: SessionStatusMap = new Map()
const NOOP_SUBSCRIBE = (): (() => void) => () => {}

function useEmptyStatuses<Selected>(selector: (value: SessionStatusMap) => Selected): Selected {
  useSyncExternalStore(NOOP_SUBSCRIBE, () => EMPTY_STATUSES, () => EMPTY_STATUSES)
  return selector(EMPTY_STATUSES)
}

function hasVisibleElement(root: Element | null, skipPlugin?: string): boolean {
  if (root === null) return false
  for (const child of root.children) {
    if (skipPlugin !== undefined && child.getAttribute('data-plugin') === skipPlugin) continue
    const tag = child.tagName
    if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'TEMPLATE') continue
    if (child.hasAttribute('hidden')) continue
    if (child.hasAttribute('data-slot') || child.hasAttribute('data-slot-item') || child.hasAttribute('data-slot-factory')) {
      if (hasVisibleElement(child, skipPlugin)) return true
      continue
    }
    return true
  }
  return false
}

function hasHeaderUtilityContent(header: HTMLElement): boolean {
  const utilitiesSlot = header.querySelector('[data-slot="conversation.session.header.utilities"]')
  if (hasVisibleElement(utilitiesSlot, ISLAND_PLUGIN)) return true
  const moreFactory = utilitiesSlot?.parentElement?.querySelector('[data-slot-factory="contextMenu.button"]') ?? null
  return hasVisibleElement(moreFactory)
}

function hasNonDefaultActiveTab(header: HTMLElement): boolean {
  const tabs = header.querySelectorAll<HTMLButtonElement>('[data-conversation-tabs] [role="tab"]')
  if (tabs.length === 0) return false
  // The default fixed view always sits at index 0; false covers both visible
  // non-default tabs and tabs folded into ConversationSession's More menu.
  return tabs[DEFAULT_VIEW_TAB_INDEX]?.getAttribute('aria-selected') === 'false'
}

function measureTrayHeader(header: HTMLElement) {
  const hasTabs = header.querySelector('[data-conversation-tabs]') !== null
  const hasActions = hasVisibleElement(header.querySelector('[data-slot="conversation.session.header.actions"]'))
  const hasUtils = hasHeaderUtilityContent(header)
  header.setAttribute('data-dsh-ctb-row-tabs', hasTabs ? '1' : '0')
  header.setAttribute('data-dsh-ctb-row-actions', hasActions ? '1' : '0')
  header.setAttribute('data-dsh-ctb-row-utils', hasUtils ? '1' : '0')
  return {
    hasContent: hasTabs || hasActions || hasUtils,
    nonDefaultView: hasNonDefaultActiveTab(header),
  }
}

function clearHeaderAttrs(header: HTMLElement | null): void {
  if (header === null) return
  header.removeAttribute(TRAY_ATTR)
  header.removeAttribute('data-dsh-ctb-row-tabs')
  header.removeAttribute('data-dsh-ctb-row-actions')
  header.removeAttribute('data-dsh-ctb-row-utils')
  header.style.removeProperty('--dsh-ctb-island-right')
  header.style.removeProperty('--dsh-ctb-island-reserve')
  header.querySelector('nav')?.removeAttribute(INTERACTIVE_TITLE_ATTR)
}

function syncIslandReserve(header: HTMLElement, open: boolean): void {
  if (!open) {
    header.style.removeProperty('--dsh-ctb-island-right')
    header.style.removeProperty('--dsh-ctb-island-reserve')
    return
  }
  const island = header.querySelector<HTMLElement>(`[data-plugin="${ISLAND_PLUGIN}"] [data-session-panel-toggle]`)
  if (island === null) {
    header.style.removeProperty('--dsh-ctb-island-right')
    header.style.removeProperty('--dsh-ctb-island-reserve')
    return
  }
  const corner = header.querySelector<HTMLElement>('[data-conversation-header-corner]')
  const headerRect = header.getBoundingClientRect()
  const cornerRect = corner?.getBoundingClientRect()
  const islandRect = island.getBoundingClientRect()
  const rightPad = cornerRect && headerRect.width > 0
    ? Math.max(10, Math.ceil(headerRect.right - cornerRect.left + 4))
    : 86
  const reserve = islandRect.width > 0 ? Math.ceil(islandRect.width + 6) : 0
  header.style.setProperty('--dsh-ctb-island-right', `${rightPad}px`)
  header.style.setProperty('--dsh-ctb-island-reserve', `${reserve}px`)
}

function isInsideOpenPopover(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest('[role="menu"], [role="dialog"], [role="listbox"], [data-slot-factory="contextMenu.menu"]') !== null
}

function resolvePanelTitle(ctx: Context, panelId: string): string {
  const entries = ctx.slots.entriesOfSlot('sidebar.panellist')
  const match = entries.find(entry => entry.options.id === panelId)
  const label = match?.options.label
  if (typeof label === 'function') {
    const resolved = label()
    if (typeof resolved === 'string' && resolved.trim() !== '') return resolved
  } else if (typeof label === 'string' && label.trim() !== '') {
    return label
  }
  return panelId
}

function useBackgroundAttention(
  useSessions: PropsRuntime<'shell.overlay'>['useSessions'],
  useWorkspaces: PropsRuntime<'shell.overlay'>['useWorkspaces'],
  useSessionStatus: SnapshotSelectorHook<SessionStatusMap> | undefined,
  panelActive: boolean,
) {
  const sessions = useSessions((state: SessionListState) => state)
  const workspaces = useWorkspaces((state: WorkspaceSnapshot) => state)
  const selectStatuses = typeof useSessionStatus === 'function' ? useSessionStatus : useEmptyStatuses
  const statuses = selectStatuses((value: SessionStatusMap) => value)
  return useMemo(
    () => summarizeBackgroundAttention(sessions, statuses, workspaces, panelActive),
    [sessions, statuses, workspaces, panelActive],
  )
}

function formatAttentionText(
  waiting: number,
  running: number,
  completed: number,
  t: PropsLocale<typeof NS>['t'],
): string {
  const parts: string[] = []
  if (waiting > 0) parts.push(t('attentionWaiting', { n: waiting }))
  if (running > 0) parts.push(t('attentionRunning', { n: running }))
  if (completed > 0) parts.push(t('attentionCompleted', { n: completed }))
  return parts.join(t('attentionSeparator'))
}

interface ActiveSlotProps {
  readonly ctx: Context
  readonly tray: TrayStore
  readonly getSidebarRight: () => ISidebarRight | undefined
}

function CompactLeadingBar(
  props: PropsRuntime<'shell.leading'>
    & PropsLocale<typeof NS>
    & ActiveSlotProps
    & { readonly useSessionStatus?: SnapshotSelectorHook<SessionStatusMap> | undefined },
): ReactNode {
  const { ctx, t, usePanelInfo, useSessions, useWorkspaces, useSessionStatus } = props
  const rootRef = useRef<HTMLDivElement>(null)
  const frame = useFrameState(rootRef)
  const activePanelId = usePanelInfo(info => info.activePanelId)
  const panelActive = activePanelId !== null
  const attention = useBackgroundAttention(useSessions, useWorkspaces, useSessionStatus, panelActive)
  const [panelRevision, setPanelRevision] = useState(0)

  useEffect(() => {
    const bump = () => { setPanelRevision(v => v + 1) }
    const offSlots = ctx.slots.subscribe('sidebar.panellist', bump)
    const offLocale = ctx.locale.subscribe(bump)
    return () => {
      offSlots()
      offLocale()
    }
  }, [ctx])

  const panelTitle = useMemo(
    () => (activePanelId === null ? '' : resolvePanelTitle(ctx, activePanelId)),
    // Re-evaluate label when sidebar.panellist or locale updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, activePanelId, panelRevision],
  )

  const summary = formatAttentionText(attention.waiting, attention.running, attention.completed, t)
  const sidebarLabel = summary === '' ? t('openSidebar') : `${t('openSidebar')} (${summary})`

  const sidebarButton = (
    <Tooltip label={sidebarLabel} side="bottom" delayMs={500} portal>
      <button
        data-sidebar-opener=""
        type="button"
        className="dsh-ctb-btn"
        aria-label={sidebarLabel}
        onClick={() => { ctx.layout.toggleSidebar() }}
      >
        <IconPanelLeftOutlineRegular size={16} />
        {frame.sidebarCollapsed && attention.dot !== null && (
          <span className="dsh-ctb-dot-wrap" data-dsh-topbar-attention-dot={attention.dot} aria-hidden="true">
            <StateDot state={attention.dot} size={7} />
          </span>
        )}
      </button>
    </Tooltip>
  )

  if (activePanelId === null) {
    return (
      <div ref={rootRef} data-dsh-compact-topbar-leading="">
        {sidebarButton}
      </div>
    )
  }

  return (
    <div ref={rootRef} className="dsh-ctb-panel-bar" data-dsh-compact-topbar-panel-bar="">
      {sidebarButton}
      <Tooltip label={t('backToConversation')} side="bottom" delayMs={500} portal>
        <button
          data-dsh-topbar-back=""
          type="button"
          className="dsh-ctb-btn"
          aria-label={t('backToConversation')}
          onClick={() => { ctx.layout.selectPanel(null) }}
        >
          <IconChevronLeftOutlineRegular size={16} />
        </button>
      </Tooltip>
      <span className="dsh-ctb-panel-title">{panelTitle}</span>
    </div>
  )
}

function CompactHeaderLeading({ tray }: PropsRuntime<'conversation.header.leading'> & { readonly tray: TrayStore }): ReactNode {
  const markerRef = useRef<HTMLSpanElement>(null)
  const trayState = useSyncExternalStore(tray.subscribe, tray.getSnapshot)

  useLayoutEffect(() => {
    const header = markerRef.current?.closest('header') ?? null
    if (header === null) return
    const syncMeta = () => {
      const { hasContent, nonDefaultView } = measureTrayHeader(header)
      tray.setMeta(hasContent, nonDefaultView)
      const nav = header.querySelector('nav')
      if (nav !== null) {
        if (hasContent) nav.setAttribute(INTERACTIVE_TITLE_ATTR, '')
        else nav.removeAttribute(INTERACTIVE_TITLE_ATTR)
      }
    }
    syncMeta()
    const Observer = header.ownerDocument?.defaultView?.MutationObserver
      ?? (typeof MutationObserver === 'function' ? MutationObserver : undefined)
    const observer = Observer !== undefined ? new Observer(syncMeta) : undefined
    observer?.observe(header, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'hidden'],
    })
    return () => {
      observer?.disconnect()
      clearHeaderAttrs(header)
      tray.reset()
    }
  }, [tray])

  useLayoutEffect(() => {
    const header = markerRef.current?.closest('header') ?? null
    if (header === null) return
    if (trayState.open && trayState.hasContent) {
      // Measure Dynamic Island before flipping to absolute positioning.
      syncIslandReserve(header, true)
      header.setAttribute(TRAY_ATTR, 'open')
    } else {
      header.setAttribute(TRAY_ATTR, 'closed')
      syncIslandReserve(header, false)
    }
  }, [trayState.open, trayState.hasContent])

  useEffect(() => {
    const header = markerRef.current?.closest('header') ?? null
    if (header === null) return
    const onHeaderClick = (event: MouseEvent) => {
      if (event.button !== 0) return
      const target = event.target
      if (!(target instanceof Element)) return
      const tab = target.closest('[data-conversation-tabs] [role="tab"]')
      if (tab !== null && header.contains(tab)) {
        // Let the tab click select the view first, then close the tray.
        queueMicrotask(() => { tray.setOpen(false) })
        return
      }
      const nav = header.querySelector('nav')
      if (nav === null || !nav.contains(target)) return
      // Ancestor breadcrumb buttons and lineage switchers keep their own actions.
      if (target.closest('button, a, [role="button"], [role="menuitem"]') !== null) return
      const lastSeg = nav.querySelector(':scope > span:last-child')
      const onCurrentTitle = lastSeg !== null && lastSeg.contains(target)
      const onFallbackTitle = target.parentElement === nav && target.tagName === 'SPAN'
      if (onCurrentTitle || onFallbackTitle) {
        tray.toggle()
      }
    }
    header.addEventListener('click', onHeaderClick)
    return () => { header.removeEventListener('click', onHeaderClick) }
  }, [tray])

  useEffect(() => {
    if (!trayState.open) return
    const header = markerRef.current?.closest('header') ?? null
    const doc = header?.ownerDocument ?? document
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (header?.contains(target)) return
      if (isInsideOpenPopover(target)) return
      tray.setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      tray.setOpen(false)
    }
    const onResize = () => {
      if (header !== null) syncIslandReserve(header, true)
    }
    doc.addEventListener('pointerdown', onPointerDown, true)
    doc.addEventListener('keydown', onKeyDown)
    doc.defaultView?.addEventListener('resize', onResize)
    return () => {
      doc.removeEventListener('pointerdown', onPointerDown, true)
      doc.removeEventListener('keydown', onKeyDown)
      doc.defaultView?.removeEventListener('resize', onResize)
    }
  }, [tray, trayState.open])

  return (
    <>
      <span ref={markerRef} hidden />
      {trayState.open && trayState.hasContent && (
        <div className="dsh-ctb-tray-card" data-dsh-topbar-tray-card="" aria-hidden="true" />
      )}
    </>
  )
}

function CompactHeaderCorner(
  props: PropsRuntime<'conversation.session.header.corner'> & PropsLocale<typeof NS> & ActiveSlotProps,
): ReactNode {
  const { sessionId, tray, getSidebarRight, t } = props
  const cornerRef = useRef<HTMLDivElement>(null)
  const frame = useFrameState(cornerRef)
  const trayState = useSyncExternalStore(tray.subscribe, tray.getSnapshot)

  // Close the tray whenever the user switches to another conversation.
  useEffect(() => {
    tray.setOpen(false)
  }, [sessionId, tray])

  const trayLabel = trayState.open ? t('trayClose') : t('trayOpen')
  const rightLabel = frame.rightbarExpanded ? t('rightClose') : t('rightOpen')

  return (
    <div ref={cornerRef} className="dsh-ctb-corner" data-atlas-landmark="compact-topbar">
      {trayState.hasContent && (
        <Tooltip label={trayLabel} side="bottom" delayMs={500} portal>
          <button
            type="button"
            className="dsh-ctb-btn"
            data-dsh-topbar-tray-toggle=""
            data-open={trayState.open || undefined}
            aria-label={trayLabel}
            aria-expanded={trayState.open}
            onClick={() => { tray.toggle() }}
          >
            <IconEllipsisOutlineRegular size={16} />
            {!trayState.open && trayState.nonDefaultView && (
              <span className="dsh-ctb-view-dot" aria-hidden="true" />
            )}
          </button>
        </Tooltip>
      )}
      <Tooltip label={rightLabel} side="bottom" delayMs={500} portal>
        <button
          type="button"
          className="dsh-ctb-btn"
          data-sidebar-right-expand=""
          aria-label={rightLabel}
          aria-expanded={frame.rightbarExpanded}
          onClick={() => { getSidebarRight()?.toggleExpanded() }}
        >
          <IconPanelLeftOutlineRegular className="dsh-ctb-right-icon" size={16} />
        </button>
      </Tooltip>
    </div>
  )
}

function CompactTopbarController({
  ctx,
  preferences,
  tray,
  getSidebarRight,
  usePanelInfo,
}: PropsRuntime<'shell.overlay'> & {
  readonly ctx: Context
  readonly preferences: TopbarPreferences
  readonly tray: TrayStore
  readonly getSidebarRight: () => ISidebarRight | undefined
}): ReactNode {
  const markerRef = useRef<HTMLSpanElement>(null)
  const scope: TopbarScope = useSyncExternalStore(preferences.subscribe, preferences.getScope)
  const frameState = useFrameState(markerRef)
  const narrowMedia = useNarrowMedia()
  const activePanelId = usePanelInfo(info => info.activePanelId)
  const active = scope === 'always' || frameState.drawer || narrowMedia

  useLayoutEffect(() => {
    const frame = findAppFrame(markerRef.current)
    if (frame === null) return
    if (active) {
      frame.setAttribute(FRAME_ATTR, scope)
      if (activePanelId !== null) frame.setAttribute(GLOBAL_PANEL_ATTR, '')
      else frame.removeAttribute(GLOBAL_PANEL_ATTR)
    } else {
      frame.removeAttribute(FRAME_ATTR)
      frame.removeAttribute(GLOBAL_PANEL_ATTR)
    }
    return () => {
      frame.removeAttribute(FRAME_ATTR)
      frame.removeAttribute(GLOBAL_PANEL_ATTR)
    }
  }, [active, scope, activePanelId])

  useEffect(() => {
    if (!active) {
      tray.reset()
      return
    }
    const disposers: (() => void)[] = []
    disposers.push(ctx.slots.inject('shell.leading', () => ctx.slots.register({
      name: 'shell.leading',
      priority: SHADOW_PRIORITY,
      locale: NS,
    }, props => (
      <CompactLeadingBar
        {...(props as PropsRuntime<'shell.leading'> & PropsLocale<typeof NS> & { readonly useSessionStatus?: SnapshotSelectorHook<SessionStatusMap> | undefined })}
        ctx={ctx}
        tray={tray}
        getSidebarRight={getSidebarRight}
      />
    ))))
    disposers.push(ctx.slots.inject('conversation.header.leading', () => ctx.slots.register({
      name: 'conversation.header.leading',
    }, props => (
      <CompactHeaderLeading {...props} tray={tray} />
    ))))
    disposers.push(ctx.slots.inject('conversation.session.header.corner', () => ctx.slots.register({
      name: 'conversation.session.header.corner',
      priority: SHADOW_PRIORITY,
      locale: NS,
    }, props => (
      <CompactHeaderCorner {...props} ctx={ctx} tray={tray} getSidebarRight={getSidebarRight} />
    ))))
    return () => {
      for (const dispose of disposers.reverse()) dispose()
      tray.reset()
    }
  }, [active, ctx, tray, getSidebarRight])

  return (
    <>
      <span ref={markerRef} hidden />
      {active && <style>{COMPACT_TOPBAR_CSS}</style>}
    </>
  )
}

export const name = PACKAGE_NAME
export const inject = ['slots', 'locale', 'layout']

export function apply(ctx: Context): void {
  const preferences = createTopbarPreferences(readableStorage())
  const tray = createTrayStore()
  let sidebarRight: ISidebarRight | undefined

  ctx.effect(() => () => {
    preferences.dispose()
    tray.reset()
  }, `${NS}: state`)

  ctx.inject(['sidebarRight'], (scope) => {
    sidebarRight = scope.sidebarRight
    return () => { sidebarRight = undefined }
  })

  ctx.provide(`atlas:${PACKAGE_NAME}#topbar`, { version: 1, scope: preferences.scope })
  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)

  ctx.effect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {}
    const onStorage = (event: StorageEvent) => {
      if (event.key === TOPBAR_SCOPE_STORAGE_KEY || event.key === null) preferences.sync(event.key)
    }
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener('storage', onStorage) }
  }, `${NS}: storage`)

  ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PACKAGE_NAME,
    locale: NS,
  }, ({ view, t }) => (
    <PluginDetailSettings view={view} preferences={preferences} t={t} />
  ))), `${NS}: plugin-settings`)

  ctx.effect(() => ctx.slots.inject('settings.general.item', () => ctx.slots.register({
    name: 'settings.general.item',
    id: `${NS}.scope`,
    order: 16,
    locale: NS,
  }, ({ t }) => (
    <GeneralSettings preferences={preferences} t={t} />
  ))), `${NS}: general-settings`)

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: NS,
  }, props => (
    <CompactTopbarController
      {...props}
      ctx={ctx}
      preferences={preferences}
      tray={tray}
      getSidebarRight={() => sidebarRight}
    />
  ))), `${NS}: overlay`)
}

export const __test = {
  TOPBAR_SCOPE_STORAGE_KEY,
  createTopbarPreferences,
  summarizeBackgroundAttention,
}
