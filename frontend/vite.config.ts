import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Mode single-file: SINGLEFILE=1 npm run build:singlefile
// -> satu index.html mandiri di dist-singlefile/ (JS+CSS+mqtt.js di-inline).
// Build normal (dist/) tidak berubah.
const singleFile = process.env.SINGLEFILE === "1";

// Env var TJ yang wajib ada saat build (baca dari .env lokal atau CI).
// Build dibatalkan dengan pesan jelas bila ada yang kosong — supaya rilis
// tidak pernah terbit dengan URL kosong (tidak ada fallback hardcode).
// Hanya saat `vite build` (bukan saat test/dev, yang memakai stub/.env sendiri).
const REQUIRED_TJ_ENV = ["VITE_TJ_API", "VITE_DEVICE_ID", "VITE_BROKER_FALLBACK"];

function requireTjEnv(): Plugin {
  let isBuild = false;
  let mode = "production";
  let envDir = process.cwd();
  return {
    name: "require-tj-env",
    config(config, env) {
      isBuild = env.command === "build";
      mode = env.mode;
      envDir = (config as { envDir?: string }).envDir || process.cwd();
    },
    buildStart() {
      if (!isBuild) return;
      // Var bisa datang dari dua sumber: process.env (CI/shell) ATAU file
      // .env (loadEnv — Vite TIDAK memasukkan isi .env ke process.env,
      // jadi cek process.env saja tidak cukup).
      const loaded = loadEnv(mode, envDir);
      const missing = REQUIRED_TJ_ENV.filter((k) => {
        const fromProcess = (process.env[k] as string | undefined)?.trim();
        const fromFile = (loaded[k] as string | undefined)?.trim();
        return !fromProcess && !fromFile;
      });
      if (missing.length) {
        throw new Error(
          `Build dibatalkan: env var belum di-set: ${missing.join(", ")}. ` +
            `Isi file .env di frontend/ (lihat .env.example) atau set di CI (GitHub Secrets).`,
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [requireTjEnv(), react(), ...(singleFile ? [viteSingleFile()] : [])],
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
