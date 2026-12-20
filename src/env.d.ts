/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_CMS_PREVIEW?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** The git commit part of the service worker cache version, set in astro.config.mjs. */
declare const __BUILD_COMMIT__: string;
