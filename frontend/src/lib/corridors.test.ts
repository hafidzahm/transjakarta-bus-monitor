// Tes domain koridor (v1.9.0): daftar 13 koridor, halte koridor
// dari detail rute, titik tengah koridor.
import { describe, expect, it } from "vitest";
import { CORRIDORS, corridorCenter, corridorRouteLines, corridorStops, halteMapLines, halteMapStops, routeLineFeatures, searchCorridors } from "./corridors";
import { parseRouteDetail, type RouteDetail } from "./routeDirections";

function detail(over: Partial<RouteDetail> = {}): RouteDetail {
  return {
    id: "6",
    long: "Ragunan - Galunggung",
    directions: [
      {
        kind: "inbound",
        tripId: "6-R04",
        headsign: "Ragunan",
        stops: [
          { code: "H00043P", name: "Kuningan", lat: -6.228794, lon: 106.833205, index: 0 },
          { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, index: 1 },
        ],
      },
      {
        kind: "outbound",
        tripId: "6-R05",
        headsign: "Galunggung",
        stops: [
          // Kode sama di dua arah (gate/koordinat bisa beda ~1 m) —
          // dedupe: kemunculan pertama (inbound) yang dipakai.
          { code: "H00123P", name: "Mampang Prapatan", lat: -6.242663, lon: 106.825744, index: 0 },
          { code: "H00283P", name: "Galunggung", lat: -6.204373, lon: 106.823432, index: 1 },
        ],
      },
    ],
    ...over,
  };
}

describe("CORRIDORS", () => {
  it("13 koridor, id 1–13, nama panjang dari API", () => {
    expect(CORRIDORS.length).toBe(13);
    expect(CORRIDORS.map((c) => c.id)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]);
    expect(CORRIDORS.find((c) => c.id === "6")?.long).toBe("Ragunan - Galunggung");
    expect(CORRIDORS.find((c) => c.id === "1")?.long).toBe("Blok M - Kota");
    expect(CORRIDORS.find((c) => c.id === "9")?.long).toBe("Pinang Ranti - Pluit");
  });
});

describe("searchCorridors", () => {
  it("kosong = 13 urut nomor; '1' -> 1,10,11,12,13; nama substring", () => {
    expect(searchCorridors("").map((c) => c.id)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]);
    expect(searchCorridors("1").map((c) => c.id)).toEqual(["1", "10", "11", "12", "13"]);
    expect(searchCorridors("6").map((c) => c.id)).toEqual(["6"]);
    expect(searchCorridors("galunggung").map((c) => c.id)).toEqual(["4", "6"]);
    expect(searchCorridors("KOTA").map((c) => c.id)).toEqual(["1"]);
    expect(searchCorridors("zzz")).toEqual([]);
  });
});

describe("corridorStops", () => {
  it("dedupe antar arah, kemunculan pertama menang, routes=[id]", () => {
    const stops = corridorStops(detail());
    expect(stops.map((s) => s.code)).toEqual(["H00043P", "H00123P", "H00283P"]);
    const mampang = stops.find((s) => s.code === "H00123P")!;
    expect(mampang.lat).toBe(-6.242748); // inbound, bukan outbound
    expect(mampang.routes).toEqual(["6"]);
  });
  it("koridor loop-only (koridor 2): halte dari loop saja", () => {
    const raw = {
      data: {
        route: { route_short_name: "2", route_long_name: "Pulo Gadung - Monumen Nasional" },
        inbound: null,
        outbound: null,
        loop: {
          trip_id: "2-L02",
          headsign: "Pulo Gadung - Monumen Nasional",
          stops: [
            { stop_id: "H00184P", stop_name: "Pulo Gadung", stop_lat: -6.188, stop_lon: 106.884 },
            { stop_id: "H00131P", stop_name: "Monumen Nasional", stop_lat: -6.175, stop_lon: 106.827 },
          ],
        },
      },
    };
    const d = parseRouteDetail(raw)!;
    expect(d.directions).toHaveLength(1);
    expect(d.directions[0].kind).toBe("loop");
    expect(corridorStops(d).map((s) => s.code)).toEqual(["H00184P", "H00131P"]);
  });
});

describe("corridorCenter", () => {
  it("pusat bounding box halte; null bila tanpa koordinat", () => {
    const stops = corridorStops(detail());
    const c = corridorCenter(stops)!;
    expect(c.lat).toBeCloseTo((-6.242748 + -6.204373) / 2, 6);
    expect(c.lon).toBeCloseTo((106.823432 + 106.833205) / 2, 6);
    expect(corridorCenter([{ code: "X", name: "X" }])).toBeNull();
  });
});

