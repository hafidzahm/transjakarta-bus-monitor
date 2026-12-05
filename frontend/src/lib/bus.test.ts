// Tes logika murni port v13.26. RED->GREEN: modul bus.ts ditulis dari
// spesifikasi halaman kanonis, tes ini mengunci perilakunya.
import { describe, expect, it } from "vitest";
import {
  BusStore,
  buildRouteTopics,
  buildTopics,
  dirMatchesFilter,
  directionFor,
  dirState,
  etaCell,
  etaCellForMinutes,
  etaSrcAge,
  etaRef,
  fmtClock,
  fuzzyScore,
  getBreakpoint,
  isRefStop,
  lev,
  liveProvenRoutes,
  mergeBusMessage,
  mergeStopsIntoList,
  normalizeV2Stop,
  parseRefInput,
  parseStop,
  passesNoiseFilter,
  passesRefRouteFilter,
  reconnectDelayMs,
  routeBannerFromData,
  routeInfoFromData,
  scheduleMin,
  searchStops,
  serverEtaForRef,
  stopMatchScore,
  type BusRecord,
  type StopRef,
} from "./bus";
import { ROUTE_INFO, SEED_STOPS } from "../data/seeds";

const MAMPANG: StopRef = {
  code: "H00123P",
  name: "Mampang Prapatan",
  lat: -6.242748,
  lon: 106.825685,
  routes: ["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"],
};

function bus(partial: Partial<BusRecord>): BusRecord {
  return {
    id: "X",
    route: "7B",
    nextStop: null,
    prevStop: null,
    dir: { label: null, src: null },
    estNum: null,
    tsMs: 1_000_000,
    ...partial,
  } as BusRecord;
}

describe("seed data", () => {
  it("403 halte (183 halaman v13.26 + 220 koridor 1–13 v1.9.0) dan 61 rute", () => {
    expect(SEED_STOPS.length).toBe(403);
    expect(Object.keys(ROUTE_INFO).length).toBe(61);
    expect(SEED_STOPS[0].code).toBe("H00123P");
  });
  it("v1.9.0 — 3 nama laporan kini ketemu di seed (dulu 'Tidak ada halte yang cocok')", () => {
    const tanjung = searchStops("Tanjung Duren", SEED_STOPS);
    expect(tanjung.results.map((s) => s.code)).toContain("H00210S");
    expect(tanjung.results.map((s) => s.code)).toContain("H00211S");
    const petamburan = searchStops("Petamburan", SEED_STOPS);
    expect(petamburan.results[0].code).toBe("H00036C");
    const bundaran = searchStops("Bundaran HI Astra", SEED_STOPS);
    expect(bundaran.results[0].code).toBe("H00022P");
    expect(bundaran.results[0].name).toBe("Bundaran HI Astra");
  });
});

describe("parseStop", () => {
  it("string KODE-Nama", () => {
    expect(parseStop("B06782P-Mampang 10")).toEqual({ raw: "B06782P-Mampang 10", code: "B06782P", name: "Mampang 10" });
  });
  it("array ambil entri pertama, objek ambil field", () => {
    expect(parseStop([{ stop_code: "H00123P", stop_name: "Mampang Prapatan" }])?.code).toBe("H00123P");
    expect(parseStop({ code: "X1", name: "Y" })?.name).toBe("Y");
  });
  it("null -> null", () => {
    expect(parseStop(null)).toBeNull();
    expect(parseStop(undefined)).toBeNull();
  });
});

