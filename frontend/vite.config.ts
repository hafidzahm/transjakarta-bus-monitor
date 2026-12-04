import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Mode single-file: SINGLEFILE=1 npm run build:singlefile
// -> satu index.html mandiri di dist-singlefile/ (JS+CSS+mqtt.js di-inline).
// Build normal (dist/) tidak berubah.
const singleFile = process.env.SINGLEFILE === "1";

export default defineConfig({
  plugins: [react(), ...(singleFile ? [viteSingleFile()] : [])],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
  build: singleFile
    ? {
        outDir: "dist-singlefile",
        // base relatif supaya file bisa dibuka langsung (file://) tanpa server
        assetsInlineLimit: 100 * 1024 * 1024,
      }
    : undefined,
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
