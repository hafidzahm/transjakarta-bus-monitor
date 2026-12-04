import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BusTable } from "./BusTable";
import { DEFAULT_REF_STOP, type BusRecord } from "../lib/bus";

function bus(partial: Partial<BusRecord>): BusRecord {
  return {
    id: "B1",
    route: "7B",
    nextStop: null,
    prevStop: null,
    dir: { label: null, src: null },
    estNum: null,
    tsMs: Date.now() - 1000,
    ...partial,
  } as BusRecord;
}

const ref = { ...DEFAULT_REF_STOP };
const stopType = () => "halte";

describe("BusTable", () => {
  it("menampilkan pill rute, tujuan tebal, [No. bus], dan ETA server dengan label", () => {
    const rows = [
      bus({
        bodyNo: "BMP-240340",
        route: "6",
        routeColor: "1BAC47",
        routeTextColor: "FFFFFF",
        dir: { label: "Galunggung", src: "trip_headsign" },
        nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
        etaByParent: { H00123P: 7 },
        stops: [{ a: 1 }],
      }),
    ];
    render(<BusTable rows={rows} emptyState={false} refStop={ref} hiddenCols={new Set([1, 3, 4, 5, 6, 8, 9, 11])} now={Date.now()} stopListType={stopType} />);
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByText("Galunggung")).toBeInTheDocument();
    expect(screen.getByText("[BMP-240340]")).toBeInTheDocument();
    expect(screen.getByText("7 min")).toBeInTheDocument();
    expect(screen.getByText("ETA server (dari pesan live)")).toBeInTheDocument();
  });

  it("badge pink hanya untuk livery bus_pink; empty-state bila buses lolos 0", () => {
    const pink = bus({ id: "P1", bodyNo: "PINK-1", livery: { key: "bus_pink" }, dir: { label: "X", src: "trip_headsign" } });
    const { rerender } = render(
      <BusTable rows={[pink]} emptyState={false} refStop={ref} hiddenCols={new Set([1, 3, 4, 5, 6, 8, 9, 11])} now={Date.now()} stopListType={stopType} />,
    );
    expect(screen.getByText("pink")).toBeInTheDocument();
    rerender(<BusTable rows={[]} emptyState={true} refStop={ref} hiddenCols={new Set()} now={Date.now()} stopListType={stopType} />);
    expect(screen.getByText("Tidak ada bus yang lolos filter saat ini")).toBeInTheDocument();
  });

  it("kolom tersembunyi tidak dirender", () => {
    const rows = [bus({ bodyNo: "B1" })];
    render(<BusTable rows={rows} emptyState={false} refStop={ref} hiddenCols={new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])} now={Date.now()} stopListType={stopType} />);
    expect(screen.getByText("baru saja")).toBeInTheDocument(); // hanya kolom 11 tampil
    expect(screen.queryByText("[B1]")).toBeNull();
  });

  it("segmen halte saat ini: sebelumnya -> berikut", () => {
    const rows = [
      bus({
        prevStop: { raw: "H00249P-Pasar Santa", code: "H00249P", name: "Pasar Santa" },
        nextStop: { raw: "H00192P-Rawa Barat", code: "H00192P", name: "Rawa Barat" },
      }),
    ];
    render(<BusTable rows={rows} emptyState={false} refStop={ref} hiddenCols={new Set([1, 2, 3, 4, 5, 6, 8, 9, 10, 11])} now={Date.now()} stopListType={stopType} />);
    expect(screen.getByText(/Pasar Santa/)).toBeInTheDocument();
    expect(screen.getByText(/Rawa Barat/)).toBeInTheDocument();
  });
});

describe("placeholder", () => {
  it("vitest mock sanity", () => {
    expect(vi.fn()).toBeDefined();
  });
});
