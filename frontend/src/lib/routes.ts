// Daftar rute untuk pencarian mode rute (v1.3.0).
// Sumber utama: GET /v2/route (237 rute, diuji 27 Okt 2026) — kode,
// nama panjang, warna, deskripsi. Fallback: ROUTE_INFO seed (61 rute)
// bila API gagal/kosong, supaya pencarian tetap jalan untuk rute umum.
import type { RouteInfo } from "../data/seeds";

export interface RouteSearchItem {
  id: string; // kode rute, mis. "7B"
  long: string; // nama panjang, mis. "Kampung Rambutan - Blok M"
  color: string;
  text: string;
  desc?: string;
}

export function routesFromApi(data: unknown): RouteSearchItem[] {
  if (!data || typeof data !== "object") return [];
  const rec = data as Record<string, unknown>;
  const inner = rec.data as Record<string, unknown> | undefined;
  const list = inner && Array.isArray(inner.routes) ? inner.routes : Array.isArray(rec.routes) ? rec.routes : [];
  const out: RouteSearchItem[] = [];
  for (const r of list as Record<string, unknown>[]) {
    const id = String(r.route_short_name ?? r.route_id ?? "");
    if (!id) continue;
    out.push({
      id,
      long: String(r.route_long_name ?? ""),
      color: String(r.route_color ?? ""),
      text: String(r.route_text_color ?? "FFFFFF"),
      desc: r.route_desc !== undefined ? String(r.route_desc) : undefined,
    });
  }
  return out;
}

export function routesFromSeed(routeInfo: Record<string, RouteInfo>): RouteSearchItem[] {
  return Object.entries(routeInfo).map(([id, info]) => ({
    id,
    long: info.long,
    color: info.color,
    text: info.text,
  }));
}

export function routeDisplay(r: RouteSearchItem): string {
  return r.long ? `${r.id} — ${r.long}` : r.id;
}

/** Pencarian lokal: kode eksak dulu, lalu awalan kode, lalu kode
 *  mengandung, lalu nama panjang mengandung. Hasil maks 200. */
export function searchRoutes(query: string, routes: RouteSearchItem[]): RouteSearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { r: RouteSearchItem; s: number }[] = [];
  for (const r of routes) {
    const code = r.id.toLowerCase();
    const long = r.long.toLowerCase();
    let s = -1;
    if (code === q) s = 0;
    else if (code.startsWith(q)) s = 1;
    else if (code.includes(q)) s = 2;
    else if (long.includes(q)) s = 3;
    if (s >= 0) scored.push({ r, s });
  }
  scored.sort((a, b) => a.s - b.s || a.r.id.localeCompare(b.r.id));
  return scored.slice(0, 200).map((x) => x.r);
}
