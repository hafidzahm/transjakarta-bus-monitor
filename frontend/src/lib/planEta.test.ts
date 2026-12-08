import { describe, expect, it } from "vitest";
import type { BusRecord } from "./bus";
import {
  boardingEtaAtStop,
  busContinuesToDestination,
  busRoleAtStop,
  destEtaOfBus,
  legDestinationCode,
  nextBusesForLeg,
  tripHeadMatchesDestination,
} from "./planEta";
import { DEFAULT_PLANS, type PlanLeg } from "./plans";
import type { RouteDetail } from "./routeDirections";

// Detail rute 6 minimal (urutan terverifikasi dari route-6.json):
// outbound "Galunggung": Duren Tiga → Mampang → Underpass Kuningan →
// Patra Kuningan → Kuningan; inbound "Ragunan": urutan sebaliknya.
const DETAIL_6: RouteDetail = {
  id: "6",
  long: "Ragunan - Galunggung",
  directions: [
    {
      kind: "outbound",
      tripId: "6-R05",
      headsign: "Galunggung",
      stops: [
        { code: "H00049P", name: "Duren Tiga", index: 8 },
        { code: "H00123P", name: "Mampang Prapatan", index: 9 },
        { code: "H00115P", name: "Underpass Kuningan", index: 10 },
        { code: "H00154P", name: "Patra Kuningan", index: 11 },
        { code: "H00043P", name: "Kuningan", index: 12 },
      ],
    },
    {
      kind: "inbound",
      tripId: "6-R04",
      headsign: "Ragunan",
      stops: [
        { code: "H00043P", name: "Kuningan", index: 5 },
        { code: "H00154P", name: "Patra Kuningan", index: 6 },
        { code: "H00115P", name: "Underpass Kuningan", index: 7 },
        { code: "H00123P", name: "Mampang Prapatan", index: 8 },
        { code: "H00049P", name: "Duren Tiga", index: 9 },
      ],
    },
  ],
};

const LEG_MAMPANG: PlanLeg = {
  id: "leg-1",
  stopCode: "H00123P",
  stopName: "Mampang Prapatan",
  routes: [{ code: "6", direction: "Galunggung" }],
};

function bus(partial: Partial<BusRecord>): BusRecord {
  return {
    id: "X",
    route: "6",
    nextStop: null,
    prevStop: null,
    dir: { label: null, src: null },
    estNum: null,
    tsMs: 1_000_000,
    ...partial,
  } as BusRecord;
}

