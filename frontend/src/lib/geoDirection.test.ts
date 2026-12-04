import { describe, expect, it } from "vitest";
import { geoChips, geoDirectionForBus, oppositeCompass } from "./geoDirection";
import type { BusRecord } from "./bus";
import type { RouteDetail } from "./routeDirections";

// Koordinat dari riset rute 27 Okt 2026 (daftar halte rute, bukan tebak).
const S = (code: string, name: string, lat: number, lon: number, index: number) => ({ code, name, lat, lon, index });

function detail7B(): RouteDetail {
  return {
    id: "7B",
    long: "Kampung Rambutan - Blok M",
    directions: [
      {
        kind: "inbound",
        tripId: "7B-R04",
        headsign: "Kampung Rambutan via Koridor 13",
        stops: [
          S("B05384P", "SMPN 43", -6.240281, 106.82639, 4),
          S("H00123P", "Mampang Prapatan", -6.242663, 106.825744, 5),
          S("B06782P", "Mampang 10", -6.249742, 106.826708, 6),
        ],
      },
      {
        kind: "outbound",
        tripId: "7B-R03",
        headsign: "Blok M via Koridor 13",
        stops: [
          S("B00329P", "Duren Tiga 1", -6.252132, 106.82702, 37),
          S("H00123P", "Mampang Prapatan", -6.242748, 106.825685, 38),
          S("B02140P", "Lintas Atas Kuningan Mampang", -6.236, 106.828, 39),
        ],
      },
    ],
  };
}

// Bus minimal untuk klasifikasi urutan halte: prev -> patokan -> next.
// Klasifikasi pakai KODE halte (bukan nama), jadi kode harus persis
// dengan daftar halte rute di atas.
function bus(route: string, prev: string, next: string, extra: Partial<BusRecord> = {}): BusRecord {
  const codes: Record<string, string> = {
    "SMPN 43": "B05384P",
    "Mampang 10": "B06782P",
    "Duren Tiga 1": "B00329P",
    "Lintas Atas Kuningan Mampang": "B02140P",
    "Duren Tiga": "H00049P",
    "Underpass Kuningan": "H00115P",
    "Mampang Prapatan": "H00123P",
  };
  return {
    id: "x",
    route,
    prevStop: { raw: prev, code: codes[prev] || "", name: prev },
    nextStop: { raw: next, code: codes[next] || "", name: next },
    dir: { label: null },
    estNum: null,
    tsMs: Date.now(),
    ...extra,
  } as BusRecord;
}

describe("geoDirectionForBus (segmen rute lewat patokan)", () => {
  it("7B inbound (Mampang -> Mampang 10, arah lewat Mampang = Selatan)", () => {
    const b = bus("7B", "Mampang Prapatan", "Mampang 10");
    expect(geoDirectionForBus(b, detail7B(), "H00123P")).toBe("Selatan");
  });
  it("7B outbound (Mampang -> Lintas Atas, arah lewat Mampang = Utara)", () => {
    const b = bus("7B", "Mampang Prapatan", "Lintas Atas Kuningan Mampang");
    expect(geoDirectionForBus(b, detail7B(), "H00123P")).toBe("Utara");
  });
  it("6H membuktikan jenis API != geografis: inbound Senen = Utara, outbound Lebak Bulus = Selatan", () => {
    const d: RouteDetail = {
      id: "6H",
      long: "Senen - Lebak Bulus",
      directions: [
        {
          kind: "inbound",
          tripId: "6H-R?",
          headsign: "Senen",
          stops: [
            S("H00049P", "Duren Tiga", -6.252331, 106.826951, 13),
            S("H00123P", "Mampang Prapatan", -6.242748, 106.825685, 14),
            S("H00115P", "Underpass Kuningan", -6.23477, 106.829027, 15),
          ],
        },
        {
          kind: "outbound",
          tripId: "6H-R?",
          headsign: "Lebak Bulus",
          stops: [
            S("H00115P", "Underpass Kuningan", -6.234744, 106.82907, 38),
            S("H00123P", "Mampang Prapatan", -6.242663, 106.825744, 39),
            S("H00049P", "Duren Tiga", -6.252331, 106.826951, 40),
          ],
        },
      ],
    };
    // Pasangan live harus BERURUTAN di arah itu (prev idx+1 == next idx),
    // bukan melompati patokan: bus inbound ada di antara Duren Tiga dan
    // Mampang, bus outbound di antara Mampang dan Duren Tiga. Segmen
    // geografisnya tetap dihitung dari daftar halte rute lewat patokan,
    // bukan dari pasangan live ini.
    expect(geoDirectionForBus(bus("6H", "Duren Tiga", "Mampang Prapatan"), d, "H00123P")).toBe("Utara");
    expect(geoDirectionForBus(bus("6H", "Mampang Prapatan", "Duren Tiga"), d, "H00123P")).toBe("Selatan");
  });
});

