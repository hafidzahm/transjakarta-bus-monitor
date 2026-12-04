// Mode rute (v1.3.0) — logika murni, tanpa React/DOM.
// Mode halte memakai patokan sebagai acuan ETA/jarak/arah. Mode rute
// TIDAK punya patokan, jadi semua acuan patokan dimatikan dan diganti:
//   - ETA = ETA ke halte BERIKUT bus itu sendiri (bukan ke patokan).
//   - Urutan = kelompok per arah, lalu posisi sepanjang rute.
//   - Jarak ke patokan, "sudah lewat/menjauh dari patokan", filter
//     patokan (Rute patokan / Arah jalan / Via) TIDAK ADA di mode rute.
import { classifyBusDirection, type RouteDetail } from "./routeDirections";
import { fmtClock, serverEtaForRef, type BusRecord } from "./bus";

export type NextEta =
  | { display: "none" }
  | { display: "now"; colorCls: "live" | "stale" | "more30" }
  | { display: "minutes"; etaInt: number; clock: string; src: string; colorCls: "live" | "stale" | "more30"; bare: boolean }
  | { display: "clockOnly"; clock: string; src: string; colorCls: "live" | "stale" | "more30" };

/** ETA server/live ke halte berikut, dengan aturan jujur yang sama
 *  dengan mode halte: server (map eta_by_parent_stop_id untuk kode
 *  halte berikut) mengalahkan estimated_time_next_stops; est = 0
 *  TIDAK dipakai (terbukti salah: 9D, server 3 menit padahal est 0).
 *  Bila keduanya tidak ada -> "none" (tampil "-"), bukan perkiraan
 *  kecepatan/jarak/jadwal — tidak ada tujuan pengguna yang dituju. */
export function nextStopEta(b: BusRecord, now: number): NextEta {
  const next = b.nextStop;
  if (!next || !next.code) return { display: "none" };
  const sev = serverEtaForRef(b, { code: next.code, name: next.name || next.raw });
  let min: number | null = sev;
  let src = "ETA server (dari pesan live)";
  if (min === null && b.estNum !== null && b.estNum !== undefined && b.estNum > 0) {
    min = b.estNum;
    src = "ETA live dari pesan";
  }
  if (min === null || min === undefined) return { display: "none" };
  const etaInt = Math.floor(min);
  const ageSec = b.tsMs ? (now - b.tsMs) / 1000 : 9999;
  const colorCls = etaInt >= 30 ? "more30" : ageSec > 15 ? "stale" : "live";
  const clock = fmtClock(now + etaInt * 60000);
  if (etaInt <= 0) return { display: "now", colorCls };
  if (etaInt >= 30) return { display: "clockOnly", clock, src, colorCls };
  return { display: "minutes", etaInt, clock, src, colorCls, bare: !b.stops };
}

function directionOrder(detail: RouteDetail | null, b: BusRecord): number {
  if (!detail) return 3;
  const c = classifyBusDirection(b, detail);
  if (!c.direction) return 3;
  if (c.direction.kind === "inbound") return 0;
  if (c.direction.kind === "outbound") return 1;
  return 2; // loop
}

/** Indeks posisi bus di sepanjang arahnya: indeks halte sebelum di
 *  daftar halte arah itu; bila tidak cocok, indeks halte berikut - 1;
 *  bila tidak ada yang cocok -> 9999 (paling bawah kelompok arahnya). */
export function routePositionIndex(detail: RouteDetail | null, b: BusRecord): number {
  if (!detail) return 9999;
  const c = classifyBusDirection(b, detail);
  if (!c.direction) return 9999;
  const stops = c.direction.stops;
  const prevCode = b.prevStop?.code?.toUpperCase() || "";
  const nextCode = b.nextStop?.code?.toUpperCase() || "";
  for (let i = 0; i < stops.length; i++) {
    if (prevCode && stops[i].code.toUpperCase() === prevCode) return i;
  }
  for (let i = 0; i < stops.length; i++) {
    if (nextCode && stops[i].code.toUpperCase() === nextCode) return i - 1;
  }
  return 9999;
}

/** Urutan daftar mode rute: arah (inbound, outbound, loop, tak
 *  terklasifikasi), lalu posisi sepanjang rute, lalu pesan terbaru. */
export function sortRouteRows(rows: BusRecord[], detail: RouteDetail | null): BusRecord[] {
  return [...rows].sort(
    (a, b) =>
      directionOrder(detail, a) - directionOrder(detail, b) ||
      routePositionIndex(detail, a) - routePositionIndex(detail, b) ||
      (b.tsMs || 0) - (a.tsMs || 0),
  );
}
