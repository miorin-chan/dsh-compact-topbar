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
  IconPanelLeftOutlineRegular,
  StateDot,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { ISidebarRight } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { PropsLocale, PropsRuntime, SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots'
import { useMediaQuery } from '@miorin/dsh-client-micro-ui/use-media'
import {
  provideAtlasPreferences,
  resolveLocalStorage,
  watchStorageKeys,
} from '@miorin/dsh-client-preferences'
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
import { PACKAGE_NAME, PluginDetailSettings } from './settings.js'
import { COMPACT_TOPBAR_CSS } from './styles.js'

const NARROW_QUERY = '(max-width: 767px)'
const FRAME_ATTR = 'data-dsh-compact-topbar'
const GLOBAL_PANEL_ATTR = 'data-dsh-compact-topbar-global-panel'
const TRAY_ATTR = 'data-dsh-topbar-tray'
const INTERACTIVE_TITLE_ATTR = 'data-dsh-topbar-title-interactive'
const SHADOW_PRIORITY = -10
const ISLAND_PLUGIN = '@deepseek-ai/dsh-client-ui-session-panel'

interface TraySnapshot {
  readonly open: boolean
  readonly hasContent: boolean
}

const INITIAL_TRAY: TraySnapshot = {
  open: false,
  hasContent: false,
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
    setHasContent(hasContent: boolean): void {
      if (state.hasContent === hasContent) return
      state = { open: hasContent && state.open, hasContent }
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

function measureTrayHeader(header: HTMLElement) {
  const hasTabs = header.querySelector('[data-conversation-tabs]') !== null
  const hasActions = hasVisibleElement(header.querySelector('[data-slot="conversation.session.header.actions"]'))
  const hasUtils = hasHeaderUtilityContent(header)
  header.setAttribute('data-dsh-ctb-row-tabs', hasTabs ? '1' : '0')
  header.setAttribute('data-dsh-ctb-row-actions', hasActions ? '1' : '0')
  header.setAttribute('data-dsh-ctb-row-utils', hasUtils ? '1' : '0')
  return hasTabs || hasActions || hasUtils
}

function clearHeaderAttrs(header: HTMLElement | null): void {
  if (header === null) return
  header.removeAttribute(TRAY_ATTR)
  header.removeAttribute('data-dsh-ctb-row-tabs')
  header.removeAttribute('data-dsh-ctb-row-actions')
  header.removeAttribute('data-dsh-ctb-row-utils')
  header.querySelector('nav')?.removeAttribute(INTERACTIVE_TITLE_ATTR)
}

// The tray tools may widen grid column 3. Track only the controls in row 1,
// including changes to the session panel while the tray is open.
function observeHeaderControls(header: HTMLElement) {
  let corner: Element | null = null
  let island: Element | null = null
  const sync = () => {
    header.style.setProperty('--dsh-ctb-corner-width', `${corner?.getBoundingClientRect().width ?? 0}px`)
    header.style.setProperty('--dsh-ctb-island-width', `${island?.getBoundingClientRect().width ?? 0}px`)
  }
  const observer = new ResizeObserver(sync)
  return {
    refresh() {
      const nextCorner = header.querySelector('[data-conversation-header-corner]')
      const nextIsland = header.querySelector(`[data-plugin="${ISLAND_PLUGIN}"] [data-session-panel-toggle]`)
      if (nextCorner === corner && nextIsland === island) return
      observer.disconnect()
      corner = nextCorner
      island = nextIsland
      if (corner) observer.observe(corner)
      if (island) observer.observe(island)
      sync()
    },
    dispose() {
      observer.disconnect()
      header.style.removeProperty('--dsh-ctb-corner-width')
      header.style.removeProperty('--dsh-ctb-island-width')
    },
  }
}

function isInsideOpenPopover(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest('[role="menu"], [role="dialog"], [role="listbox"], [data-slot-factory="contextMenu.menu"]') !== null
}

function resolvePanelTitle(ctx: PluginContext, panelId: string): string {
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
  readonly ctx: PluginContext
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

function CompactHeaderLeading({ tray, t }: PropsRuntime<'conversation.header.leading'> & PropsLocale<typeof NS> & { readonly tray: TrayStore }): ReactNode {
  const [title, setTitle] = useState<HTMLElement | null>(null)
  const markerRef = useRef<HTMLSpanElement>(null)
  const trayState = useSyncExternalStore(tray.subscribe, tray.getSnapshot)

  useLayoutEffect(() => {
    const header = markerRef.current?.closest('header') ?? null
    if (header === null) return
    const controls = observeHeaderControls(header)
    const syncMeta = () => {
      controls.refresh()
      const hasContent = measureTrayHeader(header)
      tray.setHasContent(hasContent)
      const nav = header.querySelector('nav')
      if (nav !== null) {
        if (hasContent) nav.setAttribute(INTERACTIVE_TITLE_ATTR, '')
        else nav.removeAttribute(INTERACTIVE_TITLE_ATTR)
      }
      setTitle(hasContent ? nav?.querySelector<HTMLElement>(':scope > span:last-child') ?? null : null)
    }
    syncMeta()
    const Observer = header.ownerDocument?.defaultView?.MutationObserver
      ?? (typeof MutationObserver === 'function' ? MutationObserver : undefined)
    const observer = Observer !== undefined ? new Observer(syncMeta) : undefined
    observer?.observe(header, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    })
    return () => {
      observer?.disconnect()
      controls.dispose()
      clearHeaderAttrs(header)
      tray.reset()
    }
  }, [tray])

  // The native crumb is already focusable for its context menu. Keep the
  // subagent's separate menu button (and its keyboard events) intact.
  useLayoutEffect(() => {
    if (!title) return
    const hasSwitcher = !!title.querySelector('[data-subagent-action] button')
    const attrs = ['role', 'tabindex', 'aria-expanded', 'aria-label', 'aria-description', 'aria-keyshortcuts'] as const
    const original = attrs.map(key => [key, title.getAttribute(key)] as const)
    const action = trayState.open ? t('trayClose') : t('trayOpen')
    if (hasSwitcher) {
      // A button role would hide the native switcher from assistive technology.
      title.setAttribute('role', 'group')
      title.setAttribute('aria-label', action)
    } else {
      title.setAttribute('role', 'button')
      title.setAttribute('aria-expanded', String(trayState.open))
      title.setAttribute('aria-description', action)
    }
    title.tabIndex = 0
    title.setAttribute('aria-keyshortcuts', 'Enter Space')
    const onKey = (event: KeyboardEvent) => {
      if (event.target !== title || (event.key !== 'Enter' && event.key !== ' ')) return
      event.preventDefault()
      if (!event.repeat) tray.toggle()
    }
    title.addEventListener('keydown', onKey)
    return () => {
      title.removeEventListener('keydown', onKey)
      for (const [key, value] of original) {
        if (value === null) title.removeAttribute(key)
        else title.setAttribute(key, value)
      }
    }
  }, [title, tray, trayState.open, t])

  useLayoutEffect(() => {
    const header = markerRef.current?.closest('header') ?? null
    if (header === null) return
    header.setAttribute(TRAY_ATTR, trayState.open && trayState.hasContent ? 'open' : 'closed')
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
      if (!title?.contains(target)) return
      // DSH wraps the subagent label and its arrow in one native switcher.
      // Only the text opens the tray. Leave the arrow and keyboard click to DSH.
      if (target.closest('[data-subagent-action] button > span')) {
        event.stopPropagation()
      } else if (target.closest('button, a, [role=menuitem]')) return
      tray.toggle()
    }
    header.addEventListener('click', onHeaderClick)
    return () => { header.removeEventListener('click', onHeaderClick) }
  }, [tray, title])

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
    doc.addEventListener('pointerdown', onPointerDown, true)
    doc.addEventListener('keydown', onKeyDown)
    return () => {
      doc.removeEventListener('pointerdown', onPointerDown, true)
      doc.removeEventListener('keydown', onKeyDown)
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

  // Close the tray whenever the user switches to another conversation.
  useEffect(() => {
    tray.setOpen(false)
  }, [sessionId, tray])

  const rightLabel = frame.rightbarExpanded ? t('rightClose') : t('rightOpen')

  return (
    <div ref={cornerRef} className="dsh-ctb-corner" data-atlas-landmark="compact-topbar">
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
  readonly ctx: PluginContext
  readonly preferences: TopbarPreferences
  readonly tray: TrayStore
  readonly getSidebarRight: () => ISidebarRight | undefined
}): ReactNode {
  const markerRef = useRef<HTMLSpanElement>(null)
  const scope: TopbarScope = useSyncExternalStore(preferences.subscribe, preferences.getScope)
  const frameState = useFrameState(markerRef)
  const narrowMedia = useMediaQuery(NARROW_QUERY)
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
      locale: NS,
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
export const inject = ['slots', 'locale', 'layout'] satisfies (keyof Context)[]
type PluginContext = Pick<Context, (typeof inject)[number] | 'effect' | 'inject' | 'provide'>

export function apply(ctx: PluginContext): void {
  const preferences = createTopbarPreferences(resolveLocalStorage())
  const tray = createTrayStore()
  let sidebarRight: ISidebarRight | undefined

  ctx.effect(() => () => {
    preferences.dispose()
    tray.reset()
  }, `${NS}: state`)

  ctx.inject(['sidebarRight'], (scope: Pick<Context, 'sidebarRight'>) => {
    sidebarRight = scope.sidebarRight
    return () => { sidebarRight = undefined }
  })

  provideAtlasPreferences(ctx, PACKAGE_NAME, 'topbar', { scope: preferences.scope })
  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)

  ctx.effect(
    () => watchStorageKeys([TOPBAR_SCOPE_STORAGE_KEY], key => preferences.sync(key)),
    `${NS}: storage`,
  )

  ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PACKAGE_NAME,
    locale: NS,
  }, ({ view, t }) => view === 'page' && (
    <PluginDetailSettings preferences={preferences} t={t} />
  ))), `${NS}: plugin-settings`)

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
