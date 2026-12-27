import { createClient } from '@blinkdotnew/sdk'

export const blink = createClient({
  projectId: import.meta.env.VITE_BLINK_PROJECT_ID || 'borgerspil-party-game-uh6o21s2',
  publishableKey: import.meta.env.VITE_BLINK_PUBLISHABLE_KEY || 'blnk_pk_m8nU0oeR7Eh24rw9xqeJscYBeHMP32r8',
  authRequired: false,
  auth: { mode: 'managed' },
})
