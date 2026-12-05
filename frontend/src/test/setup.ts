import "@testing-library/jest-dom";
import { vi } from "vitest";

// Stub env var TJ (nilai palsu) — supaya test yang mengimpor tjDirect tidak
// throw karena env var kosong. Test menguji wiring, bukan nilai asli.
vi.stubEnv("VITE_TJ_API", "https://api.test");
vi.stubEnv("VITE_DEVICE_ID", "test-device");
vi.stubEnv("VITE_BROKER_FALLBACK", "wss://broker.test/mqtt");

// jsdom belum menyediakan matchMedia: sediakan stub minimal untuk hook viewport.
if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
