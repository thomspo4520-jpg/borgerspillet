import { getStore } from '@netlify/blobs'

const STORE_NAME = 'borgerspillet'
const ALL_CATEGORIES = [
  'Færdsel & Transport',
  'Krop & Forbrug',
  'Lokalt',
  'Hus, Have & Nabo',
  'Jura & Økonomi',
  'Samfund & Sikkerhed',
] as const

const BLINK_PROJECT_ID = 'borgerspil-party-game-uh6o21s2'
const BLINK_PUBLISHABLE_KEY = 'blnk_pk_m8nU0oeR7Eh24rw9xqeJscYBeHMP32r8'

type QuestionRow = {
  id: string
  category: string
  type: string
  text: string
  videoUrl: string | null
  imageUrl: string | null
  correctAnswer: string
  wrong_1: string
  wrong_2: string
  wrong_3: string
  municipality: string | null
  createdAt: string
}

type SessionRow = {
  id: string
  roomCode: string
  status: string
  phase: string
  startedAt: string
  updatedAt: string
  endedAt: string | null
  playerCount: number
  onlinePlayerCount: number
}

type RoomEvent = {
  id: number
  type: string
  data: unknown
  ts: number
}

type RoomState = {
  code: string
  state: unknown
  events: RoomEvent[]
  nextSeq: number
  updatedAt: number
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function getExpectedPin() {
  return (process.env.ADMIN_PIN || '').trim()
}

function isAuthorized(req: Request) {
  const expected = getExpectedPin()
  if (!expected) return false
  const supplied = (req.headers.get('x-admin-pin') || '').trim()
  return supplied === expected
}

function normalizeRoomCode(code: string) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

async function readJson<T>(store: ReturnType<typeof getStore>, key: string, fallback: T): Promise<T> {
  const raw = await store.get(key, { type: 'text' })
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function writeJson(store: ReturnType<typeof getStore>, key: string, value: unknown) {
  await store.set(key, JSON.stringify(value))
}

export default async (req: Request) => {
  const url = new URL(req.url)
  const action = url.searchParams.get('action') || ''
  const store = getStore(STORE_NAME)

  try {
    // --- OFFENTLIG: Tjek PIN ---
    if (action === 'verify-pin' && req.method === 'POST') {
      const expected = getExpectedPin()
      if (!expected) {
        return json({ error: 'ADMIN_PIN er ikke konfigureret i Netlify.' }, 500)
      }
      const body = (await req.json().catch(() => ({}))) as { pin?: string }
      const supplied = String(body.pin || '').trim()
      if (supplied !== expected) {
        return json({ ok: false, error: 'Forkert admin-kode.' }, 401)
      }
      return json({ ok: true })
    }

    // --- OFFENTLIG: Hent aktive kategorier ---
    if (action === 'categories' && req.method === 'GET') {
      const saved = await readJson<string[]>(store, 'categories/global', [...ALL_CATEGORIES])
      const valid = Array.isArray(saved) && saved.length > 0
        ? ALL_CATEGORIES.filter((c) => saved.includes(c))
        : [...ALL_CATEGORIES]
      return json({ categories: valid.length > 0 ? valid : [...ALL_CATEGORIES] })
    }

    // --- ADMIN: Gem aktive kategorier ---
    if (action === 'categories' && req.method === 'POST') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const body = (await req.json().catch(() => ({}))) as { categories?: unknown }
      const selected = body.categories
      if (
        !Array.isArray(selected) ||
        selected.length < 1 ||
        selected.some((v) => typeof v !== 'string' || !(ALL_CATEGORIES as readonly string[]).includes(v))
      ) {
        return json({ error: 'Vælg mindst én gyldig kategori.' }, 400)
      }
      const ordered = ALL_CATEGORIES.filter((c) => selected.includes(c))
      await writeJson(store, 'categories/global', ordered)
      return json({ categories: ordered })
    }

    // --- OFFENTLIG: Hent spørgsmål ---
    if (action === 'questions' && req.method === 'GET') {
      const list = await readJson<QuestionRow[]>(store, 'questions/all', [])
      const sorted = [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      return json({ questions: sorted })
    }

    // --- ADMIN: Opret/opdater spørgsmål ---
    if (action === 'question-save' && req.method === 'POST') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const body = (await req.json().catch(() => null)) as Partial<QuestionRow> | null
      if (!body || !body.text || !body.category || !body.correctAnswer) {
        return json({ error: 'Udfyld kategori, spørgsmål og rigtigt svar.' }, 400)
      }
      const list = await readJson<QuestionRow[]>(store, 'questions/all', [])
      const id = body.id ? String(body.id) : crypto.randomUUID()
      const idx = list.findIndex((q) => q.id === id)
      const row: QuestionRow = {
        id,
        category: String(body.category),
        type: body.videoUrl ? 'Video' : body.imageUrl ? 'Image' : 'Text',
        text: String(body.text),
        videoUrl: body.videoUrl || null,
        imageUrl: body.imageUrl || null,
        correctAnswer: String(body.correctAnswer),
        wrong_1: String(body.wrong_1 || ''),
        wrong_2: String(body.wrong_2 || ''),
        wrong_3: String(body.wrong_3 || ''),
        municipality: body.municipality ? String(body.municipality) : '',
        createdAt: idx >= 0 ? list[idx].createdAt : new Date().toISOString(),
      }
      if (idx >= 0) {
        list[idx] = row
      } else {
        list.unshift(row)
      }
      await writeJson(store, 'questions/all', list)
      return json({ question: row })
    }

    // --- ADMIN: Slet spørgsmål ---
    if (action === 'question-delete' && req.method === 'POST') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const body = (await req.json().catch(() => ({}))) as { id?: string }
      const id = String(body.id || '')
      if (!id) return json({ error: 'Mangler id.' }, 400)
      const list = await readJson<QuestionRow[]>(store, 'questions/all', [])
      const next = list.filter((q) => q.id !== id)
      await writeJson(store, 'questions/all', next)
      return json({ ok: true, count: next.length })
    }
// --- ADMIN: Gem en hel liste af spørgsmål (fra browser-import) ---
    if (action === 'questions-import' && req.method === 'POST') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const body = (await req.json().catch(() => null)) as { questions?: Record<string, unknown>[] } | null
      const rawRows = body?.questions
      if (!Array.isArray(rawRows)) {
        return json({ error: 'Mangler questions-liste.' }, 400)
      }
      const imported: QuestionRow[] = rawRows.map((r) => ({
        id: String(r.id || crypto.randomUUID()),
        category: String(r.category || ALL_CATEGORIES[0]),
        type: String(r.type || (r.video_url || r.videoUrl ? 'Video' : r.image_url || r.imageUrl ? 'Image' : 'Text')),
        text: String(r.text || ''),
        videoUrl: (r.videoUrl ?? r.video_url ?? null) as string | null,
        imageUrl: (r.imageUrl ?? r.image_url ?? null) as string | null,
        correctAnswer: String(r.correctAnswer ?? r.correct_answer ?? ''),
        wrong_1: String(r.wrong_1 ?? r.wrong1 ?? ''),
        wrong_2: String(r.wrong_2 ?? r.wrong2 ?? ''),
        wrong_3: String(r.wrong_3 ?? r.wrong3 ?? ''),
        municipality: (r.municipality ?? '') as string,
        createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
      }))
      await writeJson(store, 'questions/all', imported)
      return json({ ok: true, count: imported.length })
    }
    // --- ADMIN: Importér spørgsmål & kategorier direkte fra Blink ---
    if (action === 'import-blink' && req.method === 'POST') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const headers = {
        Authorization: `Bearer ${BLINK_PUBLISHABLE_KEY}`,
        'x-blink-project-id': BLINK_PROJECT_ID,
      }

      const qRes = await fetch(
        `https://api.blink.new/v1/projects/${BLINK_PROJECT_ID}/db/tables/game_questions/rows?limit=1000`,
        { headers }
      )
      if (!qRes.ok) {
        const errText = await qRes.text().catch(() => '')
        return json({ error: `Kunne ikke hente fra Blink (${qRes.status}). ${errText}` }, 502)
      }
      const qJson = (await qRes.json()) as { data?: Record<string, unknown>[]; rows?: Record<string, unknown>[] }
      const rawRows = qJson.data || qJson.rows || []
      const imported: QuestionRow[] = rawRows.map((r) => ({
        id: String(r.id || crypto.randomUUID()),
        category: String(r.category || ALL_CATEGORIES[0]),
        type: String(r.type || (r.video_url || r.videoUrl ? 'Video' : r.image_url || r.imageUrl ? 'Image' : 'Text')),
        text: String(r.text || ''),
        videoUrl: (r.videoUrl ?? r.video_url ?? null) as string | null,
        imageUrl: (r.imageUrl ?? r.image_url ?? null) as string | null,
        correctAnswer: String(r.correctAnswer ?? r.correct_answer ?? ''),
        wrong_1: String(r.wrong_1 ?? r.wrong1 ?? ''),
        wrong_2: String(r.wrong_2 ?? r.wrong2 ?? ''),
        wrong_3: String(r.wrong_3 ?? r.wrong3 ?? ''),
        municipality: (r.municipality ?? '') as string,
        createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
      }))

      await writeJson(store, 'questions/all', imported)
      return json({ ok: true, count: imported.length })
    }

    // --- OFFENTLIG: Spil-sessions (statistik) ---
    if (action === 'sessions' && req.method === 'GET') {
      if (!isAuthorized(req)) return json({ error: 'Admin-kode påkrævet.' }, 401)
      const list = await readJson<SessionRow[]>(store, 'sessions/all', [])
      const sorted = [...list].sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')))
      return json({ sessions: sorted })
    }

    if (action === 'session-upsert' && req.method === 'POST') {
      const body = (await req.json().catch(() => null)) as SessionRow | null
      if (!body || !body.id || !body.roomCode) return json({ error: 'Ugyldig session.' }, 400)
      const list = await readJson<SessionRow[]>(store, 'sessions/all', [])
      const idx = list.findIndex((s) => s.id === body.id)
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...body }
      } else {
        list.unshift(body)
      }
      await writeJson(store, 'sessions/all', list.slice(0, 200))
      return json({ ok: true })
    }

    // --- LIVE-RUM (Polling erstatning for Blink Realtime) ---
    if (action === 'room-publish' && req.method === 'POST') {
      const body = (await req.json().catch(() => null)) as {
        roomCode?: string
        type?: string
        data?: unknown
      } | null
      const code = normalizeRoomCode(body?.roomCode || '')
      if (!code || !body?.type) return json({ error: 'Mangler roomCode eller type.' }, 400)

      const key = `rooms/${code}`
      const room = await readJson<RoomState>(store, key, {
        code,
        state: { phase: 'lobby' },
        events: [],
        nextSeq: 1,
        updatedAt: Date.now(),
      })

      if (body.type === 'state') {
        room.state = body.data
      } else {
        room.events.push({
          id: room.nextSeq++,
          type: body.type,
          data: body.data,
          ts: Date.now(),
        })
        if (room.events.length > 200) {
          room.events = room.events.slice(-200)
        }
      }
      room.updatedAt = Date.now()
      await writeJson(store, key, room)
      return json({ ok: true, seq: room.nextSeq - 1 })
    }

    if (action === 'room-poll' && req.method === 'GET') {
      const code = normalizeRoomCode(url.searchParams.get('roomCode') || '')
      const since = Number(url.searchParams.get('since') || '0')
      if (!code) return json({ error: 'Mangler roomCode.' }, 400)

      const room = await readJson<RoomState>(store, `rooms/${code}`, {
        code,
        state: { phase: 'lobby' },
        events: [],
        nextSeq: 1,
        updatedAt: 0,
      })

      const events = room.events.filter((e) => e.id > since)
      return json({
        state: room.state,
        events,
        lastSeq: room.nextSeq - 1,
        updatedAt: room.updatedAt,
      })
    }

    return json({ error: `Ukendt action: ${action}` }, 404)
  } catch (err) {
    console.error('borgerspil function error:', err)
    return json({ error: err instanceof Error ? err.message : 'Serverfejl' }, 500)
  }
}

export const config = {
  path: '/api/borgerspil',
}
