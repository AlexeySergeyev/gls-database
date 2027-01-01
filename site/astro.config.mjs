import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://gls-database.pages.dev",
  trailingSlash: "always",
  vite: { build: { chunkSizeWarningLimit: 3000 } },
});
