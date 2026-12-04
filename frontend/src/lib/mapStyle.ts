// Tema aplikasi <-> style peta OpenFreeMap (terverifikasi 4 Des 2026:
// kelima style HTTP 200; dark bg rgb(12,12,12), liberty bg #f8f4f0).
// Modul murni (tanpa React/DOM) supaya bisa diuji Vitest.
export type AppTheme = "dark" | "light";

export const MAP_STYLE_URL: Record<AppTheme, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/liberty",
};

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
