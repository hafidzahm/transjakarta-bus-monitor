// Tema aplikasi <-> style peta OpenFreeMap (terverifikasi 4 Des 2026:
// kelima style HTTP 200; dark bg rgb(12,12,12), liberty bg #f8f4f0).
// Modul murni (tanpa React/DOM) supaya bisa diuji Vitest.
import type { StyleSpecification } from "maplibre-gl";

export type AppTheme = "dark" | "light";

export const MAP_STYLE_URL: Record<AppTheme, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/liberty",
};

// Rantai fallback style peta (v1.9.0 revisi 5 Des 2026 — laporan Abdul:
// di data seluler, fetch style OpenFreeMap gagal "AJAXError: Failed
// to fetch (0)" sehingga peta mati total; di WiFi normal. Karena
// style adalah gerbang peta (gagal = peta tidak pernah "load"),
// pemakaian style kini berantai otomatis:
//   1. OpenFreeMap (utama, host tiles.openfreemap.org),
//   2. CARTO basemaps (host lain — dark-matter / positron; keduanya
//      terverifikasi HTTP 200, 5 Des 2026),
//   3. Gaya lokal minimal (inline, tanpa fetch sama sekali — peta
//      tetap terbuka dengan marker bus/halte + garis rute di atas
//      latar polos; hanya basemap jalan yang hilang).
// Atribusi mengikuti provider aktif (lihat styleAttribution).
export interface MapStyleCandidate {
  kind: "url" | "local";
  url?: string;
  style?: StyleSpecification;
  provider: "OpenFreeMap" | "CARTO" | "lokal";
}

const LOCAL_STYLE_DARK: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#0b0f14" } }],
};

const LOCAL_STYLE_LIGHT: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#f8f4f0" } }],
};

export const MAP_STYLE_CANDIDATES: Record<AppTheme, MapStyleCandidate[]> = {
  dark: [
    { kind: "url", url: MAP_STYLE_URL.dark, provider: "OpenFreeMap" },
    { kind: "url", url: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json", provider: "CARTO" },
    { kind: "local", style: LOCAL_STYLE_DARK, provider: "lokal" },
  ],
  light: [
    { kind: "url", url: MAP_STYLE_URL.light, provider: "OpenFreeMap" },
    { kind: "url", url: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json", provider: "CARTO" },
    { kind: "local", style: LOCAL_STYLE_LIGHT, provider: "lokal" },
  ],
};

export function styleCandidates(theme: AppTheme): MapStyleCandidate[] {
  return MAP_STYLE_CANDIDATES[theme];
}

// Nilai yang diberikan ke `new Map({ style })` / `map.setStyle()`:
// URL untuk kandidat remote, objek style untuk kandidat lokal.
export function candidateStyleValue(c: MapStyleCandidate): string | StyleSpecification {
  return c.kind === "url" ? (c.url as string) : (c.style as StyleSpecification);
}

// True bila pesan error ini adalah gagal ambil style JSON yang sedang
// dipakai (bukan gagal tile/sprite/glyph — yang sering terjadi dan
// tidak fatal karena MapLibre me-retry tile sendiri). Pembeda: pesan
// error fetch style MEMUAT URL style-nya ("Failed to fetch (0):
// https://tiles.openfreemap.org/styles/dark" — persis laporan Abdul),
// sedangkan error tile memuat URL tile (.../planet/{z}/{x}/{y}.pbf).
export function isStyleFetchError(msg: string, styleUrl: string | undefined): boolean {
  if (!msg || !styleUrl) return false;
  return msg.includes(styleUrl);
}

// Atribusi basemap sesuai provider style yang AKTIF (bukan yang utama).
export function styleAttribution(provider: MapStyleCandidate["provider"]): string {
  if (provider === "CARTO") return "Basemap © OpenStreetMap contributors © CARTO.";
  if (provider === "lokal")
    return "Peta latar tidak termuat — hanya marker bus/halte & garis rute (gaya lokal).";
  return "Basemap © OpenStreetMap contributors, style OpenFreeMap (dark/light mengikuti tema aplikasi).";
}

const THEME_KEY = "tjTheme";

export function loadTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* abaikan */
  }
}
