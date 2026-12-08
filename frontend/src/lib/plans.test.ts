import { beforeEach, describe, expect, it } from "vitest";
import {
  ACTIVE_PLAN_KEY,
  allPlanRouteCodes,
  DEFAULT_PLAN_ID,
  DEFAULT_PLANS,
  enabledPlanRouteCodes,
  findPlan,
  isPlanFetchEnabled,
  loadActivePlanId,
  loadPlans,
  movePlan,
  newLegId,
  newPlanId,
  planRouteCodes,
  resolveActivePlan,
  sanitizeIcon,
  sanitizePlans,
  saveActivePlanId,
  savePlans,
  type TravelPlan,
} from "./plans";

beforeEach(() => {
  localStorage.clear();
});

describe("DEFAULT_PLANS (rencana kerja Mampang → Mega Kuningan)", () => {
  it("satu rencana default dengan 2 leg + tujuan Mega Kuningan", () => {
    expect(DEFAULT_PLANS).toHaveLength(1);
    const p = DEFAULT_PLANS[0];
    expect(p.id).toBe(DEFAULT_PLAN_ID);
    expect(p.legs).toHaveLength(2);
    expect(p.destination).toEqual({ stopCode: "B02396P", stopName: "Mega Kuningan", icon: "💼" });
  });

  it("ikon default: Kuningan (transfer) 🟡, Mega Kuningan 💼, Mampang tanpa ikon", () => {
    const p = DEFAULT_PLANS[0];
    expect(p.legs[0].icon).toBeUndefined();
    expect(p.legs[1].icon).toBe("🟡");
    expect(p.destination.icon).toBe("💼");
  });

  it("Leg 1: Mampang, 6/6A/6H dengan headsign terverifikasi (6H inbound = Senen)", () => {
    const leg = DEFAULT_PLANS[0].legs[0];
    expect(leg.stopCode).toBe("H00123P");
    expect(leg.routes).toEqual([
      { code: "6", direction: "Galunggung" },
      { code: "6A", direction: "Balai Kota via Kuningan" },
      { code: "6H", direction: "Senen" },
    ]);
  });

  it("Leg 2: Kuningan, 6K loop 'Kuningan dan Karet' + tujuan default 'Karet' (v1.10.4)", () => {
    const leg = DEFAULT_PLANS[0].legs[1];
    expect(leg.stopCode).toBe("H00043P");
    expect(leg.routes).toEqual([
      { code: "6K", direction: "Kuningan dan Karet", destination: "Karet" },
    ]);
  });

  it("tidak ada 6B di rencana default (6B tidak melayani Kuningan)", () => {
    expect(planRouteCodes(DEFAULT_PLANS[0])).toEqual(["6", "6A", "6H", "6K"]);
  });
});

describe("loadPlans / savePlans", () => {
  it("storage kosong -> salinan default (bukan referensi yang sama)", () => {
    const a = loadPlans();
    expect(a).toEqual(DEFAULT_PLANS);
    expect(a).not.toBe(DEFAULT_PLANS);
    a[0].name = "diubah";
    expect(DEFAULT_PLANS[0].name).not.toBe("diubah");
  });

  it("round-trip simpan lalu muat mempertahankan data", () => {
    const plans: TravelPlan[] = [
      {
        id: "plan-x",
        name: "Pulang",
        legs: [
          {
            id: "leg-x1",
            stopCode: "B02396P",
            stopName: "Mega Kuningan",
            routes: [{ code: "6K" }],
          },
        ],
        destination: { stopCode: "H00123P", stopName: "Mampang Prapatan" },
      },
    ];
    savePlans(plans);
    expect(loadPlans()).toEqual(plans);
  });

  it("JSON rusak -> default, tanpa throw", () => {
    localStorage.setItem("tjPlans", "{bukan json");
    expect(loadPlans()).toEqual(DEFAULT_PLANS);
  });

  it("bukan array -> default", () => {
    expect(sanitizePlans({ id: "x" })).toEqual(DEFAULT_PLANS);
    expect(sanitizePlans(null)).toEqual(DEFAULT_PLANS);
  });
});