describe("fuzzy", () => {
  it("lev dasar", () => {
    expect(lev("", "abc")).toBe(3);
    expect(lev("patra", "patra")).toBe(0);
    expect(lev("patra", "patrx")).toBe(1);
  });
  it("substring=0, subsequence=1, satu typo lolos, dua typo gagal", () => {
    expect(fuzzyScore("patra", "Patra Kuningan")).toBe(0);
    expect(fuzzyScore("ptra", "Patra Kuningan")).toBe(1);
    expect(fuzzyScore("patrx", "Patra Kuningan")).toBeGreaterThanOrEqual(2);
    expect(fuzzyScore("patra", "Patra Kuningan")).toBeLessThan(Infinity);
    expect(fuzzyScore("zzzzz", "Patra Kuningan")).toBe(Infinity);
  });
  it("query <3 karakter hanya substring", () => {
    expect(fuzzyScore("pa", "Patra Kuningan")).toBe(0);
    expect(fuzzyScore("px", "Patra Kuningan")).toBe(Infinity);
  });
  it("kode halte substring saja, tanpa fuzzy", () => {
    const s = SEED_STOPS.find((x) => x.code === "H00123P")!;
    expect(stopMatchScore("h00123p", s)).toBe(0);
    expect(stopMatchScore("h00124p", s)).toBe(Infinity);
  });
  it("searchStops: kosong = urutan dataset, cap 200, skor lalu indeks", () => {
    const { results, total } = searchStops("", SEED_STOPS);
    expect(results[0].code).toBe("H00123P");
    expect(total).toBe(403);
    const patra = searchStops("patra", SEED_STOPS);
    expect(patra.results.some((s) => s.name.includes("Patra"))).toBe(true);
    expect(patra.results.some((s) => s.name === "Pasar Santa")).toBe(false);
  });
  it("v1.7.0 — 'Kuningan' persis pertama, bukan Lintas Atas (peringkat nama)", () => {
    const k = searchStops("Kuningan", SEED_STOPS);
    expect(k.results[0].code).toBe("H00043P");
    expect(k.results[0].name).toBe("Kuningan");
    const lower = searchStops("kuningan", SEED_STOPS);
    expect(lower.results[0].code).toBe("H00043P");
    // Awalan ("Kuningan 1") mendahului substring tengah nama.
    const k1 = searchStops("Kuningan 1", SEED_STOPS);
    expect(k1.results[0].name.startsWith("Kuningan 1")).toBe(true);
    const idxLintas = k.results.findIndex((s) => s.code === "B02140P");
    expect(idxLintas).toBeGreaterThan(0);
    // Data klaster: 6A di Kuningan (terverifikasi file rute 6A),
    // Flyover Kuningan ada. v1.9.0 — "6B" di Kuningan DIHAPUS
    // (koreksi v1.7.0: file 6B "via Semanggi" tidak memuat Kuningan).
    expect(SEED_STOPS.find((s) => s.code === "H00043P")?.routes).toContain("6A");
    expect(SEED_STOPS.find((s) => s.code === "H00043P")?.routes).not.toContain("6B");
    const fly = searchStops("flyover kuningan", SEED_STOPS);
    expect(fly.results[0].code).toBe("H00118P");
  });
  it("parseRefInput eksak saja, tidak menebak", () => {
    expect(parseRefInput("H00123P", SEED_STOPS)?.name).toBe("Mampang Prapatan");
    expect(parseRefInput("Mampang Prapatan (H00123P)", SEED_STOPS)?.code).toBe("H00123P");
    expect(parseRefInput("H00123P — Mampang Prapatan", SEED_STOPS)?.code).toBe("H00123P");
    expect(parseRefInput("Halte Entah", SEED_STOPS)).toBeNull();
  });
});

describe("scheduleMin hanya 7B", () => {
  it("KR dari Blok M dan BM dari Kampung Rambutan", () => {
    expect(scheduleMin({ name: "Mampang Prapatan" }, "Kampung Rambutan", "7B")).toBe(22);
    expect(scheduleMin({ name: "Duren Tiga" }, "Blok M", "7B")).toBe(64);
    expect(scheduleMin({ name: "Mampang Prapatan" }, "Kampung Rambutan", "6")).toBeNull();
    expect(scheduleMin({ name: "Entah" }, "Kampung Rambutan", "7B")).toBeNull();
  });
});

describe("directionFor", () => {
  it("trip_headsign menang, lalu direction, lalu segmen 7B, lalu generik", () => {
    expect(directionFor(null, null, "Kampung Rambutan", null, "7B")).toEqual({ label: "Kampung Rambutan", src: "trip_headsign" });
    expect(directionFor(null, null, null, "Blok M", "7B")).toEqual({ label: "Blok M", src: "direction" });
    expect(
      directionFor(parseStop("H00249P-Pasar Santa"), parseStop("H00192P-Rawa Barat"), null, null, "7B"),
    ).toEqual({ label: "Kampung Rambutan", src: "segmen halte" });
    expect(
      directionFor(parseStop("H00249P-Pasar Santa"), parseStop("H00192P-Rawa Barat"), null, null, "6"),
    ).toEqual({ label: "menuju Rawa Barat", src: "segmen halte", generic: true });
    expect(directionFor(null, parseStop("H00192P-Rawa Barat"), null, null, "6")).toEqual({
      label: "menuju Rawa Barat",
      src: "segmen halte",
      generic: true,
    });
    expect(directionFor(null, null, null, null, "7B")).toEqual({ label: null, src: null });
  });
});

