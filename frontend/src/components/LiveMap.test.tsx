// Tes LiveMap scope "refStop" (v1.8.0): peta halte patokan mode normal.
// Peta MapLibre-nya sendiri tidak diuji di jsdom (tanpa WebGL —
// komponen menampilkan pesan error, bukan crash; init peta
// diverifikasi lewat Playwright di Chromium). Yang diuji di sini:
// tombol follow + entri legenda "Lokasi saya" hilang di mode
// patokan, tetap ada di mode semua-bus; wrapper ringkas ref-stop-map.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LiveMap } from "./LiveMap";
import type { SeedStop } from "../data/seeds";
import type { BusRecord } from "../lib/bus";

const NOW = new Date(2026, 12, 4, 21, 0, 0).getTime();

const MAMPANG: SeedStop = {
  code: "H00123P",
  name: "Mampang Prapatan",
  lat: -6.242748,
  lon: 106.825685,
  routes: ["7B"],
  type: "halte",
};

function bus(over: Partial<BusRecord> = {}): BusRecord {
  return {
    id: "BMP-240403",
    bodyNo: "BMP-240403",
    route: "7B",
    routeColor: "8A5A2B",
    routeTextColor: "FFFFFF",
    tripHead: "Kampung Rambutan",
    tripId: "7B-R04",
    nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
    prevStop: null,
    dir: { label: "Kampung Rambutan", src: "trip_headsign" },
    estNum: null,
    tsMs: NOW,
    lat: -6.24,
    lon: 106.826,
    bearing: 120,
    ...over,
  } as BusRecord;
}

function renderMap(scope: "all" | "refStop") {
  return render(
    <LiveMap
      scope={scope}
      buses={[bus()]}
      stops={scope === "refStop" ? [MAMPANG] : [MAMPANG]}
      refStop={MAMPANG}
      savedRefStop={MAMPANG}
      now={NOW}
      theme="dark"
      onViewportChange={vi.fn()}
      onMyLocationChange={vi.fn()}
      onSelectBus={vi.fn()}
      onMakeRef={vi.fn()}
    />,
  );
}

describe("LiveMap scope refStop (v1.8.0)", () => {
  it("mode patokan: tanpa tombol Lokasi saya, tanpa entri legenda Lokasi saya", () => {
    const { container } = renderMap("refStop");
    expect(screen.queryByText("Lokasi saya")).toBeNull();
    expect(screen.getByText("Pusatkan ke Mampang Prapatan")).toBeTruthy();
    expect(container.querySelector(".ref-stop-map")).toBeTruthy();
    expect(screen.getByText(/1 bus · 1 halte di peta/)).toBeTruthy();
  });
  it("mode semua-bus: tombol Lokasi saya + legenda tetap ada, tanpa wrapper ringkas", () => {
    const { container } = renderMap("all");
    expect(screen.getByText("Lokasi saya")).toBeTruthy();
    expect(container.querySelector(".ref-stop-map")).toBeNull();
  });
});
