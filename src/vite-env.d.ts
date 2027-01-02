/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_NEON_AUTH_ALLOW_SIGN_UP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
