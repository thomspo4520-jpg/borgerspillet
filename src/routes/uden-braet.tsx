import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Dices, Eye, Hand, Minus, Plus, RotateCcw, Trophy, Users } from 'lucide-react'
import { toast } from 'sonner'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { fetchQuestions } from '@/lib/netlifyApi'
import type { GameQuestionsRow } from '@/lib/db-types'
import { categories, categoryColors, shuffle } from '@/lib/game'
import { useEnabledCategories } from '@/lib/category-settings'

export const Route = createFileRoute('/uden-braet')({
  head: () => ({ meta: [{ title: 'Spil uden bræt · Borgerspillet' }, { name: 'description', content: 'Spil Borgerspillet i hold uden spilleplade.' }] }),
  component: () => <BlinkClientBoundary fallback={<div className="grid min-h-dvh place-items-center">Gør spillet klar…</div>}><BoardlessGame /></BlinkClientBoundary>,
})

type Team = { name: string; score: number }
type Stage = 'setup' | 'choose' | 'question' | 'result' | 'winner'

function BoardlessGame() {
  const { enabled: enabledCategories, loading: categoriesLoading, error: categoriesError, refresh: refreshCategories } = useEnabledCategories()
  const [names, setNames] = useState(['Hold 1', 'Hold 2'])
  const [target, setTarget] = useState(5)
  const [municipality, setMunicipality] = useState('Holbæk')
  const [teams, setTeams] = useState<Team[]>([])
  const [turn, setTurn] = useState(0)
  const [stage, setStage] = useState<Stage>('setup')
  const [question, setQuestion] = useState<GameQuestionsRow | null>(null)
  const [options, setOptions] = useState<string[]>([])
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [used, setUsed] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [outcome, setOutcome] = useState<'correct' | 'incorrect' | null>(null)
  const activeIndex = teams.length ? turn % teams.length : 0
  const readerIndex = teams.length ? (activeIndex + 1 + Math.floor(turn / teams.length) % (teams.length - 1)) % teams.length : 0
  const active = teams[activeIndex]
  const reader = teams[readerIndex]

  function start() {
    const trimmed = names.map(name => name.trim())
    if (trimmed.some(name => !name)) { toast.error('Giv alle hold et navn'); return }
    if (new Set(trimmed.map(name => name.toLocaleLowerCase('da-DK'))).size !== trimmed.length) { toast.error('Holdene skal have forskellige navne'); return }
    if (!Number.isInteger(target) || target < 1 || target > 100) { toast.error('Vælg mellem 1 og 100 point'); return }
    setTeams(trimmed.map(name => ({ name, score: 0 })))
    setTurn(0); setUsed([]); setQuestion(null); setSelectedAnswer(null); setOutcome(null); setStage('choose')
  }

  async function chooseQuestion(requestedCategory?: string) {
    setLoading(true)
    try {
      const active = await refreshCategories()
      if (!active.length) throw new Error('Der er ingen aktive kategorier. Kontakt en administrator.')
      const category = requestedCategory ?? active[Math.floor(Math.random() * active.length)]
      if (!active.includes(category)) throw new Error('Kategorien er ikke længere aktiv. Vælg en anden.')
      const allQuestions = await fetchQuestions()
      const rows = allQuestions.filter(row =>
        category === 'Lokalt'
          ? row.category === category && (row.municipality || '').toLowerCase() === municipality.trim().toLowerCase()
          : row.category === category
      )
      if (!rows.length) throw new Error(category === 'Lokalt' ? `Ingen lokale spørgsmål for ${municipality || 'den valgte kommune'}. Prøv en anden kategori.` : 'Der er ingen spørgsmål i denne kategori endnu. Vælg en anden kategori.')
      const fresh = rows.filter(row => !used.includes(row.id))
      const selected = shuffle(fresh.length ? fresh : rows)[0]
      if (!fresh.length) toast.info('Alle spørgsmål i kategorien er brugt. Vi starter forfra med kategorien.')
      setQuestion(selected)
      setOptions(shuffle([selected.correctAnswer, selected.wrong_1, selected.wrong_2, selected.wrong_3]))
      setSelectedAnswer(null)
      setUsed(previous => fresh.length ? [...previous, selected.id] : [...previous.filter(id => !rows.some(row => row.id === id)), selected.id])
      setOutcome(null)
      setStage('question')
    } catch (error) {
      toast.error('Kunne ikke hente et spørgsmål', { description: error instanceof Error ? error.message : 'Prøv igen.' })
    } finally { setLoading(false) }
  }

  function revealAnswer() {
    if (stage !== 'question' || selectedAnswer === null || !question || outcome) return
    const correct = options[selectedAnswer] === question.correctAnswer
    setOutcome(correct ? 'correct' : 'incorrect')
    if (correct) setTeams(previous => previous.map((team, index) => index === activeIndex ? { ...team, score: team.score + 1 } : team))
    setStage('result')
  }

  function nextRound() {
    if (active && active.score >= target) { setStage('winner'); return }
    setTurn(previous => previous + 1); setQuestion(null); setSelectedAnswer(null); setOutcome(null); setStage('choose')
  }

  return <main className="min-h-dvh bg-[#fff8e7] px-4 py-5 text-[#102a43] sm:px-8 sm:py-7">
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 border-b-2 border-[#102a43] pb-5">
      <Link to="/" className="font-serif text-xl font-bold sm:text-2xl">BORGERSPILLET</Link>
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold hover:text-[#b12e4d]"><ArrowLeft className="size-4" /> Forsiden</Link>
    </header>
    <div className="mx-auto max-w-6xl py-8 sm:py-12">
      {stage === 'setup' ? <div className="grid items-start gap-8 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div><p className="mb-4 font-mono text-xs font-bold uppercase tracking-[.2em] text-[#bd3152]">En ny måde at spille på</p><h1 className="font-serif text-5xl font-bold leading-[1.05] sm:text-6xl">Samme spil.<br />Intet bræt.</h1><p className="mt-5 max-w-lg text-lg leading-relaxed text-[#52667a]">Del jer op i hold, og dyst om spørgsmålene. Ét hold svarer, mens en spiller fra et andet hold læser højt.</p>
          <div className="mt-8 rounded-2xl border-2 border-[#102a43] bg-[#ffd166] p-5 shadow-[4px_4px_0_#102a43]"><div className="flex items-center gap-2 font-bold"><Hand className="size-5" /> Sådan skiftes I</div><p className="mt-2 text-sm leading-relaxed">Giv skærmen til oplæseren. Holdet i tur svarer højt, og oplæseren viser derefter svaret og registrerer point. Oplæseren kommer altid fra et andet hold.</p></div>
        </div>
        <section className="rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-6 shadow-[6px_6px_0_#102a43] sm:p-8"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#06d6a0]"><Users className="size-5" /></span><div><h2 className="font-serif text-2xl font-bold">Gør holdene klar</h2><p className="text-sm text-[#52667a]">Vælg 2–8 hold, og giv dem et navn.</p></div></div>
          <div className="mt-6 flex items-center justify-between rounded-xl bg-[#f1f5f6] p-3"><span className="font-bold">Antal hold</span><div className="flex items-center gap-4"><button type="button" aria-label="Fjern et hold" disabled={names.length <= 2} onClick={() => setNames(names.slice(0, -1))} className="grid size-9 place-items-center rounded-lg border-2 border-[#102a43] bg-[#fffdf7] disabled:opacity-30"><Minus className="size-4" /></button><strong>{names.length}</strong><button type="button" aria-label="Tilføj et hold" disabled={names.length >= 8} onClick={() => setNames([...names, `Hold ${names.length + 1}`])} className="grid size-9 place-items-center rounded-lg border-2 border-[#102a43] bg-[#fffdf7] disabled:opacity-30"><Plus className="size-4" /></button></div></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{names.map((name, index) => <label key={index} className="text-sm font-bold">Hold {index + 1}<input maxLength={30} value={name} onChange={event => setNames(names.map((item, i) => i === index ? event.target.value : item))} className="mt-1 block w-full rounded-xl border-2 border-[#102a43]/25 bg-[#fffdf7] px-3 py-3 font-normal outline-none focus:border-[#102a43]" /></label>)}</div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-sm font-bold">Point for at vinde<input type="number" min="1" max="100" value={target} onChange={event => setTarget(Number(event.target.value))} className="mt-1 block w-full rounded-xl border-2 border-[#102a43]/25 bg-[#fffdf7] px-3 py-3 font-normal outline-none focus:border-[#102a43]" /></label><label className="text-sm font-bold">Kommune til lokale spørgsmål<input value={municipality} onChange={event => setMunicipality(event.target.value)} className="mt-1 block w-full rounded-xl border-2 border-[#102a43]/25 bg-[#fffdf7] px-3 py-3 font-normal outline-none focus:border-[#102a43]" /></label></div>
          <button onClick={start} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#ef476f] px-5 py-4 font-bold text-[#fffdf7] transition hover:bg-[#d1375b]">Start holdspillet <ArrowRight className="size-4" /></button>
        </section>
      </div> : <>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#bd3152]">Spil uden bræt · Først til {target} point</p><h1 className="mt-2 font-serif text-4xl font-bold sm:text-5xl">{stage === 'winner' ? 'Vi har en vinder!' : `Runde ${turn + 1}`}</h1></div><button onClick={() => { if (window.confirm('Vil du afslutte spillet og starte forfra?')) setStage('setup') }} className="inline-flex items-center gap-2 rounded-lg border-2 border-[#102a43] bg-[#fffdf7] px-4 py-2 text-sm font-bold hover:bg-[#f1f5f6]"><RotateCcw className="size-4" /> Nyt spil</button></div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]"><section className="min-w-0 rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[5px_5px_0_#102a43] sm:p-8">
          {stage === 'winner' ? <div className="py-8 text-center"><Trophy className="mx-auto size-16 text-[#d69b00]" /><p className="mt-5 font-mono text-xs font-bold uppercase tracking-widest">Først til {target} point</p><h2 className="mt-2 font-serif text-4xl font-bold">{active?.name} vandt!</h2><p className="mt-3 text-[#52667a]">Godt spillet til alle holdene.</p><button onClick={() => setStage('setup')} className="mt-6 rounded-xl bg-[#ef476f] px-6 py-3 font-bold text-[#fffdf7] hover:bg-[#d1375b]">Spil igen</button></div> : <>
            <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-[#d9fff1] p-4"><p className="font-mono text-xs font-bold uppercase tracking-wide text-[#087b59]">Holdet der svarer</p><p className="mt-1 text-xl font-bold">{active?.name}</p></div><div className="rounded-2xl bg-[#fff0ca] p-4"><p className="font-mono text-xs font-bold uppercase tracking-wide text-[#7c5a0c]">Oplæser fra</p><p className="mt-1 text-xl font-bold">{reader?.name}</p></div></div>
            {stage === 'choose' && <div className="mt-8"><h2 className="font-serif text-2xl font-bold">Vælg en kategori</h2><p className="mt-2 text-sm text-[#52667a]">Giv skærmen til en oplæser fra {reader?.name}, som vælger og læser spørgsmålet for {active?.name}.</p><button type="button" disabled={loading || categoriesLoading || Boolean(categoriesError) || !enabledCategories.length} onClick={() => void chooseQuestion()} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#102a43] bg-[#102a43] px-5 py-4 font-bold text-[#fffdf7] transition hover:bg-[#244b68] disabled:cursor-not-allowed disabled:opacity-50"><Dices className="size-5" /> Vælg en tilfældig kategori</button><div className="mt-3 grid gap-3 sm:grid-cols-2">{categories.map((category, index) => enabledCategories.includes(category) && <button key={category} disabled={loading || categoriesLoading || Boolean(categoriesError)} onClick={() => void chooseQuestion(category)} className={`${categoryColors[index]} rounded-xl border-2 border-[#102a43] px-4 py-4 text-left font-bold text-[#102a43] transition hover:-translate-y-0.5 disabled:opacity-60`}>{category}</button>)}</div>{categoriesLoading && <p role="status" className="mt-4 text-sm">Henter kategorier…</p>}{categoriesError && <p role="alert" className="mt-4 text-sm">{categoriesError} <button onClick={() => void refreshCategories().catch(() => {})} className="underline">Prøv igen</button></p>}{loading && <p role="status" className="mt-4 text-sm">Henter spørgsmål…</p>}</div>}
            {(stage === 'question' || stage === 'result') && question && <div className="mt-7"><p className="font-mono text-xs font-bold uppercase tracking-[.15em] text-[#bd3152]">{question.category} · læs højt</p><h2 className="mt-3 font-serif text-2xl font-bold leading-snug sm:text-3xl">{question.text}</h2>{question.imageUrl && <img src={question.imageUrl} alt="Illustration til spørgsmålet" className="mt-4 max-h-80 max-w-full rounded-xl object-contain" />}{question.videoUrl && <video src={question.videoUrl} controls className="mt-4 max-h-80 max-w-full rounded-xl" />}
              <p className="mt-5 text-sm text-[#52667a]">{stage === 'question' ? `Lad ${active?.name} svare højt, og tryk på holdets svar.` : `${active?.name} valgte: ${selectedAnswer !== null ? options[selectedAnswer] : ''}`}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">{options.map((option, index) => <button type="button" key={`${index}-${option}`} disabled={stage !== 'question'} aria-pressed={selectedAnswer === index} onClick={() => setSelectedAnswer(index)} className={`rounded-xl border-2 p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102a43] ${stage === 'result' && option === question.correctAnswer ? 'border-[#06a87e] bg-[#d9fff1] font-bold' : stage === 'result' && selectedAnswer === index ? 'border-[#bd3152] bg-[#ffe5ea] font-bold' : selectedAnswer === index ? 'border-[#102a43] bg-[#ffd166] font-bold' : 'border-transparent bg-[#f1f5f6]'} ${stage === 'question' ? 'hover:border-[#102a43]' : ''}`}><strong className="mr-2 text-[#bd3152]">{'ABCD'[index]}.</strong>{option}{selectedAnswer === index && <span className="ml-2 text-xs font-bold">(valgt)</span>}{stage === 'result' && option === question.correctAnswer && <span className="ml-2 text-xs font-bold">(rigtigt svar)</span>}</button>)}</div>
              {stage === 'question' ? <button disabled={selectedAnswer === null} onClick={revealAnswer} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#102a43] px-5 py-3 font-bold text-[#fffdf7] hover:bg-[#244b68] disabled:cursor-not-allowed disabled:opacity-50"><Eye className="size-4" /> Vis det rigtige svar</button> : <div role="status" className={`mt-5 rounded-2xl border-2 p-4 ${outcome === 'correct' ? 'border-[#06a87e] bg-[#d9fff1]' : 'border-[#bd3152] bg-[#ffe5ea]'}`}><p className={`text-sm font-bold ${outcome === 'correct' ? 'text-[#087b59]' : 'text-[#a51d3d]'}`}>{outcome === 'correct' ? 'Rigtigt svar' : 'Forkert svar'}</p><p className="mt-1 text-xl font-bold">Det rigtige svar: {question.correctAnswer}</p><p className="mt-4 font-bold">{outcome === 'correct' ? `${active?.name} får 1 point!` : 'Ingen point denne gang.'}</p><button onClick={nextRound} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#102a43] px-5 py-3 font-bold text-[#fffdf7] hover:bg-[#244b68]">{active && active.score >= target ? 'Se vinderen' : 'Næste hold'} <ArrowRight className="size-4" /></button></div>}
            </div>}
          </>}
        </section><aside className="h-fit rounded-3xl border-2 border-[#102a43] bg-[#102a43] p-5 text-[#fffdf7]"><h2 className="font-serif text-2xl font-bold">Pointtavle</h2><p className="mt-1 text-sm text-[#b8c7d9]">Først til {target} point vinder</p><div className="mt-5 space-y-2">{teams.map((team, index) => <div key={index} className={`flex items-center justify-between gap-3 rounded-xl p-3 ${index === activeIndex && stage !== 'winner' ? 'bg-[#ffd166] text-[#102a43]' : 'bg-[#ffffff18]'}`}><span className="min-w-0 break-words font-bold">{team.name}</span><span className="shrink-0 font-serif text-2xl font-bold">{team.score}</span></div>)}</div><p className="mt-5 text-xs leading-relaxed text-[#b8c7d9]">Spillet foregår på denne skærm. Oplæser og hold skiftes efter hver runde.</p></aside></div>
      </>}
    </div>
  </main>
}
