// Tes CorridorPicker (v1.9.0): dropdown koridor — revisi 22:10 WIB:
// BUKAN lagi 13 chip bertumpuk (membuat kartu Koridor tinggi dan
// slide Halte/Rute ikut ketarik). Pola yang sama dengan RouteSearch:
// input + daftar hasil, filter instan (tanpa debounce — daftar statis 13).
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CorridorPicker } from "./CorridorPicker";

function setup(selected: string | null = null) {
  const onSelect = vi.fn();
  const utils = render(<CorridorPicker selected={selected} onSelect={onSelect} />);
  const input = screen.getByPlaceholderText("Ketik nomor atau nama koridor…");
  return { ...utils, input, onSelect };
}

describe("CorridorPicker", () => {
  it("input + pesan pilih dulu; dropdown tertutup sebelum mengetik", () => {
    const { input } = setup();
    expect(input).toBeTruthy();
    expect(screen.getByText("Pilih koridor 1–13 di atas untuk melihat peta live-nya.")).toBeTruthy();
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  it("ketik 'galunggung' -> 2 hasil (koridor 4 dan 6); klik memilih", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "galunggung" } });
    expect(screen.getByRole("listbox")).toBeTruthy();
    const items = screen.getAllByRole("button", { name: /Galunggung/ });
    expect(items).toHaveLength(2);
    fireEvent.mouseDown(items[1]);
    expect(onSelect).toHaveBeenCalledWith("6");
  });
  it("ketik '6' + Enter -> pilih koridor 6 (cocok persis nomor)", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "6" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("6");
  });
  it("ketik 'zzz' -> catatan tidak ada koridor yang cocok", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(screen.getByText("Tidak ada koridor yang cocok.")).toBeTruthy();
  });
  it("terpilih 6: input menampilkan '6 — Ragunan - Galunggung' + keterangan", () => {
    const { input } = setup("6");
    expect((input as HTMLInputElement).value).toBe("6 — Ragunan - Galunggung");
    expect(screen.getByText(/Koridor 6 — Ragunan - Galunggung/)).toBeTruthy();
  });
});
