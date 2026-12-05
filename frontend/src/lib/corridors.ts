// Koridor BRT Transjakarta 1–13 (v1.9.0).
// Nama panjang dari GET /v2/route/{1..13} (tijeapi, 4 Des 2026) —
// dipakai pemilih slide Koridor; tanpa network saat memilih.
import type { SeedStop } from "../data/seeds";
import type { RouteDetail } from "./routeDirections";
import { decodePolyline, straightLineCoords, type LngLat } from "./polyline";

export interface Corridor {
  id: string;
  long: string;
}

export const CORRIDORS: Corridor[] = [
  { id: "1", long: "Blok M - Kota" },
  { id: "2", long: "Pulo Gadung - Monumen Nasional" },
  { id: "3", long: "Kalideres - Monumen Nasional via Veteran" },
  { id: "4", long: "Pulo Gadung - Galunggung" },
  { id: "5", long: "Kampung Melayu - Ancol" },
  { id: "6", long: "Ragunan - Galunggung" },
  { id: "7", long: "Kampung Rambutan - Kampung Melayu" },
  { id: "8", long: "Lebak Bulus - Pasar Baru" },
  { id: "9", long: "Pinang Ranti - Pluit" },
  { id: "10", long: "Tanjung Priok - PGC" },
  { id: "11", long: "Pulo Gebang - Kampung Melayu" },
  { id: "12", long: "Tanjung Priok - Pluit" },
  { id: "13", long: "Ciledug - Tegal Mampang" },
];

export function corridorLong(id: string): string {
  return CORRIDORS.find((c) => c.id === id)?.long || "";
}

// Label tampilan satu koridor: "6 — Ragunan - Galunggung".
export function corridorDisplay(c: Corridor): string {
  return `${c.id} — ${c.long}`;
}

// Cari koridor: nomor diawali query, atau nama panjang mengandung
// query (case-insensitive). Query kosong = semua 13, urut nomor.
export function searchCorridors(q: string): Corridor[] {
  const query = q.trim().toLowerCase();
  if (!query) return CORRIDORS;
  return CORRIDORS.filter((c) => c.id.startsWith(query) || c.long.toLowerCase().includes(query));
}

// Halte koridor dari detail rute (inbound + outbound + loop),
// dedupe per kode — kemunculan pertama menang (koordinat antar arah
// bisa beda ~1 m, seperti seed). routes = [id koridor] saja di sini;
// App memperkaya dari seed (403 halte) bila ada.
export function corridorStops(detail: RouteDetail): SeedStop[] {  const out: SeedStop[] = [];
  const seen = new Set<string>();
  for (const d of detail.directions) {
    for (const s of d.stops) {
      if (!s.code || seen.has(s.code)) continue;
      seen.add(s.code);
      out.push({ code: s.code, name: s.name, lat: s.lat, lon: s.lon, routes: [detail.id], type: s.type });
    }
  }
  return out;
}

// Titik tengah koridor (pusat bounding box halte) — dipakai patokan
// semu peta koridor (center awal + label "Koridor N").
export function corridorCenter(stops: SeedStop[]): { lat: number; lon: number } | null {
  const pts = stops.filter((s) => s.lat !== undefined && s.lon !== undefined);
  if (!pts.length) return null;
  const lats = pts.map((s) => s.lat as number);
  const lons = pts.map((s) => s.lon as number);
  return {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lon: (Math.min(...lons) + Math.max(...lons)) / 2,
  };
}

// Garis rute koridor per arah (v1.9.0 revisi 22:14 WIB — permintaan
// Abdul "tambah garis rutenya juga"): decode polyline tiap arah;
// bila polyline tidak ada / terlalu pendek, garis lurus antar halte
// arah itu (jujur: BUKAN bentuk jalan — sama seperti fallback
// BusDetailMap). Satu entri per arah yang punya >= 2 titik.
export function corridorRouteLines(detail: RouteDetail): LngLat[][] {
  const lines: LngLat[][] = [];
  for (const d of detail.directions) {
    const decoded = decodePolyline(d.polyline);
    const coords = decoded.length >= 2 ? decoded : straightLineCoords(d.stops);
    if (coords.length >= 2) lines.push(coords);
  }
  return lines;
}

