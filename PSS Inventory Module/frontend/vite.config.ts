import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import { timingSafeEqual } from 'node:crypto'
import type { Plugin } from 'vite'

/** Wi-Fi mode (run_all.py --lan): other devices must sign in with the shared PSS_LAN_USER / PSS_LAN_PASSWORD.
 *  This PC (loopback) never is, and without PSS_LAN_PASSWORD the check is off. Covers pages and /api proxies. */
function lanSignIn(): Plugin {
  const user = process.env.PSS_LAN_USER || 'pss'
  const password = process.env.PSS_LAN_PASSWORD || ''
  const expected = Buffer.from(`Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`)
  const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
  return {
    name: 'pss-lan-sign-in',
    configureServer(server) {
      if (!password) return
      server.middlewares.use((req, res, next) => {
        const given = Buffer.from(req.headers.authorization || '')
        if (loopback.has(req.socket.remoteAddress || '') || (given.length === expected.length && timingSafeEqual(given, expected))) return next()
        res.statusCode = 401
        res.setHeader('WWW-Authenticate', 'Basic realm="PSS", charset="UTF-8"')
        res.end('Sign in with the PSS Wi-Fi username and password shown in the launcher window.')
      })
    },
  }
}


// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), lanSignIn()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      // When mocks are off, /api calls are forwarded to the real backend.
      proxy: {
        '/api': { target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080', changeOrigin: true },
      },
    },
  }
})
