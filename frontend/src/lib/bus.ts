// Logika murni monitor bus TJ — port setia perilaku halaman v13.26.
// Modul ini TANPA dependensi React/DOM supaya bisa diuji murni dengan Vitest.
// Komentar "v13.x" menandai asal perilaku di halaman kanonis.
import type { RouteInfo, SeedStop } from "../data/seeds";

export interface StopRef {
  code: string;
  name: string;
  lat?: number;
  lon?: number;
  routes?: string[];
  type?: string;
  internalId?: string;
}

export interface ParsedStop {
  raw: string;
  code: string;
  name: string;
  type?: string;
}

export interface DirInfo {
  label: string | null;
  src: string | null;
  generic?: boolean;
}

export interface BusRecord {
  id: string;
  bodyNo?: string;
  route: string;
  lat?: number;
  lon?: number;
  prevLat?: number;
  prevLon?: number;
  bearing?: number;
  type?: string;
  routeColor?: string;
  routeTextColor?: string;
  nextStop: ParsedStop | null;
  prevStop: ParsedStop | null;
  dir: DirInfo;
  tripHead?: string;
  // v1.3.3 — trip_id LIVE dari pesan MQTT (bukan tripId API per arah).
  // Pesan yang tidak membawa trip_id tidak menghapus nilai lama.
  tripId?: string;
  est?: unknown;
  estNum: number | null;
  speedKmh?: number;
  etaByParent?: Record<string, unknown>;
  stops?: unknown;
  livery?: unknown;
  tsMs: number;
  lastTowardMs?: number;
}

export type NoiseLevel = 1 | 2 | 3;
export type AreaLevel = 1 | 2 | 3;

// ---------- util generik ----------

export function pick(obj: unknown, keys: string[]): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const rec = obj as Record<string, unknown>;
  for (const k of keys) if (rec[k] !== undefined) return rec[k];
  return undefined;
}

export function parseStop(raw: unknown): ParsedStop | null {
  let v: unknown = raw;
  if (Array.isArray(v)) v = v[0];
  if (v && typeof v === "object") {
    const code = pick(v, ["stop_code", "code", "stop_id", "id"]);
    const name = pick(v, ["stop_name", "name", "halte"]);
    const type = pick(v, ["bus_stop_type", "stop_type", "type"]);
    return {
      raw: String(raw),
      code: code !== undefined ? String(code) : "",
      name: name !== undefined ? String(name) : "",
      type: type !== undefined ? String(type) : undefined,
    };
  }
  if (v === undefined || v === null) return null;
  const s = String(v);
  const dash = s.indexOf("-");
  if (dash > 0) return { raw: s, code: s.slice(0, dash), name: s.slice(dash + 1) };
  return { raw: s, code: "", name: s };
}

export function normStop(s: ParsedStop | { name?: string; raw?: string } | null | undefined): string {
  if (!s) return "";
  const n = (s.name || s.raw || "").toLowerCase();
  if (n.includes("mampang 10")) return "mampang 10";
  if (n.includes("mampang prapatan")) return "mampang prapatan";
  if (n.includes("pasar santa")) return "pasar santa";
  if (n.includes("rawa barat")) return "rawa barat";
  if (n.includes("tegal mampang")) return "tegal mampang";
  if (n.includes("smpn 43")) return "smpn 43";
  if (n.includes("duren tiga")) return "duren tiga";
  if (n.includes("lintas atas")) return "lintas atas";
  return n;
}

// ---------- jarak & arah ----------

export function distBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function distToRef(lat: number | undefined, lon: number | undefined, ref: StopRef): number | undefined {
  if (lat === undefined || lon === undefined || ref.lat === undefined || ref.lon === undefined) return undefined;
  return distBetween(lat, lon, ref.lat, ref.lon);
}

