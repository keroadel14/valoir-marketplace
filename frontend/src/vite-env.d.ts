/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  /** Shown on the Contact page when set. */
  readonly VITE_CONTACT_EMAIL?: string
  /** 'true' shows the demo-accounts helper on the sign-in page (always on in dev). */
  readonly VITE_SHOW_DEMO_ACCOUNTS?: string
  readonly VITE_DEMO_PASSWORD?: string
  readonly VITE_DEMO_READONLY_EMAILS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}