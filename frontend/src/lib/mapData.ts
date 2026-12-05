// Konversi data live -> GeoJSON untuk peta (MapLibre), + ringkasan detail
// singkat untuk kartu klik bus/halte. Modul MURNI (tanpa React/DOM/MapLibre)
// supaya bisa diuji Vitest. ETA memakai etaCell/etaRef yang sama dengan
// Daftar, jadi angka di peta persis sama dengan di daftar.
import type { SeedStop } from "../data/seeds";
import {
  contrastRatio,
  distToRef,
  etaCell,
  etaRef,
  fgForBg,
  hexToCss,
  type BusRecord,
  type EtaCell,
  type StopRef,
} from "./bus";

export interface BusFeatureProps {
  id: string;
  bodyNo: string;
  route: string;
  color: string;
  textColor: string;
  bearing: number;
  speedKmh?: number;
  tripHead: string;
}

export interface StopFeatureProps {
  code: string;
  name: string;
  routes: string;
}

export interface BusGeoJSON {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: BusFeatureProps;
  }>;
}

export interface StopGeoJSON {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: StopFeatureProps;
  }>;
}

function routeColorOf(b: BusRecord): { bg: string; fg: string } {
  const bg = b.routeColor ? "#" + String(b.routeColor).replace("#", "") : "#2f7de1";
  const tRaw = b.routeTextColor ? "#" + String(b.routeTextColor).replace("#", "") : "";
  const t = tRaw ? hexToCss(tRaw) : "";
  // Warna teks dari pesan live hanya dipakai bila kontrasnya lolos 4,5:1;
  // bila tidak, hitung ulang dari bg (C1).
  const fg = t && contrastRatio(t, bg) >= 4.5 ? t : fgForBg(bg);
  return { bg, fg };
}

export function busesToGeoJSON(buses: Iterable<BusRecord>): BusGeoJSON {
  const features: BusGeoJSON["features"] = [];
  for (const b of buses) {
    if (b.lat === undefined || b.lon === undefined) continue;
    const c = routeColorOf(b);
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [b.lon, b.lat] },
      properties: {
        id: b.id,
        bodyNo: b.bodyNo || b.id,
        route: b.route || "?",
        color: c.bg,
        textColor: c.fg,
        bearing: b.bearing ?? 0,
        speedKmh: b.speedKmh,
        tripHead: (b.tripHead || "").trim(),
      },
    });
  }
  return { type: "FeatureCollection", features };
}

export function stopsToGeoJSON(stops: SeedStop[]): StopGeoJSON {
  const features: StopGeoJSON["features"] = [];
  for (const s of stops) {
    if (s.lat === undefined || s.lon === undefined) continue;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      properties: {
        code: s.code,
        name: s.name,
        routes: (s.routes || []).join(", "),
      },
    });
  }
  return { type: "FeatureCollection", features };
}

export function countStopsWithoutCoords(stops: SeedStop[]): number {
  return stops.filter((s) => s.lat === undefined || s.lon === undefined).length;
}

// Halte seed terdekat dari satu titik (untuk penamaan patokan efektif
// mode peta: pusat peta yang tepat di atas halte menampilkan nama halte
// itu, bukan "Pusat peta"). Batas default 100 m — di luar itu kembalikan
// null (pemanggil memakai label generik).
export function nearestStopToPoint(
  lat: number,
  lon: number,
  stops: SeedStop[],
  maxKm = 0.1,
): SeedStop | null {
  let best: SeedStop | null = null;
  let bestD = Infinity;
  for (const s of stops) {
    if (s.lat === undefined || s.lon === undefined) continue;
    const d = distToRef(lat, lon, { code: s.code, name: s.name, lat: s.lat, lon: s.lon });
    if (d !== undefined && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return bestD <= maxKm ? best : null;
}
export function nearestBusesForStop(
  stop: SeedStop,
  buses: Iterable<BusRecord>,
  now: number,
  limit = 3,
): Array<{ bus: BusRecord; eta: EtaCell; distKm?: number }> {
  if (stop.lat === undefined || stop.lon === undefined) return [];
  const ref: StopRef = { code: stop.code, name: stop.name, lat: stop.lat, lon: stop.lon };
  const scored: Array<{ bus: BusRecord; eta: EtaCell; distKm?: number; sort: number }> = [];
  for (const b of buses) {
    if (b.lat === undefined || b.lon === undefined) continue;
    const e = etaRef(b, ref);
    const cell = etaCell(b, ref, now);
    // Urutan: ETA menit menaik; tanpa ETA (passed/away/none) di belakang,
    // diurutkan jarak sebagai penyeimbang.
    const sort = e.min !== null && e.min !== undefined ? e.min : 1e6 + (distToRef(b.lat, b.lon, ref) ?? 0);
    scored.push({ bus: b, eta: cell, distKm: distToRef(b.lat, b.lon, ref), sort });
  }
  scored.sort((a, b) => a.sort - b.sort);
  return scored.slice(0, limit).map(({ bus, eta, distKm }) => ({ bus, eta, distKm }));
}
