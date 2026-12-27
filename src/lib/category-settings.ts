import { useCallback, useEffect, useState } from 'react'
import { blink } from '@/blink/client'
import type { GameCategorySettingsRow } from '@/lib/db-types'
import { categories } from '@/lib/game'

export async function readEnabledCategories(): Promise<string[]> {
  const rows = await blink.db.table<GameCategorySettingsRow>('game_category_settings').list({ where: { id: 'global' }, limit: 1 })
  if (!rows.length) return [...categories]
  const saved: unknown = JSON.parse(rows[0].enabledCategories)
  if (!Array.isArray(saved) || saved.length === 0 || saved.some(value => typeof value !== 'string' || !(categories as readonly string[]).includes(value)) || new Set(saved).size !== saved.length) {
    throw new Error('Kategoriindstillingerne er ugyldige. Kontakt en administrator.')
  }
  return categories.filter(category => saved.includes(category))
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
    } finally { setLoading(false) }
  }, [])
  useEffect(() => {
    const initial = window.setTimeout(() => { void refresh().catch(() => {}) }, 0)
    const timer = window.setInterval(() => { void refresh().catch(() => {}) }, 15000)
    return () => { window.clearTimeout(initial); window.clearInterval(timer) }
  }, [refresh])
  return { enabled, loading, error, refresh }
}
