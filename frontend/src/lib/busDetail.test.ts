// Tes logika murni Detail Bus (v1.4.0): buildUpcomingStops mengikuti
// riset bus_detail_research_2026-11-02.md §3 — jalur utama array stops
// mentah (mulai dari halte berikutnya, yang lewat dibuang), cadangan
// urutan trip + etaByParent, kosong bila keduanya gagal.
import { describe, expect, it } from "vitest";
import type { BusRecord } from "./bus";
import type { RouteDirection } from "./routeDirections";
import { buildUpcomingStops, formatBusType, stopCardInfo, type UpcomingStop } from "./busDetail";

const NAMES: Record<string, string> = {
  H00049P: "Duren Tiga",
  H00123P: "Mampang Prapatan",
  B06782P: "Mampang 10",
  B00938P: "Jln. Bina Harapan",
};
const stopName = (code: string) => NAMES[code.toUpperCase()];

function bus(over: Partial<BusRecord>): BusRecord {
  return {
    id: "BMP-240418",
    bodyNo: "BMP-240418",
    route: "7B",
    nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
    prevStop: { raw: "H00049P-Duren Tiga", code: "H00049P", name: "Duren Tiga" },
    dir: { label: "Kampung Rambutan", src: "trip_headsign" },
    tripHead: "Kampung Rambutan via Koridor 13",
    estNum: null,
    tsMs: 1000,
    ...over,
  };
}

const DIRECTION: RouteDirection = {
  kind: "inbound",
  tripId: "7B-R04",
  headsign: "Kampung Rambutan via Koridor 13",
  stops: [
    { code: "H00049P", name: "Duren Tiga", index: 0 },
    { code: "H00123P", name: "Mampang Prapatan", index: 1 },
    { code: "B06782P", name: "Mampang 10", index: 2 },
    { code: "B00938P", name: "Jln. Bina Harapan", index: 3 },
  ],
};

describe("buildUpcomingStops — jalur utama (array stops mentah)", () => {
  it("mulai dari halte berikutnya, halte lewat terbuang, urutan & ETA dari entri", () => {
    const b = bus({
      stops: [
        { parent_stop_id: "H00049P", eta: 1 },
        { parent_stop_id: "H00123P", eta: 4 },
        { parent_stop_id: "B06782P", eta: 6 },
      ],
      etaByParent: { H00123P: 4, B06782P: 6 },
    });
    const out = buildUpcomingStops(b, { stopName, refCode: "H00123P" });
    expect(out.map((s) => s.code)).toEqual(["H00123P", "B06782P"]);
    expect(out.map((s) => s.name)).toEqual(["Mampang Prapatan", "Mampang 10"]);
    expect(out.map((s) => s.etaMin)).toEqual([4, 6]);
    expect(out[0].isRef).toBe(true);
    expect(out[1].isRef).toBe(false);
  });

  it("ETA entri kosong -> jatuh ke etaByParent; nama tak dikenal -> kode itu sendiri", () => {
    const b = bus({
      stops: [{ parent_stop_id: "H00123P" }, { parent_stop_id: "X99999P", eta: 9 }],
      etaByParent: { H00123P: 3 },
    });
    const out = buildUpcomingStops(b, { stopName });
    expect(out.length).toBe(2);
    expect(out[0].etaMin).toBe(3);
    expect(out[1].name).toBe("X99999P");
    expect(out[1].etaMin).toBe(9);
  });

  it("entri tanpa parent_stop_id dilewati; pencocokan kode case-insensitive", () => {
    const b = bus({
      stops: [{ stop_id: "G00272", eta: 2 }, { parent_stop_id: "h00123p", eta: 5 }],
      etaByParent: {},
    });
    const out = buildUpcomingStops(b, { stopName });
    expect(out.map((s) => s.code)).toEqual(["h00123p"]);
    expect(out[0].etaMin).toBe(5);
  });
});

