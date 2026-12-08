// Seleksi 3 bus berikutnya per leg rencana (v1.10.1, issue #27).
// Fungsi murni — tanpa React/DOM.
//
// Aturan (jangan dilanggar):
// - ETA HANYA dari `eta_by_parent_stop_id` via `serverEtaForRef` (kunci
//   kode halte publik); `estimated_time_next_stops=0` tidak pernah
//   dipakai sebagai ETA; bus tanpa ETA server ke halte leg, atau
//   ETA-nya negatif (sudah lewat), dibuang.
// - Filter arah: bila rute leg menyimpan headsign DAN detail rute
//   tersedia, bus yang klasifikasinya berlawanan dibuang. Bila detail
//   belum termuat, ATAU klasifikasi tidak dapat memutuskan (direction
//   null), bus TIDAK dibuang (fail-open — lebih baik menampilkan bus
//   yang mungkin salah arah daripada menyembunyikan bus yang benar).
//   Detail dimuat di latar belakang saat rencana aktif dipilih (App).
// - Filter tujuan (v1.10.4, issue #33, Opsi B; DIPERBAIKI v1.10.5,
//   issue #35): bila rute leg menyimpan `destination` (dipilih
//   pengguna di form edit), bus valid bila `tripHead` live-nya cocok
//   dengan tujuan itu (substring dua arah, case-insensitive;
//   fail-open bila tripHead kosong) ATAU peran bus di halte naik dari
//   `stops` adalah PENAIKAN. `tripHead` hanya tujuan trip bus SAAT
//   INI — pada rute loop, trip menuju Kuningan berakhir di Kuningan
//   lalu bus yang sama lanjut sebagai trip berikut (bukti live
//   DMR-250236: tripHead "KUNINGAN" tapi `stops`-nya memuat Kuningan
//   dua kali + lanjutan ke Mega Kuningan; v1.10.4 membuang bus ini
//   karena tripHead-nya "Kuningan" ≠ "Karet"). `stops` yang
//   menentukan bila keduanya bertentangan.
// - Urutan: ETA menaik, ambil 3 teratas. `BusStore.visible()` /
//   `etaRef()` tidak dipakai — keduanya patokan-sentris.
import type { BusRecord } from "./bus";
import { pick, serverEtaForRef } from "./bus";
import type { PlanLeg, TravelPlan } from "./plans";
import type { RouteDetail } from "./routeDirections";
import { classifyBusDirection } from "./routeDirections";

function etaNum(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = parseFloat(String(v));
  return isNaN(n) ? null : n;
}

/** Entri (kode, eta) dari array `stops` mentah bus (sisa halte trip):
    `parent_stop_id` / `parentStopId` + `eta` tiap entri; entri tanpa
    kode dilewati (bukan bukti). Sama seperti parsing
    `buildUpcomingStops` (busDetail.ts). */
function stopEntriesOfBus(bus: BusRecord): { code: string; eta: number | null }[] {
  const arr = Array.isArray(bus.stops) ? (bus.stops as unknown[]) : null;
  if (!arr) return [];
  const out: { code: string; eta: number | null }[] = [];
  for (const e of arr) {
    const codeRaw = pick(e, ["parent_stop_id", "parentStopId"]);
    if (codeRaw === undefined || codeRaw === null || !String(codeRaw)) continue;
    out.push({ code: String(codeRaw), eta: etaNum(pick(e, ["eta"])) });
  }
  return out;
}

/** Kode halte dari array `stops` mentah bus (turunan
    `stopEntriesOfBus`, tanpa eta). */
function stopCodesOfBus(bus: BusRecord): string[] {
  return stopEntriesOfBus(bus).map((e) => e.code);
}

function codesEqual(a: string, b: string): boolean {
  return a.toUpperCase() === b.toUpperCase();
}

/** v1.10.3 (issue #31), DIPERBAIKI v1.10.4 (issue #33) — apakah bus
    ini melanjutkan ke halte tujuan leg (bukan "penurunan doang")?
    Sinyal yang dipakai HANYA `stops` (sisa halte trip bus): tujuan
    ada di `stops` -> valid; `stops` terisi dengan kode-kode yang bisa
    dibaca tapi tujuan tidak ada -> tidak valid; `stops` kosong/tidak
    terbaca -> valid (fail-open — jangan kecualikan hanya karena data
    tidak lengkap, prinsip akurasi).
    v1.10.4: short-circuit `etaByParent` DIHAPUS — terbukti tidak
    valid untuk rute loop: `eta_by_parent_stop_id` server bersifat
    berbasis rute/loop, bukan berbasis trip (bus 6K penurunan saja di
    Kuningan pun punya ETA server ke Mega Kuningan, 11 min — lihat
    issue #33), sehingga cek itu selalu mengembalikan `true` dan
    bus penurunan lolos. `destEtaOfBus` (tampilan "est. ke") TIDAK
    berubah — ETA ke tujuan tetap ditampilkan apa adanya. */
