// Detail Bus (v1.4.0) — logika murni halaman detail satu bus,
// tanpa React/DOM, supaya bisa diuji murni dengan Vitest.
// Mengikuti riset workspace/tj-analysis/bus_detail_research_2026-11-02.md §3:
// daftar "Kedatangan Bus" = halte SISA perjalanan bus, mulai dari halte
// berikutnya, dengan ETA server per halte dari pesan live bus itu sendiri.
// Tidak ada data karangan: yang tidak ada di pesan/kamus -> nama jatuh ke
// kode, ETA jatuh ke null (tampil "-"), daftar jatuh ke kosong (UI
// menampilkan catatan jujur).
import { pick, serverEtaForRef, type BusRecord } from "./bus";
import type { RouteDirection } from "./routeDirections";

export interface UpcomingStop {
  code: string;
  name: string;
  etaMin: number | null;
  isRef: boolean;
}

export interface UpcomingCtx {
  // Kamus kode -> nama halte yang sudah ada di aplikasi (stopList App:
  // seed + halte tambahan dari API). Bukan sumber nama baru.
  stopName: (code: string) => string | undefined;
  // Arah-arah rute bus ini dari detail rute yang sudah dimuat App
  // (routeDetailsById / routeDetail / selectedRouteDetail) — hanya
  // untuk JALUR CADANGAN bila array stops pesan tidak bisa dipakai.
  directions?: RouteDirection[];
  // Kode patokan saat ini, untuk penanda "Patokan".
  refCode?: string;
}

function sameCode(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  return a.toUpperCase() === b.toUpperCase();
}

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = parseFloat(String(v));
  return isNaN(n) ? null : n;
}

// Format nilai `type` mentah dari pesan menjadi kata-kata huruf besar
// ala TJ ("ANGKUTAN UMUM INTEGRASI"): trim, pemisah _ dan - menjadi
// spasi, spasi ganda dirapikan, huruf besar. Kosong -> "" (UI
// menyembunyikan kotaknya — nilai tidak pernah ditebak).
export function formatBusType(raw: string | undefined | null): string {
  if (!raw) return "";
  return raw.trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
}

/** Susun daftar halte sisa perjalanan bus.
 *  Jalur utama: array `stops` mentah pesan live — mulai dari entri yang
 *  parent_stop_id-nya == kode halte berikutnya bus, sampai akhir array
 *  (entri sebelumnya = sudah lewat, dibuang). ETA baris = eta entri,
 *  atau etaByParent[parent_stop_id] bila entri tidak membawanya.
 *  Jalur cadangan (stops kosong / halte berikut tidak ada di array):
 *  urutan halte trip dari directions (dipilih menurut tripId live bus;
 *  bila tidak ada tripId yang cocok, arah tunggal yang memuat halte
 *  berikutnya), dipotong mulai posisi halte berikutnya, ETA dari
 *  etaByParent. Keduanya gagal -> []. */
export function buildUpcomingStops(bus: BusRecord, ctx: UpcomingCtx): UpcomingStop[] {
  const nextCode = bus.nextStop?.code || "";
  const isRef = (code: string) => sameCode(code, ctx.refCode);
  const nameFor = (code: string): string => {
    const fromDict = ctx.stopName(code);
    if (fromDict) return fromDict;
    if (sameCode(code, nextCode) && bus.nextStop && (bus.nextStop.name || bus.nextStop.raw))
      return bus.nextStop.name || bus.nextStop.raw;
    for (const d of ctx.directions || []) {
      const hit = d.stops.find((s) => sameCode(s.code, code));
      if (hit && hit.name) return hit.name;
    }
    return code;
  };

  // --- Jalur utama: array stops mentah ---
  const arr = Array.isArray(bus.stops) ? (bus.stops as unknown[]) : null;
  if (arr && arr.length && nextCode) {
    const entries: { code: string; eta: number | null }[] = [];
    for (const e of arr) {
      const codeRaw = pick(e, ["parent_stop_id", "parentStopId"]);
      if (codeRaw === undefined || codeRaw === null || !String(codeRaw)) continue;
      entries.push({ code: String(codeRaw), eta: numOrNull(pick(e, ["eta"])) });
    }
    const idx = entries.findIndex((e) => sameCode(e.code, nextCode));
    if (idx >= 0) {
      return entries.slice(idx).map((e) => ({
        code: e.code,
        name: nameFor(e.code),
        etaMin: e.eta !== null ? e.eta : serverEtaForRef(bus, { code: e.code, name: e.code }),
        isRef: isRef(e.code),
      }));
    }
  }

  // --- Jalur cadangan: urutan halte trip + peta ETA ---
  const dirs = ctx.directions || [];
  let dir: RouteDirection | undefined;
  if (bus.tripId) dir = dirs.find((d) => d.tripId && d.tripId === bus.tripId);
  if (!dir && nextCode) {
    const containing = dirs.filter((d) => d.stops.some((s) => sameCode(s.code, nextCode)));
    if (containing.length === 1) dir = containing[0];
  }
  if (dir && nextCode) {
    const idx = dir.stops.findIndex((s) => sameCode(s.code, nextCode));
    if (idx >= 0) {
      return dir.stops.slice(idx).map((s) => ({
        code: s.code,
        name: s.name || nameFor(s.code),
        etaMin: serverEtaForRef(bus, { code: s.code, name: s.name || s.code }),
        isRef: isRef(s.code),
      }));
    }
  }
  return [];
}
