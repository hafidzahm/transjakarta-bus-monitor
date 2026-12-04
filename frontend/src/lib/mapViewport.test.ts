import { describe, expect, it } from "vitest";
import {
  busesInBounds,
  circlePolygon,
  nearestBusesToCenter,
  shouldRefetchViewport,
  zoomBand,
  zoomToRadius,
  type ViewportState,
} from "./mapViewport";
import type { BusRecord } from "./bus";

function bus(partial: Partial<BusRecord> & { id: string }): BusRecord {
  return { route: "7B", nextStop: null, prevStop: null, dir: { label: null, src: null }, estNum: null, tsMs: Date.now(), ...partial } as BusRecord;
}

describe("zoomToRadius / zoomBand (kalibrasi topik terukur)", () => {
  it("zoom >=15 -> R1 (9 topik); 13-14 -> R2 (25); 11-12 -> R3 (42); <=10 -> 0 = topik rute", () => {
    expect(zoomToRadius(16)).toBe(1);
    expect(zoomToRadius(15)).toBe(1);
    expect(zoomToRadius(14)).toBe(2);
    expect(zoomToRadius(13)).toBe(2);
    expect(zoomToRadius(12)).toBe(3);
    expect(zoomToRadius(11)).toBe(3);
    expect(zoomToRadius(10)).toBe(0);
    expect(zoomToRadius(5)).toBe(0);
    expect(zoomBand(15)).toBe("close");
    expect(zoomBand(13)).toBe("mid");
    expect(zoomBand(11)).toBe("far");
    expect(zoomBand(10)).toBe("route");
  });
});

describe("shouldRefetchViewport", () => {
  const base: ViewportState = { centerLat: -6.242748, centerLon: 106.825685, zoom: 14, fetchedAtMs: 1000 };
  it("fetch pertama selalu ya", () => {
    expect(shouldRefetchViewport(null, base)).toBe(true);
  });
  it("geser kecil + zoom sama + <60 dtk -> tidak", () => {
    expect(shouldRefetchViewport(base, { ...base, centerLat: -6.243, fetchedAtMs: 20000 })).toBe(false);
  });
  it("pindah band zoom -> ya", () => {
    expect(shouldRefetchViewport(base, { ...base, zoom: 15, fetchedAtMs: 2000 })).toBe(true);
  });
  it("pusat pindah >50% jangkauan (R2 ~1 km) -> ya", () => {
    // ~1,1 km ke utara (0,01 derajat lat).
    expect(shouldRefetchViewport(base, { ...base, centerLat: -6.232748, fetchedAtMs: 2000 })).toBe(true);
  });
  it(">60 detik -> ya (meski tidak bergerak)", () => {
    expect(shouldRefetchViewport(base, { ...base, fetchedAtMs: 62000 })).toBe(true);
  });
});

describe("busesInBounds / nearestBusesToCenter", () => {
  const buses = [
    bus({ id: "A", lat: -6.24, lon: 106.82 }),
    bus({ id: "B", lat: -6.30, lon: 106.90 }),
    bus({ id: "C", lat: undefined, lon: undefined }),
  ];
  it("hanya bus berkoordinat di dalam bounds", () => {
    const inB = busesInBounds(buses, { west: 106.8, south: -6.26, east: 106.85, north: -6.22 });
    expect(inB.map((b) => b.id)).toEqual(["A"]);
  });
  it("cap mengambil yang terdekat dari pusat, total tetap dihitung", () => {
    const r = nearestBusesToCenter(busesInBounds(buses, { west: 106.0, south: -7, east: 107, north: -6 }), { lat: -6.24, lon: 106.82 }, 1);
    expect(r.shown.map((b) => b.id)).toEqual(["A"]);
    expect(r.total).toBe(2);
  });
});

describe("circlePolygon", () => {
  it("48 titik + tutup, radius ~100 m di ekuator", () => {
    const poly = circlePolygon(106.82, -6.24, 100);
    expect(poly).toHaveLength(49);
    expect(poly[0]).toEqual(poly[48]);
    // Titik paling timur ~100 m dari pusat (~0,0009 derajat lon).
    expect(poly[0][0] - 106.82).toBeCloseTo(0.0009, 3);
  });
});
