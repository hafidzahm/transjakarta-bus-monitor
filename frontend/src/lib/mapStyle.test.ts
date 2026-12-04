import { describe, expect, it } from "vitest";
import { MAP_STYLE_URL } from "./mapStyle";

describe("MAP_STYLE_URL", () => {
  it("gelap memakai style dark OpenFreeMap, terang memakai liberty", () => {
    expect(MAP_STYLE_URL.dark).toBe("https://tiles.openfreemap.org/styles/dark");
    expect(MAP_STYLE_URL.light).toBe("https://tiles.openfreemap.org/styles/liberty");
  });
});