export function bearingTo(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function compass(deg: number): string {
  const d = ["Utara", "Timur Laut", "Timur", "Tenggara", "Selatan", "Barat Daya", "Barat", "Barat Laut"];
  return d[Math.round((((+deg % 360) + 360) % 360) / 45) % 8];
}

export function dirToRef(lat: number, lon: number, ref: StopRef): string {
  if (ref.lat === undefined || ref.lon === undefined) return "-";
  const dLat = lat - ref.lat;
  const dLon = lon - ref.lon;
  const ns = dLat > 0.0005 ? "utara" : dLat < -0.0005 ? "selatan" : "";
  const ew = dLon > 0.0005 ? "timur" : dLon < -0.0005 ? "barat" : "";
  return ns && ew ? ns + "-" + ew : ns || ew || "di " + ref.name;
}

export function movingTowardRef(b: BusRecord, ref: StopRef): boolean | undefined {
  if (b.prevLat === undefined || b.prevLon === undefined) return undefined;
  const dPrev = distToRef(b.prevLat, b.prevLon, ref);
  const dCurr = distToRef(b.lat, b.lon, ref);
  if (dPrev === undefined || dCurr === undefined) return undefined;
  if (dCurr < dPrev - 0.02) return true;
  if (dCurr > dPrev + 0.02) return false;
  return undefined;
}

// ---------- ETA & arah relatif patokan ----------

export function isRefStop(st: ParsedStop | null | undefined, ref: StopRef): boolean {
  if (!st) return false;
  if (st.code && ref.code && String(st.code).toUpperCase() === String(ref.code).toUpperCase()) return true;
  return (st.name || "").toLowerCase() === ref.name.toLowerCase();
}

// Kunci ETA server = parent_stop_id = kode publik (H/B), BUKAN stop_id G.
// Terverifikasi 26 Okt 2026 18:36-18:37 WIB dari sampel live.
export function serverEtaForRef(b: BusRecord, ref: StopRef): number | null {
  const m = b.etaByParent;
  if (!m || typeof m !== "object") return null;
  const code = ref.code ? String(ref.code) : "";
  if (!code) return null;
  let v: unknown = (m as Record<string, unknown>)[code];
  if (v === undefined || v === null) {
    const up = code.toUpperCase();
    for (const k of Object.keys(m)) {
      if (k.toUpperCase() === up) {
        v = (m as Record<string, unknown>)[k];
        break;
      }
    }
  }
  if (v === undefined || v === null) return null;
  const n = parseFloat(String(v));
  return isNaN(n) ? null : n;
}

// v1.3.3 — rute yang TERBUKTI live lewat patokan, dari pesan bus itu
// sendiri (bukan dari seed, bukan dari tebakan):
// - punya ETA server ke patokan (eta_by_parent_stop_id[kode patokan]), ATAU
// - halte berikut = patokan, ATAU halte sebelumnya = patokan.
// Bukti ini lebih kuat dari daftar seed: server sendiri yang bilang bus
// ini menuju/lewat patokan. Dipakai App untuk (a) memperluas filter
// rute patokan supaya bus seperti ini tidak hilang diam-diam hanya
// karena rutenya belum ada di seed, dan (b) menampilkan chip-nya.
// Bus yang hanya "kebetulan di area grid" (tanpa satu pun bukti di
// atas) TIDAK masuk — filter "hanya rute lewat patokan" tetap berlaku.
export function liveProvenRoutes(buses: Iterable<BusRecord>, ref: StopRef): string[] {
  const out: string[] = [];
  for (const b of buses) {
    if (!b.route || out.includes(b.route)) continue;
    if (serverEtaForRef(b, ref) !== null || isRefStop(b.nextStop, ref) || isRefStop(b.prevStop, ref)) out.push(b.route);
  }
  return out;
}

export function estNumOf(v: unknown): number | null {
  if (v === undefined || v === null) return null;
  const n = parseFloat(String(v));
  return isNaN(n) ? null : n;
}

// Menit jadwal HANYA untuk 7B (terverifikasi). Rute lain -> null, tidak ditebak.
export function scheduleMin(
  st: ParsedStop | { name?: string; raw?: string } | null | undefined,
  dirLabel: string | null | undefined,
  route: string | undefined,
): number | null {
  if (!st) return null;
  if (route && route !== "7B") return null;
  const key = normStop(st);
  const kr: Record<string, number> = {
    "pasar santa": 5,
    "rawa barat": 9,
    "tegal mampang": 18,
    "smpn 43": 21,
    "mampang prapatan": 22,
    "mampang 10": 26,
    "duren tiga": 27,
  };
  const bm: Record<string, number> = { "duren tiga": 64, "mampang prapatan": 69, "lintas atas": 73 };
  if (dirLabel === "Kampung Rambutan") return kr[key] !== undefined ? kr[key] : null;
  if (dirLabel === "Blok M") return bm[key] !== undefined ? bm[key] : null;
  if (kr[key] !== undefined) return kr[key];
  if (bm[key] !== undefined) return bm[key];
  return null;
}

export function directionFor(
  prevStop: ParsedStop | null,
  nextStop: ParsedStop | null,
  tripHead: unknown,
  directionRaw: unknown,
  route: string | undefined,
): DirInfo {
  const head = tripHead ? String(tripHead).toLowerCase() : "";
  if (head.includes("kampung rambutan")) return { label: "Kampung Rambutan", src: "trip_headsign" };
  if (head.includes("blok m")) return { label: "Blok M", src: "trip_headsign" };
  if (head) return { label: String(tripHead), src: "trip_headsign" };
  const dir = directionRaw ? String(directionRaw).toLowerCase() : "";
  if (dir.includes("kampung rambutan")) return { label: "Kampung Rambutan", src: "direction" };
  if (dir.includes("blok m")) return { label: "Blok M", src: "direction" };
  if (directionRaw) return { label: String(directionRaw), src: "direction" };
  if (prevStop && nextStop && (!route || route === "7B")) {
    const p = normStop(prevStop);
    const n = normStop(nextStop);
    const seg = p + " → " + n;
    const kr = [
      "pasar santa → rawa barat",
      "rawa barat → tegal mampang",
      "tegal mampang → smpn 43",
      "smpn 43 → mampang prapatan",
      "mampang prapatan → mampang 10",
      "mampang 10 → duren tiga",
    ];
    const bm = [
      "duren tiga → mampang prapatan",
      "mampang prapatan → lintas atas",
      "mampang 10 → mampang prapatan",
      "rawa barat → pasar santa",
    ];
    if (kr.includes(seg)) return { label: "Kampung Rambutan", src: "segmen halte" };
    if (bm.includes(seg)) return { label: "Blok M", src: "segmen halte" };
  }
  if (nextStop && (nextStop.name || nextStop.raw))
    return { label: "menuju " + (nextStop.name || nextStop.raw), src: "segmen halte", generic: true };
  return { label: null, src: null };
}

export type DirState = "toward" | "away" | "unknown";

export function dirState(b: BusRecord, ref: StopRef): DirState {
  if (isRefStop(b.nextStop, ref)) return "toward";
  if (isRefStop(b.prevStop, ref)) return "away";
  if (serverEtaForRef(b, ref) !== null) return "toward";
  const tw = movingTowardRef(b, ref);
  if (tw !== undefined) return tw ? "toward" : "away";
  const dl = b.dir ? b.dir.label : null;
  if (dl === "Kampung Rambutan" || dl === "Blok M") {
    const sn = scheduleMin(b.nextStop, dl, b.route);
    const sr = scheduleMin({ name: ref.name }, dl, b.route);
    if (sn !== null && sn !== undefined && sr !== null && sr !== undefined) return sn <= sr ? "toward" : "away";
  }
  if (
    b.bearing !== undefined &&
    b.bearing !== null &&
    ref.lat !== undefined &&
    ref.lon !== undefined &&
    b.lat !== undefined &&
    b.lon !== undefined
  ) {
    const diff = Math.abs((((b.bearing - bearingTo(b.lat, b.lon, ref.lat, ref.lon)) % 360) + 540) % 360 - 180);
    return diff < 90 ? "toward" : "away";
  }
  return "unknown";
}

export function headsTowardRef(b: BusRecord, ref: StopRef): boolean {
  return dirState(b, ref) === "toward";
}

// v13.26 (I.2): sudah-lewat dulu (tanpa grace, mengalahkan pengecualian ETA
// server), lalu ETA server selalu lolos, lalu toward, lalu grace 60 detik.
export function passesNoiseFilter(b: BusRecord, ref: StopRef, noiseLevel: NoiseLevel, now: number): boolean {
  if (noiseLevel === 3) return true;
  if (isRefStop(b.prevStop, ref)) return false;
  if (serverEtaForRef(b, ref) !== null) {
    b.lastTowardMs = now;
    return true;
  }
  const ds = dirState(b, ref);
  if (ds === "toward") {
    b.lastTowardMs = now;
    return true;
  }
  if (b.lastTowardMs && now - b.lastTowardMs < 60000) return true;
  if (noiseLevel === 2) return ds !== "away";
  return false;
}

export interface EtaRef {
  min: number | null;
  kind: "server" | "live" | "estimate" | "schedule" | "passed" | "away" | "none";
  src?: string;
}

// Urutan v13.7: sudah lewat -> ETA server -> ETA live -> menjauh ->
// perkiraan kecepatan -> perkiraan jadwal. Nilai estimated_time_next_stops=0
// TIDAK pernah dipakai sebagai ETA (terbukti salah pada sampel 9D).
export function etaRef(b: BusRecord, ref: StopRef): EtaRef {
  if (isRefStop(b.prevStop, ref)) return { min: null, kind: "passed" };
  const sev = serverEtaForRef(b, ref);
  if (sev !== null) return { min: sev, kind: "server", src: "ETA server (dari pesan live)" };
  if (isRefStop(b.nextStop, ref) && b.estNum !== null && b.estNum !== undefined)
    return { min: b.estNum, kind: "live", src: "ETA live dari pesan" };
  if (movingTowardRef(b, ref) === false) return { min: null, kind: "away" };
  if (!headsTowardRef(b, ref)) return { min: null, kind: "none" };
  const dRef = distToRef(b.lat, b.lon, ref);
  if (dRef !== undefined && b.speedKmh) {
    const m = (dRef / b.speedKmh) * 60;
    return { min: m, kind: "estimate", src: `perkiraan, kecepatan terakhir ${b.speedKmh.toFixed(0)} km/jam, jarak ${dRef.toFixed(2)} km` };
  }
  const schedNext = scheduleMin(b.nextStop, b.dir ? b.dir.label : null, b.route);
  const schedRef = scheduleMin({ name: ref.name }, b.dir ? b.dir.label : null, b.route);
  if (schedNext !== null && schedRef !== null && schedNext <= schedRef && b.estNum !== null && b.estNum !== undefined) {
    const total = b.estNum + (schedRef - schedNext);
    if (total >= 0) return { min: total, kind: "schedule", src: "perkiraan jadwal, bukan ETA live" };
  }
  return { min: null, kind: "none" };
}

export function fmtClock(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return hh + ":" + mm;
}

export type EtaCell =
  | { display: "passed" }
  | { display: "away"; refName: string }
  | { display: "none" }
  | { display: "now"; colorCls: "live" | "stale" | "more30" }
  | { display: "minutes"; etaInt: number; clock: string; src: string; colorCls: "live" | "stale" | "more30"; bare: boolean }
  | { display: "clockOnly"; clock: string; src: string; colorCls: "live" | "stale" | "more30" };

// Format tampilan persis aplikasi (TextEta): floor; 0 -> "Sekarang" tanpa
// label; <30 -> "X min" + jam kedatangan (hanya bila pesan membawa array
// stops yang truthy — v13.26 I.6); >=30 -> hanya jam kedatangan.
// Warna: segar (umur pesan <=15 detik) hijau, stale (>15 detik) oranye.
export function etaCell(b: BusRecord, ref: StopRef, now: number): EtaCell {
  const e = etaRef(b, ref);
  if (e.kind === "passed") return { display: "passed" };
  if (e.kind === "away") return { display: "away", refName: ref.name };
  if (e.min === null || e.min === undefined) return { display: "none" };
  const etaInt = Math.floor(e.min);
  const ageSec = b.tsMs ? (now - b.tsMs) / 1000 : 9999;
  const colorCls = etaInt >= 30 ? "more30" : ageSec > 15 ? "stale" : "live";
  const clock = fmtClock(now + etaInt * 60000);
  if (etaInt <= 0) return { display: "now", colorCls };
  if (etaInt >= 30) return { display: "clockOnly", clock, src: e.src || "", colorCls };
  return { display: "minutes", etaInt, clock, src: e.src || "", colorCls, bare: !b.stops };
}

export type MinEtaCell =
  | { display: "none" }
  | { display: "now"; colorCls: "live" | "stale" | "more30" }
  | { display: "minutes"; etaInt: number; clock: string; colorCls: "live" | "stale" | "more30" }
  | { display: "clockOnly"; clock: string; colorCls: "live" | "stale" | "more30" };

// v1.4.0 — format ETA dari nilai menit EKSPILIT (untuk halaman Detail
// Bus: ETA server ke halte baris itu, bukan ke patokan). Aturan tampil
// dan warna PERSIS etaCell di atas (floor; 0 -> "Sekarang"; <30 ->
// menit + jam; >=30 -> jam saja; warna dari umur pesan tsMs: segar
// <=15 detik hijau, >15 detik oranye, >=30 menit warna khusus) —
// etaCell sendiri TIDAK diubah (perilaku patokannya terkunci tes lama);
// fungsi ini hanya memisahkan bagian "format dari menit" supaya bisa
// dipakai ulang untuk target halte mana pun.
export function etaCellForMinutes(min: number | null | undefined, tsMs: number, now: number): MinEtaCell {
  if (min === null || min === undefined || typeof min !== "number" || isNaN(min)) return { display: "none" };
  const etaInt = Math.floor(min);
  const ageSec = tsMs ? (now - tsMs) / 1000 : 9999;
  const colorCls = etaInt >= 30 ? "more30" : ageSec > 15 ? "stale" : "live";
  const clock = fmtClock(now + etaInt * 60000);
  if (etaInt <= 0) return { display: "now", colorCls };
  if (etaInt >= 30) return { display: "clockOnly", clock, colorCls };
  return { display: "minutes", etaInt, clock, colorCls };
}

// v1.9.2 (M10, #12) — umur data di baris sumber ETA saat pesan basi.
// Ambang sama dengan warna kolom ETA (>15 detik, etaCell). Saat segar,
// sumber tampil apa adanya; saat basi, ditempel "· {ageLabel}" agar
// pengguna tahu seberapa lama ETA itu dihitung dari pesan terakhir.
// Format ETA (menit/"Sekarang"/jam) TIDAK berubah — hanya baris sumber.
export function etaSrcAge(src: string | null, tsMs: number, now: number): string | null {
  if (!src) return null;
  if (!tsMs) return src;
  if (Math.floor((now - tsMs) / 1000) <= 15) return src;
  return `${src} · ${ageLabel(tsMs, now)}`;
}

export function ageLabel(tsMs: number, now: number): string {
  if (!tsMs) return "-";
  const s = Math.max(0, Math.floor((now - tsMs) / 1000));
  if (s < 5) return "baru saja";
  if (s < 60) return s + " detik lalu";
  if (s < 3600) return Math.floor(s / 60) + " menit lalu";
  return Math.floor(s / 3600) + " jam " + Math.floor((s % 3600) / 60) + " menit lalu";
}

// Status update: <5 detik hijau "baru saja", >=1 menit oranye, di antaranya polos.
export function statusCell(tsMs: number, now: number): { label: string; colorCls: "live" | "stale" | "plain" } {
  const label = ageLabel(tsMs, now);
  if (label === "baru saja") return { label, colorCls: "live" };
  if (tsMs && now - tsMs >= 60000) return { label, colorCls: "stale" };
  return { label, colorCls: "plain" };
}

export function fmtEstMin(n: number): string {
  return n < 1 ? "<1 menit" : Math.round(n) + " menit";
}

// ---------- pencarian & fuzzy (v7, ambang ketat 1) ----------

export function lev(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

export function fuzzyScore(q: string, text: string): number {
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t.includes(q)) return 0;
  if (q.length < 3) return Infinity;
  let i = 0;
  for (const ch of t) {
    if (ch === q[i]) i++;
    if (i === q.length) return 1;
  }
  let best = Infinity;
  for (let len = Math.max(1, q.length - 2); len <= q.length + 2; len++) {
    for (let start = 0; start + len <= t.length; start++) {
      const d = lev(q, t.slice(start, start + len));
      if (d < best) best = d;
      if (best <= 1) return 2 + best;
    }
  }
  const whole = lev(q, t);
  if (whole < best) best = whole;
  return best <= 1 ? 2 + best : Infinity;
}

// Kode halte: substring saja, TANPA fuzzy. Fuzzy hanya untuk nama.
// v1.7.0 — peringkat nama: persis (-2) lalu awalan (-1) sebelum
// substring (0). Sebelumnya semua nama yang mengandung query seri
// di 0 dan diputus indeks seed — "Kuningan" (H00043P, indeks 168)
// terkubur di bawah "Lintas Atas Kuningan Mampang" (indeks 2).
export function stopMatchScore(q: string, s: SeedStop): number {
  if (!q) return 0;
  const name = s.name.toLowerCase();
  if (name === q) return -2;
  if (name.startsWith(q)) return -1;
  const codeScore = s.code.toLowerCase().includes(q) ? 0 : Infinity;
  return Math.min(codeScore, fuzzyScore(q, s.name));
}

export function refDisplay(s: StopRef | SeedStop): string {
  return s.code + " — " + s.name + (s.lat === undefined ? " (tanpa koordinat)" : "");
}

// Urutan: skor lalu urutan dataset; query kosong = urutan dataset; cap 200.
export function searchStops(query: string, stopList: SeedStop[]): { results: SeedStop[]; total: number } {
  const q = (query || "").trim().toLowerCase();
  const scored = stopList
    .map((s, idx) => ({ s, idx, score: stopMatchScore(q, s) }))
    .filter((x) => x.score !== Infinity)
    .sort((a, b) => a.score - b.score || a.idx - b.idx);
  return { results: scored.slice(0, 200).map((x) => x.s), total: scored.length };
}

// Pencocokan eksak input patokan: kode saja, "KODE — Nama", nama saja,
// atau "Nama (KODE)". Tidak pernah menebak.
export function parseRefInput(value: string, stopList: SeedStop[]): SeedStop | null {
  const v = (value || "").trim();
  if (!v) return null;
  const up = v.toUpperCase();
  let s = stopList.find((x) => String(x.code).toUpperCase() === up);
  if (s) return s;
  s = stopList.find((x) => refDisplay(x).toUpperCase() === up);
  if (s) return s;
  s = stopList.find((x) => x.name.toLowerCase() === v.toLowerCase());
  if (s) return s;
  const m = v.match(/\(([A-Za-z]\d+[A-Za-z]?)\)/);
  if (m) {
    s = stopList.find((x) => String(x.code).toUpperCase() === m[1].toUpperCase());
    if (s) return s;
  }
  const first = v.split(" — ")[0].trim().toUpperCase();
  s = stopList.find((x) => String(x.code).toUpperCase() === first);
  return s || null;
}

// ---------- filter rute & arah ----------

export function terminiForRoute(route: string, routeInfo: Record<string, RouteInfo>): string[] {
  const info = routeInfo[route];
  if (!info || !info.long) return [];
  const parts = info.long.split(" - ").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return parts;
  return [parts[0], parts[parts.length - 1]];
}

export function directionOptions(
  refRoutes: string[] | undefined,
  filterRoute: string,
  routeInfo: Record<string, RouteInfo>,
): string[] {
  if (filterRoute !== "ALL") return terminiForRoute(filterRoute, routeInfo);
  const set = new Set<string>();
  for (const r of refRoutes || []) for (const t of terminiForRoute(r, routeInfo)) set.add(t);
  return [...set];
}

export function dirMatchesFilter(b: BusRecord, filterDir: string): boolean {
  if (filterDir === "ALL") return true;
  const term = filterDir.toLowerCase();
  const nextName = (b.nextStop && (b.nextStop.name || b.nextStop.raw) || "").toLowerCase();
  if (nextName && (nextName.includes(term) || term.includes(nextName))) return true;
  if (!b.dir || !b.dir.label || b.dir.generic) return false;
  const lab = b.dir.label.toLowerCase();
  return lab.includes(term) || term.includes(lab);
}

export function passesRefRouteFilter(b: BusRecord, ref: StopRef, on: boolean): boolean {
  if (!on) return true;
  if (!ref.routes || !ref.routes.length) return true;
  return ref.routes.includes(b.route);
}

// ---------- topik MQTT ----------

export function buildTopics(level: AreaLevel): string[] {
  const topics = new Set<string>();
  const rect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) topics.add(`/mobile_armada/00${x}-00${y}/#`);
  };
  if (level === 2) rect(20, 25, 16, 23);
  else if (level === 3) rect(18, 27, 14, 25);
  else {
    rect(21, 23, 20, 22);
    rect(21, 23, 17, 19);
    rect(22, 24, 20, 22);
  }
  return [...topics];
}

