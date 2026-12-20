// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import { buildCommit } from "./build-version.mjs";

const isPreview = process.env.CMS_PREVIEW === "1" || process.env.GITHUB_EVENT_NAME === "pull_request";
if (isPreview && !process.env.PUBLIC_CMS_PREVIEW) {
  process.env.PUBLIC_CMS_PREVIEW = "1";
}

export default defineConfig({
  site: "https://wadiara.org.il",
  output: "static",
  trailingSlash: "always",
  compressHTML: true,
  build: { format: "directory" },
  // Every same-site link prefetches on hover or focus. PrefetchGuard.astro marks links to /admin and /_kitshn/
  // with data-astro-prefetch="false", including the ones kitshn-cms adds at runtime.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  vite: {
    plugins: [tailwindcss()],
    define: {
      __BUILD_COMMIT__: JSON.stringify(buildCommit()),
      "import.meta.env.PUBLIC_CMS_PREVIEW": JSON.stringify(isPreview || process.env.PUBLIC_CMS_PREVIEW === "1" ? "1" : ""),
    },
    // kitshn-cms loads its HEIC decoder (owner uploads only) as its own large chunk.
    build: { chunkSizeWarningLimit: 2500 },
  },
});