describe("serverEtaForRef", () => {
  it("kunci publik persis lalu case-insensitive; kunci G tidak dipakai", () => {
    const b = bus({ etaByParent: { H00123P: 2, G00272: 99 } });
    expect(serverEtaForRef(b, MAMPANG)).toBe(2);
    const b2 = bus({ etaByParent: { h00123p: 5 } });
    expect(serverEtaForRef(b2, MAMPANG)).toBe(5);
    const b3 = bus({ etaByParent: { G00272: 99 } });
    expect(serverEtaForRef(b3, MAMPANG)).toBeNull();
  });
});

describe("etaRef urutan v13.7", () => {
  const now = 2_000_000;
  it("sudah lewat mengalahkan ETA server", () => {
    const b = bus({ prevStop: parseStop("H00123P-Mampang Prapatan"), etaByParent: { H00123P: 2 } });
    expect(etaRef(b, MAMPANG).kind).toBe("passed");
  });
  it("ETA server mengalahkan ETA live", () => {
    const b = bus({ nextStop: parseStop("H00123P-Mampang Prapatan"), estNum: 3, etaByParent: { H00123P: 2 } });
    expect(etaRef(b, MAMPANG)).toEqual({ min: 2, kind: "server", src: "ETA server (dari pesan live)" });
  });
  it("ETA live bila next==patokan dan tanpa ETA server; est 0 tetap dipakai di sini (bukan estimasi berikut)", () => {
    const b = bus({ nextStop: parseStop("H00123P-Mampang Prapatan"), estNum: 4 });
    expect(etaRef(b, MAMPANG).kind).toBe("live");
  });
  it("perkiraan jadwal 7B = est + selisih jadwal", () => {
    // next Pasar Santa (+5), patokan Mampang (+22), est 3 -> 3 + 17 = 20.
    // Bus harus toward: dir label Kampung Rambutan + jadwal next<=ref.
    const b = bus({
      nextStop: parseStop("H00249P-Pasar Santa"),
      prevStop: parseStop("H00192P-Rawa Barat"),
      dir: { label: "Kampung Rambutan", src: "trip_headsign" },
      estNum: 3,
      lat: -6.239239,
      lon: 106.807681,
    });
    const e = etaRef(b, MAMPANG);
    expect(e.kind).toBe("schedule");
    expect(e.min).toBe(20);
  });
  it("rute non-7B tanpa jadwal -> none bila tanpa kecepatan", () => {
    const b = bus({
      nextStop: parseStop("X1-Halte X"),
      dir: { label: "Tujuan X", src: "trip_headsign" },
      estNum: 3,
      route: "6",
    });
    expect(etaRef(b, MAMPANG).kind).toBe("none");
  });
});

describe("etaCell format aplikasi", () => {
  const now = 2_000_000;
  it("0 menit -> Sekarang tanpa label", () => {
    const b = bus({ etaByParent: { H00123P: 0 }, tsMs: now - 1000 });
    const c = etaCell(b, MAMPANG, now);
    expect(c.display).toBe("now");
    if (c.display === "now") expect(c.colorCls).toBe("live");
  });
  it("3 menit segar hijau dengan min+jam bila stops truthy; tanpa stops -> angka saja", () => {
    const fresh = bus({ etaByParent: { H00123P: 3 }, tsMs: now - 1000, stops: [{ a: 1 }] });
    const c1 = etaCell(fresh, MAMPANG, now);
    expect(c1).toMatchObject({ display: "minutes", etaInt: 3, bare: false, colorCls: "live" });
    const noStops = bus({ etaByParent: { H00123P: 3 }, tsMs: now - 1000 });
    const c2 = etaCell(noStops, MAMPANG, now);
    expect(c2).toMatchObject({ display: "minutes", bare: true });
    const stale = bus({ etaByParent: { H00123P: 3 }, tsMs: now - 20000, stops: [] });
    const c3 = etaCell(stale, MAMPANG, now);
    expect(c3).toMatchObject({ display: "minutes", colorCls: "stale" });
  });
  it(">=30 menit -> hanya jam", () => {
    const b = bus({ etaByParent: { H00123P: 35 }, tsMs: now - 1000, stops: [] });
    expect(etaCell(b, MAMPANG, now).display).toBe("clockOnly");
  });
  it("menjauh dan sudah lewat", () => {
    const away = bus({ prevStop: parseStop("H00192P-Rawa Barat"), lat: -6.20, lon: 106.80, prevLat: -6.23, prevLon: 106.82 });
    // movingTowardRef: jarak sekarang ke Mampang lebih jauh dari sebelumnya -> away
    expect(etaRef(away, MAMPANG).kind).toBe("away");
    expect(etaCell(away, MAMPANG, now).display).toBe("away");
  });
});

