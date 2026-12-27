import { useCallback, useEffect, useState } from 'react'
import { fetchEnabledCategories } from '@/lib/netlifyApi'
import { categories } from '@/lib/game'

export async function readEnabledCategories(): Promise<string[]> {
  const saved = await fetchEnabledCategories()
  if (!Array.isArray(saved) || saved.length === 0) return [...categories]
  const valid = categories.filter((category) => saved.includes(category))
  return valid.length > 0 ? valid : [...categories]
}

export function useEnabledCategories() {
  const [enabled, setEnabled] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const value = await readEnabledCategories()
      setEnabled(value)
      setError('')
      return value
    } catch (reason) {
      setError('Kunne ikke hente de aktive kategorier. Prøv igen.')
      throw reason
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void refresh().catch(() => {})
    }, 0)
    const timer = window.setInterval(() => {
      void refresh().catch(() => {})
    }, 15000)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(timer)
    }
  }, [refresh])

  return { enabled, loading, error, refresh }
}
