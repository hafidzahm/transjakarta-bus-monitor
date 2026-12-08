import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ROUTE_INFO, SEED_STOPS } from "../data/seeds";
import type { BusRecord } from "../lib/bus";
import { DEFAULT_PLANS, type TravelPlan } from "../lib/plans";
import { routesFromSeed } from "../lib/routes";
import { PlanSlide, type PlanSlideProps } from "./PlanSlide";

const NOW = 1_700_000_000_000;

function bus(partial: Partial<BusRecord>): BusRecord {
  return {
    id: "X",
    route: "6",
    nextStop: null,
    prevStop: null,
    dir: { label: null, src: null },
    estNum: null,
    tsMs: NOW - 5000,
    ...partial,
  } as BusRecord;
}

const SECOND_PLAN: TravelPlan = {
  id: "plan-2",
  name: "Pulang",
  legs: [
    {
      id: "leg-2a",
      stopCode: "B02396P",
      stopName: "Mega Kuningan",
      routes: [{ code: "6K" }],
    },
  ],
  destination: { stopCode: "H00123P", stopName: "Mampang Prapatan" },
};

function setup(over: Partial<PlanSlideProps> = {}) {
  const props: PlanSlideProps = {
    plans: DEFAULT_PLANS,
    detailPlanId: null,
    onOpenDetailPlan: vi.fn(),
    onCloseDetailPlan: vi.fn(),
    onSavePlan: vi.fn(),
    onDeletePlan: vi.fn(),
    stopList: SEED_STOPS,
    routeList: routesFromSeed(ROUTE_INFO),
    routesSource: "seed",
    routeDetailsById: {},
    buses: [],
    onSelectBus: vi.fn(),
    now: NOW,
    onLookupCode: vi.fn().mockResolvedValue(null),
    onServerSearch: vi.fn().mockResolvedValue([]),
    serverSearching: false,
    ...over,
  };
  const utils = render(<PlanSlide {...props} />);
  return { ...utils, props };
}

