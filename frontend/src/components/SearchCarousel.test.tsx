import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SearchCarousel, swipeNextIndex } from "./SearchCarousel";

describe("swipeNextIndex (geser loop, 2 kartu)", () => {
  it("geser kiri dari Halte -> Rute; dari Rute -> Halte (loop)", () => {
    expect(swipeNextIndex(0, 2, -60)).toBe(1);
    expect(swipeNextIndex(1, 2, -60)).toBe(0);
  });
  it("geser kanan dari Halte -> Rute (loop); geser kecil tidak pindah", () => {
    expect(swipeNextIndex(0, 2, 60)).toBe(1);
    expect(swipeNextIndex(1, 2, 60)).toBe(0);
    expect(swipeNextIndex(0, 2, 49)).toBe(0);
    expect(swipeNextIndex(0, 2, -49)).toBe(0);
  });
});

describe("SearchCarousel", () => {
  it("v1.3.2 — tanpa tombol panah: hanya titik yang memindahkan kartu", () => {
    const onChange = vi.fn();
    render(
      <SearchCarousel index={0} onChange={onChange} labels={["Halte", "Rute"]}>
        <div>Kartu Halte</div>
        <div>Kartu Rute</div>
      </SearchCarousel>,
    );
    expect(screen.queryByRole("button", { name: "Kartu berikutnya" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kartu sebelumnya" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kartu Rute" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