describe("geoDirectionForBus (fallback bearing live)", () => {
  it("bearing 180 + jalan 20 km/jam = Selatan", () => {
    const b = bus("6", "X", "Y", { bearing: 180, speedKmh: 20 });
    expect(geoDirectionForBus(b, null, "H00123P")).toBe("Selatan");
  });
  it("bearing 180 + diam 2 km/jam = null (tidak dipercaya)", () => {
    const b = bus("6", "X", "Y", { bearing: 180, speedKmh: 2 });
    expect(geoDirectionForBus(b, null, "H00123P")).toBeNull();
  });
  it("tanpa bearing dan tanpa detail = null", () => {
    expect(geoDirectionForBus(bus("6", "X", "Y"), null, "H00123P")).toBeNull();
  });
});

describe("geoDirectionForBus (v1.2.9: seed prev->next, Semua rute)", () => {
  // Koordinat seed Mampang: SMPN 43, Mampang Prapatan, Mampang 10, dll.
  const seed: Record<string, { lat: number; lon: number }> = {
    B05384P: { lat: -6.240281, lon: 106.82639 }, // SMPN 43
    H00123P: { lat: -6.242748, lon: 106.825685 }, // Mampang Prapatan
    B06782P: { lat: -6.249742, lon: 106.826708 }, // Mampang 10
    B02140P: { lat: -6.236, lon: 106.828 }, // Lintas Atas (perkiraan seed area)
  };
  const lookup = (stop: { code?: string } | null) =>
    stop && stop.code ? seed[stop.code.toUpperCase()] : undefined;
  it("bus rute APA PUN (tanpa detail rute) dengan prev SMPN 43 -> next Mampang 10 = Selatan", () => {
    const b = bus("6H", "SMPN 43", "Mampang 10");
    expect(geoDirectionForBus(b, null, "H00123P", lookup)).toBe("Selatan");
  });
  it("bus tanpa detail rute, prev/next tidak ada di seed = null (bukan tebak)", () => {
    const b = bus("6H", "X", "Y");
    expect(geoDirectionForBus(b, null, "H00123P", lookup)).toBeNull();
  });
  it("segmen rute terpilih tetap didahulukan atas seed: 7B outbound = Utara meski seed lain", () => {
    const b = bus("7B", "Mampang Prapatan", "Lintas Atas Kuningan Mampang");
    expect(geoDirectionForBus(b, detail7B(), "H00123P", lookup)).toBe("Utara");
  });
});

describe("geoChips (v1.2.11: bukan lagi sumbu dominan 80%)", () => {
  it("terbanyak dulu: Selatan x3, Utara x1 -> [Selatan, Utara]", () => {
    expect(geoChips(["Selatan", "Selatan", "Utara", "Selatan", null])).toEqual(["Selatan", "Utara"]);
  });
  it("tersebar tetap tampil semua (maks 4), bukan hilang: Patra Timur Laut/Barat Daya/Timur", () => {
    expect(geoChips(["Barat Daya", "Timur Laut", "Timur", "Barat Daya", "Timur Laut"])).toEqual([
      "Timur Laut",
      "Barat Daya",
      "Timur",
    ]);
  });
  it("tanpa bus terklasifikasi -> [] (App menampilkan catatan, bukan hilang diam-diam)", () => {
    expect(geoChips([null, null])).toEqual([]);
  });
  it("loop Patra 4D: Patra muncul 2x berturut-turut digabung, segmen Kuningan -> Kuningan = Barat Daya", () => {
    const d: RouteDetail = {
      id: "4D",
      long: "Kuningan dan Pulo Gadung",
      directions: [
        {
          kind: "loop",
          tripId: "4D-R?",
          headsign: "Kuningan dan Pulo Gadung",
          stops: [
            S("H00114P", "Kuningan", -6.228745, 106.833227, 23),
            S("H00154P", "Patra Kuningan", -6.232648, 106.832106, 24),
            S("H00154P", "Patra Kuningan", -6.232675, 106.832042, 25),
            S("H00114P", "Kuningan", -6.228825, 106.833168, 26),
          ],
        },
      ],
    };
    // Bus loop di antara Patra pertama dan kedua: klasifikasi next-only
    // ke loop (Kuningan berikutnya hanya ada di loop ini dalam mock),
    // segmen gabungan Kuningan -> Kuningan = Barat Daya.
    const b = bus("4D", "Patra Kuningan", "Kuningan", { dir: { label: null, src: null } });
    // Kode Patra di mock bus: perlu kode H00154P — bus() helper hanya
    // memetakan beberapa kode, jadi set manual di sini.
    b.prevStop = { raw: "Patra Kuningan", code: "H00154P", name: "Patra Kuningan" };
    b.nextStop = { raw: "Kuningan", code: "H00114P", name: "Kuningan" };
    expect(geoDirectionForBus(b, d, "H00154P")).toBe("Barat Daya");
  });
  it("oppositeCompass: Selatan <-> Utara, Timur Laut <-> Barat Daya", () => {
    expect(oppositeCompass("Selatan")).toBe("Utara");
    expect(oppositeCompass("Timur Laut")).toBe("Barat Daya");
    expect(oppositeCompass("Tenggara")).toBe("Barat Laut");
  });
});
