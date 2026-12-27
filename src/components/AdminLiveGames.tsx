import { useCallback, useEffect, useState } from 'react'
import { Activity, Clock3, Gamepad2, Users } from 'lucide-react'
import { fetchSessions } from '@/lib/netlifyApi'
import type { GameSessionsRow } from '@/lib/db-types'

const ACTIVE_WINDOW_MS = 60_000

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
  return hours ? hours + ' t ' + (minutes % 60) + ' min' : minutes + ' min'
}

export function AdminLiveGames({ enabled }: { enabled: boolean }) {
  const [sessions, setSessions] = useState<GameSessionsRow[]>([])
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadSessions = useCallback(async () => {
    const all = await fetchSessions()
    setSessions(all)
    setNow(Date.now())
    setError('')
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let mounted = true
    const refresh = () =>
      loadSessions().catch((reason) => {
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

  const active = sessions.filter(
    (session) => session.status === 'active' && now - Date.parse(session.updatedAt) < ACTIVE_WINDOW_MS
  )
  const totalPlayers = sessions.reduce((sum, session) => sum + Number(session.playerCount || 0), 0)
  const onlinePlayers = active.reduce((sum, session) => sum + Number(session.onlinePlayerCount || 0), 0)
  const totalSeconds = sessions.reduce((sum, session) => sum + sessionDuration(session, now), 0)
  const latestSessions = sessions.slice(0, 8)

  const dotClass = active.length ? 'size-4 text-[#06d6a0]' : 'size-4 text-[#52667a]'

  return (
    <section
      aria-label="Spilstatistik"
      className="mb-6 rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] md:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#118ab2]">Live & historik</p>
          <h2 className="font-serif text-2xl font-bold">Spilstatistik</h2>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#102a43]/20 bg-[#fff8e7] px-3 py-1.5 text-sm font-bold">
          <Activity className={dotClass} />
          {active.length} aktive spil lige nu
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-[#ef476f]/10 p-3 text-sm font-bold text-[#ef476f]">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[#52667a]">Henter spilstatistik…</p>
      ) : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#102a43]/15 bg-[#fff8e7] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#52667a]">
                <Gamepad2 className="size-4 text-[#ef476f]" />
                Spil i alt
              </div>
              <p className="mt-1 font-serif text-3xl font-bold">{sessions.length}</p>
            </div>
            <div className="rounded-2xl border border-[#102a43]/15 bg-[#fff8e7] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#52667a]">
                <Users className="size-4 text-[#118ab2]" />
                Spillere i alt
              </div>
              <p className="mt-1 font-serif text-3xl font-bold">{totalPlayers}</p>
            </div>
            <div className="rounded-2xl border border-[#102a43]/15 bg-[#fff8e7] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#52667a]">
                <Activity className="size-4 text-[#06d6a0]" />
                Online nu
              </div>
              <p className="mt-1 font-serif text-3xl font-bold">{onlinePlayers}</p>
            </div>
            <div className="rounded-2xl border border-[#102a43]/15 bg-[#fff8e7] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#52667a]">
                <Clock3 className="size-4 text-[#f78c6b]" />
                Samlet spilletid
              </div>
              <p className="mt-1 font-serif text-3xl font-bold">{durationLabel(totalSeconds)}</p>
            </div>
          </div>

          {latestSessions.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#52667a]">Seneste spil</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {latestSessions.map((session) => {
                  const isActive =
                    session.status === 'active' && now - Date.parse(session.updatedAt) < ACTIVE_WINDOW_MS
                  const badgeClass = isActive
                    ? 'rounded-full px-2.5 py-1 text-xs font-bold bg-[#06d6a0]/20 text-[#05664c]'
                    : 'rounded-full px-2.5 py-1 text-xs font-bold bg-[#102a43]/10 text-[#52667a]'
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#102a43]/15 bg-white p-3 text-sm"
                    >
                      <div>
                        <p className="font-mono font-bold">Rum {session.roomCode}</p>
                        <p className="text-xs text-[#52667a]">
                          {session.playerCount} spillere · {durationLabel(sessionDuration(session, now))}
                        </p>
                      </div>
                      <span className={badgeClass}>{isActive ? 'Aktiv' : 'Afsluttet'}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#52667a]">Ingen spil registreret endnu.</p>
          )}
        </>
      )}
    </section>
  )
}
