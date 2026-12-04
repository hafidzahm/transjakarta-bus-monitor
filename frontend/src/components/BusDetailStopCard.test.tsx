// Tes kartu detail halte peta Detail Bus (v1.7.0) — komponen murni,
// tanpa peta (peta tidak bisa diuji di jsdom).
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fmtClock, type BusRecord } from "../lib/bus";
import type { StopCardInfo } from "../lib/busDetail";
import { BusDetailStopCard } from "./BusDetailStopCard";

const BUS: BusRecord = {
  id: "BMP-240418",
  bodyNo: "BMP-240418",
  route: "7B",
  nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
  prevStop: { raw: "H00049P-Duren Tiga", code: "H00049P", name: "Duren Tiga" },
  dir: { label: "Kampung Rambutan", src: "trip_headsign" },
  tripHead: "Kampung Rambutan via Koridor 13",
  estNum: null,
  tsMs: 1000,
};
const NOW = 1000 + 60_000; // 1 menit setelah data live -> segar

function info(over: Partial<StopCardInfo> = {}): StopCardInfo {
  return { code: "H00123P", name: "Mampang Prapatan", index: 1, total: 44, etaMin: 4, status: "next", isRef: true, ...over };
}

describe("BusDetailStopCard", () => {
  it("menampilkan nama, kode, ETA bus ini, status, urutan, dan tag Patokan", () => {
    render(<BusDetailStopCard info={info()} bus={BUS} now={NOW} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: /Mampang Prapatan/ })).toBeTruthy();
    expect(screen.getByText("H00123P")).toBeTruthy();
    // Jam kedatangan dihitung dari `now` (zona waktu lokal) — cocokkan
    // dengan fmtClock yang sama dipakai komponen.
    expect(screen.getByText(`4 min · ${fmtClock(NOW + 4 * 60000)}`)).toBeTruthy();
    expect(screen.getByText("Halte berikut")).toBeTruthy();
    expect(screen.getByText("Halte ke-2 dari 44")).toBeTruthy();
    expect(screen.getByText("Ya")).toBeTruthy();
  });
  it("ETA 0 menit -> Sekarang; tanpa ETA -> -; tombol daftar ada untuk next/upcoming", () => {
    const onShow = vi.fn();
    const { rerender } = render(<BusDetailStopCard info={info({ etaMin: 0 })} bus={BUS} now={NOW} onClose={() => {}} onShowInList={onShow} />);
    expect(screen.getByText("Sekarang")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Lihat di daftar kedatangan/ })).toBeTruthy();
    rerender(<BusDetailStopCard info={info({ status: "passed", etaMin: null })} bus={BUS} now={NOW} onClose={() => {}} onShowInList={onShow} />);
    expect(screen.getByText("-")).toBeTruthy();
    expect(screen.getByText("Sudah lewat")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Lihat di daftar kedatangan/ })).toBeNull();
  });
  it("klik tombol daftar memanggil onShowInList dengan kode halte; klik x memanggil onClose", () => {
    const onShow = vi.fn();
    const onClose = vi.fn();
    render(<BusDetailStopCard info={info()} bus={BUS} now={NOW} onClose={onClose} onShowInList={onShow} />);
    fireEvent.click(screen.getByRole("button", { name: /Lihat di daftar kedatangan/ }));
    expect(onShow).toHaveBeenCalledWith("H00123P");
    fireEvent.click(screen.getByRole("button", { name: /Tutup detail halte/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
