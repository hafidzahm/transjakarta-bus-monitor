// Tampilan awal aplikasi dari nilai tjView yang tersimpan.
// "map" sengaja TIDAK berlaku saat buka awal: Mode developer selalu
// mulai mati, dan tampilan Peta hanya valid di Mode developer. Tanpa
// ini, tjView="map" yang tersimpan menampilkan peta dev dan menelan
// slide Halte & Rute (laporan 5 Des 2026, issue #1).

export type ViewMode = "list" | "table" | "map";

export function resolveInitialView(stored: string | null): ViewMode {
  return stored === "table" ? "table" : "list";
}
