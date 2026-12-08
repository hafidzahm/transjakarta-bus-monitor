import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
// v1.10.7 — Montserrat ter-bundle (subset latin saja; 5 weights).
// File woff2 di-inline base64 oleh build single-file (assetsInlineLimit),
// jadi tidak ada request font eksternal saat dibuka via file://.
import "@fontsource/montserrat/latin-400.css";
import "@fontsource/montserrat/latin-500.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import { loadTheme } from "./lib/mapStyle";

// Terapkan tema SEBELUM render pertama supaya tidak kedip (gelap dulu
// lalu terang, atau sebaliknya). Default gelap bila belum ada pilihan.
try {
  document.documentElement.dataset.theme = loadTheme();
} catch {
  /* abaikan */
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
