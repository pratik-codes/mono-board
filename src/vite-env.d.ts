/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_DATABASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