describe("sanitizePlans (entri cacat dibuang)", () => {
  it("rencana tanpa nama / tanpa legs / tanpa destination dibuang", () => {
    const raw = [
      { id: "a", legs: [], destination: { stopCode: "X", stopName: "X" } },
      { id: "b", name: "Tanpa legs", destination: { stopCode: "X", stopName: "X" } },
      {
        id: "c",
        name: "Tanpa tujuan",
        legs: [{ id: "l", stopCode: "H00123P", stopName: "M", routes: [{ code: "6" }] }],
      },
      {
        id: "ok",
        name: "Bagus",
        legs: [{ id: "l", stopCode: "H00123P", stopName: "M", routes: [{ code: "6" }] }],
        destination: { stopCode: "H00043P", stopName: "K" },
      },
    ];
    expect(sanitizePlans(raw).map((p) => p.id)).toEqual(["ok"]);
  });

  it("leg tanpa stopCode / tanpa rute dibuang; rute tanpa kode dibuang", () => {
    const raw = [
      {
        id: "p",
        name: "P",
        legs: [
          { id: "l1", stopName: "Tanpa kode", routes: [{ code: "6" }] },
          { id: "l2", stopCode: "H00123P", stopName: "M", routes: [{ code: "" }, { code: "6" }] },
          { id: "l3", stopCode: "H00043P", stopName: "K", routes: [] },
        ],
        destination: { stopCode: "B02396P", stopName: "MK" },
      },
    ];
    const out = sanitizePlans(raw);
    expect(out).toHaveLength(1);
    expect(out[0].legs.map((l) => l.id)).toEqual(["l2"]);
    expect(out[0].legs[0].routes).toEqual([{ code: "6" }]);
  });

  it("semua rencana cacat -> default", () => {
    expect(sanitizePlans([{ id: "x" }])).toEqual(DEFAULT_PLANS);
  });

  it("stopName kosong -> fallback ke kode halte; direction bukan string -> dihapus", () => {
    const raw = [
      {
        id: "p",
        name: "P",
        legs: [
          {
            id: "l",
            stopCode: "h00123p",
            routes: [{ code: "6", direction: 123 }],
          },
        ],
        destination: { stopCode: "b02396p", stopName: "MK" },
      },
    ];
    const out = sanitizePlans(raw);
    expect(out[0].legs[0].stopCode).toBe("H00123P");
    expect(out[0].legs[0].stopName).toBe("H00123P");
    expect(out[0].legs[0].routes).toEqual([{ code: "6" }]);
    expect(out[0].destination.stopCode).toBe("B02396P");
  });
});

describe("active plan id", () => {
  it("round-trip simpan/muat; null menghapus kunci", () => {
    expect(loadActivePlanId()).toBeNull();
    saveActivePlanId("plan-x");
    expect(loadActivePlanId()).toBe("plan-x");
    expect(localStorage.getItem(ACTIVE_PLAN_KEY)).toBe("plan-x");
    saveActivePlanId(null);
    expect(loadActivePlanId()).toBeNull();
    expect(localStorage.getItem(ACTIVE_PLAN_KEY)).toBeNull();
  });

  it("resolveActivePlan: id cocok -> rencana itu; id asing -> pertama; kosong -> default", () => {
    const plans = loadPlans();
    expect(resolveActivePlan(plans, DEFAULT_PLAN_ID).id).toBe(DEFAULT_PLAN_ID);
    expect(resolveActivePlan(plans, "tidak-ada").id).toBe(DEFAULT_PLAN_ID);
    expect(resolveActivePlan([], null).id).toBe(DEFAULT_PLAN_ID);
  });

  it("findPlan: ketemu / tidak ketemu -> null", () => {
    const plans = loadPlans();
    expect(findPlan(plans, DEFAULT_PLAN_ID)?.name).toContain("Mampang");
    expect(findPlan(plans, "tidak-ada")).toBeNull();
    expect(findPlan(plans, null)).toBeNull();
  });
});

describe("id generator", () => {
  it("newPlanId / newLegId unik dan ber-prefix", () => {
    const a = newPlanId();
    const b = newPlanId();
    expect(a).not.toBe(b);
    expect(a.startsWith("plan-")).toBe(true);
    expect(newLegId().startsWith("leg-")).toBe(true);
  });
});

describe("sanitizeIcon (ikon emoji kustom v1.10.2)", () => {
  it("emoji dipertahankan; spasi di sekeliling dipangkas", () => {
    expect(sanitizeIcon("💼")).toBe("💼");
    expect(sanitizeIcon("  🟡 ")).toBe("🟡");
  });

  it("kosong / hanya spasi / bukan string -> undefined (tanpa ikon)", () => {
    expect(sanitizeIcon("")).toBeUndefined();
    expect(sanitizeIcon("   ")).toBeUndefined();
    expect(sanitizeIcon(undefined)).toBeUndefined();
    expect(sanitizeIcon(123)).toBeUndefined();
  });

  it("terlalu panjang dipotong ke 8 code point (tetap satu ikon)", () => {
    expect(sanitizeIcon("💼💼💼💼💼💼💼💼💼💼")).toBe("💼💼💼💼💼💼💼💼");
  });
});

