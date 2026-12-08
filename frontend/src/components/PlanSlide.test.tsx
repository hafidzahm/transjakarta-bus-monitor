import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ROUTE_INFO, SEED_STOPS } from "../data/seeds";
import { fmtClock, type BusRecord } from "../lib/bus";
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
    onReorderPlans: vi.fn(),
    stopList: SEED_STOPS,
    routeList: routesFromSeed(ROUTE_INFO),
    routesSource: "seed",
    routeDetailsById: {},
    buses: [],
    connected: true,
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

/** v1.10.9 — Ubah/Hapus kartu Home ada di balik menu ⋮: buka menu lalu ketuk item-nya. */
function openCardMenuAndClick(item: RegExp) {
  fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
}

describe("PlanSlide — kartu ringkas (Home Rencana, v1.10.2)", () => {
  it("rencana default tampil sebagai kartu hero: judul + sub-header + ikon tujuan sekali (tanpa baris asal → tujuan, v1.10.11)", () => {
    setup();
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeTruthy();
    // v1.10.9 — sub-header jumlah + jam diperbarui + Live.
    expect(screen.getByText(`1 rencana aktif • diperbarui ${fmtClock(NOW)}`)).toBeTruthy();
    expect(screen.getByText("Live")).toBeTruthy();
    // v1.10.11 (issue #47, Opsi E) — baris asal → tujuan dihapus dari
    // kartu; nama halte hanya ada di judul rencana + Detail.
    expect(document.querySelector(".plan-card-route")).toBeNull();
    expect(screen.queryByText("Mampang Prapatan")).toBeNull();
    expect(screen.queryByText("Mega Kuningan")).toBeNull();
    // Tanpa bus live: ETA "—" per leg, tanpa jam tiba, tanpa "est. ke".
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.queryByText(/est\. ke/)).toBeNull();
    expect(screen.queryByText(/Tiba tujuan/)).toBeNull();
    // Ikon tujuan 💼 tampil SEKALI per kartu (di hero leg pertama);
    // ikon transfer per leg (🟡) tidak lagi ditampilkan di kartu.
    expect(screen.getAllByText("💼")).toHaveLength(1);
    expect(screen.queryByText("🟡")).toBeNull();
    // Ubah/Hapus TIDAK terlihat langsung — ada di balik menu ⋮.
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hapus" })).toBeNull();
    expect(screen.getByRole("button", { name: "Menu rencana" })).toBeTruthy();
    // Kartu ringkas TIDAK menampilkan nama halte / judul leg / "Turun di".
    expect(screen.queryByText("Mulai di Halte Mampang Prapatan")).toBeNull();
    expect(screen.queryByText("Turun di Mega Kuningan")).toBeNull();
    expect(screen.queryByLabelText("Rencana aktif")).toBeNull();
    expect(screen.getByRole("button", { name: "Tambah rencana" })).toBeTruthy();
  });

  it("tiap leg hanya menampilkan 1 bus (tercepat) + jam tiba tujuan leg itu", () => {
    const buses = [
      bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9, H00043P: 19 } }),
      bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
      bus({ id: "c", bodyNo: "BMP-3", etaByParent: { H00123P: 5, H00043P: 15 } }),
      bus({ id: "e", bodyNo: "BMP-5", etaByParent: { H00123P: 12, H00043P: 22 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
    ];
    setup({ buses });
    // Kartu: hanya bus tercepat per leg (2 min + 7 min); bus ke-2/3/4 tidak tampil.
    expect(screen.getByText("2 min")).toBeTruthy();
    expect(screen.getByText("7 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.queryByText("9 min")).toBeNull();
    // Jam tiba tujuan per leg (tidak ditotal): leg 1 ke Kuningan 12 min,
    // leg 2 ke Mega Kuningan 11 min — v1.10.9 menggantikan "est. ke X min".
    // v1.10.12 (issue #49, Opsi B) — leg 1 (bukan terakhir) menyebut
    // nama halte: "Tiba di Kuningan"; leg terakhir tetap "Tiba tujuan".
    expect(screen.getByText(`Tiba di Kuningan ~${fmtClock(NOW + 12 * 60000)}`)).toBeTruthy();
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 11 * 60000)}`)).toBeTruthy();
    expect(screen.queryByText(/est\. ke/)).toBeNull();
    // Leg 1 = hero (ETA besar), leg 2 = baris ringkas.
    const lines = document.querySelectorAll(".plan-card .plan-leg-line");
    expect(lines).toHaveLength(2);
    expect(lines[0].classList.contains("plan-card-hero")).toBe(true);
    expect(lines[1].classList.contains("plan-card-hero")).toBe(false);
    expect(lines[0].querySelector(".plan-card-hero-eta")?.textContent).toBe("2 min");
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
    // v1.10.9 — tanpa bus: ETA "—" per leg, tanpa jam tiba, tanpa "est. ke".
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.queryByText(/Tiba tujuan/)).toBeNull();
    expect(screen.queryByText(/est\. ke/)).toBeNull();
  });

  it("jam tiba memakai fallback ETA halte naik bila bus tanpa ETA ke tujuan", () => {
    const buses = [bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2 } })];
    setup({ buses });
    // Leg 1: bus tanpa ETA ke Kuningan -> fallback ke ETA halte naik (2 min).
    // v1.10.12 (issue #49, Opsi B) — leg 1 menyebut nama halte transfer.
    expect(screen.getByText(`Tiba di Kuningan ~${fmtClock(NOW + 2 * 60000)}`)).toBeTruthy();
    // Leg 2: tanpa bus -> tanpa jam tiba.
    expect(screen.queryByText(/Tiba tujuan/)).toBeNull();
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

  it("dua rencana tampil sebagai dua kartu; tiap kartu ada menu ⋮ sendiri (Ubah/Hapus di balik menu)", () => {
    setup({ plans: [...DEFAULT_PLANS, SECOND_PLAN] });
    expect(document.querySelectorAll(".plan-card")).toHaveLength(2);
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeTruthy();
    expect(screen.getByText("Pulang")).toBeTruthy();
    // v1.10.9 — sub-header menghitung kedua rencana.
    expect(screen.getByText(`2 rencana aktif • diperbarui ${fmtClock(NOW)}`)).toBeTruthy();
    // v1.10.9 — Ubah/Hapus tidak terlihat langsung; tiap kartu punya ⋮ sendiri.
    expect(screen.getAllByRole("button", { name: "Menu rencana" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hapus" })).toBeNull();
    expect(screen.queryByLabelText("Rencana aktif")).toBeNull();
  });

  it("hapus dua langkah per kartu lewat menu ⋮: klik pertama mengaktifkan konfirmasi, kedua menghapus", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Hapus" }));
    expect(props.onDeletePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Yakin hapus?" }));
    expect(props.onDeletePlan).toHaveBeenCalledWith(DEFAULT_PLANS[0].id);
  });
});

describe("PlanSlide — kartu hero Home (v1.10.9, issue #43)", () => {
  const heroBuses = [
    bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
    bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
  ];

  it("kartu hero: ETA besar leg pertama + jam tiba tujuan benar (now + destEta), tanpa baris asal → tujuan (v1.10.11)", () => {
    setup({ buses: heroBuses });
    const card = document.querySelector(".plan-card") as Element;
    // v1.10.11 (issue #47, Opsi E) — baris asal → tujuan dihapus dari kartu.
    expect(card.querySelector(".plan-card-route")).toBeNull();
    // Leg 1 hero: pill bus tercepat (6) + ETA besar 2 min.
    const hero = card.querySelector(".plan-card-hero") as Element;
    expect(hero.querySelector(".plan-card-hero-eta")?.textContent).toBe("2 min");
    expect(hero.querySelector(".route-badge")?.textContent).toBe("6");
    // Jam tiba tujuan leg 1 = now + destEta (12 min ke Kuningan).
    // v1.10.12 (issue #49, Opsi B) — leg 1 menyebut nama halte transfer.
    expect(hero.textContent).toContain(`Tiba di Kuningan ~${fmtClock(NOW + 12 * 60000)}`);
    // Leg 2 baris ringkas: pill 6K + ETA 7 min + jam tiba (11 min ke Mega Kuningan).
    const lines = card.querySelectorAll(".plan-leg-line");
    expect(lines).toHaveLength(2);
    expect(lines[1].classList.contains("plan-card-hero")).toBe(false);
    expect(lines[1].textContent).toContain("6K");
    expect(lines[1].textContent).toContain("7 min");
    expect(lines[1].textContent).toContain(`Tiba tujuan ~${fmtClock(NOW + 11 * 60000)}`);
    // Ikon tujuan sekali per kartu.
    expect(card.querySelectorAll(".plan-card-dest-icon")).toHaveLength(1);
  });

  it("menu ⋮ kartu: buka/tutup (scrim + Escape); Hapus dua langkah di dalam menu; tutup mereset konfirmasi", () => {
    const { props } = setup();
    // Menu tertutup: item Ubah/Hapus tidak ada di DOM.
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    // Buka menu: klik ⋮ tidak membuka Detail.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    expect(props.onOpenDetailPlan).not.toHaveBeenCalled();
    expect(screen.getByRole("menuitem", { name: /Ubah/ })).toBeTruthy();
    // Tutup lewat scrim (juga tidak membuka Detail).
    fireEvent.click(document.querySelector(".plan-menu-scrim") as Element);
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    expect(props.onOpenDetailPlan).not.toHaveBeenCalled();
    // Buka menu, tutup lewat Escape di tombol ⋮.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Menu rencana" }), { key: "Escape" });
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    // Hapus dua langkah: klik pertama hanya mengaktifkan konfirmasi.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Hapus$/ }));
    expect(props.onDeletePlan).not.toHaveBeenCalled();
    expect(screen.getByRole("menuitem", { name: /Yakin hapus\?/ })).toBeTruthy();
    // Tutup menu tanpa konfirmasi -> status konfirmasi direset.
    fireEvent.click(document.querySelector(".plan-menu-scrim") as Element);
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    expect(screen.getByRole("menuitem", { name: /^Hapus$/ })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /Yakin hapus\?/ })).toBeNull();
    // Klik Hapus dua kali berturut-turut -> terhapus (tetap di daftar, bukan Detail).
    fireEvent.click(screen.getByRole("menuitem", { name: /^Hapus$/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Yakin hapus\?/ }));
    expect(props.onDeletePlan).toHaveBeenCalledTimes(1);
    expect(props.onOpenDetailPlan).not.toHaveBeenCalled();
  });

  it("hanya satu menu ⋮ terbuka dalam satu waktu (dua kartu)", () => {
    setup({ plans: [...DEFAULT_PLANS, SECOND_PLAN] });
    const menus = screen.getAllByRole("button", { name: "Menu rencana" });
    fireEvent.click(menus[0]);
    expect(document.querySelectorAll(".plan-menu")).toHaveLength(1);
    fireEvent.click(menus[1]);
    // Menu kartu pertama tertutup, menu kartu kedua terbuka (satu menu di DOM).
    expect(document.querySelectorAll(".plan-menu")).toHaveLength(1);
    expect(screen.getByRole("menuitem", { name: /Ubah/ })).toBeTruthy();
  });

  it("'est. ke' tidak muncul di render Home walau bus punya ETA ke tujuan", () => {
    setup({ buses: heroBuses });
    expect(screen.queryByText(/est\. ke/)).toBeNull();
  });

  it("v1.10.11 — pill PENURUNAN tidak lagi tampil di kartu (bus tepi tetap tampil dengan ETA)", () => {
    const dropoff = bus({
      id: "turun",
      bodyNo: "DMR-250228",
      route: "6K",
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "B02396P" }, { parent_stop_id: "H00043P" }],
    });
    setup({ buses: [dropoff] });
    // Bus tetap tampil (5 min + jam tiba tujuan), tapi tanpa pill peran.
    expect(screen.getByText("5 min")).toBeTruthy();
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 11 * 60000)}`)).toBeTruthy();
    expect(screen.queryByText("PENURUNAN")).toBeNull();
    expect(screen.queryByText("PENAIKAN")).toBeNull();
  });

  it("tanpa rencana: sub-header 'Belum ada rencana • diperbarui HH:MM' + pesan kosong", () => {
    setup({ plans: [] });
    expect(screen.getByText(`Belum ada rencana • diperbarui ${fmtClock(NOW)}`)).toBeTruthy();
    expect(screen.getByText(/Belum ada rencana perjalanan/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buat rencana" })).toBeTruthy();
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
    // v1.10.6 (issue #37) — layout timeline: node halte (bukan lagi
    // "Mulai di Halte …"), hero card bus tercepat + jam tiba tujuan
    // (bukan lagi "est. ke X min").
    expect(screen.getByText("Mampang Prapatan")).toBeTruthy();
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeTruthy();
    expect(screen.getByText("Mega Kuningan")).toBeTruthy();
    expect(screen.getAllByText("TERCEPAT")).toHaveLength(2);
    // 3 bus leg 1 (2/5/9 min); jam tiba di Kuningan hanya di hero
    // card (bus tercepat, destEta 12 min) — baris ringkas hanya
    // menampilkan ETA + jam tiba di halte naik (sesuai mockup).
    expect(screen.getByText("2 min")).toBeTruthy();
    expect(screen.getByText("5 min")).toBeTruthy();
    expect(screen.getByText("9 min")).toBeTruthy();
    expect(screen.getByText(`tiba di Kuningan ${fmtClock(NOW + 12 * 60000)}`)).toBeTruthy();
    expect(screen.queryByText("BMP-5")).toBeNull();
    // Leg 2: 6K 7 min + tiba di Mega Kuningan 11 min.
    expect(screen.getByText("7 min")).toBeTruthy();
    expect(screen.getByText(`tiba di Mega Kuningan ${fmtClock(NOW + 11 * 60000)}`)).toBeTruthy();
    expect(screen.getByText("BMP-4")).toBeTruthy();
    expect(screen.getByRole("button", { name: "← Kembali" })).toBeTruthy();
    expect(screen.queryByText(/est\. ke/)).toBeNull();
    expect(screen.getByText(`Memperbarui otomatis • ${fmtClock(NOW)}`)).toBeTruthy();
  });

  it("v1.10.7 (issue #39) — hero card + baris ringkas menampilkan pill koridor per bus", () => {
    const buses = [
      bus({ id: "a", bodyNo: "BMP-1", route: "6", etaByParent: { H00123P: 9, H00043P: 19 } }),
      bus({ id: "b", bodyNo: "BMP-2", route: "6A", etaByParent: { H00123P: 2, H00043P: 12 } }),
      bus({ id: "c", bodyNo: "BMP-3", route: "6H", etaByParent: { H00123P: 5, H00043P: 15 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
    ];
    setup({ buses, detailPlanId: DEFAULT_PLANS[0].id });
    // Leg 1 multi-rute: hero = bus tercepat (6A, 2 min), baris ringkas
    // 6H (5 min) + 6 (9 min) — pill berbeda per bus (gate naik).
    const heroes = document.querySelectorAll(".plan-hero-main .route-badge");
    expect([...heroes].map((b) => b.textContent)).toEqual(["6A", "6K"]);
    const minis = document.querySelectorAll(".plan-mini-row .route-badge");
    expect([...minis].map((b) => b.textContent)).toEqual(["6H", "6"]);
    // Pill koridor juga terikat ke baris bus yang benar (bukan header leg):
    // baris ringkas "BMP-3" membawa pill 6H.
    const row3 = screen.getByText("BMP-3").closest(".plan-mini-row");
    expect(row3?.querySelector(".route-badge")?.textContent).toBe("6H");
  });

  it("v1.10.8 (issue #41) — daftar rute: pill sebaris + arah sebagai daftar panah berurutan", () => {
    setup({ buses: detailBuses, detailPlanId: DEFAULT_PLANS[0].id });
    const legs = document.querySelectorAll(".plan-timeline-leg .plan-leg-routes");
    expect(legs).toHaveLength(2);
    // Leg 1: pill 6/6A/6H dalam satu baris, arah "→ arah ..." di
    // bawahnya dengan urutan yang sama (sesuai mockup).
    const pills1 = [...legs[0].querySelectorAll(".plan-leg-pills .route-badge")].map(
      (b) => b.textContent,
    );
    expect(pills1).toEqual(["6", "6A", "6H"]);
    const dirs1 = [...legs[0].querySelectorAll(".plan-leg-direction")].map(
      (d) => d.textContent,
    );
    expect(dirs1).toEqual([
      "→ arah Galunggung",
      "→ arah Balai Kota via Kuningan",
      "→ arah Senen",
    ]);
    // Leg 2: satu rute 6K.
    const pills2 = [...legs[1].querySelectorAll(".plan-leg-pills .route-badge")].map(
      (b) => b.textContent,
    );
    expect(pills2).toEqual(["6K"]);
    const dirs2 = [...legs[1].querySelectorAll(".plan-leg-direction")].map(
      (d) => d.textContent,
    );
    expect(dirs2).toEqual(["→ arah Kuningan dan Karet"]);
    // Desain lama (pill + arah inline per rute) sudah tidak dipakai di Detail.
    expect(legs[0].querySelector(".plan-leg-route")).toBeNull();
  });

  it("v1.10.8 (issue #41) — rute tanpa arah menampilkan '→ semua arah'", () => {
    const planNoDir: TravelPlan = {
      ...DEFAULT_PLANS[0],
      legs: [
        {
          id: "leg-nodir",
          stopCode: "H00123P",
          stopName: "Mampang Prapatan",
          routes: [{ code: "6" }, { code: "6A", direction: "Balai Kota via Kuningan" }],
        },
        DEFAULT_PLANS[0].legs[1],
      ],
    };
    setup({ buses: detailBuses, plans: [planNoDir], detailPlanId: DEFAULT_PLANS[0].id });
    const legs = document.querySelectorAll(".plan-timeline-leg .plan-leg-routes");
    const dirs = [...legs[0].querySelectorAll(".plan-leg-direction")].map(
      (d) => d.textContent,
    );
    expect(dirs).toEqual(["→ semua arah", "→ arah Balai Kota via Kuningan"]);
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

  it("'Ubah' di Detail ada di menu ⋮; membuka form (tetap di konteks Detail; 'Batal' kembali ke Detail)", () => {
    const { props } = setup({ detailPlanId: DEFAULT_PLANS[0].id });
    // v1.10.6 (issue #37) — Ubah/Hapus disembunyikan di menu titik tiga.
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hapus" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ubah/ }));
    expect(screen.getByLabelText("Nama rencana:")).toBeTruthy();
    // Form dibuka tanpa menutup Detail (onCloseDetailPlan tidak dipanggil).
    expect(props.onCloseDetailPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.getByText("Mampang Prapatan")).toBeTruthy();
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

  it("kartu ringkas: bus lanjut tampil dengan ETA keberangkatan 11 min (bukan 5), tanpa pill peran (v1.10.11)", () => {
    setup({ buses: [lanjut236()] });
    // Leg 2 tidak lagi kosong; ETA naik 11 min, bukan kedatangan 5 min.
    expect(screen.getByText("11 min")).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 17 * 60000)}`)).toBeTruthy();
    // v1.10.11 (issue #47) — pill peran dihapus dari kartu Home.
    expect(screen.queryByText("PENAIKAN")).toBeNull();
    expect(screen.queryByText("PENURUNAN")).toBeNull();
  });

  it("Detail Rencana: hero card bus lanjut menampilkan ETA keberangkatan 11 min + jam tiba tujuan (bukan 5)", () => {
    // v1.10.6 — bus lanjut jadi HERO (satu-satunya bus leg 2); hero
    // tidak menampilkan pill PENAIKAN (titik hijau hanya di baris
    // ringkas), tapi ETA keberangkatan 11 min + jam tiba tujuan tetap.
    setup({ buses: [lanjut236()], detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getByText("DMR-250236")).toBeTruthy();
    expect(screen.getByText("11 min")).toBeTruthy();
    expect(screen.getByText(`tiba di Mega Kuningan ${fmtClock(NOW + 17 * 60000)}`)).toBeTruthy();
    expect(screen.queryByText("5 min")).toBeNull();
    expect(screen.queryByText("PENAIKAN")).toBeNull();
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
    expect(screen.getByText(`tiba di Mega Kuningan ${fmtClock(NOW + 11 * 60000)}`)).toBeTruthy();
  });
});

describe("PlanSlide — Detail Rencana timeline (v1.10.6, issue #37)", () => {
  // Dua bus lanjut 6K di leg 2: DMR-250267 (berangkat 9 min, hero)
  // + DMR-250236 (berangkat 11 min, baris ringkas).
  const lanjut267 = () =>
    bus({
      id: "250267",
      bodyNo: "DMR-250267",
      route: "6K",
      tripHead: "KUNINGAN",
      etaByParent: { H00043P: 9, B02396P: 13 },
      stops: [
        { parent_stop_id: "H00043P", eta: 3 },
        { parent_stop_id: "H00043P", eta: 9 },
        { parent_stop_id: "B00163P", eta: 9 },
        { parent_stop_id: "B02396P", eta: 13 },
      ],
    });
  const lanjut236b = () =>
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

  it("hero card = bus tercepat + jam tiba; bus ke-2 baris ringkas dengan titik PENAIKAN", () => {
    setup({ buses: [lanjut267(), lanjut236b()], detailPlanId: DEFAULT_PLANS[0].id });
    // Timeline: node awal, node transfer, node tujuan.
    expect(screen.getByText("Mampang Prapatan")).toBeTruthy();
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeTruthy();
    expect(screen.getByText("Mega Kuningan")).toBeTruthy();
    // Leg 1 tanpa bus (state kosong), leg 2 satu hero + satu baris ringkas.
    expect(screen.getByText(/Belum ada bus live 6, 6A, 6H/)).toBeTruthy();
    expect(screen.getAllByText("TERCEPAT")).toHaveLength(1);
    expect(screen.getByText("9 min")).toBeTruthy();
    expect(screen.getByText("DMR-250267")).toBeTruthy();
    expect(screen.getByText(`tiba ${fmtClock(NOW + 9 * 60000)}`)).toBeTruthy();
    expect(screen.getByText(`tiba di Mega Kuningan ${fmtClock(NOW + 13 * 60000)}`)).toBeTruthy();
    expect(screen.getByText("DMR-250236")).toBeTruthy();
    expect(screen.getByText("11 min")).toBeTruthy();
    // Titik hijau PENAIKAN hanya di baris ringkas (hero tidak pakai titik).
    expect(screen.getAllByLabelText("PENAIKAN")).toHaveLength(1);
    expect(screen.queryByText(/est\. ke/)).toBeNull();
  });

  it("klik baris ringkas (mouse + Enter/Space) membuka Detail Bus yang benar", () => {
    const { props } = setup({
      buses: [lanjut267(), lanjut236b()],
      detailPlanId: DEFAULT_PLANS[0].id,
    });
    const row = screen.getByRole("button", { name: /DMR-250236/ });
    const calls = (props.onSelectBus as unknown as { mock: { calls: BusRecord[][] } }).mock
      .calls;
    fireEvent.click(row);
    expect(calls).toHaveLength(1);
    expect(calls[0][0].bodyNo).toBe("DMR-250236");
    fireEvent.keyDown(row, { key: "Enter" });
    expect(calls).toHaveLength(2);
    fireEvent.keyDown(row, { key: " " });
    expect(calls).toHaveLength(3);
  });

  it("menu ⋮: buka/tutup (scrim + Escape); Hapus dua langkah di dalam menu; tutup mereset konfirmasi", () => {
    const { props } = setup({ detailPlanId: DEFAULT_PLANS[0].id });
    // Menu tertutup: item Ubah/Hapus tidak ada di DOM.
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    // Buka menu, tutup lewat scrim.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    expect(screen.getByRole("menuitem", { name: /Ubah/ })).toBeTruthy();
    fireEvent.click(document.querySelector(".plan-menu-scrim") as Element);
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    // Buka menu, tutup lewat Escape.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menuitem", { name: /Ubah/ })).toBeNull();
    // Hapus dua langkah: klik pertama hanya mengaktifkan konfirmasi.
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Hapus$/ }));
    expect(props.onDeletePlan).not.toHaveBeenCalled();
    expect(screen.getByRole("menuitem", { name: /Yakin hapus\?/ })).toBeTruthy();
    // Tutup menu tanpa konfirmasi -> status konfirmasi direset.
    fireEvent.click(document.querySelector(".plan-menu-scrim") as Element);
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    expect(screen.getByRole("menuitem", { name: /^Hapus$/ })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /Yakin hapus\?/ })).toBeNull();
    // Klik Hapus dua kali berturut-turut -> terhapus + kembali ke daftar.
    fireEvent.click(screen.getByRole("menuitem", { name: /^Hapus$/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Yakin hapus\?/ }));
    expect(props.onDeletePlan).toHaveBeenCalledTimes(1);
    expect(props.onCloseDetailPlan).toHaveBeenCalledTimes(1);
  });
});

describe("PlanSlide — mode ubah (form)", () => {
  it("'Ubah' membuka form; ubah nama + simpan memanggil onSavePlan", () => {
    const { props } = setup();
    openCardMenuAndClick(/Ubah/);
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
    openCardMenuAndClick(/Ubah/);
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
    openCardMenuAndClick(/Ubah/);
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
    openCardMenuAndClick(/Ubah/);
    expect(container.querySelector("#plan-dest")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-stop")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-route")).not.toBeNull();
    expect(container.querySelector("#plan-leg-1-stop")).not.toBeNull();
    expect(document.querySelectorAll("#refSearch")).toHaveLength(0);
    expect(document.querySelectorAll("#routeSearch")).toHaveLength(0);
  });

  it("ikon emoji per halte bisa diisi di form dan tersimpan (tujuan + tiap leg)", () => {
    const { props } = setup();
    openCardMenuAndClick(/Ubah/);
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
    openCardMenuAndClick(/Ubah/);
    expect(container.querySelector("#plan-dest-icon")).not.toBeNull();
    expect(container.querySelector("#plan-leg-0-icon")).not.toBeNull();
    expect(container.querySelector("#plan-leg-1-icon")).not.toBeNull();
    expect(document.querySelectorAll("#plan-dest-icon")).toHaveLength(1);
  });

  it("arah per rute bisa diubah lewat <select> (opsi dari terminus seed bila detail belum ada)", () => {
    const { props } = setup();
    openCardMenuAndClick(/Ubah/);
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
    openCardMenuAndClick(/Ubah/);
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
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 19 * 60000)}`)).toBeTruthy();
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

describe("PlanSlide — status koneksi jujur (v1.10.10, issue #45)", () => {
  it("tersambung: subhead 'Live', tanpa petunjuk koneksi, pesan kosong lama tetap", () => {
    setup({ connected: true });
    expect(screen.getByText("Live")).toBeTruthy();
    expect(screen.queryByText("Tidak tersambung")).toBeNull();
    expect(screen.queryByText(/periksa koneksi internet/)).toBeNull();
    // Tanpa bus: ETA "—" per leg tetap seperti semula (hero + baris ringkas).
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("tanpa rencana + putus: subhead 'Tidak tersambung', bukan 'Live'", () => {
    setup({ plans: [], connected: false });
    expect(screen.getByText("Tidak tersambung")).toBeTruthy();
    expect(screen.queryByText("Live")).toBeNull();
  });

  it("putus: subhead 'Tidak tersambung' + petunjuk koneksi sekali per kartu", () => {
    setup({ connected: false });
    expect(screen.getByText("Tidak tersambung")).toBeTruthy();
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Tidak tersambung — periksa koneksi internet.")).toBeTruthy();
  });

  it("Detail tanpa bus + putus: pesan menyebut koneksi, bukan 'menunggu pesan pertama'", () => {
    setup({ detailPlanId: DEFAULT_PLANS[0].id, connected: false });
    expect(screen.getAllByText(/tidak tersambung, periksa koneksi internet/)).toHaveLength(2);
    expect(screen.queryByText(/menunggu pesan pertama/)).toBeNull();
  });

  it("Detail tanpa bus + tersambung: pesan lama 'menunggu pesan pertama' tetap", () => {
    setup({ detailPlanId: DEFAULT_PLANS[0].id, connected: true });
    expect(screen.getAllByText(/menunggu pesan pertama/)).toHaveLength(2);
    expect(screen.queryByText(/tidak tersambung/)).toBeNull();
  });
});

describe("PlanSlide — kartu Home tanpa baris tujuan (v1.10.11, issue #47)", () => {
  // Rencana Gym Abdul (1 leg): Mampang Prapatan → Mampang 10,
  // rute 7B arah Kampung Rambutan.
  const GYM_PLAN: TravelPlan = {
    id: "plan-gym",
    name: "Gym",
    legs: [
      {
        id: "leg-gym-1",
        stopCode: "H00123P",
        stopName: "Mampang Prapatan",
        routes: [{ code: "7B", direction: "Kampung Rambutan" }],
      },
    ],
    destination: { stopCode: "B06782P", stopName: "Mampang 10" },
  };

  it("bus PENAIKAN tampil di kartu tanpa pill peran dan tanpa baris asal → tujuan", () => {
    const lanjut = bus({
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
    setup({ buses: [lanjut] });
    expect(document.querySelector(".plan-card-route")).toBeNull();
    expect(screen.queryByText("PENAIKAN")).toBeNull();
    expect(screen.queryByText("PENURUNAN")).toBeNull();
    // Bus tetap tampil dengan ETA keberangkatan 11 min.
    expect(screen.getByText("11 min")).toBeTruthy();
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 17 * 60000)}`)).toBeTruthy();
  });

  it("bus PENURUNAN (kasus tepi) tampil di kartu tanpa pill peran", () => {
    const dropoff = bus({
      id: "turun",
      bodyNo: "DMR-250228",
      route: "6K",
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "B02396P" }, { parent_stop_id: "H00043P" }],
    });
    setup({ buses: [dropoff] });
    expect(document.querySelector(".plan-card-route")).toBeNull();
    expect(screen.queryByText("PENURUNAN")).toBeNull();
    expect(screen.queryByText("PENAIKAN")).toBeNull();
    expect(screen.getByText("5 min")).toBeTruthy();
  });

  it("rencana 1 leg (Gym) hanya menampilkan hero — tanpa baris leg kedua dan tanpa baris asal → tujuan", () => {
    const gymBus = bus({
      id: "g1",
      bodyNo: "BMP-7B1",
      route: "7B",
      etaByParent: { H00123P: 5, B06782P: 8 },
    });
    setup({ plans: [GYM_PLAN], buses: [gymBus] });
    const card = document.querySelector(".plan-card") as Element;
    expect(card.querySelector(".plan-card-route")).toBeNull();
    // Hanya 1 baris leg, dan itu hero (tanpa baris ringkas leg kedua).
    const lines = card.querySelectorAll(".plan-leg-line");
    expect(lines).toHaveLength(1);
    expect(lines[0].classList.contains("plan-card-hero")).toBe(true);
    expect(lines[0].querySelector(".plan-card-hero-eta")?.textContent).toBe("5 min");
    expect(lines[0].textContent).toContain(`Tiba tujuan ~${fmtClock(NOW + 8 * 60000)}`);
    expect(screen.queryByText("PENAIKAN")).toBeNull();
  });

  it("Detail tetap menampilkan info peran dan tujuan (tidak berubah)", () => {
    const dropoff = bus({
      id: "turun",
      bodyNo: "DMR-250228",
      route: "6K",
      etaByParent: { H00043P: 5, B02396P: 11 },
      stops: [{ parent_stop_id: "B02396P" }, { parent_stop_id: "H00043P" }],
    });
    setup({ buses: [dropoff], detailPlanId: DEFAULT_PLANS[0].id });
    // Node timeline + pill peran di Detail tetap seperti v1.10.10.
    expect(screen.getByText("Mampang Prapatan")).toBeTruthy();
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeTruthy();
    expect(screen.getByText("Mega Kuningan")).toBeTruthy();
    expect(screen.getByText("PENURUNAN")).toBeTruthy();
  });
});

describe("PlanSlide — label tiba di transfer + ≡ urut + switch fetch (v1.10.12, issue #49)", () => {
  // Rencana 3 leg (untuk label baris tengah): Mampang → Kuningan →
  // Mega Kuningan → Mampang 10.
  const THREE_LEG_PLAN: TravelPlan = {
    id: "plan-3leg",
    name: "Tiga Leg",
    legs: [
      { id: "leg-3a", stopCode: "H00123P", stopName: "Mampang Prapatan", routes: [{ code: "6" }] },
      { id: "leg-3b", stopCode: "H00043P", stopName: "Kuningan", routes: [{ code: "6K" }] },
      { id: "leg-3c", stopCode: "B02396P", stopName: "Mega Kuningan", routes: [{ code: "7B" }] },
    ],
    destination: { stopCode: "B06782P", stopName: "Mampang 10" },
  };
  const heroBuses = [
    bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
    bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
  ];

  it("hero multi-leg: 'Tiba di Kuningan' (bukan 'Tiba tujuan'); leg terakhir tetap 'Tiba tujuan'", () => {
    setup({ buses: heroBuses });
    const card = document.querySelector(".plan-card") as Element;
    const hero = card.querySelector(".plan-card-hero") as Element;
    expect(hero.textContent).toContain(`Tiba di Kuningan ~${fmtClock(NOW + 12 * 60000)}`);
    expect(hero.textContent).not.toContain("Tiba tujuan");
    const lines = card.querySelectorAll(".plan-leg-line");
    expect(lines[1].textContent).toContain(`Tiba tujuan ~${fmtClock(NOW + 11 * 60000)}`);
    // Hanya ada SATU "Tiba tujuan" di kartu (leg terakhir).
    expect(screen.getAllByText(/Tiba tujuan/)).toHaveLength(1);
  });

  it("rencana 3 leg: baris tengah 'Tiba di Mega Kuningan', terakhir 'Tiba tujuan'", () => {
    const buses = [
      bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2, H00043P: 12 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7, B02396P: 11 } }),
      bus({ id: "g", bodyNo: "BMP-7", route: "7B", etaByParent: { B02396P: 3, B06782P: 9 } }),
    ];
    setup({ plans: [THREE_LEG_PLAN], buses });
    const lines = document.querySelectorAll(".plan-card .plan-leg-line");
    expect(lines).toHaveLength(3);
    expect(lines[0].textContent).toContain(`Tiba di Kuningan ~${fmtClock(NOW + 12 * 60000)}`);
    expect(lines[1].textContent).toContain(`Tiba di Mega Kuningan ~${fmtClock(NOW + 11 * 60000)}`);
    expect(lines[2].textContent).toContain(`Tiba tujuan ~${fmtClock(NOW + 9 * 60000)}`);
  });

  it("rencana 1 leg: hero tetap 'Tiba tujuan' (leg pertama = leg terakhir)", () => {
    const pulangBus = bus({ id: "p", bodyNo: "BMP-9", route: "6K", etaByParent: { B02396P: 4, H00123P: 9 } });
    setup({ plans: [SECOND_PLAN], buses: [pulangBus] });
    expect(screen.getByText(`Tiba tujuan ~${fmtClock(NOW + 9 * 60000)}`)).toBeTruthy();
    expect(screen.queryByText(/Tiba di /)).toBeNull();
  });

  it("header kartu: tombol ≡ + switch fetch + menu ⋮ (urutan: judul, ≡, switch, ⋮)", () => {
    setup({ buses: heroBuses });
    const head = document.querySelector(".plan-card-head") as Element;
    expect(head.querySelectorAll('[aria-label="Pindah urutan"]')).toHaveLength(1);
    expect(head.querySelectorAll('[role="switch"]')).toHaveLength(1);
    expect(head.querySelectorAll('[aria-label="Menu rencana"]')).toHaveLength(1);
    // Urutan DOM: ≡ dulu, lalu switch, lalu ⋮.
    const controls = [...head.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));
    expect(controls).toEqual(["Pindah urutan", "Fetch data Kerja — Mampang → Mega Kuningan", "Menu rencana"]);
  });

  it("switch OFF: kartu 'Jeda' + '—' semua leg, tanpa jam tiba; subhead menghitung 0", () => {
    const offPlan: TravelPlan = { ...DEFAULT_PLANS[0], fetchEnabled: false };
    const { props } = setup({ plans: [offPlan], buses: heroBuses });
    const sw = screen.getByRole("switch", { name: "Fetch data Kerja — Mampang → Mega Kuningan" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Jeda — fetch data dimatikan.")).toBeTruthy();
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.queryByText(/Tiba/)).toBeNull();
    expect(screen.queryByText("2 min")).toBeNull();
    expect(screen.getByText(`0 rencana aktif • diperbarui ${fmtClock(NOW)}`)).toBeTruthy();
    // Klik switch -> onSavePlan dipanggil dengan fetchEnabled: true.
    fireEvent.click(sw);
    expect(props.onSavePlan).toHaveBeenCalledWith({ ...offPlan, fetchEnabled: true });
  });

  it("rencana lama tanpa field fetchEnabled default ON (switch nyala, bus tampil)", () => {
    setup({ buses: heroBuses });
    const sw = screen.getByRole("switch", { name: "Fetch data Kerja — Mampang → Mega Kuningan" });
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("2 min")).toBeTruthy();
    expect(screen.queryByText(/Jeda/)).toBeNull();
  });

  it("subhead menghitung rencana ON saja (1 dari 2) + kartu OFF menampilkan 'Jeda'", () => {
    const offSecond: TravelPlan = { ...SECOND_PLAN, fetchEnabled: false };
    setup({ plans: [...DEFAULT_PLANS, offSecond], buses: heroBuses });
    expect(screen.getByText(`1 rencana aktif • diperbarui ${fmtClock(NOW)}`)).toBeTruthy();
    expect(screen.getAllByText("Jeda — fetch data dimatikan.")).toHaveLength(1);
    expect(screen.getAllByRole("switch")).toHaveLength(2);
  });

  it("Detail rencana OFF: pesan 'Jeda' per leg, tanpa bus live", () => {
    const offPlan: TravelPlan = { ...DEFAULT_PLANS[0], fetchEnabled: false };
    setup({ plans: [offPlan], buses: heroBuses, detailPlanId: DEFAULT_PLANS[0].id });
    expect(screen.getAllByText("Jeda — fetch data rencana ini dimatikan.")).toHaveLength(2);
    expect(screen.queryByText("2 min")).toBeNull();
    expect(screen.queryByText(/menunggu pesan pertama/)).toBeNull();
  });

  it("klik switch/≡ tidak membuka Detail (stopPropagation)", () => {
    const { props } = setup({ buses: heroBuses });
    fireEvent.click(screen.getByRole("switch", { name: /Fetch data/ }));
    fireEvent.click(screen.getByRole("button", { name: "Pindah urutan" }));
    expect(props.onOpenDetailPlan).not.toHaveBeenCalled();
  });
});
