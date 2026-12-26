import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const react = require('react')
const jsxRuntime = require('react/jsx-runtime')

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface TopbarPreferences {
  getScope(): 'narrow' | 'always'
  subscribe(listener: () => void): () => void
  saveScope(next: 'narrow' | 'always'): boolean
  scope: {
    read(): { state: string; value?: string; reason?: string }
    write(next: unknown): void
    subscribe(listener: () => void): () => void
  }
  sync(key: string | null): void
  dispose(): void
}

interface AttentionResult {
  waiting: number
  running: number
  completed: number
  dot: 'warning' | 'ongoing' | 'done' | null
}

let registration: {
  id: string
  factory: (req: (id: string) => unknown) => {
    name?: string
    inject: string[]
    apply: (ctx: FakeContext) => void
    __test: {
      TOPBAR_SCOPE_STORAGE_KEY: string
      createTopbarPreferences: (storage: StorageLike | undefined) => TopbarPreferences
      summarizeBackgroundAttention: (
        sessions: { byId: Record<string, unknown>; projectionsBySession?: Record<string, unknown> } | undefined,
        statuses: ReadonlyMap<string, Record<string, unknown>> | undefined,
        workspaces: { archivedSessionIds: string[] } | undefined,
        panelActive: boolean,
      ) => AttentionResult
    }
  }
}

;(globalThis as unknown as { window: unknown }).window = {
  __ModuleLoader__: {
    load(entry: typeof registration) {
      registration = entry
    },
  },
}

await import('../client.js')

assert.equal(registration!.id, '@miorin/dsh-compact-topbar')

const fakeIcon = (props: Record<string, unknown>) => react.createElement('svg', props)
const fakePrimitives = {
  IconChevronLeftOutlineRegular: fakeIcon,
  IconEllipsisOutlineRegular: fakeIcon,
  IconPanelLeftOutlineMedium: fakeIcon,
  IconPanelLeftOutlineRegular: fakeIcon,
  SegmentedControl: (props: Record<string, unknown>) => react.createElement('div', props),
  StateDot: (props: Record<string, unknown>) => react.createElement('span', props),
  Tooltip: (props: Record<string, unknown>) => react.createElement('span', props, props.children),
}

const plugin = registration!.factory((id: string) => {
  if (id === 'react') return react
  if (id === 'react/jsx-runtime') return jsxRuntime
  if (id === '@deepseek-ai/dsh-client-ui-primitives') return fakePrimitives
  throw new Error(`Unexpected module request: ${id}`)
})

const { TOPBAR_SCOPE_STORAGE_KEY, createTopbarPreferences, summarizeBackgroundAttention } = plugin.__test

interface StoredSlot {
  options: { name: string; id?: string; key?: string; order?: number; priority?: number; locale?: string }
  component: unknown
}

interface FakeContext {
  effect: (install: () => void | (() => void), label?: string) => () => void
  inject: (services: string[], callback: (scope: { sidebarRight: unknown }) => void | (() => void)) => () => void
  provide: (name: string, value: unknown) => void
  locale: {
    register: (namespace: string, labels: Record<string, Record<string, string>>) => () => void
    subscribe: (listener: () => void) => () => void
  }
  layout: {
    toggleSidebar: () => void
    selectPanel: (id: string | null) => void
  }
  slots: {
    inject: (name: string, mount: () => () => void) => () => void
    register: (options: StoredSlot['options'], component: unknown) => () => void
    entriesOfSlot: (name: string) => StoredSlot[]
    subscribe: (name: string, listener: () => void) => () => void
  }
}

function createFakeStorage(initial?: Record<string, string>) {
  const data = new Map<string, string>(Object.entries(initial ?? {}))
  const storage: StorageLike = {
    getItem: key => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => { data.set(key, value) },
  }
  return { data, storage }
}