function outboundBus(id: string, eta: number): BusRecord {
  return bus({
    id,
    bodyNo: `BMP-${id}`,
    prevStop: { raw: "Duren Tiga", code: "H00049P", name: "Duren Tiga" },
    nextStop: { raw: "Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
    etaByParent: { H00123P: eta },
  });
}

function inboundBus(id: string, eta: number): BusRecord {
  return bus({
    id,
    bodyNo: `BMP-${id}`,
    prevStop: { raw: "Kuningan", code: "H00043P", name: "Kuningan" },
    nextStop: { raw: "Patra Kuningan", code: "H00154P", name: "Patra Kuningan" },
    etaByParent: { H00123P: eta },
  });
}

describe("nextBusesForLeg", () => {
  it("4 bus ETA 2/5/9/12 -> hanya 3 teratas, urut menaik", () => {
    const out = nextBusesForLeg(
      [outboundBus("a", 9), outboundBus("b", 2), outboundBus("c", 5), outboundBus("d", 12)],
      LEG_MAMPANG,
      { "6": DETAIL_6 },
    );
    expect(out.map((x) => x.bus.id)).toEqual(["b", "c", "a"]);
    expect(out.map((x) => x.etaMin)).toEqual([2, 5, 9]);
  });

  it("ETA 0 ('Sekarang') ikut terpilih dan paling dulu", () => {
    const out = nextBusesForLeg(
      [outboundBus("a", 3), outboundBus("b", 0)],
      LEG_MAMPANG,
      { "6": DETAIL_6 },
    );
    expect(out.map((x) => x.bus.id)).toEqual(["b", "a"]);
  });

  it("bus arah berlawanan (inbound 'Ragunan') dibuang bila detail tersedia", () => {
    const out = nextBusesForLeg(
      [inboundBus("salah", 1), outboundBus("benar", 4)],
      LEG_MAMPANG,
      { "6": DETAIL_6 },
    );
    expect(out.map((x) => x.bus.id)).toEqual(["benar"]);
  });

  it("bus tanpa ETA server ke halte leg dibuang; ETA negatif dibuang", () => {
    const noEta = outboundBus("tanpa-eta", 5);
    delete (noEta as { etaByParent?: unknown }).etaByParent;
    const passed = outboundBus("lewat", -2);
    const out = nextBusesForLeg(
      [noEta, passed, outboundBus("ok", 6)],
      LEG_MAMPANG,
      { "6": DETAIL_6 },
    );
    expect(out.map((x) => x.bus.id)).toEqual(["ok"]);
  });

  it("rute di luar leg tidak masuk (mis. 7B di halte yang sama)", () => {
    const other = bus({ id: "lain", route: "7B", etaByParent: { H00123P: 1 } });
    const out = nextBusesForLeg([other, outboundBus("ok", 6)], LEG_MAMPANG, { "6": DETAIL_6 });
    expect(out.map((x) => x.bus.id)).toEqual(["ok"]);
  });

  it("leg tanpa rute -> []", () => {
    const leg: PlanLeg = { id: "l", stopCode: "H00123P", stopName: "M", routes: [] };
    expect(nextBusesForLeg([outboundBus("a", 2)], leg, { "6": DETAIL_6 })).toEqual([]);
  });

  it("fail-open: detail belum termuat -> arah tidak difilter", () => {
    // Bus inbound (arah salah) tetap tampil karena detail 6 belum ada.
    const out = nextBusesForLeg([inboundBus("salah", 1)], LEG_MAMPANG, {});
    expect(out.map((x) => x.bus.id)).toEqual(["salah"]);
  });

  it("fail-open: klasifikasi tidak dapat memutuskan (tanpa prev/next) -> bus tetap tampil", () => {
    const unknown = bus({ id: "ragu", etaByParent: { H00123P: 2 } });
    const out = nextBusesForLeg([unknown], LEG_MAMPANG, { "6": DETAIL_6 });
    expect(out.map((x) => x.bus.id)).toEqual(["ragu"]);
  });

  it("kunci ETA case-insensitive (h00123p kecil tetap terbaca)", () => {
    const lower = outboundBus("kecil", 3);
    lower.etaByParent = { h00123p: 3 };
    const out = nextBusesForLeg([lower], LEG_MAMPANG, { "6": DETAIL_6 });
    expect(out.map((x) => x.etaMin)).toEqual([3]);
  });

  it("leg multi-rute: bus dari rute berbeda diurut bersama, 3 teratas lintas rute", () => {
    const leg: PlanLeg = {
      id: "leg-m",
      stopCode: "H00123P",
      stopName: "Mampang Prapatan",
      routes: [{ code: "6" }, { code: "6A" }],
    };
    const a = bus({ id: "r6", route: "6", etaByParent: { H00123P: 7 } });
    const b = bus({ id: "r6a", route: "6A", etaByParent: { H00123P: 2 } });
    const c = bus({ id: "r6b", route: "6", etaByParent: { H00123P: 4 } });
    const d = bus({ id: "r6c", route: "6A", etaByParent: { H00123P: 9 } });
    const out = nextBusesForLeg([a, b, c, d], leg, {});
    expect(out.map((x) => x.bus.id)).toEqual(["r6a", "r6b", "r6"]);
  });

  it("arah kosong (tanpa direction) -> semua bus rute itu lolos filter arah", () => {
    const leg: PlanLeg = {
      id: "leg-nodir",
      stopCode: "H00123P",
      stopName: "Mampang Prapatan",
      routes: [{ code: "6" }],
    };
    const out = nextBusesForLeg([inboundBus("salah", 1), outboundBus("benar", 4)], leg, {
      "6": DETAIL_6,
    });
    expect(out.map((x) => x.bus.id)).toEqual(["salah", "benar"]);
  });
});

describe("busContinuesToDestination + filter penurunan saja (v1.10.3, diperbaiki v1.10.4 issue #33)", () => {
  // Leg 2 rencana default: naik 6K di Kuningan, tujuan Mega Kuningan.
  // v1.10.4 — rute 6K punya tujuan "Karet" (penaikan; "Kuningan" =
  // penurunan doang), seperti rencana default.
  const LEG_KUNINGAN_6K: PlanLeg = {
    id: "leg-2",
    stopCode: "H00043P",
    stopName: "Kuningan",
    routes: [{ code: "6K", direction: "Kuningan dan Karet", destination: "Karet" }],
  };
  const DEST_MEGA = "B02396P";
  const bus6K = (id: string, eta: number, extra: Partial<BusRecord> = {}): BusRecord =>
    bus({ id, route: "6K", bodyNo: `BMP-${id}`, etaByParent: { H00043P: eta }, ...extra });

  it("kasus pemicu (v1.10.4, mock SETIA data live): 6K 5 min penurunan dikecualikan, 6K 12 min lanjut dipilih", () => {
    // Data live nyata (issue #33, DMR-250228): bus penurunan PUNYA
    // ETA server ke Mega Kuningan (est. ke 11 min — server berbasis
    // rute/loop) — tapi `stops`-nya BERAKHIR di Kuningan (tanpa
    // lanjutan). KOREKSI v1.10.5 (issue #35): mock v1.10.4 yang
    // memberi stops [Kuningan, Mega Kuningan] pada bus penurunan itu
    // SALAH secara semantik dan tidak boleh dipakai lagi — bus yang
    // sisa halte-nya memuat tujuan sesudah halte naik adalah bus
    // LANJUT (bisa dinaiki), bukan penurunan; buktinya DMR-250236
    // (issue #35) yang `stops`-nya memuat Kuningan dua kali +
    // lanjutan. Pembeda penurunan sejati di sini: tripHead "Kuningan"
    // DAN stops berakhir di Kuningan.
    const dropoff = bus6K("turun", 5, {
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "H00043P" }],
      tripHead: "Kuningan",
    });
    // 12 min: lanjut ke Mega Kuningan — tripHead "Karet".
    const lanjut = bus6K("lanjut", 12, {
      etaByParent: { H00043P: 12, B02396P: 19 },
      tripHead: "Karet",
    });
    const out = nextBusesForLeg([dropoff, lanjut], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["lanjut"]);
    expect(out[0].etaMin).toBe(12);
  });

  it("tujuan ada di stops (tanpa ETA server ke tujuan) -> bus tetap valid", () => {
    const viaStops = bus6K("stops", 10, {
      stops: [{ parent_stop_id: "H00043P" }, { parent_stop_id: "B02396P" }],
    });
    const out = nextBusesForLeg([viaStops], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["stops"]);
  });

  it("fail-open: kedua data kosong/tanpa bukti -> bus tetap dimasukkan", () => {
    const noEvidence = bus6K("tanpa-bukti", 6);
    const unparseable = bus6K("tak-terbaca", 7, { stops: [{ a: 1 }] });
    const out = nextBusesForLeg([noEvidence, unparseable], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["tanpa-bukti", "tak-terbaca"]);
  });

  it("kunci stops alternatif (parentStopId) juga dibaca", () => {
    const dropoff = bus6K("turun2", 9, { stops: [{ parentStopId: "H00043P" }] });
    const out = nextBusesForLeg([dropoff], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out).toEqual([]);
  });

  it("tanpa destCode, filter dilewati (perilaku lama, tes lama tetap lolos)", () => {
    const dropoff = bus6K("turun", 8, { stops: [{ parent_stop_id: "H00043P" }] });
    const out = nextBusesForLeg([dropoff], LEG_KUNINGAN_6K, {});
    expect(out.map((x) => x.bus.id)).toEqual(["turun"]);
  });

  it("busContinuesToDestination: unit — stops / tanpa bukti / destCode kosong (v1.10.4: etaByParent TIDAK lagi menyelamatkan)", () => {
    // v1.10.4 (issue #33): ETA server ke tujuan TIDAK membuat bus
    // valid — server menghitung ETA sepanjang rute/loop, jadi bus
    // penurunan pun punya ETA ke tujuan. Hanya `stops` yang
    // menentukan (atau fail-open bila stops kosong).
    const etaButStopsExclude = bus6K("e", 5, {
      etaByParent: { H00043P: 5, B02396P: 9 },
      stops: [{ parent_stop_id: "H00043P" }],
    });
    expect(busContinuesToDestination(etaButStopsExclude, DEST_MEGA)).toBe(false);
    // Tanpa stops sama sekali: fail-open (tidak ada bukti) -> valid.
    const byEtaNoStops = bus6K("e2", 5, { etaByParent: { H00043P: 5, B02396P: 9 } });
    expect(busContinuesToDestination(byEtaNoStops, DEST_MEGA)).toBe(true);
    const byStops = bus6K("s", 5, { stops: [{ parent_stop_id: "B02396P" }] });
    expect(busContinuesToDestination(byStops, DEST_MEGA)).toBe(true);
    const noEvidence = bus6K("n", 5);
    expect(busContinuesToDestination(noEvidence, DEST_MEGA)).toBe(true);
    const dropoff = bus6K("d", 5, { stops: [{ parent_stop_id: "H00043P" }] });
    expect(busContinuesToDestination(dropoff, DEST_MEGA)).toBe(false);
    expect(busContinuesToDestination(dropoff, "")).toBe(true);
    // Kode tujuan case-insensitive.
    expect(busContinuesToDestination(byStops, "b02396p")).toBe(true);
  });
});