describe("PlanSlide — kartu ringkas (Home Rencana, v1.10.2)", () => {
  it("rencana default tampil sebagai kartu: judul + pill rute + emoji tujuan/transfer", () => {
    setup();
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeTruthy();
    // Tanpa bus live: est. ke "-" dan ETA pertama "-".
    expect(screen.getAllByText("est. ke —")).toHaveLength(2);
    expect(screen.getAllByText("—")).toHaveLength(2);
    // Emoji kustom: 🟡 (transfer Kuningan) + 💼 (tujuan Mega Kuningan).
    expect(screen.getByText("🟡")).toBeTruthy();
    expect(screen.getByText("💼")).toBeTruthy();
    // Kartu ringkas TIDAK menampilkan nama halte / judul leg / "Turun di".
    expect(screen.queryByText("Mulai di Halte Mampang Prapatan")).toBeNull();
    expect(screen.queryByText("Turun di Mega Kuningan")).toBeNull();
    expect(screen.queryByLabelText("Rencana aktif")).toBeNull();
    expect(screen.getByRole("button", { name: "Tambah rencana" })).toBeTruthy();
  });

  it("tiap leg hanya menampilkan 1 bus (tercepat) + est. ke halte tujuan leg itu", () => {
    const buses = [
      bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9, H00043P: 19 } }),
      bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
      bus({ id: "c", bodyNo: "BMP-3", etaByParent: { H00123P: 5, H00043P: 15 } }),
      bus({ id: "e", bodyNo: "BMP-5", etaByParent: { H00123P: 12, H00043P: 22 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
    ];
    setup({ buses });
    // Kartu: hanya bus tercepat per leg (2 min + 7 min); bus ke-2/3/4 tidak tampil.
    // Matcher string (bukan regex): "est. ke 12 min" mengandung "2 min".
    expect(screen.getByText("2 min")).toBeTruthy();
    expect(screen.getByText("7 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.queryByText("9 min")).toBeNull();
    // Est. ke per leg (tidak ditotal): leg 1 ke Kuningan 12 min, leg 2 ke Mega Kuningan 11 min.
    expect(screen.getByText("est. ke 12 min")).toBeTruthy();
    expect(screen.getByText("est. ke 11 min")).toBeTruthy();
    // Nomor bus tidak tampil di kartu ringkas (hanya di Detail).
    expect(screen.queryByText("BMP-2")).toBeNull();
    expect(screen.queryByText("BMP-4")).toBeNull();
  });

  it("v1.10.3 — kartu ringkas hanya 1 pill per leg (rute bus tercepat); pill berganti bila bus tercepat berganti rute", () => {
    const buses = [
      bus({ id: "a", bodyNo: "BMP-1", route: "6", etaByParent: { H00123P: 5 } }),
      bus({ id: "b", bodyNo: "BMP-2", route: "6A", etaByParent: { H00123P: 2 } }),
      bus({ id: "c", bodyNo: "BMP-3", route: "6H", etaByParent: { H00123P: 9 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
    ];
    const { rerender, props } = setup({ buses });
    const journey = () =>
      screen.getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" });
    const pillTexts = () =>
      [...journey().querySelectorAll(".route-badge")].map((b) => b.textContent);
    // Leg 1 (6/6A/6H): hanya pill 6A (bus tercepat, 2 min); leg 2: 6K.
    expect(pillTexts()).toEqual(["6A", "6K"]);
    expect(screen.getByText("2 min")).toBeTruthy();
    // Bus tercepat berganti rute (6H kini 1 min) -> pill ikut berganti ke 6H + ETA 1 min.
    const buses2 = [
      bus({ id: "a", bodyNo: "BMP-1", route: "6", etaByParent: { H00123P: 5 } }),
      bus({ id: "b", bodyNo: "BMP-2", route: "6A", etaByParent: { H00123P: 2 } }),
      bus({ id: "c", bodyNo: "BMP-3", route: "6H", etaByParent: { H00123P: 1 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
    ];
    rerender(<PlanSlide {...props} buses={buses2} />);
    expect(pillTexts()).toEqual(["6H", "6K"]);
    expect(screen.getByText("1 min")).toBeTruthy();
  });

  it("v1.10.3 — belum ada bus: semua pill rute leg tampil + '—' (fallback)", () => {
    setup({ buses: [] });
    const journey = screen.getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" });
    const pillTexts = [...journey.querySelectorAll(".route-badge")].map((b) => b.textContent);
    // Leg 1: 6/6A/6H semua tampil; leg 2: 6K.
    expect(pillTexts).toEqual(["6", "6A", "6H", "6K"]);
    expect(screen.getAllByText("est. ke —")).toHaveLength(2);
  });

  it("est. ke memakai fallback ETA halte naik bila bus tanpa ETA ke tujuan", () => {
    const buses = [bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2 } })];
    setup({ buses });
    // Leg 1: bus tanpa ETA ke Kuningan -> fallback ke ETA halte naik (2 min).
    expect(screen.getByText("est. ke 2 min")).toBeTruthy();
    // Leg 2: tanpa bus -> "est. ke —".
    expect(screen.getByText("est. ke —")).toBeTruthy();
  });

  it("ketuk kartu (klik + Enter/Space) membuka Detail Rencana", () => {
    const { props } = setup();
    const journey = screen.getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" });
    fireEvent.click(journey);
    expect(props.onOpenDetailPlan).toHaveBeenCalledWith(DEFAULT_PLANS[0].id);
    fireEvent.keyDown(journey, { key: "Enter" });
    expect(props.onOpenDetailPlan).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(journey, { key: " " });
    expect(props.onOpenDetailPlan).toHaveBeenCalledTimes(3);
  });

  it("dua rencana tampil sebagai dua kartu; tiap kartu ada Ubah/Hapus sendiri", () => {
    setup({ plans: [...DEFAULT_PLANS, SECOND_PLAN] });
    expect(document.querySelectorAll(".plan-card")).toHaveLength(2);
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeTruthy();
    expect(screen.getByText("Pulang")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Ubah" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Hapus" })).toHaveLength(2);
    expect(screen.queryByLabelText("Rencana aktif")).toBeNull();
  });

  it("hapus dua langkah per kartu: klik pertama mengaktifkan konfirmasi, kedua menghapus", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(props.onDeletePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yakin hapus?" }));
    expect(props.onDeletePlan).toHaveBeenCalledWith(DEFAULT_PLANS[0].id);
  });
});

describe("PlanSlide — Detail Rencana (v1.10.2)", () => {
  const detailBuses = [
    bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9, H00043P: 19 } }),
    bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
    bus({ id: "c", bodyNo: "BMP-3", etaByParent: { H00123P: 5, H00043P: 15 } }),
    bus({ id: "e", bodyNo: "BMP-5", etaByParent: { H00123P: 12, H00043P: 22 } }),
    bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
  ];

  it("detail menampilkan 3 bus per leg + estimasi per bus + nama halte lengkap", () => {
    setup({ buses: detailBuses, detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getByText("Mulai di Halte Mampang Prapatan")).toBeTruthy();
    expect(screen.getByText("di Halte Kuningan transfer ke rute 6K")).toBeTruthy();
    expect(screen.getByText("Turun di Mega Kuningan")).toBeTruthy();
    // 3 bus leg 1 (2/5/9 min) + est. ke Kuningan per bus (12/15/19 min).
    // Matcher string (bukan regex): "est. ke 12 min" mengandung "2 min"
    // sehingga regex /2 min/ jadi ambigu (ditemukan 2 elemen).
    expect(screen.getByText("2 min")).toBeTruthy();
    expect(screen.getByText("5 min")).toBeTruthy();
    expect(screen.getByText("9 min")).toBeTruthy();
    expect(screen.getByText("est. ke 12 min")).toBeTruthy();
    expect(screen.getByText("est. ke 15 min")).toBeTruthy();
    expect(screen.getByText("est. ke 19 min")).toBeTruthy();
    expect(screen.queryByText("BMP-5")).toBeNull();
    // Leg 2: 6K 7 min + est. ke Mega Kuningan 11 min.
    expect(screen.getByText("7 min")).toBeTruthy();
    expect(screen.getByText("est. ke 11 min")).toBeTruthy();
    expect(screen.getByText("BMP-4")).toBeTruthy();
    expect(screen.getByRole("button", { name: "← Kembali" })).toBeTruthy();
  });

  it("klik baris bus di Detail (mouse + Enter/Space) membuka Detail Bus yang benar", () => {
    const { props } = setup({
      buses: [
        bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9 } }),
        bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2 } }),
      ],
      detailPlanId: DEFAULT_PLANS[0].id,
    });
    const row = screen.getByRole("button", { name: /BMP-2/ });
    const calls = (props.onSelectBus as unknown as { mock: { calls: BusRecord[][] } }).mock
      .calls;
    fireEvent.click(row);
    expect(calls).toHaveLength(1);
    expect(calls[0][0].bodyNo).toBe("BMP-2");
    fireEvent.keyDown(row, { key: "Enter" });
    expect(calls).toHaveLength(2);
    fireEvent.keyDown(row, { key: " " });
    expect(calls).toHaveLength(3);
    expect(calls[2][0].bodyNo).toBe("BMP-2");
  });

  it("leg tanpa bus live di Detail menampilkan pesan jujur (bukan ETA karangan)", () => {
    setup({ buses: [], detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getByText(/Belum ada bus live 6, 6A, 6H/)).toBeTruthy();
    expect(screen.getByText(/Belum ada bus live 6K/)).toBeTruthy();
  });

  it("'Kembali' di Detail memanggil onCloseDetailPlan", () => {
    const { props } = setup({ detailPlanId: DEFAULT_PLANS[0].id });
    fireEvent.click(screen.getByRole("button", { name: "← Kembali" }));
    expect(props.onCloseDetailPlan).toHaveBeenCalledTimes(1);
  });

  it("'Ubah' di Detail membuka form (tetap di konteks Detail; 'Batal' kembali ke Detail)", () => {
    const { props } = setup({ detailPlanId: DEFAULT_PLANS[0].id });
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    expect(screen.getByLabelText("Nama rencana:")).toBeTruthy();
    // Form dibuka tanpa menutup Detail (onCloseDetailPlan tidak dipanggil).
    expect(props.onCloseDetailPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.getByText("Mulai di Halte Mampang Prapatan")).toBeTruthy();
  });
});

