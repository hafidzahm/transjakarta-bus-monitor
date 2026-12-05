import { describe, expect, it, vi } from "vitest";
import { getBrokerFallback, getTjApi } from "./tjDirect";

// Env var di-stub di src/test/setup.ts (nilai palsu); tiap test yang mengubah
// stub mengembalikannya di akhir test yang sama.
describe("tjDirect env var", () => {
  it("getTjApi memakai VITE_TJ_API dari env", () => {
    expect(getTjApi()).toBe("https://api.test");
  });

  it("getTjApi throw jelas bila VITE_TJ_API kosong", () => {
    vi.stubEnv("VITE_TJ_API", "");
    expect(() => getTjApi()).toThrow(/VITE_TJ_API/);
    vi.stubEnv("VITE_TJ_API", "https://api.test");
  });

  it("getBrokerFallback memakai VITE_BROKER_FALLBACK dari env", () => {
    expect(getBrokerFallback()).toBe("wss://broker.test/mqtt");
  });

  it("getBrokerFallback undefined (bukan throw) bila env var kosong", () => {
    vi.stubEnv("VITE_BROKER_FALLBACK", "");
    expect(getBrokerFallback()).toBeUndefined();
    vi.stubEnv("VITE_BROKER_FALLBACK", "wss://broker.test/mqtt");
  });
});
