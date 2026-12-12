import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TabBar, swipeNextIndex } from "./TabBar";

describe("swipeNextIndex (geser loop antar tab, dari SearchCarousel)", () => {
  it("geser kiri maju + loop dari tab terakhir ke pertama", () => {
    expect(swipeNextIndex(0, 4, -60)).toBe(1);
    expect(swipeNextIndex(3, 4, -60)).toBe(0);
  });
  it("geser kanan mundur + loop dari tab pertama ke terakhir; geser kecil tidak pindah", () => {
    expect(swipeNextIndex(0, 4, 60)).toBe(3);
    expect(swipeNextIndex(2, 4, 60)).toBe(1);
    expect(swipeNextIndex(0, 4, 49)).toBe(0);
    expect(swipeNextIndex(0, 4, -49)).toBe(0);
  });
});

describe("TabBar (v1.10.16, issue #58)", () => {
  it("render 4 tab ikon+label, tab aktif aria-selected, klik pindah tab", () => {
    const onChange = vi.fn();
    render(<TabBar index={0} onChange={onChange} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);
    expect(tabs.map((t) => t.textContent)).toEqual(["Halte", "Rute", "Koridor", "Rencana"]);
    expect(screen.getByRole("tab", { name: "Halte" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Rencana" })).toHaveAttribute("aria-selected", "false");
    // Tanpa titik carousel / tombol panah.
    expect(screen.queryByRole("button", { name: /Kartu/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Koridor" }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it("disabled memblokir klik semua tab (Detail Rencana terbuka)", () => {
    const onChange = vi.fn();
    render(<TabBar index={3} onChange={onChange} disabled />);
    for (const tab of screen.getAllByRole("tab")) expect(tab).toBeDisabled();
    fireEvent.click(screen.getByRole("tab", { name: "Halte" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