describe("dirState & noise filter v13.26", () => {
  const now = 2_000_000;
  it("ETA server -> toward dan lolos noise 1", () => {
    const b = bus({ etaByParent: { H00123P: 4 } });
    expect(dirState(b, MAMPANG)).toBe("toward");
    expect(passesNoiseFilter(b, MAMPANG, 1, now)).toBe(true);
  });
  it("sudah lewat gugur di semua level, tanpa grace, meski ada ETA server", () => {
    const b = bus({ prevStop: parseStop("H00123P-Mampang Prapatan"), etaByParent: { H00123P: 1 }, lastTowardMs: now - 1000 });
    expect(passesNoiseFilter(b, MAMPANG, 1, now)).toBe(false);
    expect(passesNoiseFilter(b, MAMPANG, 3, now)).toBe(true); // level 3 = semua
  });
  it("grace 60 detik menahan baris away/unknown; lewat 60 detik hilang di noise 1", () => {
    const b = bus({ lastTowardMs: now - 30000 });
    expect(dirState(b, MAMPANG)).toBe("unknown");
    expect(passesNoiseFilter(b, MAMPANG, 1, now)).toBe(true);
    const old = bus({ lastTowardMs: now - 70000 });
    expect(passesNoiseFilter(old, MAMPANG, 1, now)).toBe(false);
    expect(passesNoiseFilter(old, MAMPANG, 2, now)).toBe(true); // unknown lolos noise 2
  });
});

describe("filter rute & arah", () => {
  it("filter rute patokan: rute tak dikenal gugur bila daftar rute diketahui", () => {
    expect(passesRefRouteFilter(bus({ route: "7B" }), MAMPANG, true)).toBe(true);
    expect(passesRefRouteFilter(bus({ route: "9D" }), MAMPANG, true)).toBe(false);
    expect(passesRefRouteFilter(bus({ route: "?" }), MAMPANG, true)).toBe(false);
    expect(passesRefRouteFilter(bus({ route: "9D" }), { ...MAMPANG, routes: [] }, true)).toBe(true);
  });
  it("filter arah: next==terminus lolos; segmen generik disembunyikan", () => {
    const toTerm = bus({ nextStop: parseStop("X-Kampung Rambutan"), dir: { label: "menuju Kampung Rambutan", src: "segmen halte", generic: true } });
    expect(dirMatchesFilter(toTerm, "Kampung Rambutan")).toBe(true);
    const generic = bus({ nextStop: parseStop("H00192P-Rawa Barat"), dir: { label: "menuju Rawa Barat", src: "segmen halte", generic: true } });
    expect(dirMatchesFilter(generic, "Kampung Rambutan")).toBe(false);
    expect(dirMatchesFilter(generic, "ALL")).toBe(true);
  });
});

