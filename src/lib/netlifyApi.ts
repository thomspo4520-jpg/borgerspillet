import type { GameQuestionsRow, GameSessionsRow } from './db-types'

const ADMIN_PIN_KEY = 'borgerspil_admin_pin'
const API_BASE = '/api/borgerspil'

export class AdminAuthError extends Error {
  constructor(message = 'Admin-kode påkrævet') {
    super(message)
    this.name = 'AdminAuthError'
  }
}

export function getAdminPin(): string {
  try {
    return window.localStorage.getItem(ADMIN_PIN_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAdminPin(pin: string) {
  try {
    window.localStorage.setItem(ADMIN_PIN_KEY, pin.trim())
  } catch {
    // ignore storage errors
  }
}

export function clearAdminPin() {
  try {
    window.localStorage.removeItem(ADMIN_PIN_KEY)
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(
  action: string,
  options: {
    method?: 'GET' | 'POST'
    params?: Record<string, string | number>
    body?: unknown
    requireAdmin?: boolean
  } = {}
): Promise<T> {
  const { method = 'GET', params = {}, body, requireAdmin = false } = options
  const url = new URL(API_BASE, window.location.origin)
  url.searchParams.set('action', action)
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v))
  }

  const headers: Record<string, string> = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (requireAdmin) {
    const pin = getAdminPin()
    if (!pin) throw new AdminAuthError()
    headers['x-admin-pin'] = pin
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })

  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (res.status === 401 && requireAdmin) {
    throw new AdminAuthError(data.error || 'Forkert admin-kode.')
  }
  if (!res.ok) {
    throw new Error(data.error || `API-fejl (${res.status})`)
  }
  return data
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}?action=verify-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: pin.trim() }),
    cache: 'no-store',
  })
  if (res.status === 401) return false
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error || `Fejl (${res.status})`)
  }
  return true
}

export async function fetchEnabledCategories(): Promise<string[]> {
  const data = await apiFetch<{ categories: string[] }>('categories')
  return data.categories || []
}

export async function saveEnabledCategories(categories: string[]): Promise<string[]> {
  const data = await apiFetch<{ categories: string[] }>('categories', {
    method: 'POST',
    body: { categories },
    requireAdmin: true,
  })
  return data.categories || []
}

export async function fetchQuestions(): Promise<GameQuestionsRow[]> {
  const data = await apiFetch<{ questions: GameQuestionsRow[] }>('questions')
  return data.questions || []
}

export async function saveQuestion(question: Partial<GameQuestionsRow>): Promise<GameQuestionsRow> {
  const data = await apiFetch<{ question: GameQuestionsRow }>('question-save', {
    method: 'POST',
    body: question,
    requireAdmin: true,
  })
  return data.question
}

export async function deleteQuestion(id: string): Promise<void> {
  await apiFetch('question-delete', {
    method: 'POST',
    body: { id },
    requireAdmin: true,
  })
}

export async function importQuestionsFromBlink(): Promise<{ ok: boolean; count: number }> {
  const { blink } = await import('@/blink/client')
  const table = blink.db.table<GameQuestionsRow>('game_questions')
  const allRows: GameQuestionsRow[] = []
  const pageSize = 500

  for (let offset = 0; ; offset += pageSize) {
const page = await table.list({ limit: pageSize, offset })
    allRows.push(...page)
    if (page.length < pageSize) break
  }

  return apiFetch<{ ok: boolean; count: number }>('questions-import', {
    method: 'POST',
    body: { questions: allRows },
    requireAdmin: true,
  })
}

export async function fetchSessions(): Promise<GameSessionsRow[]> {
  const data = await apiFetch<{ sessions: GameSessionsRow[] }>('sessions', {
    requireAdmin: true,
  })
  return data.sessions || []
}

export async function upsertSession(session: Partial<GameSessionsRow> & { id: string; roomCode: string }): Promise<void> {
  await apiFetch('session-upsert', {
    method: 'POST',
    body: session,
  })
}

export type RoomEvent = {
  id: number
  type: string
  data: unknown
  ts: number
}

export async function publishRoomEvent(roomCode: string, type: string, data: unknown): Promise<void> {
  await apiFetch('room-publish', {
    method: 'POST',
    body: { roomCode, type, data },
  })
}

export async function pollRoom(
  roomCode: string,
  since = 0
): Promise<{ state: unknown; events: RoomEvent[]; lastSeq: number; updatedAt: number }> {
  return apiFetch('room-poll', {
    params: { roomCode, since },
  })
}
