import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertEightLocaleParity,
  createMemoryStorage,
  createTestContext,
  loadClientBundle,
  type TestContext,
} from '@miorin/dsh-plugin-test-kit'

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

interface CompactTopbarPlugin {
  name?: string
  inject: string[]
  apply: (ctx: TestContext) => void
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

const { plugin } = loadClientBundle<CompactTopbarPlugin>(new URL('../client.js', import.meta.url), {
  expectedId: '@miorin/dsh-compact-topbar',
})

const { TOPBAR_SCOPE_STORAGE_KEY, createTopbarPreferences, summarizeBackgroundAttention } = plugin.__test

test('declares required top-level inject services', () => {
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'layout'])
})

test('registers locales, settings, Atlas service, and overlay without wide shadowing, then cleans up', () => {
  const ctx = createTestContext({
    services: {
      layout: {
        toggleSidebar() {},
        selectPanel() {},
      },
      sidebarRight: {
        toggleExpanded() {},
      },
    },
  })
  plugin.apply(ctx)

  assert.equal(ctx.locale.hasNamespace('dsh-compact-topbar'), true)
  assertEightLocaleParity(ctx.locale.getNamespace('dsh-compact-topbar'))

  assert.equal(ctx.get('atlas:@miorin/dsh-compact-topbar#topbar') !== undefined, true)
  assert.equal(ctx.slots.entriesOfSlot('plugins.bundle.config').length, 1)
  assert.equal(ctx.slots.entriesOfSlot('settings.general.item').length, 0)
  assert.equal(ctx.slots.entriesOfSlot('shell.overlay').length, 1)
  // Shadowing slots stay empty until the controller decides the top bar is active.
  assert.equal(ctx.slots.entriesOfSlot('shell.leading').length, 0)
  assert.equal(ctx.slots.entriesOfSlot('conversation.header.leading').length, 0)
  assert.equal(ctx.slots.entriesOfSlot('conversation.session.header.corner').length, 0)

  ctx.disposeSync()
  ctx.assertClean()
})

test('preferences default to narrow, validate writes, survive throwing storage, and sync', () => {
  const storage = createMemoryStorage()
  const prefs = createTopbarPreferences(storage)
  assert.equal(prefs.getScope(), 'narrow')
  assert.deepEqual(prefs.scope.read(), { state: 'inherited', value: 'narrow' })

  const uiEvents: string[] = []
  const atlasEvents: string[] = []
  const offUi = prefs.subscribe(() => uiEvents.push(prefs.getScope()))
  const offAtlas = prefs.scope.subscribe(() => atlasEvents.push(String(prefs.scope.read().value)))

  assert.equal(prefs.saveScope('always'), true)
  assert.equal(storage.getItem(TOPBAR_SCOPE_STORAGE_KEY), 'always')
  assert.deepEqual(prefs.scope.read(), { state: 'explicit', value: 'always' })
  assert.deepEqual(uiEvents, ['always'])
  assert.deepEqual(atlasEvents, ['always'])

  // Invalid values are rejected cleanly by the Atlas accessor.
  assert.throws(() => prefs.scope.write('tablet'), TypeError)
  assert.equal(prefs.getScope(), 'always')

  // External storage changes propagate via sync.
  storage.setItem(TOPBAR_SCOPE_STORAGE_KEY, 'narrow')
  prefs.sync(TOPBAR_SCOPE_STORAGE_KEY)
  assert.equal(prefs.getScope(), 'narrow')
  assert.deepEqual(uiEvents, ['always', 'narrow'])

  // Corrupt stored value reports unavailable in Atlas while UI falls back to narrow.
  storage.setItem(TOPBAR_SCOPE_STORAGE_KEY, 'corrupt')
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
  const brokenStorage = createMemoryStorage()
  brokenStorage.setBlocked(true)
  const broken = createTopbarPreferences(brokenStorage)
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
