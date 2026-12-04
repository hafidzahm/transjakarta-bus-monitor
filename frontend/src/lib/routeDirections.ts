// Format inbound/outbound rute Transjakarta — v1.2.0.
// Sumber: GET /v1/route/:id dan /v2/route/:id (keduanya mengembalikan
// struktur sama, terverifikasi 27 Okt 2026 untuk 7B, 6, 6B, 6K, 5F,
// JAK.48A, JAK.102, 1, 9D, 13). Backend sudah mem-proxy endpoint ini
// lewat /api/routes/:id; modul ini HANYA mem-parsing respons mentahnya,
// tanpa dependensi React/DOM, supaya bisa diuji murni dengan Vitest.
//
// Aturan yang dikunci riset 27 Okt 2026:
// 1. Satu rute punya PALING BANYAK satu dari dua bentuk:
//    - inbound + outbound (masing-masing SATU trip: trip_id, headsign,
//      stops berurutan), ATAU
//    - loop (inbound/outbound null, satu lintasan melingkar, headsign
//      gabungan dua terminus, mis. "Tanah Abang Blok A dan Kampung Melayu").
// 2. "Inbound" BUKAN sinonim "arah pulang" secara umum — artinya persis
//    trip inbound API itu. Contoh yang sering salah:
//    - 6: inbound = Ragunan (6-R04), outbound = Galunggung (6-R05).
//    - 6B: inbound = Ragunan via Semanggi (6B-R07), outbound = Balai Kota
//      via Semanggi (6B-R08) — BUKAN Galunggung.
//    - 7B: inbound = Kampung Rambutan via Koridor 13 (7B-R04),
//      outbound = Blok M via Koridor 13 (7B-R03).
// 3. Kode halte di daftar rute = kode publik H/B (bukan stop_id G).
//    Satu kode publik bisa muncul di KEDUA arah dengan gate dan
//    koordinat BERBEDA (dua sisi shelter), mis. Mampang Prapatan H00123P:
//    7B inbound gate G00270 (-6.242663, 106.825744), 7B outbound gate
//    G00272 (-6.242748, 106.825685); 6B outbound juga G00272, tapi 6
//    outbound G00273 — jadi gate ditentukan RUTE+ARAH, bukan kode saja.
//    Terminus bus_stop (Blok M Jalur 2, Kampung Rambutan 1) justru
//    gate/koordinatnya SAMA di kedua arah (satu titik fisik).
// 4. Tipe halte/bus_stop yang benar untuk satu arah = bus_stop_type di
//    daftar halte RUTE itu. Endpoint detail /v1/bus-stop/:code TIDAK
//    boleh dipakai sebagai patokan tipe: ia mengembalikan rekaman
//    induk/gabungan (mis. Setiabudi Integritas H00215P -> stop_id G00298,
//    bus_stop_type "bus_stop", padahal di rute 6 kedua arahnya "halte"
//    dengan gate G00299/G00301). Bila bus_stop_type rute kosong,
//    fallback heuristik awalan kode: H -> halte, B -> bus_stop, dan
//    ditandai inferred (bukan dari API).
// 5. API hanya memberi SATU trip per arah. Varian trip pendek/live bisa
//    berbeda — klasifikasi bus live dari urutan halte adalah bukti
//    kuat, bukan kepastian mutlak, dan selalu dilabeli sumbernya.
import type { BusRecord } from "./bus";

export type DirectionKind = "inbound" | "outbound" | "loop";

export interface RouteDirectionStop {
  code: string;
  name: string;
  lat?: number;
  lon?: number;
  type?: string;
  typeInferred?: boolean;
  gate?: string;
  index: number;
}

export interface RouteDirection {
  kind: DirectionKind;
  tripId: string;
  headsign: string;
  // v1.6.0 — polyline bentuk rute per arah (Google Encoded Polyline
  // presisi 5, terverifikasi dari sampel 7B 4 Des 2026). Bisa kosong
  // (null di API) — pemakai harus fallback ke garis lurus antar halte.
  polyline?: string;
  stops: RouteDirectionStop[];
}

export interface RouteDetail {
  id: string;
  long: string;
  color?: string;
  text?: string;
  price?: string;
  startTime?: string;
  endTime?: string;
  operationalDays?: string[];
  directions: RouteDirection[];
}

export interface PatokanInDirection {
  direction: RouteDirection;
  index: number;
  stop: RouteDirectionStop;
  prev: RouteDirectionStop | null;
  next: RouteDirectionStop | null;
}

export interface BusDirectionClass {
  direction: RouteDirection | null;
  confidence: "sequence" | "next-only" | "headsign" | "none";
  label: string;
}

function pick(obj: unknown, keys: string[]): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const rec = obj as Record<string, unknown>;
  for (const k of keys) if (rec[k] !== undefined) return rec[k];
  return undefined;
}

function asStr(v: unknown): string {
  return v === undefined || v === null ? "" : String(v);
}

function asNum(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return isNaN(n) ? undefined : n;
}

