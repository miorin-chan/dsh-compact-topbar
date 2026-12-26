/**
 * Device-scoped activation preference for `@miorin/dsh-compact-topbar`.
 *
 * Defaults to `'narrow'` so wide desktop windows keep DSH's native header
 * chrome unless the user explicitly opts into `'always'`.
 */

export const TOPBAR_SCOPE_STORAGE_KEY = 'dsh.compact-topbar.scope.v1'

export type TopbarScope = 'narrow' | 'always'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type SavedScope =
  | { readonly state: 'explicit'; readonly value: TopbarScope }
  | { readonly state: 'inherited'; readonly value: TopbarScope }
  | { readonly state: 'unavailable'; readonly reason: 'storage' | 'invalid' | 'inactive' }

export function isTopbarScope(value: unknown): value is TopbarScope {
  return value === 'narrow' || value === 'always'
}

function sameSaved(left: SavedScope, right: SavedScope): boolean {
  if (left.state !== right.state) return false
  return left.state === 'unavailable'
    ? right.state === 'unavailable' && left.reason === right.reason
    : right.state !== 'unavailable' && left.value === right.value
}

function displayedScope(saved: SavedScope): TopbarScope {
  return saved.state === 'unavailable' ? 'narrow' : saved.value
}

function notifySet(listeners: Set<() => void>): void {
  for (const listener of [...listeners]) {
    if (!listeners.has(listener)) continue
    try {
      listener()
    } catch {
      // A detached consumer must not cancel a confirmed preference update.
    }
  }
}

export function createTopbarPreferences(storage: StorageLike | undefined) {
  const readStored = (): SavedScope => {
    try {
      const raw = storage?.getItem(TOPBAR_SCOPE_STORAGE_KEY)
      if (raw === null) return { state: 'inherited', value: 'narrow' }
      if (raw === undefined) return { state: 'unavailable', reason: 'storage' }
      return isTopbarScope(raw)
        ? { state: 'explicit', value: raw }
        : { state: 'unavailable', reason: 'invalid' }
    } catch {
      return { state: 'unavailable', reason: 'storage' }
    }
  }

  let saved: SavedScope = readStored()
  let current: TopbarScope = displayedScope(saved)
  let active = true
  const uiListeners = new Set<() => void>()
  const atlasListeners = new Set<() => void>()

  const publish = (nextSaved: SavedScope, nextCurrent: TopbarScope): void => {
    const savedChanged = !sameSaved(nextSaved, saved)
    const uiChanged = nextCurrent !== current
    saved = nextSaved
    current = nextCurrent
    if (uiChanged) notifySet(uiListeners)
    if (savedChanged) notifySet(atlasListeners)
  }

  const persist = (next: TopbarScope): boolean => {
    if (!storage) return false
    try {
      storage.setItem(TOPBAR_SCOPE_STORAGE_KEY, next)
    } catch {
      return false
    }
    return true
  }

  const scopeAccessor = {
    read(): SavedScope {
      return active ? readStored() : { state: 'unavailable', reason: 'inactive' }
    },
    write(next: unknown): void {
      if (!active) throw new Error('Inactive scope preference')
      if (!isTopbarScope(next)) throw new TypeError(`Invalid scope preference: ${String(next)}`)
      const before = readStored()
      if (before.state === 'unavailable') throw new Error('Scope preference storage unavailable')
      if (before.state !== 'explicit' || before.value !== next) {
        if (!persist(next)) throw new Error('Scope preference write failed')
      }
      const after = readStored()
      if (!active || after.state !== 'explicit' || after.value !== next) {
        throw new Error('Scope preference write unverified')
      }
      publish(after, after.value)
    },
    subscribe(listener: () => void): () => void {
      if (!active) throw new Error('Inactive scope preference')
      atlasListeners.add(listener)
      return () => { atlasListeners.delete(listener) }
    },
  }

  return {
    getScope: (): TopbarScope => current,
    subscribe(listener: () => void): () => void {
      uiListeners.add(listener)
      return () => { uiListeners.delete(listener) }
    },
    saveScope(next: TopbarScope): boolean {
      if (!isTopbarScope(next)) return false
      const persisted = persist(next)
      const nextSaved = persisted ? readStored() : saved
      // Still apply in-memory for this session when browser storage is blocked.
      publish(nextSaved, next)
      return persisted && nextSaved.state === 'explicit' && nextSaved.value === next
    },
    scope: scopeAccessor,
    sync(key: string | null): void {
      if (key !== null && key !== TOPBAR_SCOPE_STORAGE_KEY) return
      const nextSaved = readStored()
      publish(nextSaved, displayedScope(nextSaved))
    },
    dispose(): void {
      active = false
      uiListeners.clear()
      atlasListeners.clear()
    },
  }
}

export type TopbarPreferences = ReturnType<typeof createTopbarPreferences>