describe("mergeBusMessage anti-kedip v13.24", () => {
  const now = 2_000_000;
  it("pesan parsial tidak menghapus field lama; map ETA baru mengganti map lama", () => {
    const first = mergeBusMessage(undefined, {
      bus_body_no: "BMP-1",
      route_code: "7B",
      snap_latitude: -6.24,
      snap_longitude: 106.82,
      next_stops: "H00123P-Mampang Prapatan",
      eta_by_parent_stop_id: { H00123P: 5 },
      bearing: 90,
      timestamp: 1000,
    }, now)!;
    expect(first.etaByParent).toEqual({ H00123P: 5 });
    const second = mergeBusMessage(first, {
      bus_body_no: "BMP-1",
      route_code: "7B",
      timestamp: 1100,
    }, now)!;
    expect(second.nextStop?.code).toBe("H00123P");
    expect(second.bearing).toBe(90);
    expect(second.etaByParent).toEqual({ H00123P: 5 });
    const third = mergeBusMessage(second, {
      bus_body_no: "BMP-1",
      eta_by_parent_stop_id: { H00049P: 2 },
      timestamp: 1200,
    }, now)!;
    expect(third.etaByParent).toEqual({ H00049P: 2 });
  });
  it("v1.3.3 — trip_id live disimpan dan dipertahankan bila pesan berikutnya tidak membawanya; route_id TIDAK dipakai sebagai trip", () => {
    const first = mergeBusMessage(undefined, { bus_body_no: "BMP-9", route_code: "7B", route_id: "7B", trip_id: "7B-R04-live", timestamp: 1000 }, now)!;
    expect(first.tripId).toBe("7B-R04-live");
    const second = mergeBusMessage(first, { bus_body_no: "BMP-9", route_code: "7B", timestamp: 1100 }, now)!;
    expect(second.tripId).toBe("7B-R04-live");
    const noTrip = mergeBusMessage(undefined, { bus_body_no: "BMP-10", route_code: "7B", route_id: "7B", timestamp: 1000 }, now)!;
    expect(noTrip.tripId).toBeUndefined();
  });
  it("v1.3.3 — liveProvenRoutes: hanya rute dengan ETA server ke patokan / next / prev = patokan; bus area saja tidak masuk", () => {
    const ref = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685 };
    const proven = mergeBusMessage(undefined, { bus_body_no: "P1", route_code: "9X", eta_by_parent_stop_id: { H00123P: 4 }, timestamp: 1000 }, now)!;
    const byNext = mergeBusMessage(undefined, { bus_body_no: "P2", route_code: "8Y", next_stops: "H00123P-Mampang Prapatan", timestamp: 1000 }, now)!;
    const areaOnly = mergeBusMessage(undefined, { bus_body_no: "P3", route_code: "7Z", snap_latitude: -6.24, snap_longitude: 106.82, timestamp: 1000 }, now)!;
    expect(liveProvenRoutes([proven, byNext, areaOnly], ref)).toEqual(["9X", "8Y"]);
  });
  it("pesan lama/duplikat diabaikan", () => {
    const first = mergeBusMessage(undefined, { bus_body_no: "B1", timestamp: 1000 }, now)!;
    expect(mergeBusMessage(first, { bus_body_no: "B1", timestamp: 1000 }, now)).toBeNull();
    expect(mergeBusMessage(first, { bus_body_no: "B1", timestamp: 900 }, now)).toBeNull();
  });
  it("kecepatan dari dua posisi (>=5 detik, >=10 m, 0,5-80 km/jam)", () => {
    const first = mergeBusMessage(undefined, { bus_body_no: "B2", snap_latitude: -6.24, snap_longitude: 106.82, timestamp: 1000 }, now)!;
    const second = mergeBusMessage(first, { bus_body_no: "B2", snap_latitude: -6.24, snap_longitude: 106.83, timestamp: 1010 }, now)!;
    // ~1,1 km dalam 10 detik = ~400 km/jam -> di luar batas, kecepatan tidak disimpan
    expect(second.speedKmh).toBeUndefined();
    expect(second.prevLat).toBe(-6.24);
    const slow = mergeBusMessage(first, { bus_body_no: "B2", snap_latitude: -6.2401, snap_longitude: 106.8201, timestamp: 1010 }, now)!;
    expect(slow.speedKmh).toBeDefined();
    expect(slow.speedKmh!).toBeGreaterThanOrEqual(0.5);
    expect(slow.speedKmh!).toBeLessThanOrEqual(80);
  });
});