describe("sanitizePlans — ikon emoji", () => {
  it("ikon di leg + tujuan dipertahankan (trim); rencana lama tanpa ikon tetap valid", () => {
    const raw = [
      {
        id: "p1",
        name: "Dengan ikon",
        legs: [
          {
            id: "l1",
            stopCode: "H00123P",
            stopName: "M",
            icon: " 🏠 ",
            routes: [{ code: "6" }],
          },
        ],
        destination: { stopCode: "B02396P", stopName: "MK", icon: "💼" },
      },
      {
        id: "p2",
        name: "Tanpa ikon (versi lama)",
        legs: [{ id: "l2", stopCode: "H00123P", stopName: "M", routes: [{ code: "6" }] }],
        destination: { stopCode: "B02396P", stopName: "MK" },
      },
      {
        id: "p3",
        name: "Ikon kosong",
        legs: [
          {
            id: "l3",
            stopCode: "H00123P",
            stopName: "M",
            icon: "   ",
            routes: [{ code: "6" }],
          },
        ],
        destination: { stopCode: "B02396P", stopName: "MK", icon: "" },
      },
    ];
    const out = sanitizePlans(raw);
    expect(out).toHaveLength(3);
    expect(out[0].legs[0].icon).toBe("🏠");
    expect(out[0].destination.icon).toBe("💼");
    expect(out[1].legs[0].icon).toBeUndefined();
    expect(out[1].destination.icon).toBeUndefined();
    expect(out[2].legs[0].icon).toBeUndefined();
    expect(out[2].destination.icon).toBeUndefined();
  });

  it("round-trip simpan/muat mempertahankan ikon", () => {
    const plans: TravelPlan[] = [
      {
        id: "plan-gym",
        name: "Gym",
        legs: [
          { id: "leg-g1", stopCode: "H00123P", stopName: "Mampang Prapatan", routes: [{ code: "7B" }] },
        ],
        destination: { stopCode: "B06782P", stopName: "Mampang 10", icon: "🏋️" },
      },
    ];
    savePlans(plans);
    expect(loadPlans()).toEqual(plans);
  });
});

describe("sanitizePlans — tujuan per rute (v1.10.4, issue #33, Opsi B)", () => {
  it("destination dipertahankan (trim); kosong/bukan string -> dihapus; rencana lama tanpa destination tetap valid", () => {
    const raw = [
      {
        id: "p1",
        name: "Dengan tujuan",
        legs: [
          {
            id: "l1",
            stopCode: "H00043P",
            stopName: "K",
            routes: [{ code: "6K", destination: " Karet " }],
          },
        ],
        destination: { stopCode: "B02396P", stopName: "MK" },
      },
      {
        id: "p2",
        name: "Tanpa tujuan (versi lama)",
        legs: [{ id: "l2", stopCode: "H00043P", stopName: "K", routes: [{ code: "6K" }] }],
        destination: { stopCode: "B02396P", stopName: "MK" },
      },
      {
        id: "p3",
        name: "Tujuan kosong / bukan string",
        legs: [
          {
            id: "l3",
            stopCode: "H00043P",
            stopName: "K",
            routes: [
              { code: "6K", destination: "   " },
              { code: "6", destination: 123 },
            ],
          },
        ],
        destination: { stopCode: "B02396P", stopName: "MK" },
      },
    ];
    const out = sanitizePlans(raw);
    expect(out).toHaveLength(3);
    expect(out[0].legs[0].routes).toEqual([{ code: "6K", destination: "Karet" }]);
    expect(out[1].legs[0].routes).toEqual([{ code: "6K" }]);
    expect(out[2].legs[0].routes).toEqual([{ code: "6K" }, { code: "6" }]);
  });

  it("round-trip simpan/muat mempertahankan destination", () => {
    const plans: TravelPlan[] = [
      {
        id: "plan-x",
        name: "Kerja",
        legs: [
          {
            id: "leg-x1",
            stopCode: "H00043P",
            stopName: "Kuningan",
            routes: [{ code: "6K", destination: "Karet" }],
          },
        ],
        destination: { stopCode: "B02396P", stopName: "Mega Kuningan" },
      },
    ];
    savePlans(plans);
    expect(loadPlans()).toEqual(plans);
  });
});

describe("allPlanRouteCodes (union semua rencana, v1.10.2)", () => {
  it("gabungan dedupe, urutan rencana lalu leg", () => {
    const a: TravelPlan = {
      id: "a",
      name: "A",
      legs: [{ id: "l1", stopCode: "X", stopName: "X", routes: [{ code: "6" }, { code: "6A" }] }],
      destination: { stopCode: "C", stopName: "C" },
    };
    const b: TravelPlan = {
      id: "b",
      name: "B",
      legs: [{ id: "l2", stopCode: "Y", stopName: "Y", routes: [{ code: "6" }, { code: "7B" }] }],
      destination: { stopCode: "D", stopName: "D" },
    };
    expect(allPlanRouteCodes([a, b])).toEqual(["6", "6A", "7B"]);
    expect(allPlanRouteCodes([])).toEqual([]);
  });
});

