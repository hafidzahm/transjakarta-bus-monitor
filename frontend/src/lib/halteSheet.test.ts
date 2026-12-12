import { describe, expect, it } from "vitest";
import {
  HALTE_SHEET_LIST_HEIGHT_PX,
  clampHalteSheetDragHeight,
  halteSheetMapHeightPx,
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

});
