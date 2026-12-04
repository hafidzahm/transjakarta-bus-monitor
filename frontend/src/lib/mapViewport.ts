// Logika viewport peta (semua bus + lokasi saya) — modul MURNI supaya
// bisa diuji Vitest. Dipakai LiveMap (via App) untuk memutuskan kapan
// topik peta di-fetch ulang dan bus mana yang digambar.
//
// Kalibrasi radius terukur 4 Des 2026 (POST /v1/bus change_loc,
// Mampang -6.242748, 106.825685): R=1 -> 9 topik, R=2 -> 25, R=3 -> 42,
// R=4 -> 64, R=5 -> 100, R=10 -> 361. Batas praktis: jangan subscribe
// >~64 topik peta sekaligus — karena itu zoom jauh memakai topik rute
// (61 rute seed) bukan grid.

import { distBetween, type BusRecord } from "./bus";

export type ZoomBand = "close" | "mid" | "far" | "route";

// Radius change_loc per zoom. 0 = jangan pakai grid, pakai topik rute.
export function zoomToRadius(zoom: number): number {
  if (zoom >= 15) return 1;
  if (zoom >= 13) return 2;
  if (zoom >= 11) return 3;
  return 0;
}

export function zoomBand(zoom: number): ZoomBand {
  if (zoom >= 15) return "close";
  if (zoom >= 13) return "mid";
  if (zoom >= 11) return "far";
  return "route";
}

// Perkiraan jangkauan fetch satu radius grid, dalam km. Pendekatan:
// 1 unit radius ~ 1 km (grid TJ ~1 km per sel; tidak dipublikasikan,
// jadi ini perkiraan kasar yang hanya dipakai ambang refetch, bukan
// klaim jarak). R=0 (topik rute) -> jangkauan tak terbatas.
export function radiusKm(radius: number): number {
  return radius <= 0 ? Infinity : radius;
}

export interface ViewportState {
  centerLat: number;
  centerLon: number;
  zoom: number;
  fetchedAtMs: number;
}

// Kapan fetch topik viewport diulang (debounce 500 ms terjadi di
// pemanggil, di event moveend/zoomend): band zoom berubah, ATAU pusat
// pindah >50% jangkauan fetch, ATAU sudah >60 detik sejak fetch terakhir.
export function shouldRefetchViewport(prev: ViewportState | null, next: ViewportState): boolean {
  if (!prev) return true;
  if (zoomBand(prev.zoom) !== zoomBand(next.zoom)) return true;
  const radius = zoomToRadius(next.zoom);
  const movedKm = distBetween(prev.centerLat, prev.centerLon, next.centerLat, next.centerLon);
  if (movedKm > radiusKm(radius) * 0.5) return true;
  if (next.fetchedAtMs - prev.fetchedAtMs > 60_000) return true;
  return false;
}

export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface MapViewportReport {
  centerLat: number;
  centerLon: number;
  zoom: number;
  bounds: MapBounds;
}

// Bus yang posisinya di dalam viewport (untuk digambar). Bus tanpa
// koordinat tidak pernah masuk.
export function busesInBounds(buses: Iterable<BusRecord>, bounds: MapBounds): BusRecord[] {
  const out: BusRecord[] = [];
  for (const b of buses) {
    if (b.lat === undefined || b.lon === undefined) continue;
    if (b.lat < bounds.south || b.lat > bounds.north) continue;
    if (b.lon < bounds.west || b.lon > bounds.east) continue;
    out.push(b);
  }
  return out;
}

// Cap render: ambil `cap` bus terdekat dari pusat peta (bukan acak,
// bukan yang terbaru) supaya yang digambar selalu yang relevan dengan
// yang terlihat. Mengembalikan yang ditampilkan + total di viewport.
export function nearestBusesToCenter(
  buses: BusRecord[],
  center: { lat: number; lon: number },
  cap: number,
): { shown: BusRecord[]; total: number } {
  const scored = buses
    .map((b) => ({ b, d: b.lat !== undefined && b.lon !== undefined ? distBetween(center.lat, center.lon, b.lat, b.lon) : Infinity }))
    .sort((a, b) => a.d - b.d);
  return { shown: scored.slice(0, cap).map((x) => x.b), total: buses.length };
}

// Poligon lingkaran (akurasi lokasi saya) sebagai GeoJSON — MapLibre
// circle layer memakai piksel, jadi akurasi dalam meter digambar
// sebagai poligon. 48 titik cukup untuk lingkaran kecil.
export function circlePolygon(lon: number, lat: number, radiusM: number, points = 48): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  const latRad = (lat * Math.PI) / 180;
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos(latRad));
  for (let i = 0; i < points; i++) {
    const a = (2 * Math.PI * i) / points;
    coords.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  coords.push(coords[0]);
  return coords;
}