describe("corridorRouteLines (revisi 22:14 WIB — garis rute koridor)", () => {
  // Fragmen polyline ASLI koridor 6 inbound (120 karakter pertama dari
  // GET /v2/route/6, 4 Des 2026): 38 titik, awal = Galunggung persis.
  const POLY_6_IN =
    "xxzd@i}~jSz@wGKKgFs@IKfAqHhCkSf@DtDDVD\\Ht@^bBr@XHlD{ArC}@pAUfAM??@AnBQvDMnBC~G@zCI@?`Qm@`AI?A@?jEk@dDg@dFuAdF{A^IxB[??@A";
  it("decode polyline per arah; titik awal = halte pertama persis", () => {
    const d = detail({
      directions: [
        { ...detail().directions[0], polyline: POLY_6_IN },
        { ...detail().directions[1], polyline: undefined },
      ],
    });
    const lines = corridorRouteLines(d);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveLength(38);
    expect(lines[0][0]).toEqual([106.82341, -6.20445]);
    // Arah tanpa polyline -> garis lurus antar halte-nya (2 halte).
    expect(lines[1]).toEqual([
      [106.825744, -6.242663],
      [106.823432, -6.204373],
    ]);
  });
  it("arah tanpa halte berkoordinat dilewati (kurang dari 2 titik)", () => {
    const d = detail({
      directions: [{ kind: "inbound", tripId: "6-R04", headsign: "Ragunan", stops: [{ code: "H00043P", name: "Kuningan", index: 0 }] }],
    });
    expect(corridorRouteLines(d)).toEqual([]);
  });
});

describe("routeLineFeatures (issue #2 — garis multi-warna)", () => {
  const A: [number, number][] = [
    [106.82, -6.24],
    [106.83, -6.23],
  ];
  const B: [number, number][] = [
    [106.82, -6.24],
    [106.81, -6.22],
    [106.8, -6.21],
  ];
  it("warna per garis dipakai; entri kosong -> warna fallback", () => {
    const f = routeLineFeatures([A, B], ["#1BAC47", undefined], "#FF0000");
    expect(f).toHaveLength(2);
    expect(f[0].properties.color).toBe("#1BAC47");
    expect(f[1].properties.color).toBe("#FF0000");
    expect(f[0].geometry.coordinates).toEqual(A);
    expect(f[1].geometry.type).toBe("LineString");
  });
  it("tanpa colors -> semua garis warna fallback (kasus koridor)", () => {
    const f = routeLineFeatures([A, B], [], "#1BAC47");
    expect(f.map((x) => x.properties.color)).toEqual(["#1BAC47", "#1BAC47"]);
  });
  it("garis < 2 titik dilewati (indeks warna tidak bergeser untuk garis berikutnya)", () => {
    const f = routeLineFeatures([[[106.82, -6.24]], A, B], ["#111111", "#222222", "#333333"], "#FF0000");
    expect(f).toHaveLength(2);
    expect(f[0].properties.color).toBe("#222222");
    expect(f[1].properties.color).toBe("#333333");
  });
  it("tanpa garis -> tanpa fitur", () => {
    expect(routeLineFeatures([], [], "#1BAC47")).toEqual([]);
  });
});

