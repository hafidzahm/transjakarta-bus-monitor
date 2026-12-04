// Tes format inbound/outbound v1.2.0 — data contoh diambil dari respons
// API nyata 27 Okt 2026 (disederhanakan ke halte relevan, bukan seluruh rute).
import { describe, expect, it } from "vitest";
import {
  classifyBusDirection,
  directionLabel,
  directionLabelForBus,
  findPatokan,
  gateOf,
  parseRouteDetail,
} from "./routeDirections";
import { parseStop, type BusRecord } from "./bus";

const RAW_6B = {
  route: { route_short_name: "6B", route_long_name: "Ragunan - Balai Kota via Semanggi", route_color: "1BAC47", price: "3500" },
  inbound: {
    trip_id: "6B-R07",
    headsign: "Ragunan via Semanggi",
    stops: [
      { stop_id: "H00120S", stop_name: "Widya Chandra Telkomsel Arah Timur", bus_stop_type: "halte", stop_gates: {} },
      { stop_id: "H00109S", stop_name: "Denpasar Arah Timur", bus_stop_type: "halte", stop_gates: {} },
      { stop_id: "H00123P", stop_name: "Mampang Prapatan", bus_stop_type: "halte", stop_lat: -6.242663, stop_lon: 106.825744, stop_gates: { G00271: "G00271" } },
      { stop_id: "H00049P", stop_name: "Duren Tiga", bus_stop_type: "halte", stop_gates: { G00266: "G00266" } },
    ],
  },
  outbound: {
    trip_id: "6B-R08",
    headsign: "Balai Kota via Semanggi",
    stops: [
      { stop_id: "H00049P", stop_name: "Duren Tiga", bus_stop_type: "halte", stop_gates: { G00269: "G00269" } },
      { stop_id: "H00123P", stop_name: "Mampang Prapatan", bus_stop_type: "halte", stop_lat: -6.242748, stop_lon: 106.825685, stop_gates: { G00272: "G00272" } },
      { stop_id: "H00109S", stop_name: "Denpasar Arah Barat", bus_stop_type: "halte", stop_gates: {} },
    ],
  },
  loop: null,
};

const RAW_LOOP = {
  route: { route_short_name: "6K", route_long_name: "Kuningan - Karet", price: "3500" },
  inbound: null,
  outbound: null,
  loop: {
    trip_id: "6K-L05",
    headsign: "Kuningan dan Karet",
    stops: [
      { stop_id: "B02155P", stop_name: "Satrio 6", bus_stop_type: "bus_stop", stop_gates: { B02155P: "B02155P" } },
      { stop_id: "B02154P", stop_name: "Lotte Mall Kuningan 1", bus_stop_type: "bus_stop" },
    ],
  },
};

function bus(partial: Partial<BusRecord>): BusRecord {
  return { id: "X", route: "6B", nextStop: null, prevStop: null, dir: { label: null, src: null }, estNum: null, tsMs: 1000, ...partial } as BusRecord;
}

describe("parseRouteDetail", () => {
  it("6B: inbound Ragunan vs outbound Balai Kota, BUKAN Galunggung", () => {
    const d = parseRouteDetail(RAW_6B)!;
    expect(d.id).toBe("6B");
    expect(d.directions.map((x) => x.kind)).toEqual(["inbound", "outbound"]);
    expect(d.directions[0].tripId).toBe("6B-R07");
    expect(d.directions[0].headsign).toBe("Ragunan via Semanggi");
    expect(d.directions[1].tripId).toBe("6B-R08");
    expect(d.directions[1].headsign).toBe("Balai Kota via Semanggi");
    expect(directionLabel(d.directions[0])).toBe("Inbound • Ragunan via Semanggi (6B-R07)");
  });
  it("v1.3.3 — directionLabelForBus: trip_id live mengalahkan tripId API per arah; tanpa trip live, fallback ke tripId arah", () => {
    const d = parseRouteDetail(RAW_6B)!;
    expect(directionLabelForBus(d.directions[0], "6B-R07-VARIAN")).toBe("Inbound • Ragunan via Semanggi (6B-R07-VARIAN)");
    expect(directionLabelForBus(d.directions[0], undefined)).toBe("Inbound • Ragunan via Semanggi (6B-R07)");
  });
  it("bentuk terbungkus {data:{...}} juga diparsing", () => {
    expect(parseRouteDetail({ data: RAW_6B })?.id).toBe("6B");
  });
  it("v1.6.0 — polyline per arah dipertahankan; kosong -> undefined", () => {
    const d = parseRouteDetail({
      route: { route_short_name: "7B" },
      inbound: { trip_id: "7B-R04", headsign: "Kampung Rambutan", polyline: "dlbe@axzjS", stops: [] },
      outbound: { trip_id: "7B-R03", headsign: "Blok M", polyline: "", stops: [] },
    });
    expect(d?.directions[0].polyline).toBe("dlbe@axzjS");
    expect(d?.directions[1].polyline).toBeUndefined();
  });
  it("loop: inbound/outbound null, satu arah loop", () => {
    const d = parseRouteDetail(RAW_LOOP)!;
    expect(d.directions.length).toBe(1);
    expect(d.directions[0].kind).toBe("loop");
    expect(d.directions[0].tripId).toBe("6K-L05");
  });
  it("tanpa arah -> null; tanpa bus_stop_type -> fallback awalan kode, ditandai inferred", () => {
    expect(parseRouteDetail({ route: { route_short_name: "X" }, inbound: null, outbound: null, loop: null })).toBeNull();
    const d = parseRouteDetail({
      route: { route_short_name: "Z" },
      inbound: { trip_id: "Z-R01", headsign: "A", stops: [{ stop_id: "H99999P", stop_name: "H" }, { stop_id: "B88888P", stop_name: "B" }] },
      outbound: null,
      loop: null,
    })!;
    expect(d.directions[0].stops[0].type).toBe("halte");
    expect(d.directions[0].stops[0].typeInferred).toBe(true);
    expect(d.directions[0].stops[1].type).toBe("bus_stop");
  });
  it("gateOf: kunci pertama stop_gates, kosong -> undefined", () => {
    expect(gateOf({ stop_gates: { G00271: "G00271" } })).toBe("G00271");
    expect(gateOf({ stop_gates: {} })).toBeUndefined();
  });
});

