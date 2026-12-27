import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { fetchQuestions, upsertSession } from '@/lib/netlifyApi'
import { categories, categoryColors, createRoomCode, isCorrectBet, roomChannel, shuffle, type GameEvent, type Player, type Question } from '@/lib/game'
import { useEnabledCategories } from '@/lib/category-settings'
import { Crown, Dices, Play, RotateCw, Trophy, Users, XCircle } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'

export const Route = createFileRoute('/host')({
  head: () => ({
    meta: [
      { title: 'Vært · Borgerspillet' },
      { name: 'description', content: 'Værtsskærm til Borgerspillet.' },
    ],
  }),
  component: () => (
    <BlinkClientBoundary fallback={<div className="grid min-h-dvh place-items-center">Starter spillet…</div>}>
      <Host />
    </BlinkClientBoundary>
  ),
})

function Host() {
  const { enabled: enabledCategories, loading: categoriesLoading, error: categoriesError, refresh: refreshCategories } = useEnabledCategories()
  const [roomCode] = useState(createRoomCode)
  const [phase, setPhase] = useState<GameEvent['phase']>('lobby')
  const [points, setPoints] = useState(10)
  const [municipality, setMunicipality] = useState('Holbæk')
  const [players, setPlayers] = useState<Player[]>([])
  const [question, setQuestion] = useState<Question | null>(null)
  const [category, setCategory] = useState('')
  const [correct, setCorrect] = useState('')
  const [answerOptions, setAnswerOptions] = useState<string[]>([])
  const [centerPlayer, setCenterPlayer] = useState<Player | null>(null)
  const [centerTarget, setCenterTarget] = useState(0)
  const [centerProgress, setCenterProgress] = useState(0)
  const [wheelCategory, setWheelCategory] = useState('')
  const [wheelSpinning, setWheelSpinning] = useState(false)
  const channel = useRef<ReturnType<typeof roomChannel> | null>(null)
  const [lastSeen, setLastSeen] = useState<Record<string, number>>({})
  const [clock, setClock] = useState(0)
  const sessionId = useRef(crypto.randomUUID())
  const sessionStartedAt = useRef(new Date().toISOString())
  const sessionReady = useRef(false)
  const sessionEndTimer = useRef<number | undefined>(undefined)
  const latestSession = useRef({ phase, playerCount: players.length, onlinePlayerCount: 0 })
  const onlinePlayers = players.filter((player) => clock - (lastSeen[player.id] || 0) < 30000)
  const joinUrl = `${window.location.origin}/player?room=${roomCode}`

  useEffect(() => {
    latestSession.current = { phase, playerCount: players.length, onlinePlayerCount: onlinePlayers.length }
  }, [phase, players.length, onlinePlayers.length])

  const syncSession = useCallback(async () => {
    if (!sessionReady.current) return
    const latest = latestSession.current
    const updatedAt = new Date().toISOString()
    await upsertSession({
      id: sessionId.current,
      roomCode,
      status: 'active',
      phase: latest.phase,
      startedAt: sessionStartedAt.current,
      updatedAt,
      endedAt: null,
      playerCount: latest.playerCount,
      onlinePlayerCount: latest.onlinePlayerCount,
    })
  }, [roomCode])

  useEffect(() => {
    const currentSessionId = sessionId.current
    let mounted = true
    if (sessionEndTimer.current) window.clearTimeout(sessionEndTimer.current)

    const finishSession = async () => {
      const endedAt = new Date().toISOString()
      const latest = latestSession.current
      await upsertSession({
        id: currentSessionId,
        roomCode,
        status: 'completed',
        phase: latest.phase,
        startedAt: sessionStartedAt.current,
        updatedAt: endedAt,
        endedAt,
        playerCount: latest.playerCount,
        onlinePlayerCount: latest.onlinePlayerCount,
      })
    }

    const startSession = async () => {
      await upsertSession({
        id: currentSessionId,
        roomCode,
        status: 'active',
        phase: 'lobby',
        startedAt: sessionStartedAt.current,
        updatedAt: sessionStartedAt.current,
        endedAt: null,
        playerCount: 0,
        onlinePlayerCount: 0,
      })
      if (!mounted) {
        await finishSession()
        return
      }
      sessionReady.current = true
      await syncSession()
    }

    void startSession().catch((error) => {
      console.error('Could not save game statistics', error)
    })

    const heartbeat = window.setInterval(() => {
      void syncSession().catch((error) => console.error('Could not update game statistics', error))
    }, 15000)

    return () => {
      mounted = false
      window.clearInterval(heartbeat)
      sessionEndTimer.current = window.setTimeout(() => {
        if (!sessionReady.current) return
        void finishSession().catch((error) => console.error('Could not finish game statistics', error))
        sessionReady.current = false
      }, 1000)
    }
  }, [roomCode, syncSession])

  useEffect(() => {
    let live = true
    const init = async () => {
      const c = roomChannel(roomCode)
      channel.current = c
      await c.subscribe({ userId: `host-${crypto.randomUUID()}`, metadata: { role: 'host', roomCode } })
      c.onMessage((m) => {
        if (!live) return
        if (m.type === 'join') {
          const player = m.data as Player
          setLastSeen((p) => ({ ...p, [player.id]: Date.now() }))
          setPlayers((p) => (p.some((x) => x.id === player.id) ? p : [...p, { ...player, cheeses: player.cheeses || 0 }]))
        }
        if (m.type === 'heartbeat') {
          const data = m.data as { id: string }
          setLastSeen((p) => ({ ...p, [data.id]: Date.now() }))
        }
        if (m.type === 'answer') {
          const data = m.data as { id: string; answer: string }
          setPlayers((p) => p.map((x) => (x.id === data.id ? { ...x, answer: data.answer } : x)))
        }
        if (m.type === 'bet') {
          const data = m.data as { id: string; bet: string }
          setPlayers((p) => p.map((x) => (x.id === data.id ? { ...x, bet: data.bet } : x)))
        }
      })
    }
    init().catch((e) => toast.error(e instanceof Error ? e.message : 'Kunne ikke starte live-spillet'))
    return () => {
      live = false
      channel.current?.unsubscribe()
    }
  }, [roomCode])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 5000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    void syncSession().catch((error) => console.error('Could not update game statistics', error))
  }, [phase, players.length, onlinePlayers.length, syncSession])

  const publish = async (event: GameEvent) => {
    setPhase(event.phase)
    await channel.current?.publish('state', event, { metadata: { role: 'host' } })
  }

  useEffect(() => {
    if (phase !== 'betting' || !question || players.length === 0 || !players.every((player) => Boolean(player.bet))) return
    const timer = window.setTimeout(
      () => publish({ phase: 'answer', category, question, players }).catch((e) => toast.error(e instanceof Error ? e.message : 'Kunne ikke vise svarmuligheder')),
      0
    )
    return () => window.clearTimeout(timer)
  }, [phase, players, question, category])

  const loadQuestion = async (cat: string, centerMode = false) => {
    const active = await refreshCategories()
    if (!active.includes(cat)) throw new Error('Kategorien er ikke længere aktiv. Vælg en anden.')
    const allQuestions = await fetchQuestions()
    const rows = allQuestions.filter((r) =>
      cat === 'Lokalt'
        ? r.category === cat && (r.municipality || '').toLowerCase() === municipality.toLowerCase()
        : r.category === cat
    )
    if (!rows.length) throw new Error('Ingen spørgsmål i denne kategori')
    const row = shuffle(rows)[0]
    const q: Question = {
      id: row.id,
      category: row.category,
      type: row.type,
      text: row.text,
      videoUrl: row.videoUrl,
      imageUrl: row.imageUrl,
      correctAnswer: row.correctAnswer,
      wrong1: row.wrong_1,
      wrong2: row.wrong_2,
      wrong3: row.wrong_3,
      municipality: row.municipality,
    }
    const resetPlayers = players.map((player) => ({ ...player, bet: undefined, answer: undefined }))
    const options = shuffle([q.correctAnswer, q.wrong1, q.wrong2, q.wrong3])
    setPlayers(resetPlayers)
    setCategory(cat)
    setQuestion(q)
    setAnswerOptions(options)
    setCorrect('')
    await publish({
      phase: centerMode ? 'answer' : 'betting',
      category: cat,
      question: q,
      answerOptions: options,
      players: resetPlayers,
      pointsToWin: points,
      municipality,
      activePlayerId: centerMode ? centerPlayer?.id : undefined,
      center: centerMode ? { active: true, target: centerTarget, progress: centerProgress } : undefined,
    })
  }

  const pick = async (cat: string) => {
    try {
      await loadQuestion(cat)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kunne ikke hente spørgsmål')
    }
  }

  const startCenter = () => {
    const eligible = players.filter((p) => p.score >= points)
    if (!eligible.length) {
      toast.error(`Ingen spillere har nået ${points} point endnu`)
      return
    }
    setCenterPlayer(eligible[0])
    setCenterTarget(0)
    setCenterProgress(0)
    setQuestion(null)
    setPhase('center-dice')
  }

  const chooseDice = (target: number) => {
    setCenterTarget(target)
    setCenterProgress(0)
    setPhase('center-wheel')
  }

  const spinWheel = async () => {
    if (wheelSpinning) return
    setWheelSpinning(true)
    try {
      const active = await refreshCategories()
      let ticks = 0
      const timer = window.setInterval(() => {
        setWheelCategory(active[ticks % active.length])
        ticks++
      }, 90)
      window.setTimeout(() => {
        window.clearInterval(timer)
        void (async () => {
          try {
            const current = await refreshCategories()
            const chosen = current[Math.floor(Math.random() * current.length)]
            setWheelCategory(chosen)
            await loadQuestion(chosen, true)
          } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Kunne ikke hente centerspørgsmål')
          } finally {
            setWheelSpinning(false)
          }
        })()
      }, 1800)
    } catch {
      setWheelSpinning(false)
      toast.error('Kunne ikke hente aktive kategorier')
    }
  }

  const reveal = async () => publish({ phase: 'answer', category, question: question!, players })

  const result = async () => {
    if (!question) return
    setCorrect(question.correctAnswer)
    const correctCount = players.filter((p) => p.answer === question.correctAnswer).length
    const next = players.map((p) => ({
      ...p,
      score: p.score + (isCorrectBet(p.bet, correctCount, players.length) ? 1 : 0),
    }))
    setPlayers(next)
    await publish({ phase: 'result', category, question, answerOptions, players: next, correctAnswer: question.correctAnswer })
  }

  const centerResult = async () => {
    if (!question || !centerPlayer) return
    const latest = players.find((p) => p.id === centerPlayer.id)
    const wasCorrect = latest?.answer === question.correctAnswer
    setCorrect(question.correctAnswer)
    if (!wasCorrect) {
      await publish({
        phase: 'result',
        category,
        question,
        answerOptions,
        players,
        correctAnswer: question.correctAnswer,
        activePlayerId: centerPlayer.id,
        center: { active: true, target: centerTarget, progress: centerProgress },
      })
      return
    }
    const progress = centerProgress + 1
    setCenterProgress(progress)
    if (progress >= centerTarget) {
      await publish({
        phase: 'victory',
        winner: centerPlayer.name,
        players,
        center: { active: true, target: centerTarget, progress },
      })
      return
    }
    await publish({
      phase: 'result',
      category,
      question,
      answerOptions,
      players,
      correctAnswer: question.correctAnswer,
      activePlayerId: centerPlayer.id,
      center: { active: true, target: centerTarget, progress },
    })
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (phase !== 'answer' || !question) return
    const required = centerPlayer ? players.filter((p) => p.id === centerPlayer.id) : players
    if (required.length === 0 || !required.every((p) => Boolean(p.answer))) return
    const timer = window.setTimeout(() => {
      const action = centerPlayer ? centerResult() : result()
      action.catch((e) => toast.error(e instanceof Error ? e.message : 'Kunne ikke vise resultatet'))
    }, 500)
    return () => window.clearTimeout(timer)
  }, [phase, players, question, centerPlayer])

  const continueCenter = () => {
    setQuestion(null)
    setCorrect('')
    setWheelCategory('')
    setPlayers((p) => p.map((x) => ({ ...x, answer: undefined, bet: undefined })))
    setPhase('center-wheel')
  }

  const endCenter = async () => {
    setCenterPlayer(null)
    setCenterTarget(0)
    setCenterProgress(0)
    setQuestion(null)
    setCorrect('')
    await publish({ phase: 'result', players })
  }

  const requiredAnswerCount = centerPlayer ? 1 : players.length
  const answeredCount = centerPlayer
    ? players.filter((p) => p.id === centerPlayer.id && Boolean(p.answer)).length
    : players.filter((p) => Boolean(p.answer)).length
  const missingAnswerCount = Math.max(0, requiredAnswerCount - answeredCount)
  const resultPlayers = centerPlayer ? players.filter((p) => p.id === centerPlayer.id) : players
  const correctCount = resultPlayers.filter((p) => p.answer === question?.correctAnswer).length
  const correctPercentage = resultPlayers.length ? Math.round((correctCount / resultPlayers.length) * 100) : 0

  if (phase === 'victory') {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#ffd166] text-center">
        <div>
          <Trophy className="mx-auto size-24" />
          <h1 className="font-serif text-7xl font-bold">VI HAR EN VINDER!</h1>
        </div>
      </main>
    )
  }

  return (
    <main className="flex h-dvh min-h-dvh flex-col overflow-hidden bg-[#102a43] p-5 text-[#f7fafc] md:p-10">
      <header className="mb-4 flex shrink-0 items-center justify-between">
        <Link to="/" className="font-serif text-3xl font-bold">
          BORGERSPILLET
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/regler" className="rounded-full border border-[#ffffff33] px-4 py-2 text-sm font-bold hover:bg-[#ffffff12]">
            Spilleregler
          </Link>
          <div className="flex items-center gap-2 rounded-full bg-[#ffffff18] px-4 py-2">
            <span className={`size-2 rounded-full ${onlinePlayers.length ? 'animate-pulse bg-[#06d6a0]' : 'bg-[#ef476f]'}`} />
            <Users className="size-4" />
            {onlinePlayers.length ? `${onlinePlayers.length} spiller${onlinePlayers.length === 1 ? '' : 'e'} online` : 'Ingen spillere online'}
          </div>
        </div>
      </header>

      {phase === 'center-dice' ? (
        <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain mx-auto w-full max-w-4xl py-6 text-center md:py-10">
          <Dices className="mx-auto size-20 text-[#ffd166]" />
          <p className="mt-5 uppercase tracking-[.2em] text-[#ffd166]">Centerfinale · {centerPlayer?.name}</p>
          <h1 className="mt-3 font-serif text-5xl font-bold">Hvad viser terningen?</h1>
          <p className="mt-3 text-[#b8c7d9]">Vælg slaget. Spilleren skal svare rigtigt så mange gange i træk.</p>
          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-4 md:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                onClick={() => chooseDice(n)}
                className="aspect-square rounded-2xl border-2 border-[#ffd166] bg-[#183b56] text-4xl font-bold transition hover:-translate-y-1 hover:bg-[#ffd166] hover:text-[#102a43]"
              >
                {n}
              </button>
            ))}
          </div>
        </section>
      ) : phase === 'center-wheel' ? (
        <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain mx-auto w-full max-w-4xl py-6 text-center md:py-10">
          <p className="uppercase tracking-[.2em] text-[#ffd166]">
            {centerPlayer?.name}: {centerProgress} / {centerTarget} rigtige
          </p>
          <h1 className="mt-3 font-serif text-5xl font-bold">Drej lykkehjulet</h1>
          <div
            className={`mx-auto mt-10 grid size-72 place-items-center rounded-full border-[12px] border-[#ffd166] bg-[#183b56] p-8 shadow-[0_0_0_8px_#ef476f] ${
              wheelSpinning ? 'animate-spin' : ''
            }`}
          >
            <strong className="text-2xl">{wheelCategory || '?'}</strong>
          </div>
          <button
            disabled={wheelSpinning || categoriesLoading || Boolean(categoriesError)}
            onClick={spinWheel}
            className="mt-10 rounded-xl bg-[#ef476f] px-8 py-4 text-xl font-bold disabled:opacity-60"
          >
            <RotateCw className="mr-2 inline" />
            {wheelSpinning ? 'Hjulet drejer…' : 'Drej hjulet'}
          </button>
        </section>
      ) : phase === 'lobby' ? (
        <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain mx-auto w-full max-w-5xl">
          <h1 className="mb-2 font-serif text-5xl font-bold">Gør spillet klar</h1>
          <p className="mb-8 text-[#b8c7d9]">Vælg kommune og se spillerne komme ind live.</p>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-3xl bg-[#fff8e7] p-6 text-center text-[#102a43]">
              <QRCodeSVG value={joinUrl} size={190} className="mx-auto max-w-full" />
              <p className="mt-4 text-sm font-bold uppercase tracking-widest">Scan for at deltage</p>
              <p className="mt-2 font-mono text-3xl font-bold tracking-[.18em]">{roomCode}</p>
            </div>
            <div className="rounded-3xl bg-[#183b56] p-6">
              <label className="mb-2 block text-sm">Point for at vinde</label>
              <input
                type="number"
                min="1"
                value={points}
                onChange={(e) => setPoints(+e.target.value)}
                className="w-full rounded-xl bg-[#102a43] p-4 text-2xl"
              />
              <label className="mb-2 mt-5 block text-sm">Kommune</label>
              <input
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="w-full rounded-xl bg-[#102a43] p-4"
              />
            </div>
            <div className="rounded-3xl bg-[#183b56] p-6">
              <h2 className="mb-4 text-xl font-bold">Spillere</h2>
              {players.length ? (
                players.map((p) => (
                  <div key={p.id} className="mb-2 flex justify-between rounded-xl bg-[#ffffff0d] p-3">
                    <span>{p.name}</span>
                    <span>{p.score} point</span>
                  </div>
                ))
              ) : (
                <p className="text-[#b8c7d9]">Åbn spillerskærmen for at deltage.</p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain mx-auto w-full max-w-6xl text-center">
          {question && (
            <>
              <p className="mb-4 uppercase tracking-[.25em] text-[#ffd166]">
                {category}
                {centerPlayer && centerTarget > 0 ? ` · ${centerPlayer.name}: ${centerProgress}/${centerTarget}` : ''}
              </p>
              {question.videoUrl && <video src={question.videoUrl} autoPlay controls className="mx-auto mb-6 max-h-[45vh] rounded-3xl" />}
              {question.imageUrl && (
                <img
                  src={question.imageUrl}
                  alt={`Illustration til ${question.text}`}
                  className="mx-auto mb-6 max-h-[45vh] max-w-full rounded-3xl object-contain"
                />
              )}
              <h1 className="mx-auto max-w-5xl font-serif text-3xl font-bold leading-tight md:text-5xl">{question.text}</h1>
              {phase === 'answer' && (
                <>
                  <div className="mx-auto mt-5 grid max-w-4xl gap-3 md:grid-cols-2">
                    {answerOptions.map((a, i) => (
                      <div key={a} className="rounded-2xl bg-[#183b56] p-5 text-left text-xl">
                        <b className="mr-3 text-[#ffd166]">{'ABCD'[i]}</b>
                        {a}
                      </div>
                    ))}
                  </div>
                  <div className="mx-auto mt-5 max-w-md rounded-2xl border border-[#ffffff33] bg-[#183b56] p-4">
                    <div className="flex items-center justify-between font-bold">
                      <span>{answeredCount} har svaret</span>
                      <span>{missingAnswerCount} mangler</span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#102a43]">
                      <div
                        className={`h-full rounded-full bg-[#06d6a0] transition-all duration-300 ${
                          answeredCount === 0
                            ? 'w-0'
                            : answeredCount === requiredAnswerCount
                              ? 'w-full'
                              : answeredCount * 2 >= requiredAnswerCount
                                ? 'w-1/2'
                                : 'w-1/4'
                        }`}
                      />
                    </div>
                    {missingAnswerCount === 0 && (
                      <p className="mt-2 text-sm text-[#06d6a0]">Alle har svaret — resultatet vises automatisk…</p>
                    )}
                  </div>
                </>
              )}
              {phase === 'result' && (
                <>
                  <div className="mt-8 text-3xl">
                    Rigtigt svar: <strong className="text-[#06d6a0]">{correct}</strong>
                  </div>
                  <div className="mx-auto mt-6 max-w-sm rounded-3xl border-2 border-[#ffd166] bg-[#fff8e7] p-5 text-[#102a43] shadow-[4px_4px_0_#ffd166]">
                    <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#52667a]">Resultat for spørgsmålet</p>
                    <p className="mt-2 font-serif text-6xl font-bold text-[#07885f]">{correctPercentage}%</p>
                    <p className="mt-1 font-bold">svarede rigtigt</p>
                    <p className="mt-2 text-sm text-[#52667a]">
                      {correctCount} af {resultPlayers.length} svar var rigtige
                    </p>
                  </div>
                  {!centerPlayer && (
                    <div className="mx-auto mt-6 max-w-2xl rounded-3xl border-2 border-[#06d6a0] bg-[#d9fff1] p-5 text-left text-[#102a43]">
                      <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#07885f]">Spillerens næste træk</p>
                      <p className="mt-2 text-lg font-bold">
                        Hvis den aktive spiller svarede rigtigt, må spilleren slå igen. Lander brikken på et hovedkvarter, tager spilleren en ost.
                      </p>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}

      {categoriesLoading && (
        <p role="status" className="text-center text-sm">
          Henter kategorier…
        </p>
      )}
      {categoriesError && (
        <p role="alert" className="text-center text-sm">
          {categoriesError}{' '}
          <button onClick={() => void refreshCategories().catch(() => {})} className="underline">
            Prøv igen
          </button>
        </p>
      )}

      <footer className="mx-5 mb-5 mt-3 flex shrink-0 flex-wrap justify-center gap-2 rounded-2xl bg-[#0b2135e8] p-3 shadow-lg backdrop-blur md:mx-10">
        {phase === 'lobby' || (phase === 'result' && !centerPlayer) ? (
          <>
            {categories.map(
              (c, i) =>
                enabledCategories.includes(c) && (
                  <button
                    key={c}
                    disabled={categoriesLoading || Boolean(categoriesError)}
                    onClick={() => pick(c)}
                    className={`${categoryColors[i]} flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl px-2 py-2 text-center text-xs font-bold text-[#102a43] transition hover:-translate-y-1 sm:h-14 sm:min-w-24 sm:flex-none sm:px-3 sm:py-3 sm:text-sm md:min-w-32`}
                  >
                    {c}
                  </button>
                )
            )}
            <button onClick={startCenter} className="rounded-xl bg-[#ffd166] px-4 py-3 font-bold text-[#102a43]">
              <Crown className="mr-2 inline size-4" />
              Center
            </button>
          </>
        ) : phase === 'betting' ? (
          <button onClick={reveal} className="rounded-xl bg-[#ffd166] px-7 py-3 font-bold text-[#102a43]">
            <Play className="mr-2 inline size-4" />
            Vis svarmuligheder
          </button>
        ) : phase === 'answer' && centerPlayer ? (
          <button onClick={centerResult} className="rounded-xl bg-[#06d6a0] px-7 py-3 font-bold text-[#102a43]">
            <RotateCw className="mr-2 inline size-4" />
            Kontrollér centersvar
          </button>
        ) : phase === 'answer' ? (
          <button onClick={result} className="rounded-xl bg-[#06d6a0] px-7 py-3 font-bold text-[#102a43]">
            <RotateCw className="mr-2 inline size-4" />
            Vis resultat
          </button>
        ) : phase === 'result' && centerPlayer ? (
          <>
            <button onClick={continueCenter} className="rounded-xl bg-[#06d6a0] px-6 py-3 font-bold text-[#102a43]">
              Næste centerspørgsmål
            </button>
            <button onClick={endCenter} className="rounded-xl bg-[#ef476f] px-6 py-3 font-bold">
              <XCircle className="mr-2 inline size-4" />
              Afslut centerforsøg
            </button>
          </>
        ) : null}
      </footer>
    </main>
  )
}
