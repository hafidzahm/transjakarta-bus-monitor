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
    activePlanId: DEFAULT_PLANS[0].id,
    onSelectPlan: vi.fn(),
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

describe("PlanSlide — mode lihat", () => {
  it("rencana default tampil: 2 leg + tujuan Mega Kuningan", () => {
    setup();
    expect(screen.getByText("Mulai di Halte Mampang Prapatan")).toBeTruthy();
    expect(screen.getByText("di Halte Kuningan transfer ke rute 6K")).toBeTruthy();
    expect(screen.getByText("Turun di Mega Kuningan")).toBeTruthy();
    expect(screen.getByText("arah Galunggung")).toBeTruthy();
    expect(screen.getByText("arah Balai Kota via Kuningan")).toBeTruthy();
    expect(screen.getByText("arah Senen")).toBeTruthy();
    expect(screen.getByText("arah Kuningan dan Karet")).toBeTruthy();
  });

  it("tiap leg menampilkan 3 bus berikutnya + ETA (bus ke-4 tidak tampil)", () => {
    const buses = [
      bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9 } }),
      bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2 } }),
      bus({ id: "c", bodyNo: "BMP-3", etaByParent: { H00123P: 5 } }),
      bus({ id: "e", bodyNo: "BMP-5", etaByParent: { H00123P: 12 } }),
      bus({ id: "d", bodyNo: "BMP-4", route: "6K", etaByParent: { H00043P: 7 } }),
    ];
    setup({ buses });
    expect(screen.getByText(/2 min/)).toBeTruthy();
    expect(screen.getByText(/5 min/)).toBeTruthy();
    expect(screen.getByText(/9 min/)).toBeTruthy();
    expect(screen.getByText(/7 min/)).toBeTruthy();
    expect(screen.queryByText(/12 min/)).toBeNull();
    expect(screen.getByText("BMP-1")).toBeTruthy();
    expect(screen.getByText("BMP-2")).toBeTruthy();
    expect(screen.getByText("BMP-3")).toBeTruthy();
    expect(screen.getByText("BMP-4")).toBeTruthy();
    expect(screen.queryByText("BMP-5")).toBeNull();
  });

  it("klik baris bus (mouse + Enter/Space) membuka Detail Bus yang benar", () => {
    const { props } = setup({
      buses: [
        bus({ id: "a", bodyNo: "BMP-1", etaByParent: { H00123P: 9 } }),
        bus({ id: "b", bodyNo: "BMP-2", etaByParent: { H00123P: 2 } }),
      ],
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

  it("leg tanpa bus live menampilkan pesan jujur (bukan ETA karangan)", () => {
    setup({ buses: [] });
    expect(screen.getByText(/Belum ada bus live 6, 6A, 6H/)).toBeTruthy();
    expect(screen.getByText(/Belum ada bus live 6K/)).toBeTruthy();
  });

  it("dropdown ganti rencana aktif memanggil onSelectPlan", () => {
    const { props } = setup({ plans: [...DEFAULT_PLANS, SECOND_PLAN] });
    const select = screen.getByLabelText("Rencana aktif") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "plan-2" } });
    expect(props.onSelectPlan).toHaveBeenCalledWith("plan-2");
  });

  it("hapus dua langkah: klik pertama mengaktifkan konfirmasi, kedua menghapus", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(props.onDeletePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yakin hapus?" }));
    expect(props.onDeletePlan).toHaveBeenCalledWith(DEFAULT_PLANS[0].id);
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
    expect(screen.getByText("Mulai di Halte Mampang Prapatan")).toBeTruthy();
  });

  it("'Baru' membuka form kosong; Simpan nonaktif sampai valid", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Baru" }));
    expect(screen.getByText(/Lengkapi nama, halte tujuan/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Simpan rencana" }) as HTMLButtonElement).disabled,
    ).toBe(true);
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
});

describe("PlanSlide — empty state", () => {
  it("tanpa rencana: pesan + 'Buat rencana' membuka form", () => {
    setup({ plans: [], activePlanId: null });
    expect(screen.getByText(/Belum ada rencana perjalanan/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buat rencana" }));
    expect(screen.getByLabelText("Nama rencana:")).toBeTruthy();
  });
});