export function buildRouteTopics(routes: string[] | undefined): string[] {
  const out: string[] = [];
  for (const r of routes || []) {
    const t = "/mobile_armada/+/" + r + "/#";
    if (out.indexOf(t) === -1) out.push(t);
  }
  return out;
}

// Backoff reconnect mqtt.js di halaman (bukan default pustaka 1 detik):
// 1/2/5/10/30 detik.
export function reconnectDelayMs(n: number): number {
  const seq = [1000, 2000, 5000, 10000, 30000];
  return seq[Math.min(Math.max(n, 1) - 1, seq.length - 1)];
}

// ---------- merge pesan live (v13.24 anti-kedip) ----------

// Pesan yang TIDAK membawa suatu field tidak menghapus nilai lama field itu.
// Pengecualian: map ETA baru (meski tanpa kunci patokan) MENGGANTIKAN map lama.
// Mengembalikan null bila pesan lebih lama/duplikat dari record yang ada.
export function mergeBusMessage(old: BusRecord | undefined, it: unknown, nowMs: number): BusRecord | null {
  if (typeof it !== "object" || !it) return null;
  const route = pick(it, ["route_code", "route", "routeCode", "route_id"]);
  const lat = pick(it, ["snap_latitude", "latitude", "lat", "y"]);
  const lon = pick(it, ["snap_longitude", "longitude", "lon", "lng", "x"]);
  const bodyNo = pick(it, ["bus_body_no", "vehicle_id", "bus_id", "id", "plate", "nopol"]);
  const id = bodyNo !== undefined ? String(bodyNo) : route + "@" + lat + "," + lon;
  const rawTs = pick(it, ["timestamp", "updated_at", "ts"]);
  const tsMs = rawTs !== undefined ? (Number(rawTs) > 1e12 ? +Number(rawTs) : +Number(rawTs) * 1000) : nowMs;
  if (old && old.tsMs && tsMs <= old.tsMs) return null;
  const routeFinal = route !== undefined ? route : old ? old.route : undefined;
  const latFinal = lat !== undefined ? lat : old ? old.lat : undefined;
  const lonFinal = lon !== undefined ? lon : old ? old.lon : undefined;
  const nextRaw = pick(it, ["next_stops", "next_stop", "stop_name"]);
  const nextStop = nextRaw !== undefined ? parseStop(nextRaw) : old ? old.nextStop : null;
  const prevRaw = pick(it, ["prev_stops", "prev_stop"]);
  let prevStop = prevRaw !== undefined ? parseStop(prevRaw) : old ? old.prevStop : null;
  if (prevRaw === undefined && old && old.nextStop && nextStop && old.nextStop.raw !== nextStop.raw) prevStop = old.nextStop;
  const tripHeadRaw = pick(it, ["trip_headsign", "headsign", "destination", "tujuan_akhir"]);
  const tripHead = tripHeadRaw !== undefined ? tripHeadRaw : old ? old.tripHead : undefined;
  // v1.3.3 — trip_id live: JANGAN pakai route_id sebagai fallback
  // (itu id rute, bukan trip). Bila pesan tidak membawa trip_id,
  // pertahankan nilai lama seperti field live lainnya.
  const tripIdRaw = pick(it, ["trip_id", "tripId"]);
  const tripId = tripIdRaw !== undefined ? String(tripIdRaw) : old ? old.tripId : undefined;
  const directionRaw = pick(it, ["direction", "arah"]);
  const dir =
    tripHeadRaw === undefined && directionRaw === undefined && old && old.dir
      ? old.dir
      : directionFor(prevStop, nextStop, tripHead, directionRaw, routeFinal as string | undefined);
  const estRawRaw = pick(it, ["estimated_time_next_stops", "estimate", "eta"]);
  const estRaw = estRawRaw !== undefined ? estRawRaw : old ? old.est : undefined;
  let speedKmh = old ? old.speedKmh : undefined;
  if (old && old.lat !== undefined && old.lon !== undefined && latFinal !== undefined && latFinal !== null && lonFinal !== undefined && lonFinal !== null && old.tsMs) {
    const dtSec = (tsMs - old.tsMs) / 1000;
    if (dtSec >= 5) {
      const moved = distBetween(+old.lat, +old.lon, +latFinal, +lonFinal);
      if (moved >= 0.01) {
        const sp = moved / (dtSec / 3600);
        if (sp >= 0.5 && sp <= 80) speedKmh = sp;
      }
    }
  }
  const bearingRaw = pick(it, ["bearing", "heading"]);
  const bearing = bearingRaw !== undefined ? bearingRaw : old ? old.bearing : undefined;
  const typeRaw = pick(it, ["type"]);
  const routeColorRaw = pick(it, ["route_color", "routeColor"]);
  const routeTextColorRaw = pick(it, ["route_text_color", "routeTextColor"]);
  const rawEta = pick(it, ["eta_by_parent_stop_id", "etaByParentStopId"]);
  const etaByParent = rawEta !== undefined ? (rawEta as Record<string, unknown>) : old ? old.etaByParent : undefined;
  const stopsRaw = pick(it, ["stops"]);
  const stopsFinal = stopsRaw !== undefined ? stopsRaw : old ? old.stops : undefined;
  const liveryRaw = pick(it, ["livery"]);
  const liveryFinal = liveryRaw !== undefined ? liveryRaw : old ? old.livery : undefined;
  return {
    id,
    bodyNo: bodyNo !== undefined ? String(bodyNo) : undefined,
    route: String(routeFinal ?? "?"),
    lat: latFinal !== undefined ? Number(latFinal) : undefined,
    lon: lonFinal !== undefined ? Number(lonFinal) : undefined,
    prevLat: old ? old.lat : undefined,
    prevLon: old ? old.lon : undefined,
    bearing: bearing !== undefined ? Number(bearing) : undefined,
    type: typeRaw !== undefined ? String(typeRaw) : old ? old.type : undefined,
    routeColor: routeColorRaw !== undefined ? String(routeColorRaw) : old ? old.routeColor : undefined,
    routeTextColor: routeTextColorRaw !== undefined ? String(routeTextColorRaw) : old ? old.routeTextColor : undefined,
    nextStop,
    prevStop,
    dir,
    tripHead: tripHead !== undefined ? String(tripHead) : undefined,
    tripId,
    est: estRaw,
    estNum: estNumOf(estRaw),
    speedKmh,
    etaByParent,
    stops: stopsFinal,
    livery: liveryFinal,
    tsMs,
    lastTowardMs: old ? old.lastTowardMs : undefined,
  };
}

