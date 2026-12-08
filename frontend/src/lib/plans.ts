// Rencana perjalanan tersimpan — Slide ke-4 "Rencana" (v1.10.0, issue #25).
// "Rencana" = rencana perjalanan; tiap rencana = beberapa leg + halte
// tujuan akhir (info "turun di …", bukan leg live). Tiap leg = halte
// naik + rute-rute + arah PER RUTE (headsign — wajib per-rute, karena
// headsign 6/6A/6H berbeda: "Galunggung" / "Balai Kota via Kuningan" /
// "Senen"; arah kosong = tanpa filter arah).
//
// Penyimpanan: localStorage, kunci `tjPlans` (JSON array, pola
// `tjHiddenCols`) + `tjActivePlanId` (pola `tjSelected*`). Semua akses
// dibungkus try/catch (abaikan bila gagal, seperti pola lain di App).
// Modul ini TANPA dependensi React/DOM supaya bisa diuji murni.

export interface PlanRoute {
  code: string;
  /** Headsign arah yang harus cocok (klasifikasi dari detail rute). Kosong = semua arah. */
  direction?: string;
  /** v1.10.4 (issue #33, Opsi B) — tujuan yang harus cocok dengan
      `tripHead` live bus (headsign tujuan trip). Dipilih pengguna di
      form edit (dropdown "Tujuan" per rute); kosong = tanpa filter
      tujuan (semua bus rute itu lolos cek ini). Dipakai membedakan
      bus penaikan vs penurunan saja: mis. 6K di Kuningan, tujuan
      "Karet" = penaikan (lanjut ke Mega Kuningan), "Kuningan" =
      penurunan doang (trip berakhir di Kuningan). */
  destination?: string;
}

export interface PlanLeg {
  id: string;
  stopCode: string;
  stopName: string;
  /** Ikon emoji kustom untuk halte naik leg ini (v1.10.2, issue #29):
      diatur pengguna di form edit; opsional. Dipakai HANYA di kartu
      ringkas Home Rencana (menggantikan nama halte tujuan/transfer
      supaya singkat); di Detail Rencana tampil nama halte lengkap. */
  icon?: string;
  routes: PlanRoute[];
}

export interface PlanDestination {
  stopCode: string;
  stopName: string;
  /** Ikon emoji kustom untuk halte tujuan (v1.10.2, issue #29) —
      sama seperti `icon` di PlanLeg (hanya tampil di Home Rencana). */
  icon?: string;
}

export interface TravelPlan {
  id: string;
  name: string;
  legs: PlanLeg[];
  destination: PlanDestination;
  /** v1.10.12 (issue #49) — fetch data live rencana ini on/off
      (switch di kartu Home, hemat kuota). Undefined = ON (rencana
      lama tanpa field tetap mengambil data — fail-open). */
  fetchEnabled?: boolean;
}

export const PLANS_KEY = "tjPlans";
export const ACTIVE_PLAN_KEY = "tjActivePlanId";
export const DEFAULT_PLAN_ID = "plan-default-kerja";

// Arah terverifikasi dari data rute 6 Des 2026 (lihat plan file):
// 6 outbound "Galunggung" (route-6.json), 6A outbound "Balai Kota via
// Kuningan" (route-6A.json), 6H INBOUND "Senen" (live GET /v2/route/6H),
// 6K loop "Kuningan dan Karet" (live GET /v2/route/6K). 6B TIDAK
// melayani Kuningan — jangan masukkan.
export const DEFAULT_PLANS: TravelPlan[] = [
  {
    id: DEFAULT_PLAN_ID,
    name: "Kerja — Mampang → Mega Kuningan",
    legs: [
      {
        id: "leg-default-1",
        stopCode: "H00123P",
        stopName: "Mampang Prapatan",
        routes: [
          { code: "6", direction: "Galunggung" },
          { code: "6A", direction: "Balai Kota via Kuningan" },
          { code: "6H", direction: "Senen" },
        ],
      },
      {
        id: "leg-default-2",
        stopCode: "H00043P",
        stopName: "Kuningan",
        icon: "🟡",
        // v1.10.4 (issue #33) — tujuan default "Karet": bus 6K yang
        // bisa dinaiki di Kuningan tujuannya Karet (lanjut ke Mega
        // Kuningan); yang tujuannya Kuningan hanya penurunan doang.
        routes: [{ code: "6K", direction: "Kuningan dan Karet", destination: "Karet" }],
      },
    ],
    destination: { stopCode: "B02396P", stopName: "Mega Kuningan", icon: "💼" },
  },
];