// stop_gates di API berbentuk { "G00299": "G00299" } (satu kunci) atau
// {} bila tidak ada gate arah. Ambil kunci pertama, atau null.
export function gateOf(stop: unknown): string | undefined {
  const g = pick(stop, ["stop_gates", "gates"]);
  if (g && typeof g === "object") {
    const keys = Object.keys(g as Record<string, unknown>);
    if (keys.length) return keys[0];
  }
  const single = pick(stop, ["gate", "gate_code"]);
  return single !== undefined ? String(single) : undefined;
}

export function typeOfRouteStop(stop: unknown, code: string): { type?: string; inferred: boolean } {
  const t = pick(stop, ["bus_stop_type", "stop_type", "type"]);
  if (t !== undefined && String(t).trim()) return { type: String(t), inferred: false };
  if (/^H/i.test(code)) return { type: "halte", inferred: true };
  if (/^B/i.test(code)) return { type: "bus_stop", inferred: true };
  return { type: undefined, inferred: false };
}

function parseDirection(kind: DirectionKind, sec: unknown): RouteDirection | null {
  if (!sec || typeof sec !== "object") return null;
  const rawStops = pick(sec, ["stops"]);
  if (!Array.isArray(rawStops)) return null;
  const stops: RouteDirectionStop[] = rawStops
    .map((s, i) => {
      const code = asStr(pick(s, ["stop_id", "code", "stop_code"])).toUpperCase();
      if (!code) return null;
      const { type, inferred } = typeOfRouteStop(s, code);
      return {
        code,
        name: asStr(pick(s, ["stop_name", "name"])) || code,
        lat: asNum(pick(s, ["stop_lat", "lat"])),
        lon: asNum(pick(s, ["stop_lon", "lon"])),
        type,
        typeInferred: inferred || undefined,
        gate: gateOf(s),
        index: i,
      } as RouteDirectionStop;
    })
    .filter((s): s is RouteDirectionStop => s !== null);
  return {
    kind,
    tripId: asStr(pick(sec, ["trip_id", "tripId"])),
    headsign: asStr(pick(sec, ["headsign"])) || "",
    polyline: asStr(pick(sec, ["polyline"])) || undefined,
    stops,
  };
}

// Menerima respons mentah BE (data langsung) maupun bentuk terbungkus
// { data: {...} } dari /v2/route. Mengembalikan null bila tidak ada
// arah apa pun yang bisa diparsing.
export function parseRouteDetail(raw: unknown): RouteDetail | null {
  if (!raw || typeof raw !== "object") return null;
  let data = raw as Record<string, unknown>;
  const inner = (data as Record<string, unknown>).data;
  if (inner && typeof inner === "object" && (inner as Record<string, unknown>).route) data = inner as Record<string, unknown>;
  const route = (data.route && typeof data.route === "object" ? (data.route as Record<string, unknown>) : {}) as Record<string, unknown>;
  const directions: RouteDirection[] = [];
  for (const kind of ["inbound", "outbound", "loop"] as DirectionKind[]) {
    const d = parseDirection(kind, (data as Record<string, unknown>)[kind]);
    if (d) directions.push(d);
  }
  if (!directions.length) return null;
  const daysRaw = route.operational_days;
  const operationalDays = Array.isArray(daysRaw)
    ? daysRaw.map(String)
    : daysRaw && typeof daysRaw === "object"
      ? Object.entries(daysRaw as Record<string, unknown>)
          .filter(([, v]) => v === true)
          .map(([k]) => k)
      : undefined;
  return {
    id: asStr(route.route_short_name || route.route_id) || "",
    long: asStr(route.route_long_name) || "",
    color: route.route_color !== undefined ? String(route.route_color) : undefined,
    text: route.route_text_color !== undefined ? String(route.route_text_color) : undefined,
    price: route.price !== undefined ? String(route.price) : undefined,
    startTime: route.start_time !== undefined ? String(route.start_time) : undefined,
    endTime: route.end_time !== undefined ? String(route.end_time) : undefined,
    operationalDays,
    directions,
  };
}

export function findPatokan(detail: RouteDetail, refCode: string): PatokanInDirection[] {
  const code = refCode.toUpperCase();
  const out: PatokanInDirection[] = [];
  for (const direction of detail.directions) {
    const idx = direction.stops.findIndex((s) => s.code === code);
    if (idx === -1) continue;
    out.push({
      direction,
      index: idx,
      stop: direction.stops[idx],
      prev: idx > 0 ? direction.stops[idx - 1] : null,
      next: idx + 1 < direction.stops.length ? direction.stops[idx + 1] : null,
    });
  }
  return out;
}

export function kindLabel(kind: DirectionKind): string {
  return kind === "inbound" ? "Inbound" : kind === "outbound" ? "Outbound" : "Loop";
}

// Label tampilan satu arah: "Inbound • Ragunan via Semanggi (6B-R07)".
// Trip_id ditampilkan bila ada, karena headsign saja bisa ambigu
// (mis. "Ragunan" dipakai 6, 6A, 6B, 6H, 6M sekaligus).
export function directionLabel(d: RouteDirection): string {
  const base = `${kindLabel(d.kind)} • ${d.headsign || "-"}`;
  return d.tripId ? `${base} (${d.tripId})` : base;
}

