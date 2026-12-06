import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RefSearch } from "./RefSearch";
import { SEED_STOPS } from "../data/seeds";

const refStop = SEED_STOPS[0]; // H00123P Mampang Prapatan

function setup() {
  const onSelect = vi.fn();
  const onLookupCode = vi.fn().mockResolvedValue(null);
  const onServerSearch = vi.fn().mockResolvedValue([]);
  render(
    <RefSearch
      stopList={SEED_STOPS}
      refStop={refStop}
      onSelect={onSelect}
      onLookupCode={onLookupCode}
      onServerSearch={onServerSearch}
      serverSearching={false}
    />,
  );
  return { onSelect, onLookupCode, onServerSearch };
}

describe("RefSearch debounce 1 detik", () => {
  it("v1.2.18 — tanpa catatan 'Mencari halte…'; hasil muncul 1 detik setelah BERHENTI mengetik, ketikan lanjutan me-restart timer", () => {
    vi.useFakeTimers();
    try {
      setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "patra" } });
      expect(screen.queryByText(/Mencari halte/)).toBeNull();
      act(() => {
        vi.advanceTimersByTime(999);
      });
      expect(screen.queryByText(/Patra Kuningan/)).toBeNull();
      // Ketikan lanjutan me-restart timer: 999 ms lagi tetap belum ada hasil.
      fireEvent.change(input, { target: { value: "patra " } });
      expect(screen.queryByText(/Mencari halte/)).toBeNull();
      act(() => {
        vi.advanceTimersByTime(999);
      });
      expect(screen.queryByText(/Patra Kuningan/)).toBeNull();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getAllByText(/Patra Kuningan/).length).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Enter menerapkan pencocokan eksak; input tak dikenal kembali ke patokan", async () => {
    const { onSelect, onLookupCode } = setup();
    const input = screen.getByLabelText("Halte") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Duren Tiga" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: "H00049P" })));
    expect(onLookupCode).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "Halte Entah" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await vi.waitFor(() => expect(input.value).toBe("H00123P — Mampang Prapatan"));
  });

  it("v1.2.16 — fokus mengosongkan kolom otomatis; blur tanpa mengetik mengembalikan patokan", () => {
    setup();
    const input = screen.getByLabelText("Halte") as HTMLInputElement;
    expect(input.value).toBe("H00123P — Mampang Prapatan");
    fireEvent.focus(input);
    expect(input.value).toBe("");
    fireEvent.blur(input);
    expect(input.value).toBe("H00123P — Mampang Prapatan");
  });

  it("v1.2.16 — fokus lalu mengetik tidak mengosongkan ulang; blur mempertahankan ketikan", () => {
    setup();
    const input = screen.getByLabelText("Halte") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "patra" } });
    fireEvent.blur(input);
    expect(input.value).toBe("patra");
  });

  it("Escape menutup daftar dan membatalkan timer", () => {
    vi.useFakeTimers();
    try {
      setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "patra" } });
      fireEvent.keyDown(input, { key: "Escape" });
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(screen.queryByText(/Patra Kuningan/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("M7 — ArrowDown menelusuri hasil (aria-selected + aria-activedescendant), Enter memilih opsi aktif", () => {
    vi.useFakeTimers();
    try {
      const { onSelect } = setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "patra" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const options = screen.getAllByRole("option");
      expect(options.length).toBeGreaterThan(1);
      expect(options[0].getAttribute("aria-selected")).toBe("false");
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(options[0].getAttribute("aria-selected")).toBe("true");
      expect(input.getAttribute("aria-activedescendant")).toBe(options[0].id);
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(options[1].getAttribute("aria-selected")).toBe("true");
      expect(options[0].getAttribute("aria-selected")).toBe("false");
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect.mock.calls[0][0].code).toBe(options[1].textContent?.split(" — ")[0]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("M7 — ArrowUp dari opsi pertama kembali ke tanpa opsi aktif", () => {
    vi.useFakeTimers();
    try {
      setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "patra" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const options = screen.getAllByRole("option");
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(options[0].getAttribute("aria-selected")).toBe("true");
      fireEvent.keyDown(input, { key: "ArrowUp" });
      expect(options[0].getAttribute("aria-selected")).toBe("false");
      expect(input.getAttribute("aria-activedescendant")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("RefSearch — sinkron input saat memilih (v1.10.2, Bug A, issue #29)", () => {
  it("klik opsi (onMouseDown) langsung menampilkan 'H00123P — Mampang Prapatan' (tanpa menunggu blur)", () => {
    vi.useFakeTimers();
    try {
      const { onSelect } = setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "Mampang" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const option = screen.getByRole("option", { name: "H00123P — Mampang Prapatan" });
      fireEvent.mouseDown(option);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect.mock.calls[0][0].code).toBe("H00123P");
      // Dulu: input tetap "Mampang" sampai blur + re-render (bug A).
      expect(input.value).toBe("H00123P — Mampang Prapatan");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Enter pada opsi aktif langsung menampilkan halte terpilih di input", () => {
    vi.useFakeTimers();
    try {
      const { onSelect } = setup();
      const input = screen.getByLabelText("Halte") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "patra" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const options = screen.getAllByRole("option");
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(input.value).toBe(options[0].textContent);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Enter pencocokan eksak (applyInput) langsung menampilkan halte terpilih di input", () => {
    const { onSelect } = setup();
    const input = screen.getByLabelText("Halte") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Duren Tiga" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: "H00049P" }));
    expect(input.value).toBe("H00049P — Duren Tiga");
  });
});
