/**
 * Pure background session attention summary for the collapsed left-sidebar button.
 *
 * Excludes archived sessions and the foreground session (when viewing a
 * conversation rather than a global panel). Precedence mirrors DSH's sidebar
 * status indicators: waiting (`warning`) > running (`ongoing`) > unread (`done`).
 */
import type { SessionListState } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { sessionActivity, type AttentionContext } from '@miorin/dsh-session-list/attention'
import { hasSessionRow, mainSessionId } from '@miorin/dsh-session-list/catalog'

export type AttentionDotState = 'warning' | 'ongoing' | 'done'
export type SessionStatusMap = AttentionContext['statuses']
export type SessionCatalogInput = Pick<SessionListState, 'byId'> & Partial<Pick<SessionListState, 'projectionsBySession'>>
export type WorkspaceCatalogInput = Pick<WorkspaceSnapshot, 'archivedSessionIds'>

export interface BackgroundAttention {
  readonly waiting: number
  readonly running: number
  readonly completed: number
  readonly dot: AttentionDotState | null
}

const EMPTY_ATTENTION: BackgroundAttention = {
  waiting: 0,
  running: 0,
  completed: 0,
  dot: null,
}

export function summarizeBackgroundAttention(
  sessions: SessionCatalogInput | undefined,
  statuses: SessionStatusMap | undefined,
  workspaces: WorkspaceCatalogInput | undefined,
  panelActive: boolean,
): BackgroundAttention {
  if (sessions?.byId === undefined) return EMPTY_ATTENTION

  const archived = new Set<string>(workspaces?.archivedSessionIds ?? [])
  const currentId: SessionId | undefined = panelActive ? undefined : mainSessionId(sessions.byId)
  const statusMap: SessionStatusMap = statuses ?? new Map()

  let waiting = 0
  let running = 0
  let completed = 0

  for (const session of Object.values(sessions.byId)) {
    if (!hasSessionRow(session)) continue
    if (archived.has(session.id) || session.id === currentId) continue
    const activity = sessionActivity(session.id, sessions, statusMap)
    if (activity.waiting !== undefined) {
      waiting += 1
    } else if (activity.running) {
      running += 1
    } else if (activity.unread) {
      completed += 1
    }
  }

  const dot: AttentionDotState | null = waiting > 0
    ? 'warning'
    : running > 0
      ? 'ongoing'
      : completed > 0
        ? 'done'
        : null

  return { waiting, running, completed, dot }
}