// v1.3.3 — label arah untuk satu BUS live: trip_id LIVE bus itu
// mengalahkan tripId API per arah bila ada. Alasan: API hanya memberi
// SATU trip per arah, sedangkan bus live bisa jalan trip varian/pendek
// — menampilkan tripId arah sebagai trip bus itu adalah klaim yang
// salah. Bila pesan live tidak membawa trip_id, fallback ke tripId arah
// (label lama, tetap dilabeli sumber klasifikasi di App).
export function directionLabelForBus(d: RouteDirection, liveTripId?: string): string {
  const base = `${kindLabel(d.kind)} • ${d.headsign || "-"}`;
  const tid = liveTripId || d.tripId;
  return tid ? `${base} (${tid})` : base;
}

// Klasifikasi bus live ke satu arah rute, dari bukti terkuat ke terlemah:
// 1. sequence: prev DAN next bus berurutan di satu arah (prev idx+1 == next idx).
// 2. next-only: hanya next bus yang ada di satu arah (dan tidak di arah lain).
// 3. headsign: trip_headsign bus cocok (substring, dua arah) dengan headsign arah.
// Bila next ada di DUA arah sekaligus (mis. halte bersama), sequence yang
// memutuskan; bila sequence pun tidak ada, kembalikan "none" — jangan menebak.
// Kode publik saja TIDAK selalu cukup: beberapa halte arah berlawanan
// memakai kode sama dengan nama berbeda, mis. Denpasar Arah Timur vs
// Denpasar Arah Barat, keduanya H00109S di rute 6B. Bila kode cocok di
// dua arah, nama halte pesan live dipakai sebagai pemutus: cocok persis
// (atau substring) dengan nama halte arah itu saja yang menang.
function disambiguateByName(
  candidates: RouteDirection[],
  busStop: { code?: string; name?: string; raw?: string } | null,
): RouteDirection | null {
  if (!busStop || candidates.length < 2) return null;
  const busName = (busStop.name || busStop.raw || "").toLowerCase();
  if (!busName) return null;
  const code = busStop.code ? busStop.code.toUpperCase() : "";
  const named = candidates.filter((d) => {
    const s = d.stops.find((x) => x.code === code);
    if (!s) return false;
    const n = s.name.toLowerCase();
    return n === busName || n.includes(busName) || busName.includes(n);
  });
  return named.length === 1 ? named[0] : null;
}

export function classifyBusDirection(bus: BusRecord, detail: RouteDetail): BusDirectionClass {
  const prevCode = bus.prevStop?.code ? bus.prevStop.code.toUpperCase() : "";
  const nextCode = bus.nextStop?.code ? bus.nextStop.code.toUpperCase() : "";
  const seqMatches: RouteDirection[] = [];
  const nextMatches: RouteDirection[] = [];
  for (const direction of detail.directions) {
    const idxPrev = prevCode ? direction.stops.findIndex((s) => s.code === prevCode) : -1;
    const idxNext = nextCode ? direction.stops.findIndex((s) => s.code === nextCode) : -1;
    if (idxPrev !== -1 && idxNext === idxPrev + 1) seqMatches.push(direction);
    if (idxNext !== -1) nextMatches.push(direction);
  }
  if (seqMatches.length === 1) return { direction: seqMatches[0], confidence: "sequence", label: directionLabel(seqMatches[0]) };
  if (seqMatches.length > 1) {
    const byName = disambiguateByName(seqMatches, bus.nextStop) || disambiguateByName(seqMatches, bus.prevStop);
    if (byName) return { direction: byName, confidence: "sequence", label: directionLabel(byName) };
    // Urutan yang sama di dua arah (halte bersama, mis. Mampang yang
    // namanya identik di kedua arah) — tidak bisa diputuskan.
    return { direction: null, confidence: "none", label: "Arah tidak dapat dipastikan dari urutan halte" };
  }
  if (nextMatches.length === 1) return { direction: nextMatches[0], confidence: "next-only", label: directionLabel(nextMatches[0]) };
  if (nextMatches.length > 1) {
    const byName = disambiguateByName(nextMatches, bus.nextStop);
    if (byName) return { direction: byName, confidence: "next-only", label: directionLabel(byName) };
  }
  const head = (bus.tripHead || bus.dir?.label || "").toLowerCase();
  if (head) {
    const headMatches = detail.directions.filter((d) => {
      const h = d.headsign.toLowerCase();
      return h.includes(head) || head.includes(h) || (bus.dir?.label ? h.includes(bus.dir.label.toLowerCase()) : false);
    });
    if (headMatches.length === 1) return { direction: headMatches[0], confidence: "headsign", label: directionLabel(headMatches[0]) };
  }
  return { direction: null, confidence: "none", label: "Arah tidak dapat dipastikan" };
}

export function confidenceLabel(c: BusDirectionClass["confidence"]): string {
  switch (c) {
    case "sequence":
      return "dari urutan halte rute";
    case "next-only":
      return "dari halte berikut di rute";
    case "headsign":
      return "dari trip_headsign";
    default:
      return "tidak dapat dipastikan";
  }
}