// ---------- store bus (cap 200, urutan, filter gabungan) ----------

export interface VisibleRows {
  rows: BusRecord[];
  emptyState: boolean; // buses>0 tapi tidak ada yang lolos filter
}

export class BusStore {
  buses = new Map<string, BusRecord>();
  etaKeyStats = new Map<string, { count: number; lastValue: unknown }>();
  // v1.6.0 — cap dinamis: 200 (default, Daftar/Tabel) vs 2000 saat
  // Peta aktif (semua bus di viewport). Mengecilkan cap langsung
  // menggusur yang terlama sampai muat.
  maxBuses = 200;

  setMaxBuses(n: number): void {
    this.maxBuses = Math.max(1, Math.floor(n));
    this.evictOldest();
  }

  private evictOldest(): void {
    if (this.buses.size <= this.maxBuses) return;
    const sorted = [...this.buses.entries()].sort((a, b) => (a[1].tsMs || 0) - (b[1].tsMs || 0));
    for (let i = 0; i < sorted.length - this.maxBuses; i++) this.buses.delete(sorted[i][0]);
  }

  // v1.3.0 — kosongkan store saat pindah mode (Halte <-> Rute) atau
  // ganti rute: bus dari topik lama tidak diperbarui lagi oleh topik
  // baru, jadi bila tidak dikosongkan ia tampil seolah masih live.
  clear(): void {
    this.buses.clear();
    this.etaKeyStats.clear();
  }

