import { describe, expect, it } from "vitest";
import {
  HALTE_SHEET_LIST_HEIGHT_PX,
  clampHalteSheetDragHeight,
  halteSheetMapHeightPx,
  halteSheetStopHeightPx,
  nextHalteSheetPos,
  parseHalteSheetPos,
  snapHalteSheetHeight,
} from "./halteSheet";

// Area konten contoh: 800 px (viewport 864 - tab bar 64).
// Stop: collapsed 576, map 400, list 240, full 144 (15% + tumpang 24).
describe("halteSheet (logika murni bottom sheet, v1.10.16 empat posisi)", () => {
  it("tinggi posisi 'peta' = 50% area konten dijepit 320–520 px", () => {
    expect(halteSheetMapHeightPx(1200)).toBe(520);
    expect(halteSheetMapHeightPx(900)).toBe(450);
    expect(halteSheetMapHeightPx(600)).toBe(320);
    expect(halteSheetMapHeightPx(800)).toBe(400);
  });

  it("empat stop dari area konten 800: rebah 576, peta 400, daftar 240, penuh 144", () => {
    expect(halteSheetStopHeightPx("collapsed", 800)).toBe(576);
    expect(halteSheetStopHeightPx("map", 800)).toBe(400);
    expect(halteSheetStopHeightPx("list", 800)).toBe(240);
    expect(HALTE_SHEET_LIST_HEIGHT_PX).toBe(240);
    // Sheet terlihat = 800 - (144 - 24) = 680 = 85% area konten.
    expect(halteSheetStopHeightPx("full", 800)).toBe(144);
  });

  it("guard penuh: kartu header tinggi menaikkan stop penuh (dasar header + 24 + 16)", () => {
    // Dasar header 150 px dari tepi atas peta -> peta minimal 190 px,
    // sheet tidak menutupi kartu dan celah 16 px tetap ada.
    expect(halteSheetStopHeightPx("full", 800, 150)).toBe(190);
    // Header pendek: nominal 85% yang menang.
    expect(halteSheetStopHeightPx("full", 800, 80)).toBe(144);
  });

  it("snap ke stop terdekat dari empat; seri di titik tengah -> peta lebih besar", () => {
    expect(snapHalteSheetHeight(576, 800)).toBe("collapsed");
    expect(snapHalteSheetHeight(500, 800)).toBe("collapsed");
    expect(snapHalteSheetHeight(488, 800)).toBe("collapsed"); // tengah 576/400
    expect(snapHalteSheetHeight(487, 800)).toBe("map");
    expect(snapHalteSheetHeight(320, 800)).toBe("map"); // tengah 400/240
    expect(snapHalteSheetHeight(319, 800)).toBe("list");
    expect(snapHalteSheetHeight(192, 800)).toBe("list"); // tengah 240/144
    expect(snapHalteSheetHeight(191, 800)).toBe("full");
    expect(snapHalteSheetHeight(100, 800)).toBe("full");
  });

  it("drag dijepit stop penuh – stop rebah", () => {
    expect(clampHalteSheetDragHeight(50, 800)).toBe(144);
    expect(clampHalteSheetDragHeight(900, 800)).toBe(576);
    expect(clampHalteSheetDragHeight(400, 800)).toBe(400);
    // Dengan guard header, batas bawah ikut naik.
    expect(clampHalteSheetDragHeight(50, 800, 150)).toBe(190);
  });

  it("ketuk handle bersiklus collapsed -> map -> list -> full -> collapsed", () => {
    expect(nextHalteSheetPos("collapsed")).toBe("map");
    expect(nextHalteSheetPos("map")).toBe("list");
    expect(nextHalteSheetPos("list")).toBe("full");
    expect(nextHalteSheetPos("full")).toBe("collapsed");
  });

  it("parse tersimpan: empat posisi sah (termasuk lama map/list), lain -> map", () => {
    expect(parseHalteSheetPos("collapsed")).toBe("collapsed");
    expect(parseHalteSheetPos("map")).toBe("map");
    expect(parseHalteSheetPos("list")).toBe("list");
    expect(parseHalteSheetPos("full")).toBe("full");
    expect(parseHalteSheetPos("entah")).toBe("map");
    expect(parseHalteSheetPos(null)).toBe("map");
  });
});
