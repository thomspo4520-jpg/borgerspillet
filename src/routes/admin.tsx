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
    <BlinkClientBoundary
      fallback={
        <div className="grid min-h-dvh place-items-center">Indlæser admin…</div>
      }
    >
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
      toast.success(`Importerede ${res.count} spørgsmål fra Blink!`)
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
          <p className="mb-6 text-sm text-[#52667a]">
            Indtast din admin-kode (ADMIN_PIN) for at administrere Borgerspillet.
          </p>
          <form onSubmit={(e) => void unlock(e)} className="space-y-4">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Admin-kode"
              autoFocus
              className="w-full rounded-xl border-2 border-[#102a43] bg-white px-4 py-3 font-bold outline-none"
            />
            {pinError && (
              <p className="text-sm font-bold text-[#ef476f]">{pinError}</p>
            )}
            <button
              type="submit"
              disabled={!pinInput.trim() || verifying}
              className="w-full rounded-xl bg-[#102a43] px-5 py-3 font-bold text-[#fff8e7] disabled:opacity-50"
            >
              {verifying ? 'Tjekker…' : 'Lås op'}
            </button>
          </form>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#52667a] hover:text-[#102a43]"
          >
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
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#52667a] hover:text-[#102a43]"
            >
              <ArrowLeft className="size-4" /> Til forsiden
            </Link>
            <h1 className="font-serif text-4xl font-bold">Admin · Borgerspillet</h1>
          </div>
          <div className="flex flex-wrap items