  addPayload(text: string, nowMs: number): void {
    let items: unknown[];
    try {
      const d = JSON.parse(text);
      items = Array.isArray(d) ? d : [d];
    } catch {
      return;
    }
    for (const it of items) {
      if (typeof it !== "object" || !it) continue;
      const bodyNo = pick(it, ["bus_body_no", "vehicle_id", "bus_id", "id", "plate", "nopol"]);
      const route = pick(it, ["route_code", "route", "routeCode", "route_id"]);
      const lat = pick(it, ["snap_latitude", "latitude", "lat", "y"]);
      const lon = pick(it, ["snap_longitude", "longitude", "lon", "lng", "x"]);
      const id = bodyNo !== undefined ? String(bodyNo) : route + "@" + lat + "," + lon;
      const rec = mergeBusMessage(this.buses.get(id), it, nowMs);
      if (!rec) continue;
      this.buses.set(id, rec);
      // Statistik kunci ETA dihitung dari map MENTAH pesan ini saja (v13.24).
      const rawEta = pick(it, ["eta_by_parent_stop_id", "etaByParentStopId"]);
      if (rawEta && typeof rawEta === "object") {
        for (const k of Object.keys(rawEta as Record<string, unknown>)) {
          const prev = this.etaKeyStats.get(k) || { count: 0, lastValue: undefined };
          this.etaKeyStats.set(k, { count: prev.count + 1, lastValue: (rawEta as Record<string, unknown>)[k] });
        }
      }
      this.evictOldest();
    }
  }