describe("filter tujuan via tripHead (v1.10.4, issue #33, Opsi B)", () => {
  // Konfirmasi Abdul 6 Des ~20:30 WIB: untuk 6K di Kuningan, tujuan
  // "Kuningan" = PENURUNAN (trip berakhir di Kuningan), tujuan
  // "Karet" = PENAIKAN (lanjut ke Mega Kuningan).
  const DEST_MEGA = "B02396P";
  const LEG_DEST: PlanLeg = {
    id: "leg-2",
    stopCode: "H00043P",
    stopName: "Kuningan",
    routes: [{ code: "6K", destination: "Karet" }],
  };
  const LEG_NODES: PlanLeg = {
    id: "leg-2",
    stopCode: "H00043P",
    stopName: "Kuningan",
    routes: [{ code: "6K" }],
  };
  const bus6K = (id: string, eta: number, extra: Partial<BusRecord> = {}): BusRecord =>
    bus({ id, route: "6K", bodyNo: `BMP-${id}`, etaByParent: { H00043P: eta }, ...extra });

  it("tripHead 'Kuningan dan Karet' cocok dengan tujuan 'Karet' (substring)", () => {
    const b = bus6K("a", 6, { tripHead: "Kuningan dan Karet" });
    const out = nextBusesForLeg([b], LEG_DEST, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["a"]);
  });

  it("tripHead 'Kuningan' TIDAK cocok dengan tujuan 'Karet' -> dikecualikan", () => {
    const b = bus6K("a", 6, { tripHead: "Kuningan" });
    const out = nextBusesForLeg([b], LEG_DEST, {}, DEST_MEGA);
    expect(out).toEqual([]);
  });

  it("fail-open: tripHead kosong -> bus tetap tampil meski tujuan 'Karet'", () => {
    const b = bus6K("a", 6);
    const out = nextBusesForLeg([b], LEG_DEST, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["a"]);
  });

  it("rute tanpa destination -> cek tujuan dilewati (tripHead apapun lolos)", () => {
    const b = bus6K("a", 6, { tripHead: "Kuningan" });
    const out = nextBusesForLeg([b], LEG_NODES, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["a"]);
  });

  it("case-insensitive: tripHead 'karet' cocok dengan tujuan 'Karet'", () => {
    const b = bus6K("a", 6, { tripHead: "karet" });
    const out = nextBusesForLeg([b], LEG_DEST, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["a"]);
  });

  it("tripHeadMatchesDestination: unit", () => {
    expect(tripHeadMatchesDestination(bus6K("a", 1, { tripHead: "Karet" }), "Karet")).toBe(true);
    expect(
      tripHeadMatchesDestination(bus6K("a", 1, { tripHead: "Kuningan dan Karet" }), "Karet"),
    ).toBe(true);
    expect(tripHeadMatchesDestination(bus6K("a", 1, { tripHead: "Kuningan" }), "Karet")).toBe(
      false,
    );
    expect(tripHeadMatchesDestination(bus6K("a", 1), "Karet")).toBe(true);
    expect(tripHeadMatchesDestination(bus6K("a", 1, { tripHead: "Kuningan" }), "")).toBe(true);
  });
});

