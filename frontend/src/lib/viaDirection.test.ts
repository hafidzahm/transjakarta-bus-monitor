import { describe, expect, it } from "vitest";
import { passesViaStop } from "./viaDirection";
import type { BusRecord } from "./bus";
import type { RouteDetail } from "./routeDirections";

const S = (code: string, name: string, index: number) => ({ code, name, index });

function bus(route: string, prevCode: string, prevName: string, nextCode: string, nextName: string): BusRecord {
  return {
    id: "x",
    route,
    prevStop: { raw: prevName, code: prevCode, name: prevName },
    nextStop: { raw: nextName, code: nextCode, name: nextName },
    dir: { label: null },
    estNum: null,
    tsMs: Date.now(),
  } as BusRecord;
}

// 6 outbound (Galunggung): Mampang -> Underpass -> Patra -> Kuningan
function detail6(): RouteDetail {
  return {
    id: "6",
    long: "Ragunan - Galunggung",
    directions: [
      {
        kind: "inbound",
        tripId: "6-R04",
        headsign: "Ragunan",
        stops: [
          S("H00114P", "Kuningan", 5),
          S("H00154P", "Patra Kuningan", 6),
          S("H00115P", "Underpass Kuningan", 7),
          S("H00123P", "Mampang Prapatan", 8),
          S("H00049P", "Duren Tiga", 9),
        ],
      },
      {
        kind: "outbound",
        tripId: "6-R05",
        headsign: "Galunggung",
        stops: [
          S("H00049P", "Duren Tiga", 8),
          S("H00123P", "Mampang Prapatan", 9),
          S("H00115P", "Underpass Kuningan", 10),
          S("H00154P", "Patra Kuningan", 11),
          S("H00114P", "Kuningan", 12),
        ],
      },
    ],
  };
}

describe("passesViaStop (Mampang <-> Patra, 6/6A/6H jadi 1 filter)", () => {
  it("Mampang -> Patra: 6 outbound (Mampang->Underpass) BENAR", () => {
    const b = bus("6", "H00123P", "Mampang Prapatan", "H00115P", "Underpass Kuningan");
    expect(passesViaStop(b, detail6(), "H00123P", "H00154P")).toBe(true);
  });
  it("Mampang -> Patra: 6 inbound (Kuningan->Patra->Underpass->Mampang, Patra SEBELUM Mampang) SALAH", () => {
    const b = bus("6", "H00115P", "Underpass Kuningan", "H00123P", "Mampang Prapatan");
    expect(passesViaStop(b, detail6(), "H00123P", "H00154P")).toBe(false);
  });
  it("Patra -> Mampang: 6 inbound (Patra->Underpass->Mampang) BENAR", () => {
    const b = bus("6", "H00154P", "Patra Kuningan", "H00115P", "Underpass Kuningan");
    expect(passesViaStop(b, detail6(), "H00154P", "H00123P")).toBe(true);
  });
  it("Patra -> Mampang: 6 outbound (Underpass->Patra->Kuningan, Mampang SEBELUM Patra) SALAH", () => {
    const b = bus("6", "H00115P", "Underpass Kuningan", "H00154P", "Patra Kuningan");
    expect(passesViaStop(b, detail6(), "H00154P", "H00123P")).toBe(false);
  });
  it("tanpa detail rute: tidak ditebak masuk (false)", () => {
    const b = bus("6", "H00123P", "Mampang Prapatan", "H00115P", "Underpass Kuningan");
    expect(passesViaStop(b, null, "H00123P", "H00154P")).toBe(false);
  });
});
