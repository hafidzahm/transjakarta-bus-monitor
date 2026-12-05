import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BusDetail } from "./BusDetail";
import { fmtClock, type BusRecord, type StopRef } from "../lib/bus";

const REF: StopRef = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685 };
const NOW = new Date(2026, 10, 2, 5, 8, 0).getTime();

const NAMES: Record<string, string> = {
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
    routeColor: "8A5A2B",
    routeTextColor: "FFFFFF",
    type: "angkutan_umum_integrasi",
    tripHead: "Kampung Rambutan via Koridor 13",
    nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
    prevStop: { raw: "H00049P-Duren Tiga", code: "H00049P", name: "Duren Tiga" },
    dir: { label: "Kampung Rambutan", src: "trip_headsign" },
    estNum: null,
    etaByParent: { H00123P: 2, B06782P: 4, B00938P: 35 },
    stops: [
      { parent_stop_id: "H00049P", eta: 1 },
      { parent_stop_id: "H00123P", eta: 2 },
      { parent_stop_id: "B06782P", eta: 4 },
      { parent_stop_id: "B00938P", eta: 35 },
    ],
    tsMs: NOW,
    ...over,
  };
}

describe("BusDetail (v1.4.0)", () => {
  it("isi lengkap meniru TJ: pill, kotak Tipe terformat, Tujuan Akhir huruf besar, disclaimer, daftar kedatangan", () => {
    render(
      <BusDetail bus={bus({})} now={NOW} refStop={REF} stopName={stopName} stopListType={() => undefined} theme="dark" onBack={() => {}} />,
    );
    expect(screen.getByRole("heading", { name: "Detail Bus" })).toBeInTheDocument();
    expect(screen.getByText("7B")).toBeInTheDocument();
    expect(screen.getByText("BMP-240418")).toBeInTheDocument();
    expect(screen.getByText("Tipe")).toBeInTheDocument();
    expect(screen.getByText("ANGKUTAN UMUM INTEGRASI")).toBeInTheDocument();
    expect(screen.getByText("Tujuan Akhir")).toBeInTheDocument();
    expect(screen.getByText("KAMPUNG RAMBUTAN VIA KORIDOR 13")).toBeInTheDocument();
    expect(screen.getByText(/Waktu kedatangan bus dapat bervariasi/)).toBeInTheDocument();
    // Halte lewat (Duren Tiga) tidak tampil; sisa perjalanan berurutan.
    expect(screen.queryByText("Duren Tiga")).not.toBeInTheDocument();
    expect(screen.getByText("Mampang Prapatan")).toBeInTheDocument();
    expect(screen.getByText("Mampang 10")).toBeInTheDocument();
    expect(screen.getByText("Jln. Bina Harapan")).toBeInTheDocument();
    // ETA: <30 -> menit + jam; >=30 -> jam saja.
    expect(screen.getByText("2 min")).toBeInTheDocument();
    expect(screen.getByText(fmtClock(NOW + 2 * 60000))).toBeInTheDocument();
    expect(screen.getByText("4 min")).toBeInTheDocument();
    expect(screen.getByText(fmtClock(NOW + 35 * 60000))).toBeInTheDocument();
    expect(screen.queryByText("35 min")).not.toBeInTheDocument();
    // Penanda Patokan hanya di baris patokan.
    expect(screen.getByText("Patokan")).toBeInTheDocument();
  });

  it("ETA 0 -> 'Sekarang' tanpa label Perkiraan Kedatangan di baris itu", () => {
    render(
      <BusDetail
        bus={bus({ etaByParent: { H00123P: 0 }, stops: [{ parent_stop_id: "H00123P", eta: 0 }] })}
        now={NOW}
        refStop={REF}
        stopName={stopName}
        stopListType={() => undefined}
        theme="dark"
        onBack={() => {}}
      />,
    );
    expect(screen.getByText("Sekarang")).toBeInTheDocument();
    expect(screen.queryByText("Perkiraan Kedatangan")).not.toBeInTheDocument();
  });

  it("type kosong -> kotak Tipe disembunyikan (tidak dikarang); tripHead kosong -> kotak Tujuan Akhir juga hilang", () => {
    render(
      <BusDetail
        bus={bus({ type: undefined, tripHead: undefined })}
        now={NOW}
        refStop={REF}
        stopName={stopName}
        stopListType={() => undefined}
        theme="dark"
        onBack={() => {}}
      />,
    );
    expect(screen.queryByText("Tipe")).not.toBeInTheDocument();
    expect(screen.queryByText("Tujuan Akhir")).not.toBeInTheDocument();
  });

  it("tanpa data halte -> catatan jujur, bukan daftar karangan", () => {
    render(
      <BusDetail
        bus={bus({ stops: undefined, etaByParent: undefined })}
        now={NOW}
        refStop={REF}
        stopName={stopName}
        stopListType={() => undefined}
        theme="dark"
        onBack={() => {}}
      />,
    );
    expect(screen.getByText("Data kedatangan belum tersedia untuk bus ini.")).toBeInTheDocument();
  });

  it("lost -> catatan bus tidak lagi terlacak; tombol kembali memanggil onBack", () => {
    const onBack = vi.fn();
    render(
      <BusDetail bus={bus({})} now={NOW} refStop={REF} stopName={stopName} stopListType={() => undefined} lost theme="dark" onBack={onBack} />,
    );
    expect(screen.getByText(/Bus tidak lagi terlacak/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("BusDetail trip + sumber arah (v1.9.2, M12, #12)", () => {
  it("trip + sumber keyakinan tampil bila diberikan", () => {
    render(
      <BusDetail bus={bus({})} now={NOW} refStop={REF} stopName={stopName} stopListType={() => undefined} dirTripId="7B-R04" dirConfidence="dari urutan halte rute" theme="dark" onBack={() => {}} />,
    );
    expect(screen.getByText("Trip 7B-R04 · Arah dari urutan halte rute")).toBeInTheDocument();
  });
  it("hanya trip bila sumber tidak ada; tidak ada baris bila keduanya null", () => {
    const { rerender } = render(
      <BusDetail bus={bus({})} now={NOW} refStop={REF} stopName={stopName} stopListType={() => undefined} dirTripId="7B-R04" theme="dark" onBack={() => {}} />,
    );
    expect(screen.getByText("Trip 7B-R04")).toBeInTheDocument();
    rerender(
      <BusDetail bus={bus({})} now={NOW} refStop={REF} stopName={stopName} stopListType={() => undefined} theme="dark" onBack={() => {}} />,
    );
    expect(screen.queryByText(/Trip /)).not.toBeInTheDocument();
  });
});
