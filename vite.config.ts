import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from the root of jotvig.github.io (or a custom domain), so base stays "/".
export default defineConfig({
  plugins: [react()],
  base: "/",
  server: { port: 5190 },
  build: {
    // The Echo Panel chunk is mostly three.js (~600 kB) and loads only on that page.
    chunkSizeWarningLimit: 700,
  },
});