describe("BusStore", () => {
  it("dedup per bus_body_no, cap 200, urutan ETA menaik, empty-state", () => {
    const store = new BusStore();
    const now = 2_000_000;
    store.addPayload(JSON.stringify([
      { bus_body_no: "B1", route_code: "7B", eta_by_parent_stop_id: { H00123P: 9 }, timestamp: 1000 },
      { bus_body_no: "B2", route_code: "7B", eta_by_parent_stop_id: { H00123P: 2 }, timestamp: 1000 },
    ]), now);
    expect(store.buses.size).toBe(2);
    const vis = store.visible(MAMPANG, { refRouteFilterOn: true, filterRoute: "ALL", filterDir: "ALL", noiseLevel: 1 }, now);
    expect(vis.rows.map((r) => r.bodyNo)).toEqual(["B2", "B1"]);
    expect(vis.emptyState).toBe(false);
    const filtered = store.visible(MAMPANG, { refRouteFilterOn: true, filterRoute: "6", filterDir: "ALL", noiseLevel: 1 }, now);
    expect(filtered.rows).toEqual([]);
    expect(filtered.emptyState).toBe(true);
    // cap 200
    for (let i = 0; i < 205; i++) {
      store.addPayload(JSON.stringify({ bus_body_no: "BX" + i, route_code: "7B", timestamp: 2000 + i }), now);
    }
    expect(store.buses.size).toBe(200);
  });
  it("statistik kunci ETA hanya dari map mentah pesan", () => {
    const store = new BusStore();
    store.addPayload(JSON.stringify({ bus_body_no: "B1", eta_by_parent_stop_id: { H00123P: 2, H00049P: 4 }, timestamp: 1000 }), 1000);
    store.addPayload(JSON.stringify({ bus_body_no: "B1", timestamp: 1100 }), 1100); // tanpa map -> statistik tidak bertambah
    expect(store.etaKeyStats.get("H00123P")?.count).toBe(1);
    expect(store.etaKeyStats.get("H00049P")?.lastValue).toBe(4);
  });
  it("v1.6.0 — setMaxBuses: naik ke 2000 menahan lebih banyak bus; turun ke 200 langsung menggusur yang terlama", () => {
    const store = new BusStore();
    store.setMaxBuses(2000);
    for (let i = 0; i < 300; i++) {
      store.addPayload(JSON.stringify({ bus_body_no: "BX" + i, route_code: "7B", timestamp: 2000 + i }), 3000);
    }
    expect(store.buses.size).toBe(300);
    store.setMaxBuses(200);
    expect(store.buses.size).toBe(200);
    // Yang bertahan = 200 bus terbaru (timestamp terbesar).
    expect(store.buses.has("BX299")).toBe(true);
    expect(store.buses.has("BX0")).toBe(false);
  });
});

describe("topik & reconnect", () => {
  it("grid hardcode level 1/2/3", () => {
    expect(buildTopics(1).length).toBe(21);
    expect(buildTopics(2).length).toBe(48);
    expect(buildTopics(3).length).toBe(120);
    expect(buildTopics(2)).toContain("/mobile_armada/0020-0016/#");
  });
  it("topik rute dedupe", () => {
    expect(buildRouteTopics(["7B", "6", "7B"])).toEqual(["/mobile_armada/+/7B/#", "/mobile_armada/+/6/#"]);
  });
  it("backoff 1/2/5/10/30 detik", () => {
    expect([1, 2, 3, 4, 5, 9].map(reconnectDelayMs)).toEqual([1000, 2000, 5000, 10000, 30000, 30000]);
  });
});

describe("panel rute N.5/N.6", () => {
  it("banner: teks + warna; warna saja -> label faktual; kosong -> null", () => {
    // C1: fg banner kini dihitung WCAG — putih di #ff0000 hanya 4,0:1
    // (gagal), hitam 4,76:1 (lolos). Dulu YIQ memberi putih.
    expect(routeBannerFromData({ route_diversion_banner: "Alih rute via X", header_detail_color: "FF0000" }, "7B")).toEqual({
      text: "Alih rute via X",
      bg: "#ff0000",
      fg: "#111111",
    });
    expect(routeBannerFromData({ header_detail_color: "FFFFFF" }, "7B")?.text).toBe("Pengalihan rute 7B");
    expect(routeBannerFromData({}, "7B")).toBeNull();
    expect(routeBannerFromData({ route_diversion_banner: "" }, "7B")).toBeNull();
  });
  it("info rute: harga, jam, hari; kosong -> null", () => {
    expect(routeInfoFromData({ price: "3500", start_time: "05:00:00", end_time: "22:00:00", operational_days: ["Senin", "Selasa"] })).toBe(
      "Harga: Rp 3.500 • Jam: 05:00–22:00 • Hari: Senin, Selasa",
    );
    expect(routeInfoFromData({})).toBeNull();
  });
});

