/**
 * Device-scoped activation preference for `@miorin/dsh-compact-topbar`.
 *
 * Defaults to `'narrow'` so wide desktop windows keep DSH's native header
 * chrome unless the user explicitly opts into `'always'`.
 */
import {
  createAtlasStoredPreference,
  type PreferenceStorageLike,
  type ResolvedSavedPreference,
} from '@miorin/dsh-client-preferences'

export const TOPBAR_SCOPE_STORAGE_KEY = 'dsh.compact-topbar.scope.v1'

export type TopbarScope = 'narrow' | 'always'

export type StorageLike = PreferenceStorageLike

export type SavedScope = ResolvedSavedPreference<TopbarScope>

export function isTopbarScope(value: unknown): value is TopbarScope {
  return value === 'narrow' || value === 'always'
}

export function createTopbarPreferences(storage: StorageLike | undefined) {
  const scope = createAtlasStoredPreference<TopbarScope>({
    key: TOPBAR_SCOPE_STORAGE_KEY,
    defaultValue: 'narrow',
    validate: isTopbarScope,
    label: 'scope preference',
    // Keep the user's choice active in memory for this session when browser storage is blocked.
    storage: storage ?? null,
    onWriteFailure: 'temporary',
  })

  return {
    getScope: scope.getSnapshot,
    subscribe: scope.subscribe,
    saveScope: scope.set,
    scope: scope.accessor,
    sync: scope.sync,
    dispose: scope.dispose,
  }
}

export type TopbarPreferences = ReturnType<typeof createTopbarPreferences>
