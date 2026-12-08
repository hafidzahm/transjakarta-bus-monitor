// Home Rencana + Detail Rencana (v1.10.2, issue #29).
// Home: daftar kartu hero (v1.10.9, issue #43) — satu kartu per
// rencana: judul + menu ⋮ (Ubah/Hapus), leg pertama hero (ETA besar +
// "Tiba tujuan ~HH:MM"), leg berikut baris ringkas (pill rute + ETA +
// jam tiba). Tanpa bus: semua pill rute leg + "—", tanpa jam tiba.
// Ikon tujuan tampil sekali per kartu (di hero leg pertama). Ketuk
// kartu -> Detail. v1.10.11 (issue #47, Opsi E) — baris asal → tujuan
// dan pill peran (PENAIKAN/PENURUNAN) DIHAPUS dari kartu Home;
// tujuan + info peran hanya tampil di Detail Rencana / Detail Bus.
// v1.10.10 (issue #45) — subhead + state kosong Rencana jujur soal
// koneksi: prop `connected` dari App; "Live" hanya bila tersambung,
// bila putus tampil "Tidak tersambung" + petunjuk periksa koneksi.
// Detail: nomor bus, ikon rute, 3 bus per leg + estimasi per bus
// (jam tiba di halte tujuan leg itu); tiap baris bus bisa diklik ke
// Detail Bus. Form (mode ubah): nama rencana, tujuan, tiap leg
// (halte via RefSearch, ikon emoji, tambah rute via RouteSearch,
// arah per rute via <select>, hapus leg/rute) — disimpan lewat
// onSavePlan (App yang persist ke localStorage + memperbarui topik
// MQTT). Komponen ini TIDAK menyimpan langsung ke localStorage dan
// TIDAK merender peta.
//
// Catatan: RefSearch/RouteSearch dipakai dengan `idPrefix` unik per
// field (v1.10.0) — id default-nya ("refSearch"/"routeSearch") hanya
// untuk pemakaian tunggal di slide Halte/Rute.
import { Fragment, useEffect, useRef, useState } from "react";
import { ROUTE_INFO, type SeedStop } from "../data/seeds";
import { etaCellForMinutes, fmtClock, terminiForRoute, type BusRecord } from "../lib/bus";
import { goBackEntries, planStateOf, pushPlanHistoryState, replacePlanHistoryState } from "../lib/detailHistory";
import { destEtaOfBus, legDestinationCode, nextBusesForLeg, type BusRole } from "../lib/planEta";
import { isPlanFetchEnabled, movePlan, newLegId, newPlanId, sanitizeIcon, type PlanLeg, type TravelPlan } from "../lib/plans";
import type { RouteDetail } from "../lib/routeDirections";
import type { RouteSearchItem } from "../lib/routes";
import { routeBadge } from "./busCells";
import { RefSearch } from "./RefSearch";
import { RouteSearch } from "./RouteSearch";

export interface PlanSlideProps {
  plans: TravelPlan[];
  /** Rencana yang sedang dibuka di page Detail (null = Home Rencana). */
  detailPlanId: string | null;
  onOpenDetailPlan: (id: string) => void;
  onCloseDetailPlan: () => void;
  onSavePlan: (plan: TravelPlan) => void;
  onDeletePlan: (id: string) => void;
  /** v1.10.12 (issue #49) — susun ulang urutan rencana (tombol ≡):
      App mengganti array + persist ke localStorage. */
  onReorderPlans: (plans: TravelPlan[]) => void;
  stopList: SeedStop[];
  routeList: RouteSearchItem[];
  routesSource: "api" | "seed" | "loading";
  routeDetailsById: Record<string, RouteDetail>;
  buses: BusRecord[];
  /** Status koneksi MQTT dari App (v1.10.10, issue #45) — subhead +
      state kosong Rencana harus jujur: "Live" hanya bila tersambung. */
  connected: boolean;
  onSelectBus: (b: BusRecord) => void;
  now: number;
  onLookupCode: (code: string) => Promise<SeedStop | null>;
  onServerSearch: (query: string) => Promise<SeedStop[]>;
  serverSearching: boolean;
}

function blankPlan(): TravelPlan {
  return {
    id: newPlanId(),
    name: "",
    legs: [{ id: newLegId(), stopCode: "", stopName: "", routes: [] }],
    destination: { stopCode: "", stopName: "" },
  };
}

function clonePlan(plan: TravelPlan): TravelPlan {
  return JSON.parse(JSON.stringify(plan)) as TravelPlan;
}

function isDraftValid(d: TravelPlan): boolean {
  if (d.name.trim() === "") return false;
  if (!d.destination.stopCode) return false;
  if (d.legs.length === 0) return false;
  return d.legs.every((l) => l.stopCode !== "" && l.routes.length > 0);
}

/** Opsi arah per rute: headsign dari detail rute bila termuat, else terminus dari seed. */
function directionOptionsForRoute(
  code: string,
  detailsByRoute: Record<string, RouteDetail>,
): string[] {
  const detail = detailsByRoute[code];
  if (detail) {
    const out: string[] = [];
    for (const d of detail.directions) {
      if (!out.includes(d.headsign)) out.push(d.headsign);
    }
    return out;
  }
  return terminiForRoute(code, ROUTE_INFO);
}

