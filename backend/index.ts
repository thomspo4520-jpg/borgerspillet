import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { createClient } from '@blinkdotnew/sdk'
import { categories } from '../src/lib/categories'

const app = new Hono<{ Bindings: { BLINK_PROJECT_ID: string; BLINK_SECRET_KEY: string } }>()
app.use('*', cors())

app.post('/api/category-settings', async c => {
  const blink = createClient({ projectId: c.env.BLINK_PROJECT_ID, secretKey: c.env.BLINK_SECRET_KEY })
  const auth = await blink.auth.verifyToken(c.req.header('Authorization') ?? null)
  if (!auth.valid || !auth.userId || auth.projectId !== c.env.BLINK_PROJECT_ID || auth.tokenType !== 'access') {
    return c.json({ error: 'Log ind for at gemme kategoriindstillinger.' }, 401)
  }
  // Read the server-controlled role on every request, so revoked privileges take effect immediately.
  const result = await blink.db.sql('SELECT role FROM game_admin_roles WHERE user_id = ? LIMIT 1', [auth.userId])
  if (result.rows[0]?.role !== 'admin') return c.json({ error: 'Din konto har ikke administratorrettigheder.' }, 403)

  const body = await c.req.json().catch(() => null) as { categories?: unknown } | null
  const selected = body?.categories
  if (!Array.isArray(selected) || selected.length < 1 || selected.length > categories.length ||
      selected.some(value => typeof value !== 'string' || !(categories as readonly string[]).includes(value)) ||
      new Set(selected).size !== selected.length) {
    return c.json({ error: 'Vælg mindst én gyldig kategori.' }, 400)
  }
  const ordered = categories.filter(category => selected.includes(category))
  await blink.db.sql(`INSERT INTO game_category_settings (id, enabled_categories, updated_at)
    VALUES ('global', ?, ?) ON CONFLICT(id) DO UPDATE SET enabled_categories = excluded.enabled_categories, updated_at = excluded.updated_at`,
    [JSON.stringify(ordered), new Date().toISOString()])
  return c.json({ categories: ordered })
})

export default app
