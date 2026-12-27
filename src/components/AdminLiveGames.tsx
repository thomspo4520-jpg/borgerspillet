import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Clock3, Gamepad2, Users } from 'lucide-react'
import { blink } from '@/blink/client'
import type { GameSessionsRow } from '@/lib/db-types'

const ACTIVE_WINDOW_MS = 60_000
const PAGE_SIZE = 100

function sessionDuration(session: GameSessionsRow, now: number) {
  const started = Date.parse(session.startedAt)
  const active = session.status === 'active' && now - Date.parse(session.updatedAt) < ACTIVE_WINDOW_MS
  const finishedAt = session.endedAt ? Date.parse(session.endedAt) : active ? now : Date.parse(session.updatedAt)
  return Math.max(0, Math.floor((finishedAt - started) / 1000))
}

function durationLabel(seconds: number) {
  if (seconds <= 0) return '0 min'
  if (seconds < 60) return 'Under 1 min'
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} t ${minutes % 60} min` : `${minutes} min`
}

export function AdminLiveGames({ enabled }: { enabled: boolean }) {
  const table = useMemo(() => blink.db.table<GameSessionsRow>('game_sessions'), [])
  const [sessions, setSessions] = useState<GameSessionsRow[]>([])
  const [now, setNow] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadSessions = useCallback(async () => {
    const all: GameSessionsRow[] = []
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = await table.list({ orderBy: { startedAt: 'desc' }, limit: PAGE_SIZE, offset })
      all.push(...page)
      if (page.length < PAGE_SIZE) break
    }
    setSessions(all)
    setNow(Date.now())
    setError('')
    setLoading(false)
  }, [table])

  useEffect(() => {
    if (!enabled) return
    let mounted = true
    const refresh = () => loadSessions().catch(reason => {
      if (!mounted) return
      setError(reason instanceof Error ? reason.message : 'Kunne ikke hente spilstatistik')
      setLoading(false)
    })
    void refresh()
    const poll = window.setInterval(() => {
      setNow(Date.now())
      void refresh()
    }, 15000)
    return () => {
      mounted = false
      window.clearInterval(poll)
    }
  }, [enabled, loadSessions])

  if (!enabled) return null

  const active = sessions.filter(session => session.status === 'active' && now - Date.parse(session.updatedAt) < ACTIVE_WINDOW_MS)
  const totalPlayers = sessions.reduce((sum, session) => sum + Number(session.playerCount || 0), 0)
  const onlinePlayers = active.reduce((sum, session) => sum + Number(session.onlinePlayerCount || 0), 0)
  const totalSeconds = sessions.reduce((sum, session) => sum + sessionDuration(session, now), 0)
  const latestSessions = sessions.slice(0, 8)

  return (
    <section aria-label="Spilstatistik" className="mb-6 rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] md:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#07885f]">Samlet overblik</p>
          <h2 className="mt-1 font-serif text-2xl font-bold">Spilstatistik</h2>
          <p className="mt-1 text-sm text-[#52667a]">Opdateres automatisk, mens værtsskærmene er åbne.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#d9fff1] px-3 py-2 text-sm font-bold text-[#07885f]"><span className="size-2 animate-pulse rounded-full bg-[#06d6a0]" />{active.length} aktive · {onlinePlayers} online</span>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-[#ffe5ea] p-3 text-sm font-bold text-[#a51d3d]">Statistikken kunne ikke indlæses: {error}</p>}
      {loading && <p className="mb-4 text-sm text-[#52667a]">Henter spilstatistik…</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Gamepad2 className="size-5" />} label="Spil i alt" value={String(sessions.length)} detail={`${active.length} i gang lige nu`} />
        <StatCard icon={<Users className="size-5" />} label="Spillerdeltagelser" value={String(totalPlayers)} detail={`${onlinePlayers} spillere online nu`} />
        <StatCard icon={<Clock3 className="size-5" />} label="Samlet spilletid" value={durationLabel(totalSeconds)} detail="På tværs af alle registrerede spil" />
        <StatCard icon={<Activity className="size-5" />} label="Gennemsnit pr. spil" value={sessions.length ? durationLabel(Math.round(totalSeconds / sessions.length)) : '—'} detail="Beregnet ud fra værtsskærmens aktivitet" />
      </div>

      <div className="mt-5 border-t border-[#102a43]/15 pt-4">
        <h3 className="mb-3 font-bold">Seneste spil</h3>
        {latestSessions.length ? <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{latestSessions.map(session => {
          const isActive = session.status === 'active' && now - Date.parse(session.updatedAt) < ACTIVE_WINDOW_MS
          return <article key={session.id} className="rounded-2xl border border-[#102a43]/15 bg-[#f8fafb] p-4">
            <div className="flex items-center justify-between gap-3">
              <strong className="font-mono text-sm tracking-widest">Rum {session.roomCode}</strong>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${isActive ? 'bg-[#d9fff1] text-[#07885f]' : 'bg-[#e8eef3] text-[#52667a]'}`}>{isActive ? 'I gang' : 'Afsluttet'}</span>
            </div>
            <p className="mt-2 text-sm">{Number(session.playerCount)} {Number(session.playerCount) === 1 ? 'spiller deltog' : 'spillere deltog'} · {durationLabel(sessionDuration(session, now))}</p>
            {isActive && <p className="mt-1 text-xs text-[#52667a]">{Number(session.onlinePlayerCount)} online · {session.phase === 'lobby' ? 'Venter i lobby' : `Fase: ${session.phase}`}</p>}
          </article>
        })}</div> : !loading && <p className="rounded-xl border border-dashed border-[#102a43]/25 p-5 text-sm text-[#52667a]">Der er endnu ikke registreret nogen spil. Statistikken begynder, når en vært åbner et nyt spil.</p>}
      </div>
    </section>
  )
}

function StatCard({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <article className="rounded-2xl border border-[#102a43]/15 bg-[#f8fafb] p-4">
    <div className="flex items-center gap-2 text-[#52667a]">{icon}<span className="text-xs font-bold uppercase tracking-wide">{label}</span></div>
    <p className="mt-3 font-serif text-3xl font-bold text-[#102a43]">{value}</p>
    <p className="mt-1 text-xs text-[#52667a]">{detail}</p>
  </article>
}