// Fitur garis rute untuk layer "route-lines" (LiveMap, issue #2):
// satu LineString per garis, masing-masing membawa properties.color
// (dipakai paint "line-color": ["get", "color"]). colors[i] kosong ->
// fallbackColor (dipakai koridor: satu warna untuk semua garis).
// Garis < 2 titik dilewati.
export interface RouteLineFeature {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: LngLat[] };
  properties: { color: string };
}

export function routeLineFeatures(
  lines: LngLat[][],
  colors: (string | undefined)[],
  fallbackColor: string,
): RouteLineFeature[] {
  const features: RouteLineFeature[] = [];
  for (let i = 0; i < lines.length; i++) {
    const coords = lines[i];
    if (coords.length < 2) continue;
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
      properties: { color: colors[i] ?? fallbackColor },
    });
  }
  return features;
}

// Peta Halte opsi B (issue #3, keputusan Abdul 5 Des 2026): halte
// patokan + SEMUA halte di sepanjang rute-rute patokan + garisnya.
// Halte: union corridorStops(detail) tiap rute patokan (dedupe per
// kode, kemunculan pertama menang — urutan rute seed, halte urutan
// rute), diperkaya routes/type dari seed (pola corridorStopsList di
// App). Patokan sendiri selalu pertama (sudah termasuk di union bila
// ada di salah satu rutenya, tapi dipastikan di sini). Rute yang
// detailnya belum ada/gagal -> dilewati (tanpa data karangan).
// Gelombang 3 (issue #15): bila filterRoute diisi (bukan "ALL"),
// hanya rute itu yang dihitung — garis + halte ikut chip filter rute.
// filterRoute yang bukan rute patokan -> diperlakukan sebagai "ALL"
// (jangan tampilkan peta kosong karena state basi).
export function halteMapStops(
  refStop: SeedStop,
  details: Record<string, RouteDetail>,
  stopList: SeedStop[],
  filterRoute?: string,
): SeedStop[] {
  const seedByCode = new Map(stopList.map((s) => [s.code, s]));
  const out: SeedStop[] = [];
  const seen = new Set<string>();
  const push = (s: SeedStop) => {
    if (seen.has(s.code)) return;
    seen.add(s.code);
    const seed = seedByCode.get(s.code);
    out.push(seed && seed.routes ? { ...s, routes: seed.routes, type: seed.type ?? s.type } : s);
  };
  push(refStop);
  for (const r of halteMapRoutes(refStop, filterRoute)) {
    const d = details[r];
    if (!d) continue;
    for (const s of corridorStops(d)) push(s);
  }
  return out;
}

// Rute-rute patokan yang dihitung peta Halte: semua bila filter
// "ALL"/kosong/tidak dikenal, satu rute bila filter memilihnya.
function halteMapRoutes(refStop: SeedStop, filterRoute?: string): string[] {
  const routes = refStop.routes || [];
  if (filterRoute && filterRoute !== "ALL" && routes.includes(filterRoute)) {
    return [filterRoute];
  }
  return routes;
}

// Garis peta Halte opsi B: satu garis per arah tiap rute patokan yang
// detailnya ada + satu warna per garis (warna rute itu). Rute yang
// detailnya gagal/tidak ada -> tidak ada garisnya (jujur).
// Gelombang 3 (issue #15): filterRoute membatasi ke satu rute.
export function halteMapLines(
  refStop: SeedStop,
  details: Record<string, RouteDetail>,
  filterRoute?: string,
): { lines: LngLat[][]; colors: string[] } {
  const lines: LngLat[][] = [];
  const colors: string[] = [];
  for (const r of halteMapRoutes(refStop, filterRoute)) {
    const d = details[r];
    if (!d) continue;
    const color = `#${d.color || "1BAC47"}`;
    for (const line of corridorRouteLines(d)) {
      lines.push(line);
      colors.push(color);
    }
  }
  return { lines, colors };
}
