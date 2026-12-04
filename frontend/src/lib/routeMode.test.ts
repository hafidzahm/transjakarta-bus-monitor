import { describe, expect, it } from "vitest";
import { nextStopEta, routePositionIndex, sortRouteRows } from "./routeMode";
import { searchRoutes, type RouteSearchItem } from "./routes";
import type { BusRecord } from "./bus";
import type { RouteDetail } from "./routeDirections";

const NOW = Date.now();
function bus(bodyNo: string, prevCode: string, prevName: string, nextCode: string, nextName: string, extra: Partial<BusRecord> = {}): BusRecord {
  return {
    id: bodyNo,
    bodyNo,
    route: "7B",
    prevStop: { raw: prevName, code: prevCode, name: prevName },
    nextStop: { raw: nextName, code: nextCode, name: nextName },
    dir: { label: null },
    estNum: null,
    tsMs: NOW,
    ...extra,
  } as BusRecord;
}

function detail7B(): RouteDetail {
  const S = (code: string, name: string, index: number) => ({ code, name, index });
  // Urutan nyata koridor Mampang (utara -> selatan): Lintas Atas,
  // Mampang, Mampang 10, Duren Tiga. Inbound (ke Kampung Rambutan,
  // ke selatan) = Lintas -> Mampang -> Mampang10 -> Duren; outbound
  // (ke Blok M, ke utara) = Duren -> Mampang10 -> Mampang -> Lintas.
  // Jadi segmen Mampang->Mampang10 HANYA inbound, dan
  // Mampang10->Mampang HANYA outbound — tidak ambigu.
  return {
    id: "7B",
    long: "Kampung Rambutan - Blok M",
    directions: [
      {
        kind: "inbound",
        tripId: "7B-R04",
        headsign: "Kampung Rambutan via Koridor 13",
        stops: [S("B02140P", "Lintas Atas Kuningan Mampang", 4), S("H00123P", "Mampang Prapatan", 5), S("B06782P", "Mampang 10", 6), S("H00049P", "Duren Tiga", 7)],
      },
      {
        kind: "outbound",
        tripId: "7B-R03",
        headsign: "Blok M via Koridor 13",
        stops: [S("H00049P", "Duren Tiga", 4), S("B06782P", "Mampang 10", 5), S("H00123P", "Mampang Prapatan", 6), S("B02140P", "Lintas Atas Kuningan Mampang", 7)],
      },
    ],
  };
}

describe("nextStopEta (mode rute: ETA ke halte berikut)", () => {
  it("map server untuk kode halte berikut dipakai (bukan est)", () => {
    const b = bus("X1", "H00123P", "Mampang Prapatan", "B06782P", "Mampang 10", {
      etaByParent: { B06782P: 4 },
      estNum: 9,
      stops: [{ a: 1 }],
    });
    const e = nextStopEta(b, NOW);
    expect(e.display).toBe("minutes");
    if (e.display === "minutes") expect(e.etaInt).toBe(4);
  });
  it("est = 0 TIDAK dipakai (terbukti salah), bila server tidak ada -> none", () => {
    const b = bus("X2", "H00123P", "Mampang Prapatan", "B06782P", "Mampang 10", { estNum: 0 });
    expect(nextStopEta(b, NOW).display).toBe("none");
  });
  it("server tidak ada, est > 0 dipakai sebagai ETA live", () => {
    const b = bus("X3", "H00123P", "Mampang Prapatan", "B06782P", "Mampang 10", { estNum: 3, stops: [{ a: 1 }] });
    const e = nextStopEta(b, NOW);
    expect(e.display).toBe("minutes");
    if (e.display === "minutes") expect(e.src).toBe("ETA live dari pesan");
  });
  it("tanpa halte berikut -> none", () => {
    const b = bus("X4", "H00123P", "Mampang Prapatan", "B06782P", "Mampang 10", {});
    (b as BusRecord).nextStop = null;
    expect(nextStopEta(b, NOW).display).toBe("none");
  });
});

describe("sortRouteRows (arah, lalu posisi sepanjang rute)", () => {
  it("inbound sebelum outbound; di dalam arah, posisi awal dulu", () => {
    const d = detail7B();
    // inbound: Mampang->Mampang10 (posisi 1), Mampang10->Duren (posisi 2)
    // outbound: Mampang10->Mampang (posisi 1 di arahnya)
    const inboundLate = bus("L", "B06782P", "Mampang 10", "H00049P", "Duren Tiga");
    const inboundEarly = bus("E", "H00123P", "Mampang Prapatan", "B06782P", "Mampang 10");
    const outbound = bus("O", "B06782P", "Mampang 10", "H00123P", "Mampang Prapatan");
    const sorted = sortRouteRows([outbound, inboundLate, inboundEarly], d).map((b) => b.bodyNo);
    expect(sorted).toEqual(["E", "L", "O"]);
    expect(routePositionIndex(d, inboundEarly)).toBe(1);
    expect(routePositionIndex(d, inboundLate)).toBe(2);
  });
});

describe("searchRoutes", () => {
  const routes: RouteSearchItem[] = [
    { id: "7B", long: "Kampung Rambutan - Blok M", color: "916131", text: "FFFFFF" },
    { id: "6", long: "Ragunan - Galunggung", color: "1BAC47", text: "FFFFFF" },
    { id: "1", long: "Blok M - Kota", color: "D62126", text: "FFFFFF" },
  ];
  it("kode eksak didahulukan; nama panjang juga dicari", () => {
    expect(searchRoutes("7B", routes).map((r) => r.id)).toEqual(["7B"]);
    expect(searchRoutes("kota", routes).map((r) => r.id)).toEqual(["1"]);
    expect(searchRoutes("blok m", routes).map((r) => r.id)).toEqual(["1", "7B"]);
  });
});
