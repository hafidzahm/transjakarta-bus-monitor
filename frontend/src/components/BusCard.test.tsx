import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BusList } from "./BusCard";
import { fmtClock, type BusRecord, type StopRef } from "../lib/bus";

const REF: StopRef = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685 };
const NOW = new Date(2026, 9, 27, 16, 15, 0).getTime();

function bus(over: Partial<BusRecord>): BusRecord {
  return {
    id: "BMP-240423",
    bodyNo: "BMP-240423",
    route: "7B",
    routeColor: "8A5A2B",
    routeTextColor: "FFFFFF",
    nextStop: { raw: "B02140P-Underpass Kuningan", code: "B02140P", name: "Underpass Kuningan" },
    prevStop: { raw: "H00049P-Duren Tiga", code: "H00049P", name: "Duren Tiga" },
    dir: { label: "Blok M Jalur 2", src: "trip_headsign" },
    estNum: null,
    etaByParent: { H00123P: 2 },
    stops: [{ a: 1 }],
    tsMs: NOW,
    ...over,
  };
}

describe("BusList (tampilan kartu default)", () => {
  it("kartu menampilkan pill rute + nomor bus, chip arah, halte sebelum -> berikut, dan ETA server", () => {
    render(<BusList rows={[bus({})]} emptyState={false} refStop={REF} now={NOW} stopListType={() => undefined} />);
    expect(screen.getByText("7B")).toBeInTheDocument();
    expect(screen.getByText("BMP-240423")).toBeInTheDocument();
    expect(screen.getByText("Blok M Jalur 2")).toBeInTheDocument();
    expect(screen.getByText("Duren Tiga")).toBeInTheDocument();
    expect(screen.getByText("Underpass Kuningan")).toBeInTheDocument();
    expect(screen.getByText("Perkiraan Kedatangan")).toBeInTheDocument();
    expect(screen.getByText("2 min")).toBeInTheDocument();
    expect(screen.getByText(fmtClock(NOW + 2 * 60000))).toBeInTheDocument();
    expect(screen.getByText("ETA server (dari pesan live)")).toBeInTheDocument();
  });

  it("v1.2.3: halte disusun 2 baris (saat ini -> / berikut), sumber ETA di kolom kanan bawah", () => {
    const { container } = render(
      <BusList rows={[bus({})]} emptyState={false} refStop={REF} now={NOW} stopListType={() => undefined} />,
    );
    const rows = container.querySelectorAll(".bus-card-stop-row");
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain("Duren Tiga");
    expect(rows[0].textContent).toContain("→");
    expect(rows[1].textContent).toContain("Underpass Kuningan");
    expect(rows[1].textContent).not.toContain("→");
    // Chip arah ada di kolom kiri (di dalam .bus-card-left), bukan di bawah baris atas.
    expect(container.querySelector(".bus-card-left .bus-card-dir")?.textContent).toBe("Blok M Jalur 2");
    // Sumber ETA ada di baris bawah, bukan di dalam kolom ETA atas.
    expect(container.querySelector(".bus-card-bottom .bus-card-eta-src")?.textContent).toBe(
      "ETA server (dari pesan live)",
    );
  });

  it("v1.2.6: bus pink -> latar kartu pink (dark mode), tanpa pill pink", () => {
    const { container } = render(
      <BusList
        rows={[bus({ livery: { key: "bus_pink" } })]}
        emptyState={false}
        refStop={REF}
        now={NOW}
        stopListType={() => undefined}
      />,
    );
    expect(container.querySelector(".bus-card-pink")).toBeInTheDocument();
    expect(container.querySelector(".bus-card .bus-pink-badge")).not.toBeInTheDocument();
  });

  it("ETA 0 menit tampil Sekarang (tanpa label menit)", () => {
    render(
      <BusList
        rows={[bus({ etaByParent: { H00123P: 0 } })]}
        emptyState={false}
        refStop={REF}
        now={NOW}
        stopListType={() => undefined}
      />,
    );
    expect(screen.getByText("Sekarang")).toBeInTheDocument();
    expect(screen.queryByText("0 min")).not.toBeInTheDocument();
  });

  it("state kosong menampilkan pesan tidak ada bus (bukan tabel kosong)", () => {
    render(<BusList rows={[]} emptyState={true} refStop={REF} now={NOW} stopListType={() => undefined} />);
    expect(screen.getByText("Tidak ada bus yang lolos filter saat ini")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