  visible(
    ref: StopRef,
    opts: { refRouteFilterOn: boolean; filterRoute: string; filterDir: string; noiseLevel: NoiseLevel },
    now: number,
  ): VisibleRows {
    const etaSort = (x: BusRecord) => {
      const e = etaRef(x, ref);
      return e.min === null || e.min === undefined ? 9e9 : e.min;
    };
    const distSort = (x: BusRecord) => {
      const d = distToRef(x.lat, x.lon, ref);
      return d === undefined ? 9e9 : d;
    };
    const list = [...this.buses.values()].sort((a, b) => etaSort(a) - etaSort(b) || distSort(a) - distSort(b));
    const rows: BusRecord[] = [];
    for (const b of list) {
      if (!passesRefRouteFilter(b, ref, opts.refRouteFilterOn)) continue;
      if (opts.filterRoute !== "ALL" && b.route !== opts.filterRoute) continue;
      if (!dirMatchesFilter(b, opts.filterDir)) continue;
      if (!passesNoiseFilter(b, ref, opts.noiseLevel, now)) continue;
      rows.push(b);
    }
    return { rows, emptyState: rows.length === 0 && this.buses.size > 0 };
  }
}

// ---------- badge & panel rute (v13.26 N.3/N.5/N.6) ----------

export function isPinkBus(b: BusRecord): boolean {
  const lv = b ? b.livery : null;
  const key = lv ? (typeof lv === "string" ? lv : (lv as { key?: string }).key) : null;
  return key === "bus_pink";
}

