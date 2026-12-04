import { describe, expect, it } from "vitest";
import { geolocationErrorMessage } from "./useMyLocation";

describe("geolocationErrorMessage", () => {
  it("kode 1/2/3 dan tak dikenal -> pesan Indonesia yang jelas", () => {
    expect(geolocationErrorMessage(1)).toMatch(/Izin lokasi ditolak/);
    expect(geolocationErrorMessage(2)).toMatch(/Posisi tidak tersedia/);
    expect(geolocationErrorMessage(3)).toMatch(/kehabisan waktu/);
    expect(geolocationErrorMessage(99)).toBe("Lokasi tidak bisa dibaca.");
  });
});