describe("peran bus di halte naik + boarding ETA (v1.10.5, issue #35)", () => {
  // Leg 2 rencana default: naik 6K di Kuningan, tujuan Mega Kuningan,
  // tujuan pilihan "Karet".
  const LEG_KUNINGAN_6K: PlanLeg = {
    id: "leg-2",
    stopCode: "H00043P",
    stopName: "Kuningan",
    routes: [{ code: "6K", direction: "Kuningan dan Karet", destination: "Karet" }],
  };
  const DEST_MEGA = "B02396P";
  const bus6K = (id: string, eta: number, extra: Partial<BusRecord> = {}): BusRecord =>
    bus({ id, route: "6K", bodyNo: `DMR-${id}`, etaByParent: { H00043P: eta }, ...extra });

  // Mock ala DMR-250236 (screenshot 8 Des 2026, issue #35): tripHead
  // "KUNINGAN" (tujuan trip SAAT INI), tapi `stops` memuat Kuningan
  // dua kali (tiba 5 min, berangkat 11 min) + BNI Syariah + Mega
  // Kuningan — bus LANJUT, bukan penurunan.
  const lanjut236 = () =>
    bus6K("250236", 5, {
      tripHead: "KUNINGAN",
      etaByParent: { H00043P: 5, B02396P: 17 },
      stops: [
        { parent_stop_id: "H00043P", eta: 5 },
        { parent_stop_id: "H00043P", eta: 11 },
        { parent_stop_id: "B00163P", eta: 11 },
        { parent_stop_id: "B02396P", eta: 17 },
      ],
    });

  it("busRoleAtStop: duplikat halte naik + lanjutan = PENAIKAN", () => {
    expect(busRoleAtStop(lanjut236(), "H00043P", DEST_MEGA)).toBe("pickup");
  });

  it("busRoleAtStop: tujuan sesudah halte naik (tanpa duplikat) = PENAIKAN", () => {
    const b = bus6K("x", 8, {
      stops: [{ parent_stop_id: "H00043P" }, { parent_stop_id: "B02396P" }],
    });
    expect(busRoleAtStop(b, "H00043P", DEST_MEGA)).toBe("pickup");
  });

  it("busRoleAtStop: stops berakhir di halte naik = PENURUNAN", () => {
    const b = bus6K("x", 5, { stops: [{ parent_stop_id: "H00043P" }] });
    expect(busRoleAtStop(b, "H00043P", DEST_MEGA)).toBe("dropoff");
  });

  it("busRoleAtStop: melewati halte naik ke halte lain (bukan tujuan) = PENAIKAN", () => {
    const b = bus6K("x", 6, {
      stops: [{ parent_stop_id: "H00043P" }, { parent_stop_id: "B00163P" }],
    });
    expect(busRoleAtStop(b, "H00043P", DEST_MEGA)).toBe("pickup");
  });

  it("busRoleAtStop: stops kosong / halte naik tak ada di stops = undefined (fail-open)", () => {
    expect(busRoleAtStop(bus6K("x", 6), "H00043P", DEST_MEGA)).toBeUndefined();
    const noStop = bus6K("x", 6, { stops: [{ parent_stop_id: "B00163P" }] });
    expect(busRoleAtStop(noStop, "H00043P", DEST_MEGA)).toBeUndefined();
  });

  it("boardingEtaAtStop: kemunculan kedua 11 min; tunggal / tanpa eta -> null", () => {
    expect(boardingEtaAtStop(lanjut236(), "H00043P")).toBe(11);
    const single = bus6K("x", 8, { stops: [{ parent_stop_id: "H00043P", eta: 8 }] });
    expect(boardingEtaAtStop(single, "H00043P")).toBeNull();
    const noEta = bus6K("x", 8, {
      stops: [{ parent_stop_id: "H00043P", eta: 5 }, { parent_stop_id: "H00043P" }],
    });
    expect(boardingEtaAtStop(noEta, "H00043P")).toBeNull();
    expect(boardingEtaAtStop(bus6K("x", 8), "H00043P")).toBeNull();
  });

  it("nextBusesForLeg ala DMR-250236: tripHead 'KUNINGAN' TAPI tampil sebagai PENAIKAN, ETA keberangkatan 11 (bukan 5)", () => {
    const out = nextBusesForLeg([lanjut236()], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["250236"]);
    expect(out[0].etaMin).toBe(11);
    expect(out[0].role).toBe("pickup");
    // "Est. ke" tujuan TIDAK berubah (dari etaByParent).
    expect(destEtaOfBus(out[0].bus, DEST_MEGA)).toBe(17);
  });

  it("nextBusesForLeg: bus penurunan SEJATI (stops berakhir di Kuningan) tetap dikecualikan (R22)", () => {
    const dropoff = bus6K("turun", 5, {
      tripHead: "Kuningan",
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "H00043P" }],
    });
    const out = nextBusesForLeg([dropoff, lanjut236()], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["250236"]);
  });

  it("nextBusesForLeg: urutan memakai ETA naik — berangkat 11 min mendahului berangkat 14 min", () => {
    const other = bus6K("lain", 12, {
      tripHead: "Karet",
      etaByParent: { H00043P: 12, B02396P: 20 },
      stops: [
        { parent_stop_id: "H00043P", eta: 12 },
        { parent_stop_id: "H00043P", eta: 14 },
        { parent_stop_id: "B02396P", eta: 20 },
      ],
    });
    const out = nextBusesForLeg([other, lanjut236()], LEG_KUNINGAN_6K, {}, DEST_MEGA);
    expect(out.map((x) => x.bus.id)).toEqual(["250236", "lain"]);
    expect(out.map((x) => x.etaMin)).toEqual([11, 14]);
  });
});

