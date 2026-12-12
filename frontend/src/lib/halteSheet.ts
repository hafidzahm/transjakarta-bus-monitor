// v1.10.14 (issue #54, Opsi B) — logika murni bottom sheet Halte.
// Dipisah dari App.tsx supaya bisa diuji unit tanpa render React
// (jsdom tidak selalu bisa mensimulasikan drag pointer dengan
// setPointerCapture; drag end-to-end dibuktikan Playwright).
//
// v1.10.16 (issue #58) — empat posisi: "collapsed" (rebah, peta 72%
// area konten), "map" (peta 50% area konten dijepit 320–520 px),
// "list" (daftar, peta 240 px), "full" (penuh, sheet 85% area
// konten). Area konten = viewport dikurangi tinggi tab bar; semua
// fungsi di sini menerima tinggi area konten itu, bukan viewport
// mentah. Ketuk handle bersiklus collapsed -> map -> list -> full.

export type HalteSheetPos = "collapsed" | "map" | "list" | "full";

// Tinggi peta pada posisi "daftar": sheet naik, lebih banyak kartu terlihat.
export const HALTE_SHEET_LIST_HEIGHT_PX = 240;

// Sheet menumpang 24 px ke atas peta (margin-top -24px di CSS), jadi
// tinggi sheet yang terlihat = tinggi area konten - (tinggi peta - 24).
export const HALTE_SHEET_OVERLAP_PX = 24;

// Tinggi peta pada posisi "peta": 50% area konten, dijepit 320–520 px.
export function halteSheetMapHeightPx(contentHeight: number): number {
  return Math.min(520, Math.max(320, Math.round(contentHeight * 0.5)));
}

// Tinggi peta untuk tiap posisi. Posisi "full": sheet terlihat 85%
// area konten => peta = 15% area konten + tumpang 24 px; dijaga
// (guard) supaya tepi atas sheet tidak menutupi kartu header: peta
// minimal setinggi dasar kartu header (headerBottomPx, diukur dari
// tepi atas peta) + tumpang 24 px + celah 16 px.
export function halteSheetStopHeightPx(
  pos: HalteSheetPos,
  contentHeight: number,
  headerBottomPx = 0,
): number {
  switch (pos) {
    case "collapsed":
      return Math.round(contentHeight * 0.72);
    case "map":
      return halteSheetMapHeightPx(contentHeight);
    case "list":
      return HALTE_SHEET_LIST_HEIGHT_PX;
    case "full":
      return Math.max(
        Math.round(contentHeight * 0.15) + HALTE_SHEET_OVERLAP_PX,
        headerBottomPx + HALTE_SHEET_OVERLAP_PX + 16,
      );
  }
}

const SHEET_POSITIONS: HalteSheetPos[] = ["collapsed", "map", "list", "full"];

// Batas tinggi live saat drag: stop "full" (peta terkecil) sampai
// stop "collapsed" (peta terbesar).
export function clampHalteSheetDragHeight(
  heightPx: number,
  contentHeight: number,
  headerBottomPx = 0,
): number {
  const min = halteSheetStopHeightPx("full", contentHeight, headerBottomPx);
  const max = halteSheetStopHeightPx("collapsed", contentHeight, headerBottomPx);
  return Math.min(max, Math.max(min, Math.round(heightPx)));
}

// Snap saat lepas drag: posisi terdekat dari empat stop; seri persis
// di titik tengah memilih peta yang lebih besar (perilaku lama:
// titik tengah map/list -> "map").
export function snapHalteSheetHeight(
  heightPx: number,
  contentHeight: number,
  headerBottomPx = 0,
): HalteSheetPos {
  let best: HalteSheetPos = "collapsed";
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const pos of SHEET_POSITIONS) {
    const diff = Math.abs(heightPx - halteSheetStopHeightPx(pos, contentHeight, headerBottomPx));
    if (diff < bestDiff) {
      best = pos;
      bestDiff = diff;
    }
  }
  return best;
}

// Ketuk handle: siklus collapsed -> map -> list -> full -> collapsed.
export function nextHalteSheetPos(pos: HalteSheetPos): HalteSheetPos {
  const i = SHEET_POSITIONS.indexOf(pos);
  return SHEET_POSITIONS[(i + 1) % SHEET_POSITIONS.length];
}

// Nilai tersimpan tjHalteSheet: empat posisi baru; nilai lama
// "map"/"list" tetap sah; selain itu kembali ke "map".
export function parseHalteSheetPos(value: string | null): HalteSheetPos {
  return SHEET_POSITIONS.includes(value as HalteSheetPos) ? (value as HalteSheetPos) : "map";
}
