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
import { serverEtaForRef } from "./bus";
import type { PlanLeg, TravelPlan } from "./plans";
import type { RouteDetail } from "./routeDirections";
import { classifyBusDirection } from "./routeDirections";

export interface LegBus {
  bus: BusRecord;
  etaMin: number;
}

export function nextBusesForLeg(
  buses: BusRecord[],
  leg: PlanLeg,
  detailsByRoute: Readonly<Record<string, RouteDetail>>,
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