describe("legDestinationCode + destEtaOfBus (est. ke per leg, v1.10.2)", () => {
  it("tujuan leg 1 = halte leg 2 (transfer); tujuan leg terakhir = tujuan rencana", () => {
    const plan = DEFAULT_PLANS[0];
    expect(legDestinationCode(plan, 0)).toBe("H00043P");
    expect(legDestinationCode(plan, 1)).toBe("B02396P");
  });

  it("destEtaOfBus: ETA bus ke halte tujuan dari eta_by_parent_stop_id", () => {
    const b = outboundBus("x", 2);
    b.etaByParent = { H00123P: 2, H00043P: 12 };
    expect(destEtaOfBus(b, "H00043P")).toBe(12);
    expect(destEtaOfBus(b, "B02396P")).toBeNull();
  });

  it("destEtaOfBus: tanpa ETA ke tujuan / ETA negatif -> null (fallback pemanggil)", () => {
    const noEta = outboundBus("tanpa", 5);
    delete (noEta as { etaByParent?: unknown }).etaByParent;
    expect(destEtaOfBus(noEta, "H00043P")).toBeNull();
    const passed = outboundBus("lewat", 5);
    passed.etaByParent = { H00043P: -1 };
    expect(destEtaOfBus(passed, "H00043P")).toBeNull();
  });
});