export function busContinuesToDestination(bus: BusRecord, destCode: string): boolean {
  if (!destCode) return true;
  const codes = stopCodesOfBus(bus);
  if (codes.length === 0) return true;
  return codes.some((c) => codesEqual(c, destCode));
}

/** v1.10.4 (issue #33, Opsi B) — apakah `tripHead` live bus cocok
    dengan tujuan yang dipilih pengguna untuk rute leg itu?
    Pencocokan substring dua arah, case-insensitive (seperti
    klasifikasi headsign di `classifyBusDirection`): "Kuningan dan
    Karet" cocok dengan "Karet" maupun "Kuningan"; "Kuningan" HANYA
    cocok dengan "Kuningan" (bukan "Karet") — itulah yang membedakan
    bus penurunan saja ("Kuningan") dari bus penaikan ("Karet") di
    6K Kuningan. Fail-open: `tripHead` kosong/tidak ada -> valid
    (jangan kecualikan karena data tidak lengkap). `destination`
    kosong -> valid (cek dilewati pemanggil bila rute tak punya
    tujuan). */
export function tripHeadMatchesDestination(bus: BusRecord, destination: string): boolean {
  if (!destination) return true;
  const head = (bus.tripHead || "").trim().toLowerCase();
  if (!head) return true;
  const dest = destination.trim().toLowerCase();
  return head.includes(dest) || dest.includes(head);
}

/** Peran bus di satu halte ("pickup" = bisa dinaiki di sana,
    "dropoff" = hanya menurunkan, trip berakhir di sana). Dipakai
    filter tujuan + pill peran di UI Rencana/Detail Bus. */
export type BusRole = "pickup" | "dropoff";

/** v1.10.5 (issue #35, usulan Abdul) — peran bus di halte naik,
    ditentukan dari array `stops` (bukan dari `tripHead` semata):
    - PENAIKAN: halte naik muncul DUA kali (bus tiba mengakhiri trip,
      lalu berangkat lagi sebagai trip berikut — putar di halte;
      bukti live DMR-250236: Kuningan 5 min lalu 11 min), ATAU kode
      tujuan leg ada sesudah kemunculan pertama halte naik (bus
      melewati halte naik menuju tujuan), ATAU ada halte lanjutan
      sesudahnya (bus melewati halte naik — bisa dinaiki di sana;
      sampai tujuan atau tidak diputuskan gerbang
      `busContinuesToDestination` yang terpisah).
    - PENURUNAN: `stops` berakhir di/pada halte naik (tidak ada
      lanjutan) — trip bus berakhir di sana.
    - undefined (tidak diketahui): `stops` kosong/tidak terbaca, atau
      halte naik tidak ada di `stops` — fail-open, bus tetap tampil
      tanpa label peran yang menyesatkan. */
export function busRoleAtStop(
  bus: BusRecord,
  stopCode: string,
  destCode?: string,
): BusRole | undefined {
  const codes = stopCodesOfBus(bus);
  if (codes.length === 0) return undefined;
  const first = codes.findIndex((c) => codesEqual(c, stopCode));
  if (first < 0) return undefined;
  const after = codes.slice(first + 1);
  // Duplikat: halte naik muncul lagi sesudah kemunculan pertama.
  if (after.some((c) => codesEqual(c, stopCode))) return "pickup";
  // Tujuan leg ada sesudah halte naik.
  if (destCode && after.some((c) => codesEqual(c, destCode))) return "pickup";
  // `stops` berakhir di/pada halte naik.
  if (first === codes.length - 1) return "dropoff";
  // Melewati halte naik ke halte lain.
  return "pickup";
}

/** v1.10.5 (issue #35) — ETA naik (boarding ETA) bus di halte naik:
    ETA kemunculan KEDUA halte naik di `stops` (keberangkatan — mis.
    6K DMR-250236 di Kuningan: tiba 5 min, berangkat 11 min; penumpang
    naik saat bus berangkat). Null bila kemunculan kedua tidak ada /
    tidak membawa eta / eta-nya negatif (pemanggil jatuh ke ETA server
    ke halte naik, yaitu kedatangan). */
