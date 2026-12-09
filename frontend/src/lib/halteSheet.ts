// v1.10.14 (issue #54, Opsi B) — logika murni bottom sheet Halte.
// Dipisah dari App.tsx supaya bisa diuji unit tanpa render React
// (jsdom tidak selalu bisa mensimulasikan drag pointer dengan
// setPointerCapture; drag end-to-end dibuktikan Playwright B2–B3).

export type HalteSheetPos = "map" | "list";

// Tinggi peta pada posisi "daftar": sheet naik, lebih banyak kartu terlihat.
export const HALTE_SHEET_LIST_HEIGHT_PX = 240;

// Tinggi peta pada posisi "peta": 50vh, dijepit 320–520 px (D1/D6).
export function halteSheetMapHeightPx(viewportHeight: number): number {
  return Math.min(520, Math.max(320, Math.round(viewportHeight * 0.5)));
}

// Batas tinggi live saat drag: 220 px – 72vh.
export function clampHalteSheetDragHeight(heightPx: number, viewportHeight: number): number {
  return Math.min(Math.round(viewportHeight * 0.72), Math.max(220, Math.round(heightPx)));
}

// Snap saat lepas drag: posisi terdekat; titik tengah antara kedua stop.
export function snapHalteSheetHeight(heightPx: number, viewportHeight: number): HalteSheetPos {
  const mid = (halteSheetMapHeightPx(viewportHeight) + HALTE_SHEET_LIST_HEIGHT_PX) / 2;
  return heightPx >= mid ? "map" : "list";
}

// Subjudul sheet (D7): hitungan bus + kesegaran yang jujur.
// N = rows.length (bus yang lolos filter saat ini); X = umur pesan
// terbaru dalam detik (dibulatkan ke bawah).
export function halteSheetSubtitle(rows: Array<{ tsMs: number }>, now: number, connected: boolean): string {
  const maxTs = rows.length ? Math.max(...rows.map((r) => r.tsMs || 0)) : 0;
  const ageSec = maxTs ? Math.max(0, Math.floor((now - maxTs) / 1000)) : 0;
  if (!connected) {
    if (rows.length === 0) return "Tidak tersambung — belum ada data";
    return `Tidak tersambung — data terakhir ${ageSec} detik lalu`;
  }
  if (rows.length === 0) return "Belum ada bus live";
  return `${rows.length} bus · diperbarui ${ageSec} detik lalu`;
}