describe("buildUpcomingStops — jalur cadangan (urutan trip + etaByParent)", () => {
  it("stops kosong: potong urutan trip dari halte berikutnya, ETA dari peta", () => {
    const b = bus({
      stops: undefined,
      tripId: "7B-R04",
      etaByParent: { H00123P: 7, B06782P: 10 },
    });
    const out = buildUpcomingStops(b, { stopName, directions: [DIRECTION], refCode: "B06782P" });
    expect(out.map((s) => s.code)).toEqual(["H00123P", "B06782P", "B00938P"]);
    expect(out.map((s) => s.etaMin)).toEqual([7, 10, null]);
    expect(out[1].isRef).toBe(true);
  });

  it("halte berikut tidak ada di array stops -> jatuh ke cadangan juga", () => {
    const b = bus({
      stops: [{ parent_stop_id: "H00049P", eta: 1 }],
      tripId: "7B-R04",
      etaByParent: { H00123P: 2 },
    });
    const out = buildUpcomingStops(b, { stopName, directions: [DIRECTION] });
    expect(out.map((s) => s.code)).toEqual(["H00123P", "B06782P", "B00938P"]);
  });

  it("tanpa tripId: arah tunggal yang memuat halte berikutnya dipakai", () => {
    const b = bus({ stops: undefined, tripId: undefined, etaByParent: { H00123P: 2 } });
    const out = buildUpcomingStops(b, { stopName, directions: [DIRECTION] });
    expect(out.map((s) => s.code)).toEqual(["H00123P", "B06782P", "B00938P"]);
  });
});

describe("buildUpcomingStops — label peran duplikat (v1.10.5, issue #35)", () => {
  const NAMES_6K: Record<string, string> = {
    H00043P: "Kuningan",
    B00163P: "BNI Syariah",
    B02396P: "Mega Kuningan",
  };
  const stopName6K = (code: string) => NAMES_6K[code.toUpperCase()];

  it("halte muncul dua kali (ala DMR-250236): pertama PENURUNAN 5 min, kedua PENAIKAN 11 min; halte lain tanpa peran", () => {
    const b = bus({
      nextStop: { raw: "H00043P-Kuningan", code: "H00043P", name: "Kuningan" },
      stops: [
        { parent_stop_id: "H00043P", eta: 5 },
        { parent_stop_id: "H00043P", eta: 11 },
        { parent_stop_id: "B00163P", eta: 11 },
        { parent_stop_id: "B02396P", eta: 17 },
      ],
      etaByParent: { H00043P: 5, B00163P: 11, B02396P: 17 },
    });
    const out = buildUpcomingStops(b, { stopName: stopName6K });
    expect(out.map((s) => s.code)).toEqual(["H00043P", "H00043P", "B00163P", "B02396P"]);
    expect(out.map((s) => s.etaMin)).toEqual([5, 11, 11, 17]);
    expect(out[0].role).toBe("dropoff");
    expect(out[1].role).toBe("pickup");
    expect(out[2].role).toBeUndefined();
    expect(out[3].role).toBeUndefined();
  });

  it("kode tunggal: tanpa peran", () => {
    const b = bus({
      stops: [
        { parent_stop_id: "H00123P", eta: 4 },
        { parent_stop_id: "B06782P", eta: 6 },
      ],
      etaByParent: { H00123P: 4, B06782P: 6 },
    });
    const out = buildUpcomingStops(b, { stopName });
    expect(out.every((s) => s.role === undefined)).toBe(true);
  });

  it("jalur cadangan: duplikat di urutan trip juga ditandai", () => {
    const loop: RouteDirection = {
      ...DIRECTION,
      stops: [
        { code: "H00123P", name: "Mampang Prapatan", index: 0 },
        { code: "B06782P", name: "Mampang 10", index: 1 },
        { code: "H00123P", name: "Mampang Prapatan", index: 2 },
      ],
    };
    const b = bus({ stops: undefined, tripId: undefined, etaByParent: { H00123P: 3, B06782P: 6 } });
    const out = buildUpcomingStops(b, { stopName, directions: [loop] });
    expect(out.map((s) => s.code)).toEqual(["H00123P", "B06782P", "H00123P"]);
    expect(out[0].role).toBe("dropoff");
    expect(out[1].role).toBeUndefined();
    expect(out[2].role).toBe("pickup");
  });
});

