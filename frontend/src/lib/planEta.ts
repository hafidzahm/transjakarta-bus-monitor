// Seleksi 2 bus berikutnya per leg rencana (v1.10.0, issue #25).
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
// - Urutan: ETA menaik, ambil 2 teratas. `BusStore.visible()` /
//   `etaRef()` tidak dipakai — keduanya patokan-sentris.
import type { BusRecord } from "./bus";
import { serverEtaForRef } from "./bus";
import type { PlanLeg } from "./plans";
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
  return out.slice(0, 2);
}
