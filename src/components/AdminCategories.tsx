import { useEffect, useState } from 'react'
import { categories } from '@/lib/game'
import { readEnabledCategories } from '@/lib/category-settings'
import { saveEnabledCategories } from '@/lib/netlifyApi'

export function AdminCategories() {
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setSelected(await readEnabledCategories())
    } catch {
      setError('Kategoriindstillingerne kunne ikke indlæses. Prøv igen.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  async function save() {
    if (!selected.length) {
      setError('Vælg mindst én kategori.')
      return
    }
    setSaving(true)
    setError('')
    setStatus('')
    try {
      const saved = await saveEnabledCategories(selected)
      setSelected(saved)
      setStatus('Kategorierne er gemt og bruges i begge spilformer.')
    } catch (reason) {
      setError(
        reason instanceof Error
          ? `Kunne ikke gemme. ${reason.message}`
          : 'Kunne ikke gemme kategorierne. Prøv igen.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-label="Kategorier i spillet"
      className="mb-6 rounded-3xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] md:p-6"
    >
      <h2 className="font-serif text-2xl font-bold">Kategorier i spillet</h2>
      <p className="mt-1 text-sm text-[#52667a]">
        Vælg de kategorier, der kan bruges på værtsskærmen og i spil uden bræt. Mindst én skal være valgt.
      </p>
      {loading ? (
        <p role="status" className="mt-4">
          Henter kategorier…
        </p>
      ) : (
        <>
          <fieldset
            disabled={saving || Boolean(error && !selected.length)}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <legend className="sr-only">Aktive kategorier</legend>
            {categories.map((category) => (
              <label
                key={category}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#102a43]/20 p-3 font-bold"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(category)}
                  onChange={(event) => {
                    setSelected((previous) =>
                      event.target.checked
                        ? [...previous, category]
                        : previous.filter((item) => item !== category)
                    )
                    setError('')
                    setStatus('')
                  }}
                  className="size-5 accent-[#102a43]"
                />
                {category}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            disabled={saving || !selected.length}
            onClick={() => void save()}
            className="mt-4 rounded-xl bg-[#102a43] px-5 py-3 font-bold text-[#fff8e7] disabled:opacity-50"
          >
            {saving ? 'Gemmer…' : 'Gem kategorier'}
          </button>
          {!selected.length && !error && (
            <p className="mt-2 text-sm">Vælg mindst én kategori.</p>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm font-bold text-[#ef476f]">
              {error}
            </p>
          )}
          {status && (
            <p role="status" className="mt-2 text-sm font-bold text-[#06d6a0]">
              {status}
            </p>
          )}
        </>
      )}
    </section>
  )
}