export function boardingEtaAtStop(bus: BusRecord, stopCode: string): number | null {
  const entries = stopEntriesOfBus(bus);
  let seen = 0;
  for (const e of entries) {
    if (!codesEqual(e.code, stopCode)) continue;
    seen += 1;
    if (seen === 2) {
      if (e.eta !== null && e.eta >= 0) return e.eta;
      return null;
    }
  }
  return null;
}

export interface LegBus {
  bus: BusRecord;
  /** ETA naik (boarding ETA): untuk bus PENAIKAN = ETA kemunculan
      kedua halte naik (keberangkatan); untuk yang lain = ETA server
      ke halte naik (kedatangan). Dipakai urutan + tampilan. */
  etaMin: number;
  /** v1.10.5 — peran bus di halte naik (dari `stops`); undefined
      bila tidak dapat ditentukan (fail-open, tanpa label peran). */
  role?: BusRole;
}

export function nextBusesForLeg(
  buses: BusRecord[],
  leg: PlanLeg,
  detailsByRoute: Readonly<Record<string, RouteDetail>>,
  // v1.10.3 — kode halte tujuan leg (legDestinationCode). Bila
  // diberikan, bus "penurunan doang" dikecualikan (trip berakhir di
  // halte naik, tidak lanjut ke tujuan). Bila tidak diberikan, filter
  // dilewati (perilaku lama) — pemanggil kartu ringkas + Detail
  // selalu memberikannya.
  destCode?: string,
): LegBus[] {
  const ref = { code: leg.stopCode, name: leg.stopName };
  const byRoute = new Map(leg.routes.map((r) => [r.code, r]));
  const out: LegBus[] = [];
  for (const b of buses) {
    const route = byRoute.get(b.route);
    if (!route) continue;
    if (route.direction) {
      const detail = detailsByRoute[b.route];
      if (detail) {
        const cls = classifyBusDirection(b, detail);
        if (
          cls.direction &&
          cls.direction.headsign.trim().toLowerCase() !== route.direction.trim().toLowerCase()
        ) {
          continue;
        }
      }
    }
    // v1.10.4 (issue #33, Opsi B) + v1.10.5 (issue #35) — filter
    // tujuan: bila rute leg menyimpan `destination` (dropdown "Tujuan"
    // di form edit), bus valid bila tripHead live-nya cocok dengan
    // tujuan itu ATAU peran bus di halte naik (dari `stops`) adalah
    // PENAIKAN. Fail-open bila tripHead kosong (di dalam helper) dan
    // bila `stops` tidak memberi bukti peran (role undefined — bukan
    // "pickup", jadi bus tetap dikecualikan bila tripHead tidak cocok).
    const role = busRoleAtStop(b, ref.code, destCode);
    if (
      route.destination &&
      !tripHeadMatchesDestination(b, route.destination) &&
      role !== "pickup"
    )
      continue;
    const eta = serverEtaForRef(b, ref);
    if (eta === null || eta < 0) continue;
    if (destCode && !busContinuesToDestination(b, destCode)) continue;
    // v1.10.5 — ETA naik: bus PENAIKAN ditampilkan dengan ETA
    // keberangkatan (kemunculan kedua halte naik), bukan kedatangan.
    const boarding = role === "pickup" ? boardingEtaAtStop(b, ref.code) : null;
    out.push({ bus: b, etaMin: boarding ?? eta, role });
  }
  out.sort((a, b2) => a.etaMin - b2.etaMin);
  return out.slice(0, 3);
}

/** Kode halte tujuan sebuah leg (v1.10.2, "est. ke" per leg):
    halte naik leg berikutnya (transfer) atau halte tujuan akhir
    (leg terakhir). */
export function legDestinationCode(plan: TravelPlan, legIndex: number): string {
  const next = plan.legs[legIndex + 1];
  return next ? next.stopCode : plan.destination.stopCode;
}

/** "Est. ke" sebuah bus (v1.10.2): ETA bus ke halte tujuan leg itu
    (halte transfer / halte tujuan akhir), dari `eta_by_parent_stop_id`.
    Null bila bus tidak punya ETA server ke halte itu atau ETA-nya
    negatif (sudah lewat) — pemanggil memakai fallback (ETA ke halte
    naik, lalu "-"). */
export function destEtaOfBus(bus: BusRecord, destCode: string): number | null {
  const eta = serverEtaForRef(bus, { code: destCode, name: "" });
  if (eta === null || eta < 0) return null;
  return eta;
}