export function hexToCss(c: unknown): string {
  if (!c) return "";
  let s = String(c).trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split("").map((ch) => ch + ch).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return "";
  return "#" + s.toLowerCase();
}

// Kontras WCAG 2.x — menggantikan pemilihan berbasis YIQ yang tidak aman:
// #1BAC47 dan #45A49E lolos ambang YIQ 140 sebagai "terang" padahal teks
// putih di atasnya hanya 2,98:1 (di bawah minimum 4,5:1 untuk teks kecil).
// fgForBg mengembalikan "#111111" atau "#ffffff", yang kontrasnya paling
// tinggi terhadap bg (yang lolos 4,5:1 bila ada).
export function relativeLuminance(hexCss: string): number {
  const css = hexToCss(hexCss);
  if (!css) return 0;
  const ch = (i: number): number => {
    const v = parseInt(css.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(1) + 0.7152 * ch(3) + 0.0722 * ch(5);
}

export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

export function fgForBg(bg: string): string {
  const css = hexToCss(bg);
  if (!css) return "#111111";
  const black = contrastRatio("#111111", css);
  const white = contrastRatio("#ffffff", css);
  if (black >= 4.5 && white >= 4.5) return black >= white ? "#111111" : "#ffffff";
  if (black >= 4.5) return "#111111";
  if (white >= 4.5) return "#ffffff";
  return black >= white ? "#111111" : "#ffffff";
}

export function bannerTextFromRoute(route: Record<string, unknown> | null | undefined): string {
  if (!route) return "";
  const v = route.route_diversion_banner;
  if (typeof v === "string") return v.trim();
  if (v && typeof v === "object") {
    for (const k of ["banner", "text", "title", "message", "description"]) {
      if (typeof (v as Record<string, unknown>)[k] === "string" && ((v as Record<string, unknown>)[k] as string).trim())
        return ((v as Record<string, unknown>)[k] as string).trim();
    }
  }
  return "";
}

export function bannerColorFromRoute(route: Record<string, unknown> | null | undefined): string {
  if (!route) return "";
  const dv = route.diversion;
  if (dv && typeof dv === "object" && (dv as Record<string, unknown>).banner_color)
    return hexToCss((dv as Record<string, unknown>).banner_color);
  const vb = route.route_diversion_banner;
  if (vb && typeof vb === "object" && (vb as Record<string, unknown>).banner_color)
    return hexToCss((vb as Record<string, unknown>).banner_color);
  if (route.header_detail_color) return hexToCss(route.header_detail_color);
  return "";
}

// Hanya tampil bila teks banner non-empty dan/atau warna header non-empty.
// Warna saja -> label faktual "Pengalihan rute <chip>" (tanpa teks karangan).
export function routeBannerFromData(
  route: Record<string, unknown> | null | undefined,
  chip: string,
): { text: string; bg: string; fg: string } | null {
  if (!route || typeof route !== "object") return null;
  const text = bannerTextFromRoute(route);
  const bg = bannerColorFromRoute(route);
  if (!text && !bg) return null;
  const fg = bg ? fgForBg(bg) : "";
  return { text: text || "Pengalihan rute " + chip, bg, fg };
}

export function fmtPrice(p: unknown): string {
  if (p === undefined || p === null || p === "") return "";
  const s = String(p);
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return isNaN(n) ? s : "Rp " + n.toLocaleString("id-ID");
  }
  return s;
}

export function fmtHour(t: unknown): string {
  if (!t) return "";
  const s = String(t);
  return s.length >= 5 ? s.slice(0, 5) : s;
}

export function routeInfoFromData(route: Record<string, unknown> | null | undefined): string | null {
  if (!route || typeof route !== "object") return null;
  const parts: string[] = [];
  const price = fmtPrice(route.price);
  if (price) parts.push("Harga: " + price);
  const st = fmtHour(route.start_time);
  const en = fmtHour(route.end_time);
  if (st && en) parts.push("Jam: " + st + "–" + en);
  else if (st) parts.push("Mulai: " + st);
  else if (en) parts.push("Sampai: " + en);
  const days = route.operational_days;
  if (Array.isArray(days) && days.length) parts.push("Hari: " + days.join(", "));
  else if (typeof days === "string" && days.trim()) parts.push("Hari: " + days.trim());
  if (!parts.length) return null;
  return parts.join(" • ");
}

// ---------- normalisasi halte v2 & merge daftar ----------

export function normalizeV2Stop(s: unknown): SeedStop | null {
  if (!s || typeof s !== "object") return null;
  const rec = s as Record<string, unknown>;
  const code = pick(s, ["stop_id", "code", "stop_code", "id"]);
  if (!code) return null;
  const routesRaw = Array.isArray(rec.routes) ? (rec.routes as unknown[]) : [];
  const routes = routesRaw
    .map((r) => (r && typeof r === "object" ? (r as Record<string, unknown>).route_short_name : r))
    .filter(Boolean)
    .map(String);
  return {
    code: String(code).toUpperCase(),
    name: (pick(s, ["stop_name", "name"]) as string) || String(code),
    lat: pick(s, ["stop_lat", "lat"]) as number | undefined,
    lon: pick(s, ["stop_lon", "lon"]) as number | undefined,
    routes: routes.length ? routes : undefined,
    type: pick(s, ["bus_stop_type", "type"]) as string | undefined,
  };
}

// Seed yang sudah ada TIDAK pernah ditimpa; hanya halte baru ditambahkan.
export function mergeStopsIntoList(existing: SeedStop[], incoming: unknown[]): { list: SeedStop[]; added: number } {
  const list = [...existing];
  let added = 0;
  for (const raw of incoming || []) {
    const st = normalizeV2Stop(raw);
    if (!st) continue;
    if (list.some((x) => String(x.code).toUpperCase() === st.code)) continue;
    list.push(st);
    added++;
  }
  return { list, added };
}

// ---------- breakpoint responsif ----------

export type Breakpoint = "mobile" | "tablet" | "desktop";
export function getBreakpoint(width: number): Breakpoint {
  if (width <= 700) return "mobile";
  if (width <= 1024) return "tablet";
  return "desktop";
}

// Kolom default tampil (fresh launch v13.22): hanya 2, 7, 10 dari 11 kolom.
// 1 Waktu pesan, 2 Arah tujuan, 3 Posisi, 4 Jarak, 5 Arah, 6 Halte sebelumnya,
// 7 Halte saat ini, 8 Halte berikut, 9 Estimasi ke halte berikut,
// 10 Estimasi ke patokan, 11 Status update.
export const COLUMNS: string[] = [
  "Waktu pesan",
  "Arah tujuan",
  "Posisi",
  "Jarak",
  "Arah",
  "Halte sebelumnya",
  "Halte saat ini",
  "Halte berikut",
  "Estimasi ke halte berikut",
  "Estimasi ke patokan",
  "Status update",
];
export const DEFAULT_HIDDEN_COLS: number[] = [1, 3, 4, 5, 6, 8, 9, 11];
export const DEFAULT_REF_STOP: StopRef = {
  code: "H00123P",
  name: "Mampang Prapatan",
  lat: -6.242748,
  lon: 106.825685,
  routes: ["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"],
  type: "bus_stop",
  internalId: "G00272",
};
