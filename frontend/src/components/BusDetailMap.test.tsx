// Tes BusDetailMap (v1.6.0): pemilihan arah + sumber garis rute.
// Peta MapLibre-nya sendiri tidak diuji di jsdom (tanpa WebGL —
// komponen menampilkan pesan error WebGL, bukan crash); init peta
// diverifikasi lewat Playwright di Chromium.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BusDetailMap, chooseDirectionForBus, lineForDirection } from "./BusDetailMap";
import { parseRouteDetail, type RouteDetail } from "../lib/routeDirections";
import type { BusRecord } from "../lib/bus";

vi.mock("../lib/api", () => ({
  api: { route: vi.fn() },
}));
import { api } from "../lib/api";
const mockedRoute = api.route as unknown as ReturnType<typeof vi.fn>;

const NOW = new Date(2026, 11, 4, 16, 0, 0).getTime();

function bus(over: Partial<BusRecord> = {}): BusRecord {
  return {
    id: "BMP-240403",
    bodyNo: "BMP-240403",
    route: "7B",
    routeColor: "8A5A2B",
    routeTextColor: "FFFFFF",
    tripHead: "Kampung Rambutan via Koridor 13",
    tripId: "7B-R04",
    nextStop: { raw: "H00123P-Mampang Prapatan", code: "H00123P", name: "Mampang Prapatan" },
    prevStop: { raw: "H00049P-Duren Tiga", code: "H00049P", name: "Duren Tiga" },
    dir: { label: "Kampung Rambutan", src: "trip_headsign" },
    estNum: null,
    tsMs: NOW,
    lat: -6.2425,
    lon: 106.8256,
    bearing: 120,
    ...over,
  } as BusRecord;
}

// Contoh polyline Google (dokumentasi resmi): 3 titik
// (38.5,-120.2), (40.7,-120.95), (43.252,-126.453).
const SAMPLE_POLYLINE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

function detail7B(withPolyline: boolean): RouteDetail {
  return parseRouteDetail({
    route: { route_short_name: "7B", route_long_name: "Blok M - Kampung Rambutan" },
    inbound: {
      trip_id: "7B-R04",
      headsign: "Kampung Rambutan via Koridor 13",
      polyline: withPolyline ? SAMPLE_POLYLINE : "",
      stops: [
        { stop_id: "H00049P", stop_name: "Duren Tiga", stop_lat: -6.242, stop_lon: 106.82 },
        { stop_id: "H00123P", stop_name: "Mampang Prapatan", stop_lat: -6.242748, stop_lon: 106.825685 },
        { stop_id: "B06782P", stop_name: "Mampang 10", stop_lat: -6.243, stop_lon: 106.83 },
      ],
    },
    outbound: {
      trip_id: "7B-R03",
      headsign: "Blok M via Koridor 13",
      polyline: "",
      stops: [
        { stop_id: "B06782P", stop_name: "Mampang 10", stop_lat: -6.243, stop_lon: 106.83 },
        { stop_id: "H00123P", stop_name: "Mampang Prapatan", stop_lat: -6.242748, stop_lon: 106.825685 },
        { stop_id: "H00049P", stop_name: "Duren Tiga", stop_lat: -6.242, stop_lon: 106.82 },
      ],
    },
  })!;
}

describe("chooseDirectionForBus", () => {
  it("urutan halte live (Duren Tiga -> Mampang) -> inbound 7B-R04", () => {
    const c = chooseDirectionForBus(bus({}), detail7B(false));
    expect(c.direction?.tripId).toBe("7B-R04");
    expect(c.confidence).toBe("sequence");
  });
  it("halte berikut tidak ada di arah mana pun + headsign tidak cocok -> null (jangan menebak)", () => {
    const c = chooseDirectionForBus(
      bus({ nextStop: { raw: "X", code: "H99999P", name: " entah" }, prevStop: null, tripHead: "Tujuan entah", dir: { label: null, src: null } }),
      detail7B(false),
    );
    expect(c.direction).toBeNull();
  });
});

describe("lineForDirection", () => {
  it("polyline ada -> decode (3 titik contoh Google)", () => {
    const d = detail7B(true);
    const line = lineForDirection(d.directions[0]);
    expect(line.source).toBe("polyline");
    expect(line.coords).toHaveLength(3);
    expect(line.coords[0][0]).toBeCloseTo(-120.2, 4);
    expect(line.coords[0][1]).toBeCloseTo(38.5, 4);
  });
  it("polyline kosong -> garis lurus antar halte, dilabeli straight", () => {
    const d = detail7B(false);
    const line = lineForDirection(d.directions[0]);
    expect(line.source).toBe("straight");
    expect(line.coords).toEqual([
      [106.82, -6.242],
      [106.825685, -6.242748],
      [106.83, -6.243],
    ]);
  });
  it("tanpa arah -> none", () => {
    expect(lineForDirection(null)).toEqual({ coords: [], source: "none" });
  });
});

describe("BusDetailMap (komponen)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("memuat peta rute dulu; caption garis rute polyline tidak lagi tampil (v1.9.6, #22)", async () => {
    mockedRoute.mockResolvedValue({ route: { route_short_name: "7B" }, inbound: detail7B(true).directions[0], outbound: detail7B(true).directions[1] } as never);
    render(<BusDetailMap bus={bus({})} theme="dark" upcoming={[]} refCode="H00123P" now={1000} />);
    expect(screen.getByText("Memuat peta rute…")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Pusatkan ke bus" })).toBeInTheDocument());
    expect(screen.queryByText(/Garis rute:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/sumber \/v2\/route/)).not.toBeInTheDocument();
  });

  it("polyline kosong -> label garis lurus yang jujur", async () => {
    mockedRoute.mockResolvedValue({ route: { route_short_name: "7B" }, inbound: detail7B(false).directions[0], outbound: detail7B(false).directions[1] } as never);
    render(<BusDetailMap bus={bus({})} theme="dark" upcoming={[]} refCode="H00123P" now={1000} />);
    await waitFor(() => expect(screen.getByText(/Garis lurus antar halte/)).toBeInTheDocument());
  });

  it("fetch rute gagal -> catatan jujur, bukan garis karangan", async () => {
    mockedRoute.mockRejectedValue(new Error("gagal"));
    render(<BusDetailMap bus={bus({})} theme="dark" upcoming={[]} refCode="H00123P" now={1000} />);
    await waitFor(() => expect(screen.getByText(/Detail rute tidak tersedia/)).toBeInTheDocument());
  });

  it("jsdom (tanpa WebGL): banner error + tombol Coba lagi; klik tidak crash (v1.9.0 revisi 5 Des 2026)", async () => {
    mockedRoute.mockResolvedValue({ route: { route_short_name: "7B" }, inbound: detail7B(true).directions[0], outbound: detail7B(true).directions[1] } as never);
    render(<BusDetailMap bus={bus({})} theme="dark" upcoming={[]} refCode="H00123P" now={1000} />);
    await waitFor(() => expect(screen.getByText(/Peta tidak termuat/)).toBeInTheDocument());
    const btn = screen.getByRole("button", { name: "Coba lagi" });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
    expect(screen.getByText(/Peta tidak termuat/)).toBeInTheDocument();
  });
});