/** Opsi tujuan per rute (v1.10.4, issue #33, Opsi B): terminus dari
    nama panjang rute (seed) — mis. 6K: "Kuningan" dan "Karet"; 6:
    "Ragunan" dan "Galunggung". Fallback ke headsign detail rute bila
    terminus tidak ada. Dipakai dropdown "Tujuan" di form edit
    (terpisah dari arah — arah sudah punya select-nya sendiri).
    Memilih tujuan berarti: hanya bus yang tripHead-nya cocok dengan
    tujuan itu yang ditampilkan untuk rute leg ini. */
function destinationOptionsForRoute(
  code: string,
  detailsByRoute: Record<string, RouteDetail>,
): string[] {
  const termini = terminiForRoute(code, ROUTE_INFO);
  if (termini.length) return termini;
  return directionOptionsForRoute(code, detailsByRoute);
}

function etaNode(etaMin: number, bus: BusRecord, now: number) {
  const c = etaCellForMinutes(etaMin, bus.tsMs, now);
  if (c.display === "none") return <span>-</span>;
  if (c.display === "now") return <span className={`eta-${c.colorCls}`}>Sekarang</span>;
  if (c.display === "clockOnly")
    return <span className={`eta-${c.colorCls}`}>{c.clock}</span>;
  return (
    <span className={`eta-${c.colorCls}`}>
      {c.etaInt} min <span className="small">{c.clock}</span>
    </span>
  );
}

/** Pill peran bus (v1.10.5, issue #35): PENAIKAN hijau (bisa dinaiki)
/ PENURUNAN kuning (hanya turun); null bila peran tidak diketahui
(fail-open, tanpa label yang menyesatkan). */
function rolePill(role: BusRole | undefined) {
  if (!role) return null;
  return (
    <span className={`plan-role-pill plan-role-${role}`}>
      {role === "pickup" ? "PENAIKAN" : "PENURUNAN"}
    </span>
  );
}

/** Ikon SVG kecil (inline) untuk Detail Rencana v1.10.6 (issue #37):
    pensil (Ubah), tempat sampah (Hapus), jam (Realtime), bus (hero). */
function iconPencil() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </svg>
  );
}
function iconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
function iconClock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}
function iconBus() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 6v6" />
      <path d="M15 6v6" />
      <path d="M2 12h19.6" />
      <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" />
      <circle cx="7" cy="18" r="2" />
      <path d="M9 18h5" />
      <circle cx="16" cy="18" r="2" />
    </svg>
  );
}

/** Jam tiba dari ETA menit (v1.10.6): jam dari etaCellForMinutes,
    atau jam sekarang bila ETA "Sekarang"; "—" bila tanpa ETA. */
function arrivalClock(etaMin: number, bus: BusRecord, now: number): string {
  const c = etaCellForMinutes(etaMin, bus.tsMs, now);
  if (c.display === "minutes" || c.display === "clockOnly") return c.clock;
  if (c.display === "now") return fmtClock(now);
  return "—";
}

/** ETA besar hero card (v1.10.6, issue #37): "X min" / "Sekarang" /
    jam bila ≥30 min — pola yang sama seperti etaCellForMinutes. */
function heroEtaText(etaMin: number, bus: BusRecord, now: number): string {
  const c = etaCellForMinutes(etaMin, bus.tsMs, now);
  if (c.display === "none") return "—";
  if (c.display === "now") return "Sekarang";
  if (c.display === "clockOnly") return c.clock;
  return `${c.etaInt} min`;
}

/** Jam tiba di tujuan leg (v1.10.6): "tiba di {nama} {HH:MM}" dari
    now + destEta; "—" bila bus tanpa ETA ke tujuan. Menggantikan
    "est. ke X min" di Detail Rencana. */
function destArrivalText(
  bus: BusRecord,
  destCode: string,
  destName: string,
  now: number,
): string {
  const destEta = destEtaOfBus(bus, destCode);
  if (destEta === null) return `tiba di ${destName} —`;
  return `tiba di ${destName} ${arrivalClock(destEta, bus, now)}`;
}

/** ETA bus pertama di kartu ringkas: teks ringkas (tanpa jam) + warna ETA. */
function firstEtaText(etaMin: number, bus: BusRecord, now: number): { text: string; colorCls?: string } {
  const c = etaCellForMinutes(etaMin, bus.tsMs, now);
  if (c.display === "none") return { text: "—" };
  if (c.display === "now") return { text: "Sekarang", colorCls: c.colorCls };
  if (c.display === "clockOnly") return { text: c.clock ?? "—", colorCls: c.colorCls };
  return { text: `${c.etaInt} min`, colorCls: c.colorCls };
}

/** Label jam tiba di kartu Home (v1.10.12, issue #49, Opsi B):
    leg terakhir → "Tiba tujuan ~HH:MM"; leg lain → "Tiba di {nama
    halte tujuan leg} ~HH:MM" (nama dari halte naik leg berikut).
    Menggantikan label "Tiba tujuan" lama yang menjanjikan sampai
    tujuan akhir padahal itu jam tiba di halte transfer (bukti HP:
    hero Gawe ~17:51 vs leg 2 ~18:46). Null bila tidak ada jam tiba. */
function legArrivalLabel(
  plan: TravelPlan,
  li: number,
  arrivalMin: number | null,
  bus: BusRecord,
  now: number,
): string | null {
  if (arrivalMin === null) return null;
  const clock = arrivalClock(arrivalMin, bus, now);
  if (li >= plan.legs.length - 1) return `Tiba tujuan ~${clock}`;
  const destName = plan.legs[li + 1].stopName;
  return `Tiba di ${destName} ~${clock}`;
}