describe("halteMapStops / halteMapLines (issue #3 — peta Halte opsi B)", () => {
  const mampang = {
    code: "H00123P",
    name: "Mampang Prapatan",
    lat: -6.242748,
    lon: 106.825685,
    routes: ["6", "7B"],
    type: "bus_stop" as const,
  };
  const seedList = [
    { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, routes: ["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"], type: "bus_stop" as const },
    { code: "H00043P", name: "Kuningan", lat: -6.228794, lon: 106.833205, routes: ["4D", "6", "6A", "6C", "6H", "6K", "6M", "13E", "L13E"], type: "halte" as const },
  ];
  const d6 = detail({ id: "6", color: "1BAC47" });
  const d7b = detail({
    id: "7B",
    color: "916131",
    directions: [
      {
        kind: "inbound",
        tripId: "7B-R01",
        headsign: "Kampung Rambutan",
        stops: [
          { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, index: 0 },
          { code: "H00999P", name: "Kampung Rambutan", lat: -6.3, lon: 106.86, index: 1 },
        ],
      },
    ],
  });
  it("union halte ter-dedupe, patokan pertama, routes diperkaya dari seed", () => {
    const stops = halteMapStops(mampang, { "6": d6, "7B": d7b }, seedList);
    // Mampang (patokan) + Kuningan + Galunggung (rute 6) + Kampung
    // Rambutan (rute 7B). Mampang muncul di dua rute tapi sekali.
    expect(stops.map((s) => s.code)).toEqual(["H00123P", "H00043P", "H00283P", "H00999P"]);
    expect(stops[0].routes).toEqual(["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"]);
    expect(stops[1].routes).toEqual(["4D", "6", "6A", "6C", "6H", "6K", "6M", "13E", "L13E"]);
    // Galunggung tidak ada di seed -> routes detail saja.
    expect(stops[2].routes).toEqual(["6"]);
  });
  it("rute tanpa detail dilewati (tidak ada garis/halte karangan)", () => {
    const stops = halteMapStops(mampang, { "6": d6 }, seedList);
    expect(stops.map((s) => s.code)).toEqual(["H00123P", "H00043P", "H00283P"]);
    expect(halteMapLines(mampang, { "6": d6 }).lines).toHaveLength(2);
  });
  it("patokan tanpa rute -> hanya patokan", () => {
    const s = halteMapStops({ ...mampang, routes: [] }, { "6": d6 }, seedList);
    expect(s.map((x) => x.code)).toEqual(["H00123P"]);
    expect(halteMapLines({ ...mampang, routes: [] }, { "6": d6 })).toEqual({ lines: [], colors: [] });
  });
  it("garis per arah + satu warna per rute; detail tanpa warna -> hijau fallback", () => {
    const { lines, colors } = halteMapLines(mampang, { "6": d6, "7B": d7b });
    // Rute 6: 2 arah (tanpa polyline -> garis lurus); 7B: 1 arah.
    expect(lines).toHaveLength(3);
    expect(colors).toEqual(["#1BAC47", "#1BAC47", "#916131"]);
    const noColor = detail({ id: "6" });
    expect(halteMapLines(mampang, { "6": noColor }).colors).toEqual(["#1BAC47", "#1BAC47"]);
  });
  it("filter rute: hanya halte + garis rute itu (Gelombang 3, #15)", () => {
    // Rute 6: patokan + Kuningan + Galunggung; tanpa Kampung Rambutan (7B).
    expect(halteMapStops(mampang, { "6": d6, "7B": d7b }, seedList, "6").map((s) => s.code)).toEqual([
      "H00123P",
      "H00043P",
      "H00283P",
    ]);
    // Rute 7B: patokan + Kampung Rambutan; tanpa halte rute 6.
    expect(halteMapStops(mampang, { "6": d6, "7B": d7b }, seedList, "7B").map((s) => s.code)).toEqual([
      "H00123P",
      "H00999P",
    ]);
    // Garis 6: 2 arah hijau; garis 7B: 1 arah cokelat.
    expect(halteMapLines(mampang, { "6": d6, "7B": d7b }, "6")).toEqual({
      lines: halteMapLines(mampang, { "6": d6 }).lines,
      colors: ["#1BAC47", "#1BAC47"],
    });
    expect(halteMapLines(mampang, { "6": d6, "7B": d7b }, "7B")).toEqual({
      lines: halteMapLines(mampang, { "7B": d7b }).lines,
      colors: ["#916131"],
    });
  });
  it("filter 'ALL'/kosong/tidak dikenal -> semua rute seperti tanpa filter", () => {
    const all = halteMapStops(mampang, { "6": d6, "7B": d7b }, seedList);
    for (const f of ["ALL", "", "9", undefined]) {
      expect(halteMapStops(mampang, { "6": d6, "7B": d7b }, seedList, f).map((s) => s.code)).toEqual(
        all.map((s) => s.code),
      );
      expect(halteMapLines(mampang, { "6": d6, "7B": d7b }, f)).toEqual(
        halteMapLines(mampang, { "6": d6, "7B": d7b }),
      );
    }
  });
  it("filter rute yang detailnya belum ada -> hanya patokan (progresif, tanpa karangan)", () => {
    expect(halteMapStops(mampang, { "6": d6 }, seedList, "7B").map((s) => s.code)).toEqual([
      "H00123P",
    ]);
    expect(halteMapLines(mampang, { "6": d6 }, "7B")).toEqual({ lines: [], colors: [] });
  });
});
