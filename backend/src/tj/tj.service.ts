import { Injectable, Logger } from "@nestjs/common";
import * as fs from "node:fs";
import * as path from "node:path";
import { BROKER_FALLBACK, DEVICE_ID, TJ_API } from "./tj.constants";
import { buildRouteTopics, buildTopics, type AreaLevel } from "./topics";

export interface TopicsResult {
  topics: string[];
  source: "dynamic" | "route-fallback" | "hardcode";
}

// Proxy API Transjakarta dengan TOKEN GUEST SAJA.
// Token disimpan hanya di memori proses ini, tidak pernah di-log (bahkan
// panjangnya pun tidak di-log), tidak pernah ditulis ke file, dan tidak
// pernah dikirim ke klien FE — FE hanya menerima data hasil proxy.
// Kredensial akun pribadi TIDAK PERNAH dipakai di sini.
@Injectable()
export class TjService {
  private readonly logger = new Logger(TjService.name);
  private guestToken: string | null = null;
  private guestTokenPromise: Promise<string> | null = null;

  private async postJson(url: string, body: unknown, token?: string): Promise<{ ok: boolean; status: number; data: any }> {
    const headers: Record<string, string> = { "Content-Type": "application/json", "X-Device-ID": DEVICE_ID };
    if (token) headers["Authorization"] = "Bearer " + token;
    const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  }

  private async getJson(url: string, token?: string): Promise<{ ok: boolean; status: number; data: any }> {
    const headers: Record<string, string> = { "X-Device-ID": DEVICE_ID };
    if (token) headers["Authorization"] = "Bearer " + token;
    const r = await fetch(url, { method: "GET", headers });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  }

  async getGuestToken(force = false): Promise<string> {
    if (!force && this.guestToken) return this.guestToken;
    if (!force && this.guestTokenPromise) return this.guestTokenPromise;
    const p = (async () => {
      const r = await this.postJson(TJ_API + "/v1/auth/login/guest", {});
      const token = r.data?.token || r.data?.data?.token;
      if (!r.ok || !token) throw new Error("login guest gagal (http " + r.status + ")");
      this.guestToken = token;
      return token;
    })();
    this.guestTokenPromise = p;
    try {
      return await p;
    } finally {
      this.guestTokenPromise = null;
    }
  }

  // 401 -> login ulang guest + retry SEKALI (v13.26 N.2, sisi server).
  // Retry memakai token guest BARU, tanpa refresh_token yang disimpan.
  async fetchWithAuthRetry(
    kind: "get" | "post",
    url: string,
    body?: unknown,
  ): Promise<{ ok: boolean; status: number; data: any }> {
    const token = await this.getGuestToken();
    const first =
      kind === "post" ? await this.postJson(url, body, token) : await this.getJson(url, token);
    if (first.status !== 401) return first;
    this.logger.warn("API 401 — login ulang guest + retry sekali: " + url);
    const fresh = await this.getGuestToken(true);
    return kind === "post" ? this.postJson(url, body, fresh) : this.getJson(url, fresh);
  }

  async getBrokerUrl(): Promise<{ broker: string; source: "config" | "fallback" }> {
    try {
      const r = await this.fetchWithAuthRetry("get", TJ_API + "/v1/settings/api/config/mqtt_url");
      const url = r.data?.properties?.url || r.data?.data?.properties?.url;
      if (r.ok && typeof url === "string" && url) return { broker: url, source: "config" };
    } catch (e) {
      this.logger.warn("fetch config broker gagal, pakai fallback: " + (e as Error).message);
    }
    return { broker: BROKER_FALLBACK, source: "fallback" };
  }

  // Topik dinamis persis aplikasi (F34094): change_trip radius 5 + rute_code
  // bila rute patokan diketahui; change_loc radius 5 bila belum (v13.26 I.1 —
  // change_trip tanpa rute_code terbukti 500). Gagal/kosong -> fallback topik
  // rute (I.3) atau grid hardcode. buses dari respons TIDAK dipakai: data live
  // hanya datang lewat subscribe MQTT.
  async getTopics(latitude: number, longitude: number, routes?: string[], areaLevel: AreaLevel = 2, radius = 5): Promise<TopicsResult> {
    const routesKnown = !!(routes && routes.length);
    const r = Math.min(10, Math.max(1, radius || 5));
    const payload = routesKnown
      ? { latitude, longitude, radius: r, event: "change_trip", id: "halte", rute_code: [...(routes as string[])] }
      : { latitude, longitude, radius: r, event: "change_loc" };
    try {
      const r = await this.fetchWithAuthRetry("post", TJ_API + "/v1/bus", payload);
      const topics = r.data?.topics || r.data?.data?.topics;
      if (r.ok && Array.isArray(topics) && topics.length) return { topics, source: "dynamic" };
    } catch (e) {
      this.logger.warn("POST /v1/bus gagal, fallback topik: " + (e as Error).message);
    }
    if (routesKnown) return { topics: buildRouteTopics(routes), source: "route-fallback" };
    return { topics: buildTopics(areaLevel), source: "hardcode" };
  }

  async getStop(code: string): Promise<any> {
    const r = await this.fetchWithAuthRetry("get", TJ_API + "/v1/bus-stop/" + encodeURIComponent(code));
    if (!r.ok) throw new Error("GET /v1/bus-stop gagal (http " + r.status + ")");
    return r.data;
  }

  async getNearby(latitude: number, longitude: number, radius = 10): Promise<any> {
    const url = `${TJ_API}/v2/bus-stop?latitude=${latitude}&longitude=${longitude}&radius=${radius}`;
    const r = await this.fetchWithAuthRetry("get", url);
    if (!r.ok) throw new Error("GET /v2/bus-stop nearby gagal (http " + r.status + ")");
    return r.data;
  }

  async searchStops(searchBy: string, latitude: number, longitude: number, limit = 3): Promise<any> {
    const url =
      `${TJ_API}/v2/bus-stop?search_by=${encodeURIComponent(searchBy)}&limit=${limit}` +
      `&latitude=${latitude}&longitude=${longitude}`;
    const r = await this.fetchWithAuthRetry("get", url);
    if (!r.ok) throw new Error("GET /v2/bus-stop search gagal (http " + r.status + ")");
    return r.data;
  }

  async getRoute(id: string): Promise<any> {
    const r = await this.fetchWithAuthRetry("get", TJ_API + "/v2/route/" + encodeURIComponent(id));
    if (!r.ok) throw new Error("GET /v2/route gagal (http " + r.status + ")");
    return r.data;
  }

  // v1.3.0 — daftar semua rute untuk pencarian mode rute (237 rute,
  // diuji 27 Okt 2026). FE mem-parse data.routes; gagal -> FE fallback
  // seed 61 rute.
  async getRoutes(): Promise<any> {
    const r = await this.fetchWithAuthRetry("get", TJ_API + "/v2/route");
    if (!r.ok) throw new Error("GET /v2/route (daftar) gagal (http " + r.status + ")");
    return r.data;
  }

  getSeeds(): any {
    // Jalur build: dist/tj/data/seeds.json (disalin saat build).
    // Jalur tes ts-jest: src/data/seeds.json (via ../data dari src/tj).
    const candidates = [
      path.join(__dirname, "data", "seeds.json"),
      path.join(__dirname, "..", "data", "seeds.json"),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf-8"));
    }
    throw new Error("seeds.json tidak ditemukan");
  }
}
