import { describe, expect, it } from "vitest";
import { MAP_STYLE_URL, candidateStyleValue, isStyleFetchError, styleAttribution, styleCandidates } from "./mapStyle";

describe("MAP_STYLE_URL", () => {
  it("gelap memakai style dark OpenFreeMap, terang memakai liberty", () => {
    expect(MAP_STYLE_URL.dark).toBe("https://tiles.openfreemap.org/styles/dark");
    expect(MAP_STYLE_URL.light).toBe("https://tiles.openfreemap.org/styles/liberty");
  });
});

describe("styleCandidates (rantai fallback 5 Des 2026)", () => {
  it("tiap tema: OpenFreeMap -> CARTO (host lain) -> gaya lokal", () => {
    for (const theme of ["dark", "light"] as const) {
      const c = styleCandidates(theme);
      expect(c).toHaveLength(3);
      expect(c.map((x) => x.provider)).toEqual(["OpenFreeMap", "CARTO", "lokal"]);
      expect(c[0].kind).toBe("url");
      expect(c[1].kind).toBe("url");
      expect(c[1].url).toContain("basemaps.cartocdn.com");
      expect(c[2].kind).toBe("local");
      // Gaya lokal: style MapLibre valid, latar polos, tanpa sumber.
      const local = candidateStyleValue(c[2]) as { version: number; sources: unknown; layers: Array<{ id: string; type: string }> };
      expect(local.version).toBe(8);
      expect(local.sources).toEqual({});
      expect(local.layers).toHaveLength(1);
      expect(local.layers[0].type).toBe("background");
    }
    expect(styleCandidates("dark")[1].url).toContain("dark-matter");
    expect(styleCandidates("light")[1].url).toContain("positron");
  });
  it("candidateStyleValue: URL untuk remote, objek untuk lokal", () => {
    const c = styleCandidates("dark");
    expect(candidateStyleValue(c[0])).toBe("https://tiles.openfreemap.org/styles/dark");
    expect(typeof candidateStyleValue(c[2])).toBe("object");
  });
});

describe("isStyleFetchError", () => {
  const styleUrl = "https://tiles.openfreemap.org/styles/dark";
  it("pesan memuat URL style -> true; URL tile / kosong / lain -> false", () => {
    expect(isStyleFetchError(`AJAXError: Failed to fetch (0): ${styleUrl}`, styleUrl)).toBe(true);
    expect(isStyleFetchError("AJAXError: Failed to fetch (404): https://tiles.openfreemap.org/planet/12/345/678.pbf", styleUrl)).toBe(false);
    expect(isStyleFetchError("AJAXError: Failed to fetch (0): https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json", styleUrl)).toBe(false);
    expect(isStyleFetchError("", styleUrl)).toBe(false);
    expect(isStyleFetchError("Failed to fetch (0): " + styleUrl, undefined)).toBe(false);
  });
});

describe("styleAttribution", () => {
  it("atribusi mengikuti provider aktif", () => {
    expect(styleAttribution("OpenFreeMap")).toContain("OpenFreeMap");
    expect(styleAttribution("CARTO")).toContain("© CARTO");
    expect(styleAttribution("lokal")).toContain("Peta latar tidak termuat");
  });
});
