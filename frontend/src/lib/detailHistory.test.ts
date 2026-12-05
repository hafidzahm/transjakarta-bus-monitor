import { describe, expect, it } from "vitest";
import { detailStateOf, goBackEntries, pushHistoryState, replaceHistoryState } from "./detailHistory";

describe("detailStateOf", () => {
  it("null / bukan objek -> null", () => {
    expect(detailStateOf(null)).toBeNull();
    expect(detailStateOf(undefined)).toBeNull();
    expect(detailStateOf("x")).toBeNull();
    expect(detailStateOf(42)).toBeNull();
  });

  it("tanpa tjDetail -> null", () => {
    expect(detailStateOf({})).toBeNull();
    expect(detailStateOf({ tjDetail: "" })).toBeNull();
    expect(detailStateOf({ tjDetail: 7 })).toBeNull();
  });

  it("entry Detail dikenali", () => {
    expect(detailStateOf({ tjDetail: "BMP-240423" })).toEqual({ tjDetail: "BMP-240423" });
  });

  it("entry kartu halte dikenali (code + index)", () => {
    expect(detailStateOf({ tjDetail: "BMP-240423", tjStopCard: { code: "H00123P", index: 3 } })).toEqual({
      tjDetail: "BMP-240423",
      tjStopCard: { code: "H00123P", index: 3 },
    });
  });

  it("tjStopCard cacat -> dibuang, tjDetail tetap", () => {
    expect(detailStateOf({ tjDetail: "BMP-240423", tjStopCard: { code: 7, index: "x" } })).toEqual({
      tjDetail: "BMP-240423",
    });
    expect(detailStateOf({ tjDetail: "BMP-240423", tjStopCard: "H00123P" })).toEqual({
      tjDetail: "BMP-240423",
    });
  });
});

describe("push/replace/goBackEntries (jsdom history)", () => {
  it("pushState menambah entry + state terbaca; replaceState tidak menambah entry", () => {
    const before = window.history.length;
    expect(pushHistoryState({ tjDetail: "BMP-240423" })).toBe(true);
    expect(window.history.length).toBe(before + 1);
    expect(detailStateOf(window.history.state)).toEqual({ tjDetail: "BMP-240423" });
    expect(replaceHistoryState({ tjDetail: "BMP-240423", tjStopCard: { code: "H00123P", index: 3 } })).toBe(true);
    expect(window.history.length).toBe(before + 1);
    expect(detailStateOf(window.history.state)).toEqual({
      tjDetail: "BMP-240423",
      tjStopCard: { code: "H00123P", index: 3 },
    });
    // Bersihkan: kembali ke entry awal supaya test lain tidak terpengaruh.
    goBackEntries(1);
  });

  it("goBackEntries(0) tidak melakukan apa-apa dan tidak throw", () => {
    const before = window.history.length;
    expect(() => goBackEntries(0)).not.toThrow();
    expect(() => goBackEntries(-2)).not.toThrow();
    expect(window.history.length).toBe(before);
  });
});
