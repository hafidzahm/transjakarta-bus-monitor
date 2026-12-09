import { describe, expect, it } from "vitest";
import {
  HALTE_SHEET_LIST_HEIGHT_PX,
  clampHalteSheetDragHeight,
  halteSheetMapHeightPx,
  halteSheetSubtitle,
  snapHalteSheetHeight,
} from "./halteSheet";

describe("halteSheet (logika murni bottom sheet, v1.10.14)", () => {
  it("tinggi posisi 'peta' = 50vh dijepit 320–520 px", () => {
    expect(halteSheetMapHeightPx(1200)).toBe(520); // 50vh=600 -> max 520
    expect(halteSheetMapHeightPx(900)).toBe(450); // 50vh=450
    expect(halteSheetMapHeightPx(600)).toBe(320); // 50vh=300 -> min 320
    expect(halteSheetMapHeightPx(800)).toBe(400);
  });

  it("tinggi posisi 'daftar' tetap 240 px", () => {
    expect(HALTE_SHEET_LIST_HEIGHT_PX).toBe(240);
  });

  it("snap: di atas titik tengah -> 'map', di bawah -> 'list'", () => {
    // viewport 900: stop peta 450, titik tengah (450+240)/2 = 345.
    expect(snapHalteSheetHeight(400, 900)).toBe("map");
    expect(snapHalteSheetHeight(345, 900)).toBe("map"); // tepat di tengah -> peta
    expect(snapHalteSheetHeight(344, 900)).toBe("list");
    expect(snapHalteSheetHeight(240, 900)).toBe("list");
    // viewport 1200: stop peta 520, titik tengah 380.
    expect(snapHalteSheetHeight(500, 1200)).toBe("map");
    expect(snapHalteSheetHeight(300, 1200)).toBe("list");
  });

  it("drag dijepit 220 px – 72vh", () => {
    expect(clampHalteSheetDragHeight(100, 900)).toBe(220);
    expect(clampHalteSheetDragHeight(900, 900)).toBe(648); // 72vh dari 900
    expect(clampHalteSheetDragHeight(400, 900)).toBe(400);
  });

  it("subjudul: hitungan bus + umur data terbaru", () => {
    const now = 1_000_000_000_000;
    const rows = [{ tsMs: now - 18_000 }, { tsMs: now - 5_000 }, { tsMs: now - 30_000 }];
    expect(halteSheetSubtitle(rows, now, true)).toBe("3 bus · diperbarui 5 detik lalu");
    expect(halteSheetSubtitle([], now, true)).toBe("Belum ada bus live");
    expect(halteSheetSubtitle(rows, now, false)).toBe("Tidak tersambung — data terakhir 5 detik lalu");
    expect(halteSheetSubtitle([], now, false)).toBe("Tidak tersambung — belum ada data");
    expect(halteSheetSubtitle([{ tsMs: now - 40_000 }], now, true)).toBe("1 bus · diperbarui 40 detik lalu");
  });
});
