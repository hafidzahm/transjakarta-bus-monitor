// Tes LiveMap scope "refStop" (v1.8.0): peta halte patokan mode normal.
// Peta MapLibre-nya sendiri tidak diuji di jsdom (tanpa WebGL —
// komponen menampilkan pesan error, bukan crash; init peta
// diverifikasi lewat Playwright di Chromium). Yang diuji di sini:
// tombol follow + "Lokasi saya" hilang di mode patokan, tetap ada di
// mode semua-bus; wrapper ringkas embedded-map. v1.9.6 (#22): legenda
// peta + baris jumlah "X bus · Y halte di peta" dihapus (semua scope).
// v1.9.0 — scope "corridor" sama: tanpa follow/Lokasi saya, tanpa
// "Jadikan patokan" (diuji di sini), label "Pusatkan ke Koridor N".
// Scope "route" (issue #4) sama seperti koridor dengan patokan semu
// "Rute {kode}".
// v1.10.14 (issue #54, D10) — peta tertanam: "Pusatkan" kini tombol
// bulat mengambang (.live-map-recenter, aria-label "Pusatkan ke ..."),
// bukan tombol baris berteks; baris lama hanya di scope "all".
// Sembunyi saat popup bus/halte terbuka — itu TIDAK bisa diuji di
// jsdom (popup dibuka dari klik marker MapLibre yang tak ada di
// jsdom); diuji Playwright B8.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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

function renderMap(scope: "all" | "refStop" | "corridor" | "route") {
  const ref =
    scope === "corridor"
      ? { code: "6", name: "Koridor 6", lat: -6.22, lon: 106.82 }
      : scope === "route"
        ? { code: "6K", name: "Rute 6K", lat: -6.22, lon: 106.83 }
        : MAMPANG;
  return render(
    <LiveMap
      scope={scope}
      buses={[bus()]}
      stops={scope === "corridor" || scope === "route" ? [MAMPANG, { ...MAMPANG, code: "H00043P", name: "Kuningan" }] : [MAMPANG]}
      refStop={ref}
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
    // v1.10.14: "Pusatkan" kini tombol bulat mengambang (aria-label),
    // bukan tombol baris berteks; baris aksi lama tidak ada.
    const recenter = screen.getByRole("button", { name: "Pusatkan ke Mampang Prapatan" });
    expect(recenter).toBeTruthy();
    expect(container.querySelector(".live-map-recenter")).toBe(recenter);
    expect(container.querySelector(".live-map-actions")).toBeNull();
    // Klik tanpa peta (jsdom) = no-op, bukan crash.
    fireEvent.click(recenter);
    expect(container.querySelector(".embedded-map")).toBeTruthy();
    // v1.9.6 (#22): baris jumlah "X bus · Y halte di peta" dihapus.
    expect(screen.queryByText(/halte di peta/)).toBeNull();
  });
  it("mode semua-bus: tombol Lokasi saya ada (legenda dihapus v1.9.6, #22), tanpa wrapper ringkas", () => {
    const { container } = renderMap("all");
    // L3: emoji 📍 di tombol kini aria-hidden. v1.9.6 (#22): legenda
    // dihapus, jadi teks "Lokasi saya" hanya ada di tombol (dulu 2:
    // tombol + entri legenda).
    expect(screen.getByRole("button", { name: "Lokasi saya" })).toBeTruthy();
    expect(screen.getAllByText("Lokasi saya")).toHaveLength(1);
    // v1.10.14: scope "all" tetap memakai baris tombol lama
    // ("Pusatkan ke ..." berteks), tanpa tombol mengambang.
    expect(screen.getByText("Pusatkan ke Mampang Prapatan")).toBeTruthy();
    expect(container.querySelector(".live-map-actions")).toBeTruthy();
    expect(container.querySelector(".live-map-recenter")).toBeNull();
    expect(container.querySelector(".embedded-map")).toBeNull();
  });
});

describe("LiveMap scope corridor (v1.9.0)", () => {
  it("mode koridor: tanpa Lokasi saya, label Koridor 6, wrapper ringkas", () => {
    const { container } = renderMap("corridor");
    expect(screen.queryByText("Lokasi saya")).toBeNull();
    // v1.10.14: label "Pusatkan ke Koridor 6" kini aria-label tombol
    // bulat mengambang, bukan teks tombol baris.
    expect(screen.getByRole("button", { name: "Pusatkan ke Koridor 6" })).toBeTruthy();
    expect(container.querySelector(".live-map-recenter")).toBeTruthy();
    expect(container.querySelector(".live-map-actions")).toBeNull();
    expect(screen.queryByText(/Patokan:/)).toBeNull();
    expect(container.querySelector(".embedded-map")).toBeTruthy();
    // v1.9.6 (#22): baris jumlah "X bus · Y halte di peta" dihapus.
    expect(screen.queryByText(/halte di peta/)).toBeNull();
    // v1.9.6 (#22): legenda dihapus — "Koridor 6" kini hanya ada di tombol Pusatkan.
    expect(container.querySelector(".live-map-legend")).toBeNull();
  });
});

describe("LiveMap scope route (v1.9.0, issue #4)", () => {
  it("mode rute: tanpa Lokasi saya, label Rute 6K, wrapper ringkas", () => {
    const { container } = renderMap("route");
    expect(screen.queryByText("Lokasi saya")).toBeNull();
    // v1.10.14: label "Pusatkan ke Rute 6K" kini aria-label tombol
    // bulat mengambang, bukan teks tombol baris.
    expect(screen.getByRole("button", { name: "Pusatkan ke Rute 6K" })).toBeTruthy();
    expect(container.querySelector(".live-map-recenter")).toBeTruthy();
    expect(container.querySelector(".live-map-actions")).toBeNull();
    expect(screen.queryByText(/Patokan:/)).toBeNull();
    expect(container.querySelector(".embedded-map")).toBeTruthy();
    // v1.9.6 (#22): baris jumlah "X bus · Y halte di peta" dihapus.
    expect(screen.queryByText(/halte di peta/)).toBeNull();
    // v1.9.6 (#22): legenda dihapus — "Rute 6K" kini hanya ada di tombol Pusatkan.
    expect(container.querySelector(".live-map-legend")).toBeNull();
  });
});

describe("LiveMap banner error + tombol Coba lagi (v1.9.0 revisi 5 Des 2026)", () => {
  it("jsdom (tanpa WebGL): banner tampil dengan tombol Coba lagi; klik tidak crash", () => {
    renderMap("refStop");
    // Init peta gagal di jsdom -> setMapError("Peta gagal dibuka: ...").
    expect(screen.getByText(/Peta tidak termuat/)).toBeTruthy();
    const btn = screen.getByRole("button", { name: "Coba lagi" });
    expect(btn).toBeTruthy();
    // mapRef null di jsdom -> retryStyle no-op, bukan crash.
    fireEvent.click(btn);
    expect(screen.getByText(/Peta tidak termuat/)).toBeTruthy();
  });
  // v1.9.6 (#22): teks atribusi basemap dihapus dari LiveMap (atribusi
  // tetap tersedia lewat kontrol "i" MapLibre, bukan teks di bawah peta).
  it("teks atribusi basemap tidak lagi tampil", () => {
    renderMap("refStop");
    expect(screen.queryByText(/OpenFreeMap/)).toBeNull();
    expect(screen.queryByText(/Basemap/)).toBeNull();
  });
});
