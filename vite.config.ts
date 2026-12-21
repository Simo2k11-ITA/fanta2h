import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Content-Security-Policy nel sito pubblicato: la pagina esegue solo il proprio codice e parla solo
 * con il database della classe. Se aggiungi un servizio esterno, va aggiunto qui.
 */
function sicurezza(supabase: string | undefined): Plugin {
  const db = supabase ? new URL(supabase).origin : ''
  const regole = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${db}`,
    "font-src 'self' data:",
    `connect-src 'self' ${db} ${db.replace(/^http/, 'ws')}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
  ]
  return {
    name: 'fanta2h-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: regole.map((r) => r.trim()).join('; ') },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), sicurezza(loadEnv(mode, '.').VITE_SUPABASE_URL)],
  base: '/fanta2h/',
}))
