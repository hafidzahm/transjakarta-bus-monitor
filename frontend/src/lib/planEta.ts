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
// - Urutan: ETA menaik, ambil 3 teratas. `BusStore.visible()` /
//   `etaRef()` tidak dipakai — keduanya patokan-sentris.
import type { BusRecord } from "./bus";
import { pick, serverEtaForRef } from "./bus";
import type { PlanLeg, TravelPlan } from "./plans";
import type { RouteDetail } from "./routeDirections";
import { classifyBusDirection } from "./routeDirections";

/** Kode halte dari array `stops` mentah bus (sisa halte trip):
    `parent_stop_id` / `parentStopId` tiap entri; entri tanpa kode
    dilewati (bukan bukti). Sama seperti parsing `buildUpcomingStops`
    (busDetail.ts). */
function stopCodesOfBus(bus: BusRecord): string[] {
  const arr = Array.isArray(bus.stops) ? (bus.stops as unknown[]) : null;
  if (!arr) return [];
  const out: string[] = [];
  for (const e of arr) {
    const codeRaw = pick(e, ["parent_stop_id", "parentStopId"]);
    if (codeRaw === undefined || codeRaw === null || !String(codeRaw)) continue;
    out.push(String(codeRaw));
  }
  return out;
}

function codesEqual(a: string, b: string): boolean {
  return a.toUpperCase() === b.toUpperCase();
}

/** v1.10.3 (issue #31) — apakah bus ini melanjutkan ke halte tujuan
    leg (bukan "penurunan doang")? Valid bila tujuan ada di data bus:
    - `etaByParent` memuat ETA server ke tujuan, ATAU
    - tujuan ada di `stops` (sisa halte trip bus).
    Bila KEDUA data kosong/tidak ada (tidak ada bukti), bus TETAP
    valid (fail-open — jangan kecualikan hanya karena data tidak
    lengkap, prinsip akurasi). Hanya dikecualikan bila ada bukti
    positif bus tidak menuju tujuan: `stops` terisi dengan kode-kode
    yang bisa dibaca tapi tujuan tidak ada di dalamnya, dan
    `etaByParent` tidak memuat tujuan. */
export function busContinuesToDestination(bus: BusRecord, destCode: string): boolean {
  if (!destCode) return true;
  if (serverEtaForRef(bus, { code: destCode, name: "" }) !== null) return true;
  const codes = stopCodesOfBus(bus);
  if (codes.length === 0) return true;
  return codes.some((c) => codesEqual(c, destCode));
}

export interface LegBus {
  bus: BusRecord;
  etaMin: number;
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
    const eta = serverEtaForRef(b, ref);
    if (eta === null || eta < 0) continue;
    if (destCode && !busContinuesToDestination(b, destCode)) continue;
    out.push({ bus: b, etaMin: eta });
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
