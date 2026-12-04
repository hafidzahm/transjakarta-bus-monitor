// Mode langsung ke API Transjakarta — dipakai APK Android (v1.2.0).
// Di web biasa, FE memanggil backend NestJS (/api/...) supaya token guest
// tidak pernah menyentuh browser. Di APK tidak ada backend Node yang bisa
// dijalankan di HP, jadi FE memanggil tijeapi langsung, persis seperti
// halaman HTML lama: token guest HANYA di memori (variabel modul ini,
// tidak pernah localStorage, tidak pernah di-log, tidak pernah ditulis
// file). Token guest bukan kredensial pribadi — sama seperti yang
// dipakai aplikasi TJ untuk pengguna belum login.
// CORS: tijeapi mengembalikan Access-Control-Allow-Origin: * (terverifikasi
// 27 Okt 2026), jadi fetch dari WebView Capacitor (https://localhost)
// diizinkan. Bila API gagal, pemanggil memakai fallback yang sudah ada
// (topik rute dari seed / grid hardcode), bukan simulasi.

export const TJ_API = "https://tijeapi.transjakarta.co.id";
export const BROKER_FALLBACK = "wss://mqtt.tj.co.id:8084/mqtt";
const DEVICE_ID = "browser-muse";

let guestToken: string | null = null;
let guestTokenPromise: Promise<string> | null = null;

async function postJson(url: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Device-ID": DEVICE_ID };
  if (token) headers["Authorization"] = "Bearer " + token;
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

async function getJson(url: string, token?: string) {
  const headers: Record<string, string> = { "X-Device-ID": DEVICE_ID };
  if (token) headers["Authorization"] = "Bearer " + token;
  const r = await fetch(url, { method: "GET", headers });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

export async function getGuestToken(force = false): Promise<string> {
  if (!force && guestToken) return guestToken;
  if (!force && guestTokenPromise) return guestTokenPromise;
  const p = (async () => {
    const r = await postJson(TJ_API + "/v1/auth/login/guest", {});
    const token = r.data?.token || r.data?.data?.token;
    if (!r.ok || !token) throw new Error("login guest gagal (http " + r.status + ")");
    guestToken = token;
    return token;
  })();
  guestTokenPromise = p;
  try {
    return await p;
  } finally {
    guestTokenPromise = null;
  }
}

async function fetchWithAuthRetry(kind: "get" | "post", url: string, body?: unknown) {
  const token = await getGuestToken();
  const first = kind === "post" ? await postJson(url, body, token) : await getJson(url, token);
  if (first.status !== 401) return first;
  const fresh = await getGuestToken(true);
  return kind === "post" ? await postJson(url, body, fresh) : await getJson(url, fresh);
}

export const tjDirect = {
  config: async () => {
    try {
      const r = await fetchWithAuthRetry("get", TJ_API + "/v1/settings/api/config/mqtt_url");
      const url = r.data?.properties?.url || r.data?.data?.properties?.url;
      if (r.ok && typeof url === "string" && url) return { broker: url, source: "config" as const };
    } catch {
      /* fallback di bawah */
    }
    return { broker: BROKER_FALLBACK, source: "fallback" as const };
  },
  topics: async (body: { latitude: number; longitude: number; routes?: string[]; areaLevel?: number; radius?: number }) => {
    const routesKnown = !!(body.routes && body.routes.length);
    // v1.6.0 — radius bisa diatur pemanggil (fetch viewport peta):
    // terukur R=1 -> 9 topik, R=2 -> 25, R=3 -> 42, R=5 -> 100, R=10 -> 361.
    // Dijaga 1..10; default 5 (perilaku lama patokan).
    const radius = Math.min(10, Math.max(1, body.radius ?? 5));
    const payload = routesKnown
      ? { latitude: body.latitude, longitude: body.longitude, radius, event: "change_trip", id: "halte", rute_code: [...(body.routes as string[])] }
      : { latitude: body.latitude, longitude: body.longitude, radius, event: "change_loc" };
    const r = await fetchWithAuthRetry("post", TJ_API + "/v1/bus", payload);
    const topics = r.data?.topics || r.data?.data?.topics;
    if (r.ok && Array.isArray(topics) && topics.length) return { topics, source: "dynamic" as const };
    throw new Error("POST /v1/bus gagal/kosong (http " + r.status + ")");
  },
  stop: async (code: string) => {
    const r = await fetchWithAuthRetry("get", TJ_API + "/v1/bus-stop/" + encodeURIComponent(code));
    if (!r.ok) throw new Error("GET /v1/bus-stop gagal (http " + r.status + ")");
    return r.data;
  },
  nearby: async (latitude: number, longitude: number, radius = 10) => {
    const r = await fetchWithAuthRetry("get", `${TJ_API}/v2/bus-stop?latitude=${latitude}&longitude=${longitude}&radius=${radius}`);
    if (!r.ok) throw new Error("GET /v2/bus-stop nearby gagal (http " + r.status + ")");
    return r.data;
  },
  searchStops: async (searchBy: string, latitude: number, longitude: number, limit = 3) => {
    const r = await fetchWithAuthRetry(
      "get",
      `${TJ_API}/v2/bus-stop?search_by=${encodeURIComponent(searchBy)}&limit=${limit}&latitude=${latitude}&longitude=${longitude}`,
    );
    if (!r.ok) throw new Error("GET /v2/bus-stop search gagal (http " + r.status + ")");
    return r.data;
  },
  route: async (id: string) => {
    const r = await fetchWithAuthRetry("get", TJ_API + "/v2/route/" + encodeURIComponent(id));
    if (!r.ok) throw new Error("GET /v2/route gagal (http " + r.status + ")");
    return r.data;
  },
  routes: async () => {
    const r = await fetchWithAuthRetry("get", TJ_API + "/v2/route");
    if (!r.ok) throw new Error("GET /v2/route (daftar) gagal (http " + r.status + ")");
    return r.data;
  },
  seeds: async () => {
    // Di APK tidak ada backend, jadi seed berasal dari bundle FE
    // (frontend/src/data/seeds.ts) yang sudah diimpor App — fungsi ini
    // tidak pernah dipanggil dalam mode langsung.
    throw new Error("seeds di mode langsung berasal dari bundle FE, bukan API");
  },
};
