// Tes kontras WCAG untuk warna teks rute (C1): helper fgForBg + semua 61
// rute ROUTE_INFO + routeColors + routeBannerFromData. Angka kontras di
// sini dihitung (rumus WCAG), bukan ditebak — lihat Review-Desain §3 C1.
// Koreksi terhadap rencana: teks hitam di #45A49E = 6,35:1 dan di #66A4A0
// = 6,64:1 (rencana menulis 6,79:1 untuk keduanya) — tetap lolos 4,5:1.
import { describe, expect, it } from "vitest";
import { contrastRatio, fgForBg, routeBannerFromData } from "./bus";
import { ROUTE_INFO } from "../data/seeds";
import { routeColors } from "../components/busCells";

describe("fgForBg", () => {
  it("rute terang -> teks hitam", () => {
    expect(fgForBg("#1BAC47")).toBe("#111111");
    expect(fgForBg("#45A49E")).toBe("#111111");
    expect(fgForBg("#66A4A0")).toBe("#111111");
    expect(fgForBg("#4CAC67")).toBe("#111111");
  });
  it("7B #916131 tetap teks putih (5,31:1)", () => {
    expect(fgForBg("#916131")).toBe("#ffffff");
    expect(contrastRatio("#ffffff", "#916131")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#111111", "#916131")).toBeLessThan(4.5);
  });
  it("kasus batas hitam/putih", () => {
    expect(fgForBg("#FFFFFF")).toBe("#111111");
    expect(fgForBg("#000000")).toBe("#ffffff");
  });
  it("fallback primer #2f7de1 -> hitam (putihnya 4,08:1 gagal)", () => {
    expect(fgForBg("#2f7de1")).toBe("#111111");
    expect(contrastRatio("#ffffff", "#2f7de1")).toBeLessThan(4.5);
  });
  it("#1d5cb8 -> putih (6,41:1)", () => {
    expect(fgForBg("#1d5cb8")).toBe("#ffffff");
  });
  it("toleran tanpa # dan huruf kecil; bg tidak valid -> hitam", () => {
    expect(fgForBg("1bac47")).toBe("#111111");
    expect(fgForBg("")).toBe("#111111");
    expect(fgForBg("bukan-warna")).toBe("#111111");
  });
});

describe("ROUTE_INFO: semua 61 rute lolos 4,5:1", () => {
  it("fgForBg(color) dan teks seed lolos untuk setiap rute", () => {
    const codes = Object.keys(ROUTE_INFO);
    expect(codes.length).toBe(61);
    for (const code of codes) {
      const info = ROUTE_INFO[code];
      const bg = "#" + info.color;
      expect(contrastRatio(fgForBg(bg), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio("#" + info.text, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("8 rute yang dulu gagal kini berteks hitam; 7B tetap putih", () => {
    for (const code of ["6", "6A", "6B", "6V", "9", "9A", "9C", "9D"]) {
      expect(ROUTE_INFO[code].text).toBe("000000");
    }
    expect(ROUTE_INFO["7B"].text).toBe("FFFFFF");
  });
});

describe("routeColors", () => {
  it("rute 6 -> bg hijau, fg hitam dari seed", () => {
    expect(routeColors("6")).toEqual({ bg: "#1BAC47", fg: "#000000" });
  });
  it("7B -> fg tetap putih dari seed", () => {
    expect(routeColors("7B")).toEqual({ bg: "#916131", fg: "#ffffff" });
  });
  it("textColor eksplisit yang gagal diabaikan, yang lolos dipakai", () => {
    expect(routeColors("6", undefined, "FFFFFF")).toEqual({ bg: "#1BAC47", fg: "#111111" });
    expect(routeColors("6K", undefined, "000000")).toEqual({ bg: "#4CAC67", fg: "#000000" });
  });
  it("rute tak dikenal -> null", () => {
    expect(routeColors("XX-TIDAK-ADA")).toBeNull();
  });
});

describe("routeBannerFromData", () => {
  it("banner di bg terang -> fg hitam", () => {
    const r = routeBannerFromData(
      { route_diversion_banner: "Alih", header_detail_color: "1BAC47" },
      "6",
    );
    expect(r).not.toBeNull();
    expect(r!.bg).toBe("#1bac47");
    expect(r!.fg).toBe("#111111");
  });
});
