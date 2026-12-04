import { describe, expect, it } from "vitest";
import type { SeedStop } from "../data/seeds";
import { countStopsWithoutCoords, busesToGeoJSON, nearestBusesForStop, nearestStopToPoint, stopsToGeoJSON } from "./mapData";
import type { BusRecord } from "./bus";

function bus(partial: Partial<BusRecord> & { id: string }): BusRecord {
  return {
    route: "7B",
    nextStop: null,
    prevStop: null,
    dir: { label: null, src: null },
    estNum: null,
    tsMs: Date.now(),
    ...partial,
  } as BusRecord;
}

describe("busesToGeoJSON", () => {
  it("melewati bus tanpa koordinat, mempertahankan rute/bearing/warna", () => {
    const fc = busesToGeoJSON([
      bus({ id: "BMP-1", bodyNo: "BMP-1", lat: -6.24, lon: 106.82, bearing: 90, routeColor: "FF0000", routeTextColor: "FFFFFF" }),
      bus({ id: "tanpa-koord", lat: undefined, lon: undefined }),
    ]);
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.coordinates).toEqual([106.82, -6.24]);
    expect(fc.features[0].properties).toMatchObject({ bodyNo: "BMP-1", route: "7B", color: "#FF0000", bearing: 90 });
  });
});

describe("stopsToGeoJSON", () => {
  it("semua halte berkoordinat jadi fitur; yang tanpa koordinat dilewati", () => {
    const stops: SeedStop[] = [
      { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, routes: ["7B"] },
      { code: "X", name: "Tanpa koordinat" },
    ];
    const fc = stopsToGeoJSON(stops);
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].properties).toMatchObject({ code: "H00123P", routes: "7B" });
    expect(countStopsWithoutCoords(stops)).toBe(1);
  });
});

describe("nearestBusesForStop", () => {
  it("mengembalikan bus terdekat dan tidak crash untuk halte tanpa koordinat", () => {
    const stop: SeedStop = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685 };
    const now = Date.now();
    const near = bus({ id: "dekat", bodyNo: "BMP-1", lat: -6.243, lon: 106.826, nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" }, estNum: 2, tsMs: now });
    const far = bus({ id: "jauh", bodyNo: "BMP-2", lat: -6.3, lon: 106.9, tsMs: now });
    const res = nearestBusesForStop(stop, [far, near], now, 3);
    expect(res.length).toBe(2);
    expect(res[0].bus.id).toBe("dekat");
    expect(nearestBusesForStop({ code: "X", name: "Tanpa koordinat" }, [near], now)).toEqual([]);
  });
});

describe("nearestStopToPoint", () => {
  const stops: SeedStop[] = [
    { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, routes: ["7B"] },
    { code: "B06782P", name: "Mampang 10", lat: -6.249742, lon: 106.826708, routes: ["7B"] },
  ];
  it("pusat tepat di halte -> nama halte itu; jauh -> null", () => {
    expect(nearestStopToPoint(-6.242748, 106.825685, stops)?.code).toBe("H00123P");
    expect(nearestStopToPoint(-6.30, 106.90, stops)).toBeNull();
  });
});
