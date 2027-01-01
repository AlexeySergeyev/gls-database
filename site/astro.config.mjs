import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://gls-database.alexey-v-sergeyev.workers.dev",
  trailingSlash: "always",
  vite: { build: { chunkSizeWarningLimit: 3000 } },
});