describe("findPatokan", () => {
  it("Mampang 6B: ada di kedua arah, gate dan koordinat berbeda per arah", () => {
    const d = parseRouteDetail(RAW_6B)!;
    const found = findPatokan(d, "H00123P");
    expect(found.length).toBe(2);
    expect(found[0].direction.kind).toBe("inbound");
    expect(found[0].stop.gate).toBe("G00271");
    expect(found[0].prev?.name).toBe("Denpasar Arah Timur");
    expect(found[0].next?.name).toBe("Duren Tiga");
    expect(found[1].direction.kind).toBe("outbound");
    expect(found[1].stop.gate).toBe("G00272");
    expect(found[1].stop.lat).not.toBe(found[0].stop.lat);
    expect(found[1].prev?.name).toBe("Duren Tiga");
  });
  it("kode tak ada di rute -> [] (jangan ditebak, ini kasus false positive lama)", () => {
    const d = parseRouteDetail(RAW_6B)!;
    expect(findPatokan(d, "H00154P")).toEqual([]);
  });
});

describe("classifyBusDirection", () => {
  it("sequence menang: Denpasar Timur -> Mampang = inbound 6B, bukan outbound", () => {
    const d = parseRouteDetail(RAW_6B)!;
    const b = bus({ prevStop: parseStop("H00109S-Denpasar Arah Timur"), nextStop: parseStop("H00123P-Mampang Prapatan") });
    const c = classifyBusDirection(b, d);
    expect(c.direction?.kind).toBe("inbound");
    expect(c.confidence).toBe("sequence");
  });
  it("sequence berlawanan: Duren Tiga -> Mampang = outbound 6B", () => {
    const d = parseRouteDetail(RAW_6B)!;
    const b = bus({ prevStop: parseStop("H00049P-Duren Tiga"), nextStop: parseStop("H00123P-Mampang Prapatan") });
    expect(classifyBusDirection(b, d).direction?.kind).toBe("outbound");
  });
  it("next-only bila prev tidak diketahui, headsign bila keduanya tidak ada", () => {
    const d = parseRouteDetail(RAW_6B)!;
    const b1 = bus({ nextStop: parseStop("H00109S-Denpasar Arah Barat") });
    expect(classifyBusDirection(b1, d).direction?.kind).toBe("outbound");
    expect(classifyBusDirection(b1, d).confidence).toBe("next-only");
    const b2 = bus({ tripHead: "Ragunan via Semanggi" });
    expect(classifyBusDirection(b2, d).direction?.kind).toBe("inbound");
    expect(classifyBusDirection(b2, d).confidence).toBe("headsign");
  });
  it("halte bersama di dua arah tanpa urutan -> none, bukan tebakan", () => {
    const d = parseRouteDetail(RAW_6B)!;
    const b = bus({ nextStop: parseStop("H00123P-Mampang Prapatan") });
    const c = classifyBusDirection(b, d);
    expect(c.direction).toBeNull();
    expect(c.confidence).toBe("none");
  });
});
