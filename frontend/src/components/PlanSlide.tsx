// Slide ke-4 "Rencana" (v1.10.0, issue #25): rencana perjalanan dinamis.
// Tampilan: dropdown rencana aktif + daftar leg (tiap leg: halte naik,
// rute + arah, 3 bus berikutnya + ETA live) + langkah terakhir "Turun
// di …". Form (mode ubah): nama rencana, tujuan, tiap leg (halte via
// RefSearch, tambah rute via RouteSearch, arah per rute via <select>,
// hapus leg/rute) — disimpan lewat onSavePlan (App yang persist ke
// localStorage + memperbarui topik MQTT). Komponen ini TIDAK menyimpan
// langsung ke localStorage dan TIDAK merender peta (v1 tanpa peta).
//
// Catatan: RefSearch/RouteSearch dipakai dengan `idPrefix` unik per
// field (v1.10.0) — id default-nya ("refSearch"/"routeSearch") hanya
// untuk pemakaian tunggal di slide Halte/Rute.
import { useState } from "react";
import { ROUTE_INFO, type SeedStop } from "../data/seeds";
import { etaCellForMinutes, terminiForRoute, type BusRecord } from "../lib/bus";
import { nextBusesForLeg } from "../lib/planEta";
import { newLegId, newPlanId, sanitizeIcon, type PlanLeg, type TravelPlan } from "../lib/plans";
import type { RouteDetail } from "../lib/routeDirections";
import type { RouteSearchItem } from "../lib/routes";
import { routeBadge } from "./busCells";
import { RefSearch } from "./RefSearch";
import { RouteSearch } from "./RouteSearch";

export interface PlanSlideProps {
  plans: TravelPlan[];
  activePlanId: string | null;
  onSelectPlan: (id: string) => void;
  onSavePlan: (plan: TravelPlan) => void;
  onDeletePlan: (id: string) => void;
  stopList: SeedStop[];
  routeList: RouteSearchItem[];
  routesSource: "api" | "seed" | "loading";
  routeDetailsById: Record<string, RouteDetail>;
  buses: BusRecord[];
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

export function PlanSlide({
  plans,
  activePlanId,
  onSelectPlan,
  onSavePlan,
  onDeletePlan,
  stopList,
  routeList,
  routesSource,
  routeDetailsById,
  buses,
  onSelectBus,
  now,
  onLookupCode,
  onServerSearch,
  serverSearching,
}: PlanSlideProps) {
  const [draft, setDraft] = useState<TravelPlan | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updateLeg = (legId: string, fn: (l: PlanLeg) => PlanLeg) => {
    setDraft((d) =>
      d ? { ...d, legs: d.legs.map((l) => (l.id === legId ? fn(l) : l)) } : d,
    );
  };

  // --- Empty state: belum ada rencana sama sekali ---
  if (plans.length === 0 && !draft) {
    return (
      <div>
        <p className="small">
          Belum ada rencana perjalanan. Buat rencana pertamamu — mis. perjalanan kerja
          Mampang → Kuningan → Mega Kuningan.
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => setDraft(blankPlan())}>
            Buat rencana
          </button>
        </div>
      </div>
    );
  }

  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0];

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
            refStop={{
              code: draft.destination.stopCode || "—",
              name: draft.destination.stopName || "Pilih halte tujuan",
            }}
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
              refStop={{
                code: leg.stopCode || "—",
                name: leg.stopName || "Pilih halte naik",
              }}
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
              setDraft(null);
            }}
          >
            Simpan rencana
          </button>
          <button type="button" className="btn" onClick={() => setDraft(null)}>
            Batal
          </button>
        </div>
      </div>
    );
  }

  // --- Mode lihat ---
  return (
    <div>
      <label className="filter-label" htmlFor="planSelect">
        Rencana:
      </label>
      <div className="ref-row">
        <select
          id="planSelect"
          aria-label="Rencana aktif"
          value={activePlan.id}
          onChange={(e) => {
            setConfirmDelete(false);
            onSelectPlan(e.target.value);
          }}
        >
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="btn-row">
        <button
          type="button"
          className="btn"
          onClick={() => {
            setConfirmDelete(false);
            setDraft(clonePlan(activePlan));
          }}
        >
          Ubah
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setConfirmDelete(false);
            setDraft(blankPlan());
          }}
        >
          Baru
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (confirmDelete) {
              onDeletePlan(activePlan.id);
              setConfirmDelete(false);
            } else {
              setConfirmDelete(true);
            }
          }}
        >
          {confirmDelete ? "Yakin hapus?" : "Hapus"}
        </button>
      </div>

      {activePlan.legs.map((leg, li) => {
        const next = nextBusesForLeg(buses, leg, routeDetailsById);
        return (
          <div className="plan-leg" key={leg.id}>
            <div className="plan-leg-head">
              {li === 0
                ? `Mulai di Halte ${leg.stopName}`
                : `di Halte ${leg.stopName} transfer ke rute ${leg.routes.map((r) => r.code).join(", ")}`}
            </div>
            <div className="plan-leg-routes">
              {leg.routes.map((r) => (
                <span key={r.code} className="plan-leg-route">
                  {routeBadge(r.code)}
                  <span className="small">
                    {r.direction ? `arah ${r.direction}` : "semua arah"}
                  </span>
                </span>
              ))}
            </div>
            {next.length === 0 ? (
              <p className="small">
                Belum ada bus live {leg.routes.map((r) => r.code).join(", ")} — menunggu
                pesan pertama.
              </p>
            ) : (
              next.map(({ bus, etaMin }) => (
                <div
                  className="plan-bus bus-row-clickable"
                  key={bus.id}
                  onClick={() => onSelectBus(bus)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e: React.KeyboardEvent) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectBus(bus);
                    }
                  }}
                >
                  {routeBadge(bus.route)}
                  <span>{bus.bodyNo || "-"}</span>
                  {etaNode(etaMin, bus, now)}
                </div>
              ))
            )}
          </div>
        );
      })}

      <p className="plan-dest">
        Turun di {activePlan.destination.stopName}
      </p>
    </div>
  );
}
