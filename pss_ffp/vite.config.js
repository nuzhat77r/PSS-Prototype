import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { timingSafeEqual } from 'node:crypto'

/** Wi-Fi mode (run_all.py --lan): other devices must sign in with the shared PSS_LAN_USER / PSS_LAN_PASSWORD.
 *  This PC (loopback) never is, and without PSS_LAN_PASSWORD the check is off. Covers pages and the /api proxy.
 *  (The FFP admin sign-in travels in X-FFP-Session, so it never clashes with this Basic sign-in.) */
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

// The screens call the FFP API (pss_ffp/backend, port 8082) at /api/v1/... on their own port, through this proxy,
// like the Inventory screens do. Set FFP_API_PROXY_TARGET to point it elsewhere.
// The SkyStar website's booking engine calls the IBE API (pss_ibe/backend, port 8083) at /ibe/api/v1/...; set
// IBE_API_PROXY_TARGET to point it elsewhere.
const proxy = {
  '/api': { target: process.env.FFP_API_PROXY_TARGET || 'http://127.0.0.1:8082', changeOrigin: true },
  '/ibe': { target: process.env.IBE_API_PROXY_TARGET || 'http://127.0.0.1:8083', changeOrigin: true },
}

export default defineConfig({
  plugins: [react(), lanSignIn()],
  // Only the admin's own page: the SkyStar member site (member-site/, built into public/skystar/) has its own build.
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 5176, proxy },
  preview: { port: 5176, proxy },
})
