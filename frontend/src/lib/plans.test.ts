import { beforeEach, describe, expect, it } from "vitest";
import {
  ACTIVE_PLAN_KEY,
  DEFAULT_PLAN_ID,
  DEFAULT_PLANS,
  findPlan,
  loadActivePlanId,
  loadPlans,
  newLegId,
  newPlanId,
  planRouteCodes,
  resolveActivePlan,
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
    expect(p.destination).toEqual({ stopCode: "B02396P", stopName: "Mega Kuningan" });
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

  it("Leg 2: Kuningan, 6K loop 'Kuningan dan Karet'", () => {
    const leg = DEFAULT_PLANS[0].legs[1];
    expect(leg.stopCode).toBe("H00043P");
    expect(leg.routes).toEqual([{ code: "6K", direction: "Kuningan dan Karet" }]);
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
