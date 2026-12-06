// v1.9.5 (#21) — entri history untuk Detail Bus + kartu halte di
// petanya. Bentuk state yang disimpan di history:
//   Detail: { tjDetail: bodyNo }
//   Kartu halte: { tjDetail: bodyNo, tjStopCard: { code, index } }
// Satu entry per lapisan; urutan pop alami (kartu dulu, lalu Detail).
// tjDetail di kedua entry SAMA (bodyNo bus) supaya handler popstate
// App bisa membedakan "yang di-pop kartu" (state baru masih entry
// Detail bus ini) dari "yang di-pop Detail" (state baru null/lain).
export interface DetailHistoryState {
  tjDetail: string;
  tjStopCard?: { code: string; index: number };
}

export function detailStateOf(state: unknown): DetailHistoryState | null {
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  if (typeof s.tjDetail !== "string" || !s.tjDetail) return null;
  const out: DetailHistoryState = { tjDetail: s.tjDetail };
  const c = s.tjStopCard;
  if (c && typeof c === "object") {
    const cc = c as Record<string, unknown>;
    if (typeof cc.code === "string" && typeof cc.index === "number") {
      out.tjStopCard = { code: cc.code, index: cc.index };
    }
  }
  return out;
}

// Push/replace dibungkus try/catch: di URL file:// sebagian
// browser/WebView menolak pushState; Detail/kartu tetap harus
// terbuka normal (terdegradasi seperti sebelum v1.9.5, bukan crash).
// Kembalikan true bila entry berhasil dibuat/diubah.
export function pushHistoryState(state: DetailHistoryState): boolean {
  try {
    window.history.pushState(state, "");
    return true;
  } catch {
    return false;
  }
}

export function replaceHistoryState(state: DetailHistoryState): boolean {
  try {
    window.history.replaceState(state, "");
    return true;
  } catch {
    return false;
  }
}

// Mundur n entri (n >= 1): dipakai jalur tutup UI supaya tidak ada
// entri basi. Satu panggilan, satu event popstate.
export function goBackEntries(n: number): void {
  if (n < 1) return;
  try {
    window.history.go(-n);
  } catch {
    /* abaikan */
  }
}

// v1.10.3 (issue #31) — entri history untuk Detail Rencana + form
// Edit Rencana (tombol back HP). Bentuk state yang disimpan:
//   Detail: { tjPlan: planId }
//   Edit:   { tjPlanEdit: draftId }
// Satu entry per lapisan; urutan pop alami (Edit dulu, lalu Detail).
// Marker ini BERBEDA dari tjDetail (Detail Bus) supaya handler
// popstate masing-masing hanya bereaksi pada entrinya sendiri:
// detailStateOf mengabaikan entri rencana (tanpa tjDetail), dan
// planStateOf mengabaikan entri Detail Bus (tanpa tjPlan/tjPlanEdit).
export interface PlanHistoryState {
  tjPlan?: string;
  tjPlanEdit?: string;
}

export function planStateOf(state: unknown): PlanHistoryState | null {
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  const out: PlanHistoryState = {};
  if (typeof s.tjPlan === "string" && s.tjPlan) out.tjPlan = s.tjPlan;
  if (typeof s.tjPlanEdit === "string" && s.tjPlanEdit) out.tjPlanEdit = s.tjPlanEdit;
  return out.tjPlan || out.tjPlanEdit ? out : null;
}

export function pushPlanHistoryState(state: PlanHistoryState): boolean {
  try {
    window.history.pushState(state, "");
    return true;
  } catch {
    return false;
  }
}

export function replacePlanHistoryState(state: PlanHistoryState): boolean {
  try {
    window.history.replaceState(state, "");
    return true;
  } catch {
    return false;
  }
}
