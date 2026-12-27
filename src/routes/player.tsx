import { createFileRoute, Link } from '@tanstack/react-router'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { ageFromBirthdate, answersForAge, betOptions, isCorrectBet, normalizeRoomCode, roomChannel, type GameEvent, type Player } from '@/lib/game'
import { Check, CheckCircle2, Dices, XCircle } from 'lucide-react'

export const Route = createFileRoute('/player')({
  head: () => ({
    meta: [
      { title: 'Spiller · Borgerspillet' },
      { name: 'description', content: 'Deltag i Borgerspillet fra mobilen.' },
    ],
  }),
  component: () => (
    <BlinkClientBoundary fallback={<div className="grid min-h-dvh place-items-center">Forbinder…</div>}>
      <PlayerView />
    </BlinkClientBoundary>
  ),
})

function PlayerView() {
  const initialRoom = normalizeRoomCode(new URLSearchParams(window.location.search).get('room') || '')
  const [roomCode, setRoomCode] = useState(initialRoom)
  const [me, setMe] = useState<Player | null>(null)
  const [state, setState] = useState<GameEvent>({ phase: 'lobby' })
  const [sent, setSent] = useState(false)
  const channel = useRef<ReturnType<typeof roomChannel> | null>(null)

  useEffect(() => {
    if (!me || !roomCode) return
    let live = true
    let heartbeatTimer: number | undefined
    const currentPlayer = me

    const init = async () => {
      const c = roomChannel(roomCode)
      channel.current = c
      await c.subscribe({ userId: currentPlayer.id, metadata: { name: currentPlayer.name, roomCode } })
      c.onMessage((m) => {
        if (live && m.type === 'state') {
          setState(m.data as GameEvent)
          setSent(false)
        }
      })
      await c.publish('join', currentPlayer, { metadata: { name: currentPlayer.name, roomCode } })
      if (live) {
        await c.publish('heartbeat', { id: currentPlayer.id })
        heartbeatTimer = window.setInterval(() => {
          void c.publish('heartbeat', { id: currentPlayer.id }).catch((error) => console.error('Heartbeat failed', error))
        }, 10000)
      }
    }

    init().catch((error) => console.error('Could not join game room', error))
    return () => {
      live = false
      if (heartbeatTimer) window.clearInterval(heartbeatTimer)
      channel.current?.unsubscribe()
    }
  }, [me, roomCode])

  const register = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const code = normalizeRoomCode(String(f.get('room')))
    if (!code) return
    setRoomCode(code)
    setMe({
      id: crypto.randomUUID(),
      name: String(f.get('name')),
      birthdate: String(f.get('birthdate')),
      score: 0,
      cheeses: 0,
    })
  }

  const send = async (type: 'bet' | 'answer', value: string) => {
    if (!me) return
    setSent(true)
    await channel.current?.publish(type, { id: me.id, [type]: value }, { metadata: { name: me.name } })
  }

  if (!me) {
    return (
      <main className="min-h-dvh bg-[#fff8e7] p-6 text-[#102a43]">
        <Link to="/" className="font-serif text-2xl font-bold">BORGERSPILLET</Link>
        <form onSubmit={register} className="mx-auto mt-16 max-w-sm">
          <Dices className="mb-5 size-12 text-[#ef476f]" />
          <h1 className="font-serif text-4xl font-bold">Klar til at spille?</h1>
          <p className="mt-2 text-[#52667a]">Din alder bestemmer, hvor mange svarmuligheder du får.</p>
          <label className="mt-8 block text-sm font-bold">Spilkode</label>
          <input
            required
            name="room"
            value={roomCode}
            onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
            placeholder="F.eks. A7K2QM"
            className="mt-2 w-full rounded-xl border-2 border-[#102a43] bg-[#fffdf7] p-4 font-mono text-xl font-bold uppercase tracking-widest"
          />
          <label className="mt-5 block text-sm font-bold">Navn</label>
          <input required name="name" className="mt-2 w-full rounded-xl border-2 border-[#102a43] bg-[#fffdf7] p-4" />
          <label className="mt-5 block text-sm font-bold">Fødselsdato</label>
          <input required name="birthdate" type="date" className="mt-2 w-full rounded-xl border-2 border-[#102a43] bg-[#fffdf7] p-4" />
          <button className="mt-7 w-full rounded-xl bg-[#ef476f] p-4 font-bold text-[#fff8e7]">Deltag i spillet</button>
        </form>
      </main>
    )
  }

  const q = state.question
  const currentPlayer = state.players?.find((p) => p.id === me.id)
  const allowedCount = ageFromBirthdate(me.birthdate) < 10 ? 2 : ageFromBirthdate(me.birthdate) < 15 ? 3 : 4
  const values =
    state.phase === 'betting'
      ? betOptions(Math.max(1, state.players?.length || 1))
      : q
        ? (state.answerOptions || answersForAge(q, ageFromBirthdate(me.birthdate))).slice(0, allowedCount)
        : []
  const centerAttempt = Boolean(state.center?.active)
  const resultPlayer = centerAttempt ? state.players?.find((player) => player.id === state.activePlayerId) : currentPlayer
  const answeredCorrectly =
    state.phase === 'result' &&
    Boolean(resultPlayer?.answer) &&
    Boolean(state.correctAnswer) &&
    resultPlayer?.answer === state.correctAnswer
  const personalAnswerCorrect =
    Boolean(currentPlayer?.answer) && Boolean(state.correctAnswer) && currentPlayer?.answer === state.correctAnswer
  const resultPlayers = state.players || []
  const correctAnswerCount = resultPlayers.filter((player) => player.answer === state.correctAnswer).length
  const betEarnedPoint =
    Boolean(currentPlayer?.bet) && !centerAttempt && isCorrectBet(currentPlayer?.bet, correctAnswerCount, resultPlayers.length)
  const resultTitle = centerAttempt
    ? answeredCorrectly
      ? 'Rigtigt svar — centerforsøget fortsætter!'
      : 'Forkert svar — centerforsøget er slut'
    : answeredCorrectly
      ? 'Rigtigt svar!'
      : 'Forkert svar'
  const resultDetail = centerAttempt
    ? answeredCorrectly
      ? 'Den aktive spiller går videre til næste centerspørgsmål.'
      : 'Centerforsøget er slut.'
    : answeredCorrectly
      ? 'Hvis det var dig, der slog, må du slå igen. Hvis du stod på et bonusfelt, må du tage en ost.'
      : 'Dit svar var ikke rigtigt denne gang.'

  const resultBoxClass = answeredCorrectly
    ? 'mt-6 rounded-3xl border-2 p-6 text-center shadow-[4px_4px_0_#102a43] border-[#06d6a0] bg-[#d9fff1]'
    : 'mt-6 rounded-3xl border-2 p-6 text-center shadow-[4px_4px_0_#102a43] border-[#ef476f] bg-[#ffe5ea]'
  const resultHeadingClass = answeredCorrectly
    ? 'mt-3 font-serif text-3xl font-bold text-[#07885f]'
    : 'mt-3 font-serif text-3xl font-bold text-[#c92d55]'
  const personalTextClass = personalAnswerCorrect ? 'mt-2 font-bold text-[#07885f]' : 'mt-2 font-bold text-[#c92d55]'
  const betTextClass = betEarnedPoint ? 'mt-2 font-bold text-[#07885f]' : 'mt-2 font-bold text-[#c92d55]'

  return (
    <main className="flex min-h-dvh flex-col bg-[#fff8e7] p-5 text-[#102a43]">
      <header className="flex justify-between">
        <strong>{me.name}</strong>
        <span className="rounded-full bg-[#ffd166] px-3 py-1 font-bold">
          {state.players?.find((p) => p.id === me.id)?.score || me.score} point
        </span>
      </header>
      <section className="my-auto">
        <p className="text-sm font-bold uppercase tracking-widest text-[#ef476f]">{state.category || 'Venter på værten'}</p>
        <h1 className="mt-3 font-serif text-4xl font-bold">
          {state.phase === 'betting'
            ? 'Hvor mange svarer rigtigt?'
            : state.phase === 'answer'
              ? q?.text
              : state.phase === 'result'
                ? 'Resultatet er klar'
                : 'Spillet starter snart'}
        </h1>
        {state.phase === 'result' && (
          <div aria-live="polite" className={resultBoxClass}>
            <div className="flex justify-center">
              {answeredCorrectly ? <CheckCircle2 className="size-14 text-[#07885f]" /> : <XCircle className="size-14 text-[#c92d55]" />}
            </div>
            <h2 className={resultHeadingClass}>{resultTitle}</h2>
            <p className="mt-2 text-lg font-bold">{resultDetail}</p>
            <p className="mt-4 text-sm text-[#52667a]">
              Rigtigt svar: <b>{state.correctAnswer}</b>
            </p>
            <div className="mt-5 grid gap-3 text-left sm:grid-cols-2">
              <div className="rounded-2xl border border-[#102a43]/15 bg-[#fffdf7] p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#52667a]">Dit svar</p>
                <p className="mt-1 break-words font-bold">{currentPlayer?.answer || 'Intet svar registreret'}</p>
                <p className={personalTextClass}>
                  {currentPlayer?.answer
                    ? personalAnswerCorrect
                      ? 'Dit svar var rigtigt.'
                      : 'Dit svar var forkert.'
                    : 'Intet personligt svar blev registreret.'}
                </p>
              </div>
              {!centerAttempt && (
                <div className="rounded-2xl border border-[#102a43]/15 bg-[#fffdf7] p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#52667a]">Dit procentgæt</p>
                  <p className="mt-1 font-bold">{currentPlayer?.bet || 'Intet gæt registreret'}</p>
                  {currentPlayer?.bet && (
                    <p className={betTextClass}>
                      {betEarnedPoint
                        ? 'Dit gæt var rigtigt — du har fået 1 betting-point.'
                        : 'Dit gæt ramte ikke — du får ikke et betting-point denne runde.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        {!sent && (state.phase === 'betting' || state.phase === 'answer') && (
          <div className="mt-8 grid grid-cols-2 gap-3">
            {values.map((v, i) => (
              <button
                key={v}
                onClick={() => send(state.phase === 'betting' ? 'bet' : 'answer', v)}
                className="min-h-20 rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-4 text-lg font-bold shadow-[4px_4px_0_#102a43] active:translate-x-1 active:translate-y-1 active:shadow-none"
              >
                {state.phase === 'answer' && <span className="mr-2 text-[#ef476f]">{'ABCD'[i]}</span>}
                {v}
              </button>
            ))}
          </div>
        )}
        {sent && (
          <div className="mt-10 rounded-2xl bg-[#06d6a0] p-6 text-center font-bold">
            <Check className="mx-auto mb-2" />
            Svar sendt
          </div>
        )}
      </section>
    </main>
  )
}