describe("PlanSlide — pill peran (v1.10.5, issue #35)", () => {
  // Bus lanjut ala DMR-250236: tripHead "KUNINGAN" tapi `stops` memuat
  // Kuningan dua kali (tiba 5, berangkat 11) + lanjutan ke Mega Kuningan.
  const lanjut236 = () =>
    bus({
      id: "250236",
      bodyNo: "DMR-250236",
      route: "6K",
      tripHead: "KUNINGAN",
      etaByParent: { H00043P: 5, B02396P: 17 },
      stops: [
        { parent_stop_id: "H00043P", eta: 5 },
        { parent_stop_id: "H00043P", eta: 11 },
        { parent_stop_id: "B00163P", eta: 11 },
        { parent_stop_id: "B02396P", eta: 17 },
      ],
    });

  it("kartu ringkas: bus lanjut tampil sebagai PENAIKAN dengan ETA keberangkatan 11 min (bukan 5)", () => {
    setup({ buses: [lanjut236()] });
    // Leg 2 tidak lagi kosong; ETA naik 11 min, bukan kedatangan 5 min.
    expect(screen.getByText("11 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.getByText("est. ke 17 min")).toBeTruthy();
    // Pill peran PENAIKAN tampil di baris leg 2 kartu ringkas.
    expect(screen.getAllByText("PENAIKAN")).toHaveLength(1);
    expect(screen.queryByText("PENURUNAN")).toBeNull();
  });

  it("Detail Rencana: baris bus lanjut menampilkan PENAIKAN + ETA 11 min + nomor bodi", () => {
    setup({ buses: [lanjut236()], detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getByText("DMR-250236")).toBeTruthy();
    expect(screen.getByText("11 min")).toBeTruthy();
    expect(screen.getByText("PENAIKAN")).toBeTruthy();
    expect(screen.getByText("est. ke 17 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
  });

  it("Detail Rencana: pill PENURUNAN tampil bila bus berperang penurunan lolos gerbang tujuan leg", () => {
    // Kasus tepi (satu-satunya cara bus PENURUNAN tampil di leg 2):
    // bus sudah melewati Mega Kuningan lalu berakhir di Kuningan
    // (stops [Mega Kuningan, Kuningan]) — peran PENURUNAN, tapi lolos
    // gerbang `busContinuesToDestination` karena tujuan leg ada di
    // stops-nya. Bus penurunan SEJATI (stops berakhir di Kuningan
    // TANPA tujuan leg) TIDAK PERNAH tampil di leg 2 — gerbang itu
    // mengecualikannya, apa pun pilihan dropdown tujuan.
    const dropoff = bus({
      id: "turun",
      bodyNo: "DMR-250228",
      route: "6K",
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "B02396P" }, { parent_stop_id: "H00043P" }],
    });
    setup({ buses: [dropoff], detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getByText("DMR-250228")).toBeTruthy();
    expect(screen.getByText("5 min")).toBeTruthy();
    expect(screen.getByText("PENURUNAN")).toBeTruthy();
    expect(screen.getByText("est. ke 11 min")).toBeTruthy();
  });
});

describe("PlanSlide — mode ubah (form)", () => {
  it("'Ubah' membuka form; ubah nama + simpan memanggil onSavePlan", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    const nameInput = screen.getByLabelText("Nama rencana:") as HTMLInputElement;
    expect(nameInput.value).toBe("Kerja — Mampang → Mega Kuningan");
    fireEvent.change(nameInput, { target: { value: "Kerja pagi" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan rencana" }));
    expect(props.onSavePlan).toHaveBeenCalledTimes(1);
    const saved = (props.onSavePlan as unknown as { mock: { calls: TravelPlan[][] } }).mock
      .calls[0][0];
    expect(saved.name).toBe("Kerja pagi");
    expect(saved.id).toBe(DEFAULT_PLANS[0].id);
    expect(saved.legs).toHaveLength(2);
  });

  it("'Batal' menutup form tanpa menyimpan", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    const nameInput = screen.getByLabelText("Nama rencana:") as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Diubah tapi batal" } });
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(props.onSavePlan).not.toHaveBeenCalled();
    // Kembali ke daftar kartu (judul rencana terlihat lagi).
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeTruthy();
  });

  it("'Tambah rencana' membuka form kosong; Simpan nonaktif sampai valid", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Tambah rencana" }));
    expect(screen.getByText(/Lengkapi nama, halte tujuan/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Simpan rencana" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("v1.10.2 (Bug A) — input form menampilkan stop lengkap TANPA '(tanpa koordinat)' yang salah", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    // Dulu: refStop diteruskan hanya {code, name} (tanpa lat) sehingga
    // refDisplay menambahkan "(tanpa koordinat)" padahal seed punya koordinat.
    // Tiga RefSearch di form semuanya berlabel "Halte" — pakai id.
    expect((document.querySelector("#plan-dest") as HTMLInputElement).value).toBe(
      "B02396P — Mega Kuningan",
    );
    const leg0 = document.querySelector("#plan-leg-0-stop") as HTMLInputElement;
    const leg1 = document.querySelector("#plan-leg-1-stop") as HTMLInputElement;
    expect(leg0.value).toBe("H00123P — Mampang Prapatan");
    expect(leg1.value).toBe("H00043P — Kuningan");
  });

  it("id field form unik (idPrefix): tidak ada id 'refSearch'/'routeSearch' ganda", () => {
    const { container } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    expect(container.querySelector("#plan-dest")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-stop")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-route")).not.toBeNull();
    expect(container.querySelector("#plan-leg-1-stop")).not.toBeNull();
    expect(document.querySelectorAll("#refSearch")).toHaveLength(0);
    expect(document.querySelectorAll("#routeSearch")).toHaveLength(0);
  });

  it("ikon emoji per halte bisa diisi di form dan tersimpan (tujuan + tiap leg)", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    const destIcon = screen.getByLabelText("Ikon halte tujuan (emoji):") as HTMLInputElement;
    expect(destIcon.value).toBe("💼");
    fireEvent.change(destIcon, { target: { value: "🏋️" } });
    const leg1Icon = screen.getByLabelText("Ikon halte naik Leg 1 (emoji):") as HTMLInputElement;
    expect(leg1Icon.value).toBe("");
    fireEvent.change(leg1Icon, { target: { value: "🏠" } });
    const leg2Icon = screen.getByLabelText("Ikon halte naik Leg 2 (emoji):") as HTMLInputElement;
    expect(leg2Icon.value).toBe("🟡");
    fireEvent.click(screen.getByRole("button", { name: "Simpan rencana" }));
    const saved = (props.onSavePlan as unknown as { mock: { calls: TravelPlan[][] } }).mock
      .calls[0][0];
    expect(saved.destination.icon).toBe("🏋️");
    expect(saved.legs[0].icon).toBe("🏠");
    expect(saved.legs[1].icon).toBe("🟡");
  });

  it("id input ikon unik per field (tidak ada id ganda)", () => {
    const { container } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    expect(container.querySelector("#plan-dest-icon")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-icon")).not.toBeNull();
    expect(container.querySelector("#plan-leg-1-icon")).not.toBeNull();
    expect(document.querySelectorAll("#plan-dest-icon")).toHaveLength(1);
  });

  it("arah per rute bisa diubah lewat <select> (opsi dari terminus seed bila detail belum ada)", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    const dirSelect = screen.getByLabelText("Arah rute 6 (Leg 1)") as HTMLSelectElement;
    expect(dirSelect.value).toBe("Galunggung");
    fireEvent.change(dirSelect, { target: { value: "Ragunan" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan rencana" }));
    const saved = (props.onSavePlan as unknown as { mock: { calls: TravelPlan[][] } }).mock
      .calls[0][0];
    expect(saved.legs[0].routes.find((r) => r.code === "6")?.direction).toBe("Ragunan");
  });

  it("v1.10.4 — dropdown 'Tujuan' per rute: opsi terminus; 6K default 'Karet'; pilihan tersimpan", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ubah" }));
    // Leg 2, rute 6K: tujuan default "Karet" (rencana default v1.10.4).
    const destSelect = screen.getByLabelText("Tujuan rute 6K (Leg 2)") as HTMLSelectElement;
    expect(destSelect.value).toBe("Karet");
    // Opsi: "Semua tujuan" + terminus "Kuningan" dan "Karet".
    expect([...destSelect.querySelectorAll("option")].map((o) => o.value)).toEqual([
      "",
      "Kuningan",
      "Karet",
    ]);
    // Leg 1, rute 6: tanpa tujuan default.
    expect(
      (screen.getByLabelText("Tujuan rute 6 (Leg 1)") as HTMLSelectElement).value,
    ).toBe("");
    // Ubah 6K ke "Kuningan" lalu simpan.
    fireEvent.change(destSelect, { target: { value: "Kuningan" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan rencana" }));
    const saved = (props.onSavePlan as unknown as { mock: { calls: TravelPlan[][] } }).mock
      .calls[0][0];
    expect(saved.legs[1].routes.find((r) => r.code === "6K")?.destination).toBe("Kuningan");
    expect(saved.legs[0].routes.find((r) => r.code === "6")?.destination).toBeUndefined();
  });

  it("v1.10.4 — kartu ringkas memakai tujuan default 'Karet': bus tripHead 'Kuningan' (penurunan) tidak tampil", () => {
    const buses = [
      bus({ id: "t", bodyNo: "DMR-1", route: "6K", tripHead: "Kuningan", etaByParent: { H00043P: 5, B02396P: 11 } }),
      bus({ id: "l", bodyNo: "DMR-2", route: "6K", tripHead: "Karet", etaByParent: { H00043P: 12, B02396P: 19 } }),
    ];
    setup({ buses });
    // Leg 2: hanya bus lanjut (12 min, tripHead "Karet") yang tampil;
    // bus penurunan (5 min, tripHead "Kuningan") dikecualikan meski
    // etaByParent-nya memuat tujuan (mock setia data live).
    expect(screen.getByText("12 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.getByText("est. ke 19 min")).toBeTruthy();
  });
});

describe("PlanSlide — empty state", () => {
  it("tanpa rencana: pesan + 'Buat rencana' membuka form", () => {
    setup({ plans: [] });
    expect(screen.getByText(/Belum ada rencana perjalanan/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buat rencana" }));
    expect(screen.getByLabelText("Nama rencana:")).toBeTruthy();
  });
});