describe("buildUpcomingStops — kasus kosong", () => {
  it("tanpa stops & tanpa directions -> []", () => {
    expect(buildUpcomingStops(bus({}), { stopName })).toEqual([]);
  });
  it("tanpa halte berikutnya -> []", () => {
    const b = bus({ nextStop: null, stops: [{ parent_stop_id: "H00123P", eta: 1 }] });
    expect(buildUpcomingStops(b, { stopName, directions: [DIRECTION] })).toEqual([]);
  });
});

describe("stopCardInfo — kartu halte peta Detail Bus (v1.7.0)", () => {
  const UPCOMING: UpcomingStop[] = [
    { code: "H00123P", name: "Mampang Prapatan", etaMin: 4, isRef: true },
    { code: "B06782P", name: "Mampang 10", etaMin: 6, isRef: false },
    { code: "B00938P", name: "Jln. Bina Harapan", etaMin: 9, isRef: false },
  ];
  it("halte berikut: status next, ETA + isRef dari upcoming", () => {
    const info = stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 1 }, DIRECTION, UPCOMING, "H00123P", "H00123P");
    expect(info).toEqual({ code: "H00123P", name: "Mampang Prapatan", index: 1, total: 4, etaMin: 4, status: "next", isRef: true });
  });
  it("halte sesudahnya: status upcoming, ETA dari upcoming", () => {
    const info = stopCardInfo({ code: "B00938P", name: "Jln. Bina Harapan", index: 3 }, DIRECTION, UPCOMING, "H00123P");
    expect(info.status).toBe("upcoming");
    expect(info.etaMin).toBe(9);
    expect(info.isRef).toBe(false);
  });
  it("halte sebelumnya: status passed, ETA null (tidak ada di upcoming)", () => {
    const info = stopCardInfo({ code: "H00049P", name: "Duren Tiga", index: 0 }, DIRECTION, UPCOMING, "H00123P");
    expect(info.status).toBe("passed");
    expect(info.etaMin).toBeNull();
  });
  it("upcoming kosong: status tetap dari indeks, ETA null", () => {
    const info = stopCardInfo({ code: "B06782P", name: "Mampang 10", index: 2 }, DIRECTION, [], "H00123P");
    expect(info.status).toBe("upcoming");
    expect(info.etaMin).toBeNull();
  });
  it("tanpa arah / halte berikut tak dikenal: status unknown, jangan menebak", () => {
    expect(stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 1 }, null, UPCOMING, "H00123P").status).toBe("unknown");
    expect(stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 1 }, DIRECTION, UPCOMING, undefined).status).toBe("unknown");
    expect(stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 1 }, DIRECTION, UPCOMING, "XXXXXX").status).toBe("unknown");
  });
  it("loop: kode sama muncul 2x — kemunculan pertama sudah lewat, kedua masih mendatang", () => {
    const loop: RouteDirection = {
      ...DIRECTION,
      stops: [
        { code: "H00123P", name: "Mampang Prapatan", index: 0 },
        { code: "B06782P", name: "Mampang 10", index: 1 },
        { code: "H00123P", name: "Mampang Prapatan", index: 2 },
      ],
    };
    expect(stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 0 }, loop, UPCOMING, "B06782P").status).toBe("passed");
    expect(stopCardInfo({ code: "H00123P", name: "Mampang Prapatan", index: 2 }, loop, UPCOMING, "B06782P").status).toBe("upcoming");
  });
  it("isRef jatuh ke refCode bila halte tidak ada di upcoming", () => {
    const info = stopCardInfo({ code: "H00049P", name: "Duren Tiga", index: 0 }, DIRECTION, UPCOMING, "H00123P", "H00049P");
    expect(info.isRef).toBe(true);
  });
});

describe("formatBusType", () => {
  it("pemisah _ dan - menjadi spasi, huruf besar", () => {
    expect(formatBusType("angkutan_umum_integrasi")).toBe("ANGKUTAN UMUM INTEGRASI");
    expect(formatBusType("bus-rapid_transit")).toBe("BUS RAPID TRANSIT");
    expect(formatBusType("  Angkutan   Umum ")).toBe("ANGKUTAN UMUM");
  });
  it("kosong/tidak ada -> '' (kotak disembunyikan, bukan ditebak)", () => {
    expect(formatBusType(undefined)).toBe("");
    expect(formatBusType(null)).toBe("");
    expect(formatBusType("   ")).toBe("");
  });
});
