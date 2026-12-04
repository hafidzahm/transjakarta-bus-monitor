import { describe, expect, it } from "vitest";
import { resolveInitialView } from "./viewMode";

describe("resolveInitialView", () => {
  it("tanpa nilai tersimpan -> daftar", () => {
    expect(resolveInitialView(null)).toBe("list");
  });

  it("'table' tersimpan -> tabel", () => {
    expect(resolveInitialView("table")).toBe("table");
  });

  it("'map' tersimpan -> daftar (Peta hanya valid di Mode developer)", () => {
    expect(resolveInitialView("map")).toBe("list");
  });

  it("nilai tidak dikenal -> daftar", () => {
    expect(resolveInitialView("peta")).toBe("list");
  });
});