describe("planRouteCodes", () => {
  it("union dedupe, urutan leg", () => {
    const p: TravelPlan = {
      id: "p",
      name: "P",
      legs: [
        {
          id: "l1",
          stopCode: "A",
          stopName: "A",
          routes: [{ code: "6" }, { code: "6A" }],
        },
        {
          id: "l2",
          stopCode: "B",
          stopName: "B",
          routes: [{ code: "6" }, { code: "6K" }],
        },
      ],
      destination: { stopCode: "C", stopName: "C" },
    };
    expect(planRouteCodes(p)).toEqual(["6", "6A", "6K"]);
  });
});

describe("fetchEnabled + isPlanFetchEnabled + enabledPlanRouteCodes (v1.10.12, issue #49)", () => {
  const mk = (id: string, routes: string[], fetchEnabled?: boolean): TravelPlan => ({
    id,
    name: id,
    legs: [{ id: `l-${id}`, stopCode: "X", stopName: "X", routes: routes.map((code) => ({ code })) }],
    destination: { stopCode: "C", stopName: "C" },
    ...(fetchEnabled === undefined ? {} : { fetchEnabled }),
  });

  it("rencana lama tanpa field default ON (field tetap absen; isPlanFetchEnabled true)", () => {
    const [p] = sanitizePlans([{ ...mk("a", ["6"]) }]);
    // Field tidak ditambahkan saat sanitize (sparse) — default ON
    // datang dari isPlanFetchEnabled, bukan dari field tersimpan.
    expect(p.fetchEnabled).toBeUndefined();
    expect(isPlanFetchEnabled(p)).toBe(true);
    expect(isPlanFetchEnabled(mk("b", ["6"]))).toBe(true);
    expect(isPlanFetchEnabled(DEFAULT_PLANS[0])).toBe(true);
  });

  it("fetchEnabled false eksplisit bertahan (sanitize + isPlanFetchEnabled)", () => {
    const [p] = sanitizePlans([mk("a", ["6"], false)]);
    expect(p.fetchEnabled).toBe(false);
    expect(isPlanFetchEnabled(p)).toBe(false);
    expect(isPlanFetchEnabled(mk("b", ["6"], true))).toBe(true);
  });

  it("enabledPlanRouteCodes: hanya rute rencana ON (dedupe, urutan tetap)", () => {
    const a = mk("a", ["6", "6A"]);
    const b = mk("b", ["6", "7B"], false);
    const c = mk("c", ["6K"], true);
    expect(enabledPlanRouteCodes([a, b, c])).toEqual(["6", "6A", "6K"]);
    expect(enabledPlanRouteCodes([b])).toEqual([]);
    expect(enabledPlanRouteCodes([])).toEqual([]);
  });
});

describe("movePlan (pindah urutan, v1.10.12, issue #49)", () => {
  const mk = (id: string): TravelPlan => ({
    id,
    name: id,
    legs: [{ id: `l-${id}`, stopCode: "X", stopName: "X", routes: [{ code: "6" }] }],
    destination: { stopCode: "C", stopName: "C" },
  });
  const plans = [mk("a"), mk("b"), mk("c")];
  const ids = (ps: TravelPlan[]) => ps.map((p) => p.id);

  it("pindah pertama ke terakhir, terakhir ke pertama, tengah ke atas", () => {
    expect(ids(movePlan(plans, "a", 2))).toEqual(["b", "c", "a"]);
    expect(ids(movePlan(plans, "c", 0))).toEqual(["c", "a", "b"]);
    expect(ids(movePlan(plans, "b", 0))).toEqual(["b", "a", "c"]);
    expect(ids(movePlan(plans, "b", 2))).toEqual(["a", "c", "b"]);
  });

  it("indeks di luar batas dijepit (clamp) 0..n-1; indeks sama/id tidak ada = salinan apa adanya", () => {
    expect(ids(movePlan(plans, "a", 99))).toEqual(["b", "c", "a"]);
    expect(ids(movePlan(plans, "c", -5))).toEqual(["c", "a", "b"]);
    expect(ids(movePlan(plans, "a", 0))).toEqual(["a", "b", "c"]);
    expect(ids(movePlan(plans, "tidak-ada", 0))).toEqual(["a", "b", "c"]);
  });

  it("tidak memutasi array asal", () => {
    const out = movePlan(plans, "a", 2);
    expect(out).not.toBe(plans);
    expect(ids(plans)).toEqual(["a", "b", "c"]);
  });
});
