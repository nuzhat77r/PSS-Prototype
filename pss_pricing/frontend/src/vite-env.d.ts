/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pricing API base, default http://127.0.0.1:8081/api/v1 (or /pricing-api through the dev proxy). */
  readonly VITE_PRICING_API_URL?: string
  /** Inventory API base for reference data, default /inventory-api (dev proxy to http://127.0.0.1:8080/api/v1). */
  readonly VITE_INVENTORY_API_URL?: string
  /** Sent as X-User on every Pricing call (recorded on history rows). */
  readonly VITE_PRICING_USER?: string
  readonly VITE_MODULE_URL_INVENTORY?: string
  readonly VITE_MODULE_URL_SALES?: string
  readonly VITE_MODULE_URL_POSTFLIGHT?: string
  readonly VITE_MODULE_URL_REPORTS?: string
  readonly VITE_MODULE_URL_ADMIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