function createFakeContext() {
  const effects: { label?: string; dispose: () => void }[] = []
  const locales = new Map<string, Record<string, Record<string, string>>>()
  const provided = new Map<string, unknown>()
  const slots = new Map<string, StoredSlot[]>()

  const ctx: FakeContext = {
    effect(install, label) {
      const cleanup = install()
      const dispose = typeof cleanup === 'function' ? cleanup : () => {}
      effects.push({ label, dispose })
      return dispose
    },
    inject(_services, callback) {
      const cleanup = callback({ sidebarRight: { toggleExpanded() {} } })
      return typeof cleanup === 'function' ? cleanup : () => {}
    },
    provide(name, value) {
      provided.set(name, value)
    },
    locale: {
      register(namespace, labels) {
        locales.set(namespace, labels)
        return () => { locales.delete(namespace) }
      },
      subscribe() {
        return () => {}
      },
    },
    layout: {
      toggleSidebar() {},
      selectPanel() {},
    },
    slots: {
      inject(_name, mount) {
        return mount()
      },
      register(options, component) {
        const entry: StoredSlot = { options, component }
        const list = slots.get(options.name) ?? []
        list.push(entry)
        slots.set(options.name, list)
        return () => {
          const current = slots.get(options.name) ?? []
          const idx = current.indexOf(entry)
          if (idx >= 0) current.splice(idx, 1)
        }
      },
      entriesOfSlot(name) {
        return [...(slots.get(name) ?? [])]
      },
      subscribe() {
        return () => {}
      },
    },
  }
  return { ctx, effects, locales, provided, slots }
}

test('declares required top-level inject services', () => {
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'layout'])
})

