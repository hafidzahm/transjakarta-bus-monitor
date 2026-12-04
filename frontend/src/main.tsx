import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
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
