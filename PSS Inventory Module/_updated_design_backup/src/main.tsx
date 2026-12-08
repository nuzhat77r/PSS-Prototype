import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import 'bootstrap/dist/css/bootstrap.min.css'
import './styles/theme.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/customizer.css'
import App from './App'

async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return
  const { worker, realApiPaths } = await import('./mocks/browser')
  // Only intercept API calls; let assets and HMR requests through untouched.
  await worker.start({ onUnhandledRequest: 'bypass' })
  if (realApiPaths.length) console.info(`[api] Real backend for ${realApiPaths.join(', ')}; everything else is mocked.`)
}

enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
