// Filter "Arah [halte antara]" — v1.2.15, permintaan pribadi Abdul
// 27 Okt 2026 20:17 WIB ("buat pribadi"): di Mampang Prapatan tambah
// arah Patra Kuningan, di Patra Kuningan tambah arah Mampang Prapatan,
// supaya 6, 6H, 6A jadi 1 filter.
//
// Kenapa ini bukan filter tujuan biasa: tujuan akhir ketiga rute itu
// beda-beda (Galunggung / Balai Kota via Kuningan / Senen dari
// Mampang ke utara; Ragunan / Ragunan via Kuningan / Lebak Bulus
// dari Patra ke selatan), jadi filter "Arah Galunggung" dst tidak
// pernah menyatukan ketiganya. Yang menyatukan mereka adalah HALTE
// ANTARA yang sama-sama dilewati SETELAH patokan:
//   Mampang (H00123P) -> Patra Kuningan (H00154P): benar HANYA untuk
//     6 outbound Galunggung, 6A outbound Balai Kota via Kuningan,
//     6H inbound Senen (terverifikasi dari GET /v2/route 27 Okt 2026).
//     6B outbound (via Semanggi), 7B, 5N, 6U, 6V: SALAH (tidak lewat
//     Patra setelah Mampang).
//   Patra (H00154P) -> Mampang (H00123P): benar HANYA untuk
//     6 inbound Ragunan, 6A inbound Ragunan via Kuningan,
//     6H outbound Lebak Bulus. 6B bahkan tidak lewat Patra sama
//     sekali; 13E, 4D, 6M, L13E: SALAH.
// Aturan "setelah patokan" itu kunci: Patra ada di rute 6 inbound JUGA,
// tapi SEBELUM Mampang (Kuningan -> Patra -> Underpass -> Mampang),
// jadi 6 inbound di Mampang TIDAK boleh masuk filter "Arah Patra
// Kuningan". Begitu pula Mampang ada di rute 6 outbound, tapi sebelum
// Patra, jadi tidak masuk filter "Arah Mampang Prapatan" di Patra.
//
// Implementasi: nilai filter internal "VIA:<kode>", label tampil
// "Arah <nama>". Pencocokan memakai detail rute bus itu (dari peta
// semua rute patokan v1.2.10): klasifikasi arah bus, lalu cek apakah
// kode via muncul di daftar halte arah itu SETELAH patokan
// (kemunculan patokan berurutan digabung, seperti di geoDirection,
// supaya loop 4D/L13E tidak menghasilkan segmen Patra->Patra).
// Bila detail rute bus itu belum ada, bus TIDAK ditebak masuk —
// ia dihitung sebagai "belum bisa dipastikan" (App menampilkan
// jumlahnya, seperti pada filter geografis).
import type { BusRecord } from "./bus";
import { classifyBusDirection, type RouteDetail } from "./routeDirections";

export interface ViaShortcut {
  code: string;
  name: string;
}

// Pasangan pribadi Abdul — HANYA dua ini, bukan mekanisme umum
// "via halte apa pun" (itu akan menambah puluhan opsi per patokan).
export const VIA_SHORTCUTS: Record<string, ViaShortcut[]> = {
  H00123P: [{ code: "H00154P", name: "Patra Kuningan" }],
  H00154P: [{ code: "H00123P", name: "Mampang Prapatan" }],
};

export function viaShortcutsFor(refCode: string): ViaShortcut[] {
  return VIA_SHORTCUTS[refCode.toUpperCase()] || [];
}

export function isViaFilter(filterDir: string): boolean {
  return filterDir.startsWith("VIA:");
}

export function viaCodeOf(filterDir: string): string {
  return filterDir.slice(4).toUpperCase();
}

export function viaLabel(filterDir: string, refCode: string): string {
  const code = viaCodeOf(filterDir);
  const hit = viaShortcutsFor(refCode).find((v) => v.code === code);
  return hit ? `Arah ${hit.name}` : `Arah ${code}`;
}

/** Apakah arah terklasifikasi bus ini lewat `viaCode` SETELAH patokan? */
export function passesViaStop(
  bus: BusRecord,
  detail: RouteDetail | null,
  refCode: string,
  viaCode: string,
): boolean {
  if (!detail) return false;
  const c = classifyBusDirection(bus, detail);
  if (!c.direction) return false;
  const stops = c.direction.stops;
  const ref = refCode.toUpperCase();
  const via = viaCode.toUpperCase();
  // Kelompokkan kemunculan patokan berurutan, lalu cek setelah
  // kelompok TERAKHIR pun tidak cukup: bila patokan muncul 2x tidak
  // berurutan (loop 6V/5N), salah satu kemunculan bisa punya via
  // setelahnya — cek semua kelompok, yang penting via ada SETELAH
  // salah satu kemunculan patokan di arah ini.
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].code.toUpperCase() !== ref) continue;
    let last = i;
    while (last + 1 < stops.length && stops[last + 1].code.toUpperCase() === ref) last++;
    for (let j = last + 1; j < stops.length; j++) {
      if (stops[j].code.toUpperCase() === via) return true;
    }
    i = last;
  }
  return false;
}