function clonePlans(plans: TravelPlan[]): TravelPlan[] {
  return JSON.parse(JSON.stringify(plans)) as TravelPlan[];
}

export function newPlanId(): string {
  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function newLegId(): string {
  return `leg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

/** Ikon emoji kustom (v1.10.2): trim; kosong/bukan string -> undefined
    (tidak ada ikon); dibatasi 8 code point supaya tetap satu ikon
    singkat (emoji majemuk ZWJ masih muat). Dipakai sanitasi data
    tersimpan DAN input form (PlanSlide) supaya aturannya satu. */
export function sanitizeIcon(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (t.length === 0) return undefined;
  return Array.from(t).slice(0, 8).join("");
}

function sanitizeRoute(raw: unknown): PlanRoute | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isNonEmptyString(r.code)) return null;
  const out: PlanRoute = { code: (r.code as string).trim().toUpperCase() };
  if (isNonEmptyString(r.direction)) out.direction = (r.direction as string).trim();
  if (isNonEmptyString(r.destination)) out.destination = (r.destination as string).trim();
  return out;
}

function sanitizeLeg(raw: unknown): PlanLeg | null {
  if (typeof raw !== "object" || raw === null) return null;
  const l = raw as Record<string, unknown>;
  if (!isNonEmptyString(l.stopCode)) return null;
  if (!Array.isArray(l.routes)) return null;
  const routes = l.routes.map(sanitizeRoute).filter((r): r is PlanRoute => r !== null);
  if (routes.length === 0) return null;
  const icon = sanitizeIcon(l.icon);
  return {
    id: isNonEmptyString(l.id) ? (l.id as string) : newLegId(),
    stopCode: (l.stopCode as string).trim().toUpperCase(),
    stopName: isNonEmptyString(l.stopName) ? (l.stopName as string).trim() : (l.stopCode as string).trim().toUpperCase(),
    ...(icon !== undefined ? { icon } : {}),
    routes,
  };
}

function sanitizePlan(raw: unknown): TravelPlan | null {
  if (typeof raw !== "object" || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (!isNonEmptyString(p.name)) return null;
  if (!Array.isArray(p.legs)) return null;
  const legs = p.legs.map(sanitizeLeg).filter((l): l is PlanLeg => l !== null);
  if (legs.length === 0) return null;
  const d = p.destination as Record<string, unknown> | undefined;
  if (typeof d !== "object" || d === null) return null;
  if (!isNonEmptyString(d.stopCode) || !isNonEmptyString(d.stopName)) return null;
  const destIcon = sanitizeIcon(d.icon);
  return {
    id: isNonEmptyString(p.id) ? (p.id as string) : newPlanId(),
    name: (p.name as string).trim(),
    legs,
    destination: {
      stopCode: (d.stopCode as string).trim().toUpperCase(),
      stopName: (d.stopName as string).trim(),
      ...(destIcon !== undefined ? { icon: destIcon } : {}),
    },
    // v1.10.12 (issue #49) — field fetchEnabled SPARSE: hanya
    // `false` eksplisit yang disimpan; tanpa field = ON (default
    // via isPlanFetchEnabled). Supaya round-trip simpan/muat tidak
    // mengubah bentuk data rencana lama.
    ...(p.fetchEnabled === false ? { fetchEnabled: false } : {}),
  };
}

/** Validasi + bersihkan data mentah (dari storage). Entri cacat dibuang, jangan crash. */
export function sanitizePlans(raw: unknown): TravelPlan[] {
  if (!Array.isArray(raw)) return clonePlans(DEFAULT_PLANS);
  const plans = raw.map(sanitizePlan).filter((p): p is TravelPlan => p !== null);
  return plans.length === 0 ? clonePlans(DEFAULT_PLANS) : plans;
}

function readStorage(key: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (typeof localStorage === "undefined") return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Abaikan (pola yang sama seperti kunci localStorage lain).
  }
}

/** Muat rencana tersimpan; kosong/rusak → salinan rencana default. */
export function loadPlans(): TravelPlan[] {
  const raw = readStorage(PLANS_KEY);
  if (raw === null) return clonePlans(DEFAULT_PLANS);
  try {
    return sanitizePlans(JSON.parse(raw) as unknown);
  } catch {
    return clonePlans(DEFAULT_PLANS);
  }
}

export function savePlans(plans: TravelPlan[]): void {
  writeStorage(PLANS_KEY, JSON.stringify(plans));
}

export function loadActivePlanId(): string | null {
  const v = readStorage(ACTIVE_PLAN_KEY);
  return v !== null && v.trim().length > 0 ? v : null;
}

export function saveActivePlanId(id: string | null): void {
  writeStorage(ACTIVE_PLAN_KEY, id);
}

/** Rencana aktif; fallback ke rencana pertama bila id tidak cocok. */
export function resolveActivePlan(plans: TravelPlan[], activeId: string | null): TravelPlan {
  if (plans.length === 0) return clonePlans(DEFAULT_PLANS)[0];
  return plans.find((p) => p.id === activeId) ?? plans[0];
}

export function findPlan(plans: TravelPlan[], id: string | null): TravelPlan | null {
  if (id === null) return null;
  return plans.find((p) => p.id === id) ?? null;
}

/** Union kode rute semua leg (dedupe, urutan leg) — untuk topik MQTT. */
export function planRouteCodes(plan: TravelPlan): string[] {
  const out: string[] = [];
  for (const leg of plan.legs) {
    for (const r of leg.routes) {
      if (!out.includes(r.code)) out.push(r.code);
    }
  }
  return out;
}

/** Union kode rute SEMUA rencana tersimpan (v1.10.2) — topik MQTT
    Home Rencana: gabungan rute semua rencana, bukan hanya satu. */
export function allPlanRouteCodes(plans: TravelPlan[]): string[] {
  const out: string[] = [];
  for (const p of plans) {
    for (const c of planRouteCodes(p)) {
      if (!out.includes(c)) out.push(c);
    }
  }
  return out;
}

/** v1.10.12 (issue #49) — apakah rencana ini mengambil data live
    (switch fetch di kartu). Undefined (rencana lama) = ON
    (fail-open — jangan matikan data hanya karena field tidak ada). */
export function isPlanFetchEnabled(plan: TravelPlan): boolean {
  return plan.fetchEnabled !== false;
}

/** Union kode rute rencana yang fetch-nya ON saja (v1.10.12) —
    topik MQTT mode Rencana; rencana OFF tidak ikut (hemat kuota). */
export function enabledPlanRouteCodes(plans: TravelPlan[]): string[] {
  return allPlanRouteCodes(plans.filter(isPlanFetchEnabled));
}

/** Pindah rencana dalam daftar (v1.10.12, tombol ≡): pindahkan
    rencana `id` ke indeks `toIndex` (dibatasi 0..n-1); id tidak ada
    atau indeks sama → salinan baru apa adanya (tanpa mutasi). */
export function movePlan(plans: TravelPlan[], id: string, toIndex: number): TravelPlan[] {
  const from = plans.findIndex((p) => p.id === id);
  if (from === -1) return [...plans];
  const clamped = Math.max(0, Math.min(toIndex, plans.length - 1));
  if (clamped === from) return [...plans];
  const next = [...plans];
  const [moved] = next.splice(from, 1);
  next.splice(clamped, 0, moved);
  return next;
}