test('registers locales, settings, Atlas service, and overlay without wide shadowing, then cleans up', () => {
  const { ctx, effects, locales, provided, slots } = createFakeContext()
  plugin.apply(ctx)

  assert.equal(locales.has('dsh-compact-topbar'), true)
  const dict = locales.get('dsh-compact-topbar')!
  assert.deepEqual(Object.keys(dict).sort(), ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'])
  const enKeys = Object.keys(dict.en).sort()
  for (const [lang, table] of Object.entries(dict)) {
    assert.deepEqual(Object.keys(table).sort(), enKeys, `locale ${lang} must define identical keys`)
    for (const [key, value] of Object.entries(table)) {
      assert.ok(typeof value === 'string' && value.length > 0, `${lang}.${key} must be non-empty`)
    }
  }

  assert.equal(provided.has('atlas:@miorin/dsh-compact-topbar#topbar'), true)
  assert.equal((slots.get('plugins.bundle.config') ?? []).length, 1)
  assert.equal((slots.get('settings.general.item') ?? []).length, 1)
  assert.equal((slots.get('shell.overlay') ?? []).length, 1)
  // Shadowing slots stay empty until the controller decides the top bar is active.
  assert.equal((slots.get('shell.leading') ?? []).length, 0)
  assert.equal((slots.get('conversation.header.leading') ?? []).length, 0)
  assert.equal((slots.get('conversation.session.header.corner') ?? []).length, 0)

  for (const effect of [...effects].reverse()) effect.dispose()
  assert.equal(locales.has('dsh-compact-topbar'), false)
  assert.equal((slots.get('plugins.bundle.config') ?? []).length, 0)
  assert.equal((slots.get('settings.general.item') ?? []).length, 0)
  assert.equal((slots.get('shell.overlay') ?? []).length, 0)
})

test('preferences default to narrow, validate writes, survive throwing storage, and sync', () => {
  const { data, storage } = createFakeStorage()
  const prefs = createTopbarPreferences(storage)
  assert.equal(prefs.getScope(), 'narrow')
  assert.deepEqual(prefs.scope.read(), { state: 'inherited', value: 'narrow' })

  const uiEvents: string[] = []
  const atlasEvents: string[] = []
  const offUi = prefs.subscribe(() => uiEvents.push(prefs.getScope()))
  const offAtlas = prefs.scope.subscribe(() => atlasEvents.push(String(prefs.scope.read().value)))

  assert.equal(prefs.saveScope('always'), true)
  assert.equal(data.get(TOPBAR_SCOPE_STORAGE_KEY), 'always')
  assert.deepEqual(prefs.scope.read(), { state: 'explicit', value: 'always' })
  assert.deepEqual(uiEvents, ['always'])
  assert.deepEqual(atlasEvents, ['always'])

  // Invalid values are rejected cleanly by the Atlas accessor.
  assert.throws(() => prefs.scope.write('tablet'), TypeError)
  assert.equal(prefs.getScope(), 'always')

  // External storage changes propagate via sync.
  data.set(TOPBAR_SCOPE_STORAGE_KEY, 'narrow')
  prefs.sync(TOPBAR_SCOPE_STORAGE_KEY)
  assert.equal(prefs.getScope(), 'narrow')
  assert.deepEqual(uiEvents, ['always', 'narrow'])

  // Corrupt stored value reports unavailable in Atlas while UI falls back to narrow.
  data.set(TOPBAR_SCOPE_STORAGE_KEY, 'corrupt')
  prefs.sync(TOPBAR_SCOPE_STORAGE_KEY)
  assert.equal(prefs.getScope(), 'narrow')
  assert.deepEqual(prefs.scope.read(), { state: 'unavailable', reason: 'invalid' })
  assert.throws(() => prefs.scope.write('always'))

  offUi()
  offAtlas()
  prefs.dispose()
  assert.deepEqual(prefs.scope.read(), { state: 'unavailable', reason: 'inactive' })
  assert.throws(() => prefs.scope.write('narrow'))
  assert.throws(() => prefs.scope.subscribe(() => {}))

  // Throwing storage still updates current session in memory and returns false.
  const broken = createTopbarPreferences({
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
  })
  assert.equal(broken.getScope(), 'narrow')
  assert.equal(broken.saveScope('always'), false)
  assert.equal(broken.getScope(), 'always')
})

test('background attention prioritizes waiting > running > completed and excludes foreground/archived/subagent', () => {
  const sessions = {
    byId: {
      current: { id: 'current', origin: 'user', running: true, retainedBy: { mainView: 1 } },
      archived: { id: 'archived', origin: 'user', running: false },
      sub: { id: 'sub', origin: 'subagent', parentId: 'current', running: true },
      waiter: { id: 'waiter', origin: 'user', running: false },
      runner: { id: 'runner', origin: 'user', running: true },
      done: { id: 'done', origin: 'user', running: false },
    },
  }
  const statuses = new Map<string, Record<string, unknown>>([
    ['current', { pendingInteraction: { kind: 'approval' }, running: true }],
    ['archived', { pendingInteraction: { kind: 'approval' } }],
    ['waiter', { pendingInteraction: { kind: 'question' } }],
    ['runner', { running: true }],
    ['done', { completionUnread: true }],
  ])
  const workspaces = { archivedSessionIds: ['archived'] }

  // In conversation mode, `current` is excluded; `sub` and `archived` are ignored.
  assert.deepEqual(
    summarizeBackgroundAttention(sessions, statuses, workspaces, false),
    { waiting: 1, running: 1, completed: 1, dot: 'warning' },
  )

  // In global panel mode, `current` counts because the user is no longer looking at it.
  assert.deepEqual(
    summarizeBackgroundAttention(sessions, statuses, workspaces, true),
    { waiting: 2, running: 1, completed: 1, dot: 'warning' },
  )

  // Running beats unread completion.
  assert.deepEqual(
    summarizeBackgroundAttention(
      { byId: { runner: sessions.byId.runner, done: sessions.byId.done } },
      new Map([['runner', { running: true }], ['done', { completionUnread: true }]]),
      workspaces,
      false,
    ),
    { waiting: 0, running: 1, completed: 1, dot: 'ongoing' },
  )

  // Unread completion alone emits done.
  assert.deepEqual(
    summarizeBackgroundAttention(
      { byId: { done: sessions.byId.done } },
      new Map([['done', { completionUnread: true }]]),
      workspaces,
      false,
    ),
    { waiting: 0, running: 0, completed: 1, dot: 'done' },
  )

  // Empty or foreground-only activity yields null dot.
  assert.deepEqual(
    summarizeBackgroundAttention(
      { byId: { current: sessions.byId.current } },
      new Map([['current', { pendingInteraction: { kind: 'approval' } }]]),
      workspaces,
      false,
    ),
    { waiting: 0, running: 0, completed: 0, dot: null },
  )
})
