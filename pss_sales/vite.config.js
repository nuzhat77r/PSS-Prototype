import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { timingSafeEqual } from 'node:crypto'

/** Wi-Fi mode (run_all.py --lan): other devices must sign in with the shared PSS_LAN_USER / PSS_LAN_PASSWORD.
 *  This PC (loopback) never is, and without PSS_LAN_PASSWORD the check is off. Covers pages and /api proxies. */
function lanSignIn() {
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


// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), lanSignIn()],
  server: {
    // 5173 is the Inventory module's frontend.
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000', // the API listens on IPv4 loopback only
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
