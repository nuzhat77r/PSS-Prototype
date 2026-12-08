/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_MOCKS?: string
  readonly VITE_API_BASE_URL?: string
  /** Comma-separated API path prefixes served by the real backend while the rest stay mocked, e.g. "/sales,/revenue". */
  readonly VITE_REAL_API_PATHS?: string
  readonly VITE_MODULE_URL_PRICING?: string
  readonly VITE_MODULE_URL_SALES?: string
  readonly VITE_MODULE_URL_FFP?: string
  readonly VITE_MODULE_URL_POSTFLIGHT?: string
  readonly VITE_MODULE_URL_REPORTS?: string
  readonly VITE_MODULE_URL_ADMIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
