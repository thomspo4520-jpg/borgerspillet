import { createFileRoute, Link } from '@tanstack/react-router'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import type { GameQuestionsRow } from '@/lib/db-types'
import { categories } from '@/lib/game'
import { AdminLiveGames } from '@/components/AdminLiveGames'
import { AdminCategories } from '@/components/AdminCategories'
import {
  clearAdminPin,
  deleteQuestion,
  fetchQuestions,
  getAdminPin,
  importQuestionsFromBlink,
  saveAdminPin,
  saveQuestion,
  verifyAdminPin,
} from '@/lib/netlifyApi'
import {
  ArrowLeft,
  Download,
  LockKeyhole,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

export const Route = createFileRoute('/admin')({
  head: () => ({
    meta: [
      { title: 'Admin · Borgerspillet' },
      { name: 'description', content: 'Administrer spørgsmål og kategorier.' },
    ],
  }),
  component: () => (
    <BlinkClientBoundary fallback={<div className="grid min-h-dvh place-items-center">Indlæser admin…</div>}>
      <Admin />
    </BlinkClientBoundary>
  ),
})

function Admin() {
  const [open, setOpen] = useState<boolean>(() => Boolean(getAdminPin()))
  const [pinInput, setPinInput] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [pinError, setPinError] = useState('')

  const [questions, setQuestions] = useState<GameQuestionsRow[]>([])
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [search, setSearch] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [editing, setEditing] = useState<GameQuestionsRow | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await fetchQuestions()
      setQuestions(list)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunne ikke hente spørgsmål')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      void load()
    }
  }, [open, load])

  const unlock = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = pinInput.trim()
    if (!trimmed || verifying) return
    setVerifying(true)
    setPinError('')
    try {
      const ok = await verifyAdminPin(trimmed)
      if (!ok) {
        setPinError('Forkert admin-kode — prøv igen.')
        return
      }
      saveAdminPin(trimmed)
      setPinInput('')
      setOpen(true)
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Kunne ikke tjekke admin-koden')
    } finally {
      setVerifying(false)
    }
  }

  const lock = () => {
    clearAdminPin()
    setOpen(false)
    setPinInput('')
    setPinError('')
  }

  const handleImport = async () => {
    if (importing) return
    if (!window.confirm('Vil du hente alle spørgsmål fra Blink og gemme dem i Netlify Blobs?')) {
      return
    }
    setImporting(true)
    try {
      const res = await importQuestionsFromBlink()
      toast.success('Importerede ' + res.count + ' spørgsmål fra Blink!')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import fra Blink fejlede')
    } finally {
      setImporting(false)
    }
  }

  const cancelEdit = () => {
    setEditing(null)
    setVideoUrl('')
    setImageUrl('')
  }

  const beginEdit = (question: GameQuestionsRow) => {
    setEditing(question)
    setVideoUrl(question.videoUrl || '')
    setImageUrl(question.imageUrl || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    setSaving(true)
    try {
      await saveQuestion({
        id: editing?.id,
        category: String(f.get('category')),
        type: videoUrl ? 'Video' : imageUrl ? 'Image' : 'Text',
        text: String(f.get('text')),
        videoUrl: videoUrl.trim() || null,
        imageUrl: imageUrl.trim() || null,
        correctAnswer: String(f.get('correct')),
        wrong_1: String(f.get('wrong1')),
        wrong_2: String(f.get('wrong2')),
        wrong_3: String(f.get('wrong3')),
        municipality: String(f.get('municipality') || ''),
      })
      await load()
      form.reset()
      cancelEdit()
      toast.success(editing ? 'Spørgsmålet er opdateret' : 'Spørgsmålet er tilføjet')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunne ikke gemme spørgsmålet')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Vil du slette dette spørgsmål?')) return
    try {
      await deleteQuestion(id)
      setQuestions((prev) => prev.filter((q) => q.id !== id))
      toast.success('Spørgsmålet er slettet')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunne ikke slette spørgsmålet')
    }
  }

  const filtered = questions.filter((q) => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return (
      q.text.toLowerCase().includes(term) ||
      q.category.toLowerCase().includes(term) ||
      q.correctAnswer.toLowerCase().includes(term) ||
      (q.municipality || '').toLowerCase().includes(term)
    )
  })

  if (!open) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#fff8e7] p-6 text-[#102a43]">
        <div className="w-full max-w-sm rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-8 shadow-[6px_6px_0_#102a43]">
          <div className="mb-4 flex items-center gap-3">
            <LockKeyhole className="size-8 text-[#ef476f]" />
            <h1 className="font-serif text-3xl font-bold">Admin</h1>
          </div>
          <p className="mb-6 text-sm text-[#52667a]">Indtast din admin-kode (ADMIN_PIN) for at administrere Borgerspillet.</p>
          <form onSubmit={(e) => void unlock(e)} className="space-y-4">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Admin-kode"
              autoFocus
              className="w-full rounded-xl border-2 border-[#102a43] bg-white px-4 py-3 font-bold outline-none"
            />
            {pinError && <p className="text-sm font-bold text-[#ef476f]">{pinError}</p>}
            <button
              type="submit"
              disabled={!pinInput.trim() || verifying}
              className="w-full rounded-xl bg-[#102a43] px-5 py-3 font-bold text-[#fff8e7] disabled:opacity-50"
            >
              {verifying ? 'Tjekker…' : 'Lås op'}
            </button>
          </form>
          <Link to="/" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#52667a] hover:text-[#102a43]">
            <ArrowLeft className="size-4" /> Til forsiden
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-dvh bg-[#fff8e7] p-4 text-[#102a43] md:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#52667a] hover:text-[#102a43]">
              <ArrowLeft className="size-4" /> Til forsiden
            </Link>
            <h1 className="font-serif text-4xl font-bold">Admin · Borgerspillet</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleImport()}
              disabled={importing}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#102a43] bg-[#ffd166] px-4 py-2.5 text-sm font-bold shadow-[3px_3px_0_#102a43] disabled:opacity-50"
            >
              <Download className="size-4" />
              {importing ? 'Henter…' : 'Hent fra Blink'}
            </button>
            <button
              type="button"
              onClick={lock}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#102a43] bg-white px-4 py-2.5 text-sm font-bold shadow-[3px_3px_0_#102a43]"
            >
              <LogOut className="size-4" /> Lås
            </button>
          </div>
        </header>

        <AdminLiveGames enabled={open} />
        <AdminCategories />

        <section className="mb-6 rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] md:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-bold">{editing ? 'Rediger spørgsmål' : 'Tilføj nyt spørgsmål'}</h2>
            {editing && (
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center gap-1 rounded-lg border border-[#102a43]/20 px-3 py-1.5 text-sm font-bold"
              >
                <X className="size-4" /> Annuller
              </button>
            )}
          </div>
          <form key={editing?.id || 'new'} onSubmit={(e) => void handleSave(e)} className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold">Kategori</label>
              <select
                name="category"
                defaultValue={editing?.category || categories[0]}
                required
                className="w-full rounded-xl border-2 border-[#102a43] bg-white px-3 py-2.5 font-bold"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Kommune (valgfri)</label>
              <input
                name="municipality"
                defaultValue={editing?.municipality || ''}
                placeholder="Fx Holbæk"
                className="w-full rounded-xl border-2 border-[#102a43] bg-white px-3 py-2.5"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-bold">Spørgsmål</label>
              <textarea
                name="text"
                defaultValue={editing?.text || ''}
                required
                rows={2}
                placeholder="Skriv spørgsmålet her…"
                className="w-full rounded-xl border-2 border-[#102a43] bg-white px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Rigtigt svar</label>
              <input
                name="correct"
                defaultValue={editing?.correctAnswer || ''}
                required
                className="w-full rounded-xl border-2 border-[#06d6a0] bg-white px-3 py-2.5 font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Forkert svar 1</label>
              <input
                name="wrong1"
                defaultValue={editing?.wrong_1 || ''}
                required
                className="w-full rounded-xl border-2 border-[#102a43]/30 bg-white px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Forkert svar 2</label>
              <input
                name="wrong2"
                defaultValue={editing?.wrong_2 || ''}
                required
                className="w-full rounded-xl border-2 border-[#102a43]/30 bg-white px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Forkert svar 3</label>
              <input
                name="wrong3"
                defaultValue={editing?.wrong_3 || ''}
                required
                className="w-full rounded-xl border-2 border-[#102a43]/30 bg-white px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Billede-URL (valgfri)</label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border-2 border-[#102a43]/30 bg-white px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">Video-URL (valgfri)</label>
              <input
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border-2 border-[#102a43]/30 bg-white px-3 py-2.5"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#102a43] px-6 py-3 font-bold text-[#fff8e7] disabled:opacity-50"
              >
                <Plus className="size-4" />
                {saving ? 'Gemmer…' : editing ? 'Gem ændringer' : 'Tilføj spørgsmål'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-bold">Spørgsmål ({filtered.length} / {questions.length})</h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#52667a]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Søg i spørgsmål…"
                className="w-full rounded-xl border-2 border-[#102a43] bg-white py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </div>

          {loading ? (
            <p className="py-6 text-sm text-[#52667a]">Henter spørgsmål…</p>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-sm text-[#52667a]">
              Ingen spørgsmål fundet. Klik på <strong>Hent fra Blink</strong> øverst for at importere dine eksisterende spørgsmål.
            </p>
          ) : (
            <div className="space-y-3">
              {filtered.map((q) => (
                <div key={q.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#102a43]/20 bg-white p-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="rounded-full bg-[#118ab2]/15 px-2.5 py-0.5 text-[#118ab2]">{q.category}</span>
                      {q.municipality && <span className="rounded-full bg-[#ffd166]/40 px-2.5 py-0.5">{q.municipality}</span>}
                    </div>
                    <p className="font-bold">{q.text}</p>
                    <p className="mt-1 text-sm text-[#05664c]">
                      <strong>Rigtigt:</strong> {q.correctAnswer}
                    </p>
                    <p className="text-xs text-[#52667a]">
                      Forkerte: {q.wrong_1} · {q.wrong_2} · {q.wrong_3}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => beginEdit(q)}
                      className="rounded-lg border border-[#102a43]/20 p-2 hover:bg-[#fff8e7]"
                      title="Rediger"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(q.id)}
                      className="rounded-lg border border-[#ef476f]/30 p-2 text-[#ef476f] hover:bg-[#ef476f]/10"
                      title="Slet"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