describe("normalisasi halte v2 & merge", () => {
  it("stop_id = kode publik; seed tidak ditimpa", () => {
    const n = normalizeV2Stop({ stop_id: "h00123p", stop_name: "Mampang Prapatan", stop_lat: -6.24, stop_lon: 106.82, routes: [{ route_short_name: "7B" }], bus_stop_type: "halte" });
    expect(n?.code).toBe("H00123P");
    expect(n?.routes).toEqual(["7B"]);
    const { list, added } = mergeStopsIntoList(SEED_STOPS.slice(0, 2), [
      { stop_id: "H00123P", stop_name: "Lain" },
      { stop_id: "B99999P", stop_name: "Baru" },
    ]);
    expect(added).toBe(1);
    expect(list[0].name).toBe("Mampang Prapatan");
    expect(list[list.length - 1].code).toBe("B99999P");
  });
});

describe("breakpoint responsif", () => {
  it("<=700 mobile, <=1024 tablet, selebihnya desktop", () => {
    expect(getBreakpoint(360)).toBe("mobile");
    expect(getBreakpoint(700)).toBe("mobile");
    expect(getBreakpoint(701)).toBe("tablet");
    expect(getBreakpoint(1024)).toBe("tablet");
    expect(getBreakpoint(1280)).toBe("desktop");
  });
});

describe("isRefStop", () => {
  it("kode case-insensitive atau nama sama", () => {
    expect(isRefStop(parseStop("h00123p-Mampang Prapatan"), MAMPANG)).toBe(true);
    expect(isRefStop(parseStop("X-Mampang Prapatan"), MAMPANG)).toBe(true);
    expect(isRefStop(parseStop("H00049P-Duren Tiga"), MAMPANG)).toBe(false);
  });
});

describe("etaCellForMinutes (v1.4.0 — format ETA dari menit eksplisit, untuk Detail Bus)", () => {
  const NOW = new Date(2026, 10, 2, 5, 8, 0).getTime();
  it("null/tidak ada -> none (tampil '-')", () => {
    expect(etaCellForMinutes(null, NOW, NOW)).toEqual({ display: "none" });
    expect(etaCellForMinutes(undefined, NOW, NOW)).toEqual({ display: "none" });
  });
  it("0 -> Sekarang, warna segar bila pesan baru", () => {
    expect(etaCellForMinutes(0, NOW, NOW)).toEqual({ display: "now", colorCls: "live" });
  });
  it("5 -> menit + jam kedatangan, floor untuk pecahan", () => {
    const c = etaCellForMinutes(5.9, NOW, NOW);
    expect(c.display).toBe("minutes");
    if (c.display === "minutes") {
      expect(c.etaInt).toBe(5);
      expect(c.clock).toBe(fmtClock(NOW + 5 * 60000));
      expect(c.colorCls).toBe("live");
    }
  });
  it("pesan basi (>15 detik) -> warna stale", () => {
    const c = etaCellForMinutes(5, NOW - 20000, NOW);
    expect(c.display).toBe("minutes");
    if (c.display === "minutes") expect(c.colorCls).toBe("stale");
  });
  it(">=30 -> hanya jam, warna more30", () => {
    const c = etaCellForMinutes(45, NOW, NOW);
    expect(c.display).toBe("clockOnly");
    if (c.display === "clockOnly") {
      expect(c.clock).toBe(fmtClock(NOW + 45 * 60000));
      expect(c.colorCls).toBe("more30");
    }
  });
});

describe("etaSrcAge (v1.9.2, M10, #12)", () => {
  const NOW = 1_700_000_000_000;
  const SRC = "ETA server (dari pesan live)";
  it("segar (<=15 detik) -> sumber apa adanya", () => {
    expect(etaSrcAge(SRC, NOW, NOW)).toBe(SRC);
    expect(etaSrcAge(SRC, NOW - 15000, NOW)).toBe(SRC);
  });
  it("basi 20 detik -> ditempel umur", () => {
    expect(etaSrcAge(SRC, NOW - 20000, NOW)).toBe(SRC + " · 20 detik lalu");
  });
  it("basi 2 menit -> menit", () => {
    expect(etaSrcAge(SRC, NOW - 120000, NOW)).toBe(SRC + " · 2 menit lalu");
  });
  it("null/ tanpa tsMs -> tidak ditempel", () => {
    expect(etaSrcAge(null, NOW - 20000, NOW)).toBeNull();
    expect(etaSrcAge(SRC, 0, NOW)).toBe(SRC);
  });
});