export function PlanSlide({
  plans,
  detailPlanId,
  onOpenDetailPlan,
  onCloseDetailPlan,
  onSavePlan,
  onDeletePlan,
  onReorderPlans,
  stopList,
  routeList,
  routesSource,
  routeDetailsById,
  buses,
  connected,
  onSelectBus,
  now,
  onLookupCode,
  onServerSearch,
  serverSearching,
}: PlanSlideProps) {
  const [draft, setDraft] = useState<TravelPlan | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // v1.10.6 (issue #37) — menu titik tiga (⋮) di Detail Rencana.
  const [detailMenuOpen, setDetailMenuOpen] = useState(false);
  // v1.10.9 (issue #43) — menu titik tiga (⋮) per kartu Home: satu
  // menu terbuka dalam satu waktu (id kartu, null = semua tertutup).
  const [cardMenuOpenId, setCardMenuOpenId] = useState<string | null>(null);
  // v1.10.12 (issue #49) — pindah urutan kartu (tombol ≡): tekan
  // tahan 3 detik di ≡ → mode drag (kartu terangkat) → geser ke
  // atas/bawah → lepas untuk menaruh. Lepas sebelum 3 detik = tap
  // biasa (tidak terjadi apa-apa). Keyboard TIDAK didukung untuk
  // pindah urutan (hanya drag pointer) — keterbatasan yang dicatat.
  const [dragPlanId, setDragPlanId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; before: boolean } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const dragStartYRef = useRef(0);
  const dragPlanRef = useRef<string | null>(null);
  const cardElsRef = useRef(new Map<string, HTMLElement>());
  const suppressCardClickRef = useRef(false);
  const dropTargetRef = useRef<{ id: string; before: boolean } | null>(null);
  // Timer tahan-3-detik dibersihkan saat unmount supaya tidak bocor.
  // (useEffect HARUS di sini — sebelum early return form/Detail —
  // supaya urutan hooks stabil di semua render.)
  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    };
  }, []);
  // v1.10.3 (issue #31) — entri history untuk form Edit Rencana
  // (tombol back HP), pola yang sama seperti Detail Bus (v1.9.5):
  // buka form -> pushState { tjPlanEdit: draftId }; popstate -> tutup
  // form dulu (kembali ke Detail bila dibuka dari sana, atau ke
  // daftar bila dibuka dari daftar). Urutan back: Edit -> Detail ->
  // daftar Rencana -> (baru keluar aplikasi di tampilan utama).
  // Ref (bukan state) supaya handler popstate tidak stale; cermin
  // draft supaya handler selalu membaca nilai kini.
  const planEditHistoryRef = useRef(false); // entry Edit ada di stack?
  const draftRef = useRef<TravelPlan | null>(null);
  draftRef.current = draft;
  const openDraft = (d: TravelPlan) => {
    draftRef.current = d;
    setDraft(d);
    // Satu entry history per form (replace bila sudah ada).
    if (planEditHistoryRef.current) replacePlanHistoryState({ tjPlanEdit: d.id });
    else planEditHistoryRef.current = pushPlanHistoryState({ tjPlanEdit: d.id });
  };
  const closeDraftViaUI = () => {
    // Mekanisme B (seperti closeDetail/closePlanDetail): state
    // dibersihkan langsung, lalu pop entri history supaya tidak basi.
    // Bila pushState dulu gagal (entry tidak ada), jangan panggil
    // history.back().
    const hadEntry = planEditHistoryRef.current;
    planEditHistoryRef.current = false;
    draftRef.current = null;
    setDraft(null);
    if (hadEntry) goBackEntries(1);
  };
  // v1.10.3 — tombol back HP/browser di form Edit: popstate menutup
  // form (tanpa history.back() — kita sudah sedang kembali). Bila
  // state baru masih entry Edit (tidak mungkin saat pop, tapi aman),
  // form tetap terbuka.
  useEffect(() => {
    const h = (e: PopStateEvent) => {
      if (!draftRef.current) return;
      const st = planStateOf(e.state);
      if (st && st.tjPlanEdit) return;
      planEditHistoryRef.current = false;
      draftRef.current = null;
      setDraft(null);
    };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, []);

  // v1.10.2 (Bug A, issue #29) — teruskan stop LENGKAP dari stopList
  // (bawa lat/lon bila ada) sebagai refStop RefSearch, supaya
  // refDisplay tidak menambahkan "(tanpa koordinat)" untuk halte yang
  // sebenarnya punya koordinat. Halte yang memang tanpa koordinat
  // (mis. Mampang 10) tetap mendapat suffix itu.
  const fullStop = (code: string, name: string): SeedStop => {
    if (!code) return { code: "—", name };
    return stopList.find((s) => s.code === code) ?? { code, name };
  };

  const updateLeg = (legId: string, fn: (l: PlanLeg) => PlanLeg) => {
    setDraft((d) =>
      d ? { ...d, legs: d.legs.map((l) => (l.id === legId ? fn(l) : l)) } : d,
    );
  };

  // v1.10.10 (issue #45) — status koneksi jujur di Rencana: label
  // "Live" dulu statis (selalu hijau) walau MQTT putus; kini mengikuti
  // `connected` dari App (state yang sama dengan titik koneksi Halte).
  // Dipakai di kedua subhead (tanpa rencana dan dengan rencana).
  const connStatus = connected ? (
    <span className="plan-list-live">
      <span className="plan-live-dot" aria-hidden="true" /> Live
    </span>
  ) : (
    <span className="plan-list-live plan-list-live-off">
      <span className="plan-live-dot plan-live-dot-off" aria-hidden="true" /> Tidak tersambung
    </span>
  );

  // --- Empty state: belum ada rencana sama sekali ---
  if (plans.length === 0 && !draft) {
    return (
      <div>
        <p className="plan-list-subhead small">
          {`Belum ada rencana • diperbarui ${fmtClock(now)} `}
          {connStatus}
        </p>
        <p className="small">
          Belum ada rencana perjalanan. Buat rencana pertamamu — mis. perjalanan kerja
          Mampang → Kuningan → Mega Kuningan.
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => openDraft(blankPlan())}>
            Buat rencana
          </button>
        </div>
      </div>
    );
  }

  // --- Mode ubah (form) ---
  if (draft) {
    const valid = isDraftValid(draft);
    return (
      <div>
        <label className="filter-label" htmlFor="planName">
          Nama rencana:
        </label>
        <div className="ref-row">
          <input
            id="planName"
            type="text"
            value={draft.name}
            autoComplete="off"
            placeholder="mis. Kerja — Mampang → Mega Kuningan"
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>

        <div className="plan-form-dest">
          <RefSearch
            idPrefix="plan-dest"
            stopList={stopList}
            refStop={fullStop(draft.destination.stopCode, draft.destination.stopName || "Pilih halte tujuan")}
            onSelect={(stop) =>
              setDraft({
                ...draft,
                destination: { ...draft.destination, stopCode: stop.code, stopName: stop.name },
              })
            }
            onLookupCode={onLookupCode}
            onServerSearch={onServerSearch}
            serverSearching={serverSearching}
            showServerSearchButton={false}
          />
          <div className="ref-row">
            <label className="filter-label" htmlFor="plan-dest-icon">
              Ikon halte tujuan (emoji):
            </label>
            <input
              id="plan-dest-icon"
              type="text"
              value={draft.destination.icon ?? ""}
              autoComplete="off"
              placeholder="💼"
              maxLength={10}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  destination: { ...draft.destination, icon: sanitizeIcon(e.target.value) },
                })
              }
            />
          </div>
          <p className="small">Turun di halte ini (langkah terakhir, tanpa ETA live).</p>
        </div>

        {draft.legs.map((leg, li) => (
          <div className="plan-form-leg" key={leg.id}>
            <div className="plan-leg-head">Leg {li + 1}</div>
            <RefSearch
              idPrefix={`plan-leg-${li}-stop`}
              stopList={stopList}
              refStop={fullStop(leg.stopCode, leg.stopName || "Pilih halte naik")}
              onSelect={(stop) =>
                updateLeg(leg.id, (l) => ({ ...l, stopCode: stop.code, stopName: stop.name }))
              }
              onLookupCode={onLookupCode}
              onServerSearch={onServerSearch}
              serverSearching={serverSearching}
              showServerSearchButton={false}
            />
            <div className="ref-row">
              <label className="filter-label" htmlFor={`plan-leg-${li}-icon`}>
                Ikon halte naik Leg {li + 1} (emoji):
              </label>
              <input
                id={`plan-leg-${li}-icon`}
                type="text"
                value={leg.icon ?? ""}
                autoComplete="off"
                placeholder="🟡"
                maxLength={10}
                onChange={(e) =>
                  updateLeg(leg.id, (l) => ({ ...l, icon: sanitizeIcon(e.target.value) }))
                }
              />
            </div>
            <div className="chips">
              {leg.routes.map((r) => (
                <span key={r.code} className="plan-leg-route">
                  {routeBadge(r.code)}
                  <select
                    aria-label={`Arah rute ${r.code} (Leg ${li + 1})`}
                    value={r.direction ?? ""}
                    onChange={(e) =>
                      updateLeg(leg.id, (l) => ({
                        ...l,
                        routes: l.routes.map((x) =>
                          x.code === r.code
                            ? { ...x, direction: e.target.value || undefined }
                            : x,
                        ),
                      }))
                    }
                  >
                    <option value="">Semua arah</option>
                    {directionOptionsForRoute(r.code, routeDetailsById).map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  {/* v1.10.4 (issue #33, Opsi B) — dropdown "Tujuan":
                      hanya bus yang tripHead-nya cocok dengan tujuan
                      ini yang ditampilkan untuk rute leg ini (mis. 6K
                      di Kuningan: "Karet" = penaikan, "Kuningan" =
                      penurunan doang). Kosong = semua tujuan. */}
                  <select
                    aria-label={`Tujuan rute ${r.code} (Leg ${li + 1})`}
                    value={r.destination ?? ""}
                    onChange={(e) =>
                      updateLeg(leg.id, (l) => ({
                        ...l,
                        routes: l.routes.map((x) =>
                          x.code === r.code
                            ? { ...x, destination: e.target.value || undefined }
                            : x,
                        ),
                      }))
                    }
                  >
                    <option value="">Semua tujuan</option>
                    {destinationOptionsForRoute(r.code, routeDetailsById).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Hapus rute ${r.code} dari Leg ${li + 1}`}
                    onClick={() =>
                      updateLeg(leg.id, (l) => ({
                        ...l,
                        routes: l.routes.filter((x) => x.code !== r.code),
                      }))
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <RouteSearch
              key={`plan-leg-${li}-route-${leg.routes.length}`}
              idPrefix={`plan-leg-${li}-route`}
              routes={routeList}
              selected={null}
              routesSource={routesSource}
              onSelect={(item) => {
                if (leg.routes.some((x) => x.code === item.id)) return;
                updateLeg(leg.id, (l) => ({
                  ...l,
                  routes: [...l.routes, { code: item.id }],
                }));
              }}
            />
            <div className="btn-row">
              <button
                type="button"
                className="btn"
                disabled={draft.legs.length === 1}
                onClick={() =>
                  setDraft({ ...draft, legs: draft.legs.filter((l) => l.id !== leg.id) })
                }
              >
                Hapus leg
              </button>
            </div>
          </div>
        ))}

        <div className="btn-row">
          <button
            type="button"
            className="btn"
            onClick={() =>
              setDraft({ ...draft, legs: [...draft.legs, { id: newLegId(), stopCode: "", stopName: "", routes: [] }] })
            }
          >
            Tambah leg
          </button>
        </div>

        {!valid && (
          <p className="small">
            Lengkapi nama, halte tujuan, dan tiap leg (halte naik + minimal 1 rute) untuk
            menyimpan.
          </p>
        )}
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!valid}
            onClick={() => {
              onSavePlan(draft);
              closeDraftViaUI();
            }}
          >
            Simpan rencana
          </button>
          <button type="button" className="btn" onClick={() => closeDraftViaUI()}>
            Batal
          </button>
        </div>
      </div>
    );
  }

  // --- Page Detail Rencana (v1.10.6, issue #37: layout timeline) ---
  const detailPlan = detailPlanId ? plans.find((p) => p.id === detailPlanId) ?? null : null;
  if (detailPlan) {
    const confirming = confirmDeleteId === detailPlan.id;
    // v1.10.12 (issue #49) — rencana OFF: Detail tidak memakai data
    // live sama sekali (semua leg tampil kosong + pesan "Jeda").
    const detailBuses = isPlanFetchEnabled(detailPlan) ? buses : [];
    const detailEnabled = isPlanFetchEnabled(detailPlan);
    // Menu titik tiga (⋮): Ubah/Hapus disembunyikan di sini (v1.10.6).
    // Tutup menu selalu mereset konfirmasi Hapus dua langkah.
    const closeDetailMenu = () => {
      setDetailMenuOpen(false);
      setConfirmDeleteId(null);
    };
    return (
      <div className="plan-detail">
        <div className="btn-row">
          <button type="button" className="btn plan-detail-back" onClick={onCloseDetailPlan}>
            ← Kembali
          </button>
        </div>
        <div className="plan-detail-head">
          <h3>{detailPlan.name}</h3>
          <div className="plan-detail-menu">
            <button
              type="button"
              className="btn plan-menu-btn"
              aria-label="Menu rencana"
              aria-haspopup="menu"
              aria-expanded={detailMenuOpen}
              onClick={() => {
                if (detailMenuOpen) closeDetailMenu();
                else setDetailMenuOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && detailMenuOpen) {
                  e.preventDefault();
                  closeDetailMenu();
                }
              }}
            >
              ⋮
            </button>
            {detailMenuOpen && (
              <>
                <div
                  className="plan-menu-scrim"
                  aria-hidden="true"
                  onClick={closeDetailMenu}
                />
                <div
                  className="plan-menu"
                  role="menu"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      closeDetailMenu();
                    }
                  }}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeDetailMenu();
                      openDraft(clonePlan(detailPlan));
                    }}
                  >
                    {iconPencil()} Ubah
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      if (confirming) {
                        onDeletePlan(detailPlan.id);
                        closeDetailMenu();
                        onCloseDetailPlan();
                      } else {
                        setConfirmDeleteId(detailPlan.id);
                      }
                    }}
                  >
                    {iconTrash()} {confirming ? "Yakin hapus?" : "Hapus"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="plan-timeline">
          {detailPlan.legs.map((leg, li) => {
            const destCode = legDestinationCode(detailPlan, li);
            // Nama tujuan leg: halte naik leg berikut, atau tujuan akhir rencana.
            const destName =
              li + 1 < detailPlan.legs.length
                ? detailPlan.legs[li + 1].stopName
                : detailPlan.destination.stopName;
            // v1.10.3 — teruskan destCode: bus penurunan saja dikecualikan
            // (juga di Detail, bukan hanya kartu ringkas).
            // v1.10.12 — rencana OFF: detailBuses kosong (tanpa data live).
            const next = nextBusesForLeg(detailBuses, leg, routeDetailsById, destCode);
            const first = next[0];
            const rest = next.slice(1);
            return (
              <div className="plan-timeline-leg" key={leg.id}>
                <div className="plan-timeline-node">
                  <span
                    className={`plan-timeline-dot plan-timeline-dot-${li === 0 ? "start" : "transfer"}`}
                    aria-hidden="true"
                  />
                  <span className="plan-timeline-stop">
                    {li === 0
                      ? leg.stopName
                      : `${leg.stopName} — transfer ke rute ${leg.routes.map((r) => r.code).join(", ")}`}
                  </span>
                </div>
                <div className="plan-timeline-content">
                  {/* v1.10.8 (issue #41) — daftar rute samakan dengan
                      mockup: pill-pil sebaris + arah sebagai daftar
                      panah di bawahnya (urutan sama dengan pill). */}
                  <div className="plan-leg-routes">
                    <div className="plan-leg-pills">
                      {leg.routes.map((r) => (
                        <span key={r.code}>{routeBadge(r.code)}</span>
                      ))}
                    </div>
                    <div className="plan-leg-directions">
                      {leg.routes.map((r) => (
                        <div key={r.code} className="plan-leg-direction small">
                          → {r.direction ? `arah ${r.direction}` : "semua arah"}
                        </div>
                      ))}
                    </div>
                  </div>
                  {next.length === 0 ? (
                    <p className="small">
                      {!detailEnabled ? (
                        <>Jeda — fetch data rencana ini dimatikan.</>
                      ) : connected ? (
                        <>
                          Belum ada bus live {leg.routes.map((r) => r.code).join(", ")} — menunggu
                          pesan pertama.
                        </>
                      ) : (
                        <>
                          Belum ada bus live {leg.routes.map((r) => r.code).join(", ")} — tidak
                          tersambung, periksa koneksi internet.
                        </>
                      )}
                    </p>
                  ) : (
                    <div className="plan-hero">
                      <div
                        className="plan-hero-main bus-row-clickable"
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectBus(first.bus)}
                        onKeyDown={(e: React.KeyboardEvent) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectBus(first.bus);
                          }
                        }}
                      >
                        <div className="plan-hero-top">
                          <span className="plan-hero-badge">TERCEPAT</span>
                          <span className="plan-hero-live">{iconClock()} Realtime</span>
                        </div>
                        <div className="plan-hero-eta">
                          {heroEtaText(first.etaMin, first.bus, now)}
                        </div>
                        <div className="plan-hero-bus">
                          {/* v1.10.7 — pill koridor per bus: rute menentukan
                              gate naik (beda koridor beda gate). */}
                          {routeBadge(first.bus.route)} {iconBus()} {first.bus.bodyNo || "-"}
                        </div>
                        {/* v1.10.5 — pill peran; etaMin sudah ETA naik
                            (keberangkatan) untuk bus PENAIKAN. Hero hanya
                            menampilkan pill bila PENURUNAN (peringatan);
                            PENAIKAN tidak perlu pill (bus tercepat yang
                            tampil di sini sudah pasti bisa dinaiki). */}
                        {first.role === "dropoff" && rolePill(first.role)}
                        <div className="small">
                          tiba {arrivalClock(first.etaMin, first.bus, now)}
                        </div>
                        <div className="small">
                          {destArrivalText(first.bus, destCode, destName, now)}
                        </div>
                      </div>
                      {rest.map(({ bus, etaMin, role }) => (
                        <div
                          className="plan-mini-row bus-row-clickable"
                          key={bus.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectBus(bus)}
                          onKeyDown={(e: React.KeyboardEvent) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectBus(bus);
                            }
                          }}
                        >
                          {role === "pickup" ? (
                            <span
                              className="plan-role-dot"
                              role="img"
                              aria-label="PENAIKAN"
                              title="PENAIKAN"
                            />
                          ) : (
                            rolePill(role)
                          )}
                          {/* v1.10.7 — pill koridor per bus (gate naik). */}
                          {routeBadge(bus.route)}
                          <span>{bus.bodyNo || "-"}</span>
                          {etaNode(etaMin, bus, now)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div className="plan-timeline-leg">
            <div className="plan-timeline-node">
              <span
                className="plan-timeline-dot plan-timeline-dot-dest"
                aria-hidden="true"
              />
              <span className="plan-timeline-stop">{detailPlan.destination.stopName}</span>
            </div>
          </div>
        </div>

        <p className="plan-detail-refresh small">
          Memperbarui otomatis • {fmtClock(now)}
        </p>
      </div>
    );
  }

  // --- Home Rencana: daftar kartu hero (v1.10.9, issue #43) ---
  // Satu menu ⋮ terbuka dalam satu waktu; tutup menu selalu mereset
  // konfirmasi Hapus dua langkah (pola yang sama seperti Detail v1.10.6).
  const closeCardMenu = () => {
    setCardMenuOpenId(null);
    setConfirmDeleteId(null);
  };
  // v1.10.12 (issue #49) — pindah urutan kartu (tombol ≡). Timer
  // 3 detik dibersihkan saat unmount (efek di atas, sebelum early
  // return) supaya tidak bocor.
  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };
  const endDrag = (drop: boolean) => {
    cancelHold();
    const id = dragPlanRef.current;
    dragPlanRef.current = null;
    setDragPlanId(null);
    const target = dropTargetRef.current;
    dropTargetRef.current = null;
    setDropTarget(null);
    const el = id ? cardElsRef.current.get(id) : undefined;
    if (el) {
      el.style.transform = "";
      el.style.pointerEvents = "";
    }
    if (!drop || !id || !target || target.id === id) return;
    const toIndex = plans.findIndex((p) => p.id === target.id) + (target.before ? 0 : 1);
    const next = movePlan(plans, id, toIndex);
    if (next.some((p, i) => p.id !== plans[i]?.id)) onReorderPlans(next);
    // Klik yang menyusul pointerup tidak boleh membuka Detail.
    suppressCardClickRef.current = true;
    window.setTimeout(() => {
      suppressCardClickRef.current = false;
    }, 100);
  };
  const cancelDrag = () => {
    cancelHold();
    const id = dragPlanRef.current;
    dragPlanRef.current = null;
    setDragPlanId(null);
    dropTargetRef.current = null;
    setDropTarget(null);
    const el = id ? cardElsRef.current.get(id) : undefined;
    if (el) {
      el.style.transform = "";
      el.style.pointerEvents = "";
    }
  };
  const handleDragPointerDown = (e: React.PointerEvent<HTMLButtonElement>, planId: string) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan — capture tidak didukung di semua lingkungan.
    }
    const startY = e.clientY;
    cancelHold();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      dragPlanRef.current = planId;
      dragStartYRef.current = startY;
      setDragPlanId(planId);
      // Kartu yang digeser tidak boleh menutupi kartu lain dari
      // elementFromPoint (pointer-events none; pointermove tetap
      // sampai ke handle karena pointer capture).
      const cardEl = cardElsRef.current.get(planId);
      if (cardEl) cardEl.style.pointerEvents = "none";
      try {
        navigator.vibrate?.(50);
      } catch {
        // Abaikan (bukan semua perangkat mendukung vibrate).
      }
    }, 3000);
  };
  const handleDragPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const id = dragPlanRef.current;
    if (!id) return; // Masih tahan (< 3 detik) — gerakan diabaikan.
    e.preventDefault();
    const dy = e.clientY - dragStartYRef.current;
    const el = cardElsRef.current.get(id);
    if (el) el.style.transform = `translateY(${dy}px)`;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const article = under?.closest?.("[data-plan-id]") as HTMLElement | null;
    let target: { id: string; before: boolean } | null = null;
    if (article && article.dataset.planId && article.dataset.planId !== id) {
      const rect = article.getBoundingClientRect();
      target = { id: article.dataset.planId, before: e.clientY < rect.top + rect.height / 2 };
    } else {
      // Di luar kartu (atas/bawah daftar atau celah antar kartu):
      // pakai kartu lain yang terdekat dengan posisi pointer.
      const cards = [...document.querySelectorAll("[data-plan-id]")] as HTMLElement[];
      const others = cards.filter((c) => c.dataset.planId !== id);
      if (others.length > 0) {
        const first = others[0];
        const last = others[others.length - 1];
        if (e.clientY < first.getBoundingClientRect().top) {
          target = { id: first.dataset.planId as string, before: true };
        } else if (e.clientY > last.getBoundingClientRect().bottom) {
          target = { id: last.dataset.planId as string, before: false };
        } else {
          for (const c of others) {
            const r = c.getBoundingClientRect();
            if (e.clientY < r.top + r.height / 2) {
              target = { id: c.dataset.planId as string, before: true };
              break;
            }
          }
          if (!target) target = { id: last.dataset.planId as string, before: false };
        }
      }
    }
    dropTargetRef.current = target;
    setDropTarget(target);
  };
  const handleDragPointerUp = () => {
    if (dragPlanRef.current) endDrag(true);
    else cancelHold(); // Lepas sebelum 3 detik — tap biasa, tidak terjadi apa-apa.
  };
  return (
    <div>
      <p className="plan-list-subhead small">
        {`${plans.filter(isPlanFetchEnabled).length} rencana aktif • diperbarui ${fmtClock(now)} `}
        {connStatus}
      </p>
      {plans.map((plan) => {
        const confirming = confirmDeleteId === plan.id;
        const menuOpen = cardMenuOpenId === plan.id;
        // v1.10.12 (issue #49) — switch fetch OFF: kartu tidak memakai
        // data live sama sekali ("—" semua leg + label "Jeda");
        // petunjuk koneksi juga tidak tampil (bukan putus).
        const enabled = isPlanFetchEnabled(plan);
        const legBuses = enabled ? buses : [];
        // v1.10.10 (issue #45) — petunjuk koneksi sekali per kartu bila
        // ada leg tanpa bus dan MQTT putus (bukan per leg, supaya tidak
        // berulang); subhead di atas sudah menunjukkan "Tidak tersambung".
        const anyLegEmpty =
          enabled &&
          plan.legs.some(
            (leg, li) =>
              nextBusesForLeg(legBuses, leg, routeDetailsById, legDestinationCode(plan, li)).length === 0,
          );
        const dragging = dragPlanId === plan.id;
        return (
          <Fragment key={plan.id}>
            {dropTarget?.id === plan.id && dropTarget.before ? (
              <div className="plan-drop-line" aria-hidden="true" />
            ) : null}
            <article
              ref={(el) => {
                if (el) cardElsRef.current.set(plan.id, el);
                else cardElsRef.current.delete(plan.id);
              }}
              className={`plan-card${dragging ? " plan-card-dragging" : ""}`}
              data-plan-id={plan.id}
              onClick={() => {
                if (suppressCardClickRef.current) return;
                onOpenDetailPlan(plan.id);
              }}
            >
              <div className="plan-card-head">
                <span className="plan-card-title">{plan.name}</span>
                <div className="plan-card-head-controls">
                  <button
                    type="button"
                    className="btn plan-drag-handle"
                    aria-label="Pindah urutan"
                    aria-grabbed={dragging}
                    onClick={(e) => e.stopPropagation()}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleDragPointerDown(e, plan.id)}
                    onPointerMove={handleDragPointerMove}
                    onPointerUp={handleDragPointerUp}
                    onPointerCancel={cancelDrag}
                  >
                    ≡
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`Fetch data ${plan.name}`}
                    className={`plan-fetch-switch${enabled ? " plan-fetch-switch-on" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSavePlan({ ...plan, fetchEnabled: !enabled });
                    }}
                  >
                    <span className="plan-fetch-switch-knob" aria-hidden="true" />
                  </button>
                  <div className="plan-card-menu">
                <button
                  type="button"
                  className="btn plan-menu-btn"
                  aria-label="Menu rencana"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (menuOpen) closeCardMenu();
                    else setCardMenuOpenId(plan.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && menuOpen) {
                      e.preventDefault();
                      closeCardMenu();
                    }
                  }}
                >
                  ⋮
                </button>
                {menuOpen && (
                  <>
                    <div
                      className="plan-menu-scrim"
                      aria-hidden="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeCardMenu();
                      }}
                    />
                    <div
                      className="plan-menu"
                      role="menu"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          closeCardMenu();
                        }
                      }}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeCardMenu();
                          openDraft(clonePlan(plan));
                        }}
                      >
                        {iconPencil()} Ubah
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          if (confirming) {
                            onDeletePlan(plan.id);
                            closeCardMenu();
                          } else {
                            setConfirmDeleteId(plan.id);
                          }
                        }}
                      >
                        {iconTrash()} {confirming ? "Yakin hapus?" : "Hapus"}
                      </button>
                    </div>
                  </>
                )}
                </div>
              </div>
            </div>
            <div
              className="plan-card-journey"
              role="button"
              tabIndex={0}
              aria-label={`Detail rencana ${plan.name}`}
              onKeyDown={(e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDetailPlan(plan.id);
                }
              }}
            >
              {plan.legs.map((leg, li) => {
                const destCode = legDestinationCode(plan, li);
                // v1.10.3 — teruskan destCode: bus penurunan saja
                // dikecualikan; first adalah bus valid tercepat.
                // v1.10.12 — rencana OFF: legBuses kosong (tanpa data live).
                const next = nextBusesForLeg(legBuses, leg, routeDetailsById, destCode);
                const first = next[0];
                const destEta = first ? destEtaOfBus(first.bus, destCode) : null;
                // v1.10.9 — jam tiba di tujuan leg (now + destEta),
                // fallback ke ETA halte naik bila bus tanpa ETA ke
                // tujuan; tanpa bus -> tanpa jam tiba.
                // v1.10.12 (issue #49, Opsi B) — label menyebut nama
                // halte tujuan leg bila bukan tujuan akhir.
                const arrivalMin = destEta ?? (first ? first.etaMin : null);
                const arrivalText = first
                  ? legArrivalLabel(plan, li, arrivalMin, first.bus, now)
                  : null;
                const firstEta = first ? firstEtaText(first.etaMin, first.bus, now) : null;
                // v1.10.3 (issue #31) — 1 pill rute saja: rute dari
                // bus pertama (tercepat) leg itu. Pill DINAMIS:
                // dihitung ulang dari first.bus.route di setiap
                // render/tick; bila bus tercepat berganti rute, pill
                // + ETA ikut berubah. Fallback bila belum ada bus:
                // semua pill rute leg (seperti semula) + "—".
                const pills = first ? (
                  <span key={first.bus.route} className="plan-leg-route">
                    {routeBadge(first.bus.route)}
                  </span>
                ) : (
                  leg.routes.map((r) => (
                    <span key={r.code} className="plan-leg-route">
                      {routeBadge(r.code)}
                    </span>
                  ))
                );
                if (li === 0) {
                  // Leg pertama = hero: ETA besar + jam tiba tujuan.
                  // Ikon tujuan tampil SEKALI per kartu, di sini.
                  return (
                    <div className="plan-leg-line plan-card-hero" key={leg.id}>
                      <div className="plan-card-hero-main">
                        <div className="plan-card-hero-left">
                          <div className="plan-card-hero-top">
                            {pills}
                            <span className="plan-card-hero-eta">
                              {first ? heroEtaText(first.etaMin, first.bus, now) : "—"}
                            </span>
                          </div>
                          {arrivalText ? <div className="small">{arrivalText}</div> : null}
                        </div>
                        {plan.destination.icon ? (
                          <span className="plan-card-dest-icon" aria-hidden="true">
                            {plan.destination.icon}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                }
                // Leg berikut = baris ringkas: pill + ETA + jam tiba.
                return (
                  <div className="plan-leg-line" key={leg.id}>
                    <div className="plan-leg-flow">
                      {pills}
                      <span
                        className={
                          firstEta?.colorCls ? `plan-first-eta eta-${firstEta.colorCls}` : "plan-first-eta"
                        }
                      >
                        {firstEta ? firstEta.text : "—"}
                      </span>
                      {arrivalText ? <span className="small">{arrivalText}</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {!enabled ? (
              <p className="small plan-paused-hint">Jeda — fetch data dimatikan.</p>
            ) : !connected && anyLegEmpty ? (
              <p className="small plan-conn-hint">Tidak tersambung — periksa koneksi internet.</p>
            ) : null}
            </article>
            {dropTarget?.id === plan.id && !dropTarget.before ? (
              <div className="plan-drop-line" aria-hidden="true" />
            ) : null}
          </Fragment>
        );
      })}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setConfirmDeleteId(null);
            openDraft(blankPlan());
          }}
        >
          Tambah rencana
        </button>
      </div>
    </div>
  );
}
