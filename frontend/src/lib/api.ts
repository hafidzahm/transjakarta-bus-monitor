// Klien HTTP: dua mode.
// - Web (default): ke backend NestJS (/api/...). FE TIDAK PERNAH memegang
//   token TJ; semua otorisasi (guest login, retry 401) terjadi di server.
// - APK (build dengan VITE_DIRECT_MODE=1): tidak ada backend di HP, jadi
//   FE memanggil tijeapi langsung lewat tjDirect.ts (token guest hanya
//   di memori app, sama seperti halaman HTML lama). CORS tijeapi = *,
//   terverifikasi 27 Okt 2026, jadi fetch dari WebView diizinkan.
import { SEED_STOPS, ROUTE_INFO, type SeedStop } from "../data/seeds";
import { tjDirect } from "./tjDirect";

export const DIRECT_MODE = (import.meta.env.VITE_DIRECT_MODE as string | undefined) === "1";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "/api";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`API ${path} gagal (http ${r.status})`);
  return data as T;
}

export interface TopicsResponse {
  topics: string[];
  source: "dynamic" | "route-fallback" | "hardcode";
}

export interface ConfigResponse {
  broker: string;
  source: "config" | "fallback";
}

export interface SeedsResponse {
  stops: SeedStop[];
  routes: Record<string, { long: string; color: string; text: string }>;
}

const backendApi = {
  health: () => req<{ ok: boolean }>("/health"),
  config: () => req<ConfigResponse>("/config"),
  seeds: () => req<SeedsResponse>("/seeds"),
  topics: (body: { latitude: number; longitude: number; routes?: string[]; areaLevel?: number; radius?: number }) =>
    req<TopicsResponse>("/topics", { method: "POST", body: JSON.stringify(body) }),
  stop: (code: string) => req<Record<string, unknown>>("/stops/" + encodeURIComponent(code)),
  nearby: (latitude: number, longitude: number, radius = 10) =>
    req<Record<string, unknown>>(`/stops?latitude=${latitude}&longitude=${longitude}&radius=${radius}`),
  searchStops: (searchBy: string, latitude: number, longitude: number, limit = 3) =>
    req<Record<string, unknown>>(
      `/stops?search_by=${encodeURIComponent(searchBy)}&limit=${limit}&latitude=${latitude}&longitude=${longitude}`,
    ),
  route: (id: string) => req<Record<string, unknown>>("/routes/" + encodeURIComponent(id)),
  routes: () => req<Record<string, unknown>>("/routes"),
};

const directApi = {
  health: async () => ({ ok: true }),
  config: () => tjDirect.config(),
  seeds: async (): Promise<SeedsResponse> => ({ stops: SEED_STOPS, routes: ROUTE_INFO }),
  topics: (body: { latitude: number; longitude: number; routes?: string[]; areaLevel?: number; radius?: number }) =>
    tjDirect.topics(body) as Promise<TopicsResponse>,
  stop: (code: string) => tjDirect.stop(code) as Promise<Record<string, unknown>>,
  nearby: (latitude: number, longitude: number, radius = 10) =>
    tjDirect.nearby(latitude, longitude, radius) as Promise<Record<string, unknown>>,
  searchStops: (searchBy: string, latitude: number, longitude: number, limit = 3) =>
    tjDirect.searchStops(searchBy, latitude, longitude, limit) as Promise<Record<string, unknown>>,
  route: (id: string) => tjDirect.route(id) as Promise<Record<string, unknown>>,
  routes: () => tjDirect.routes() as Promise<Record<string, unknown>>,
};

export const api = DIRECT_MODE ? directApi : backendApi;

// Ambil array halte dari bentuk respons v2 apa pun (data langsung / data.data / list).
export function stopsFromResponse(data: Record<string, unknown> | unknown): unknown[] {
  if (!data || typeof data !== "object") return [];
  const rec = data as Record<string, unknown>;
  if (Array.isArray(rec.data)) return rec.data;
  const inner = rec.data as Record<string, unknown> | undefined;
  if (inner && Array.isArray(inner.data)) return inner.data;
  if (Array.isArray(rec.stops)) return rec.stops;
  if (Array.isArray(rec.list)) return rec.list;
  return [];
}
