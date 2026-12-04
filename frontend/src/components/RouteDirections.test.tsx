import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RouteDirectionsPanel } from "./RouteDirections";
import { parseRouteDetail } from "../lib/routeDirections";

const DETAIL = parseRouteDetail({
  route: { route_short_name: "6B", route_long_name: "Ragunan - Balai Kota via Semanggi" },
  inbound: {
    trip_id: "6B-R07",
    headsign: "Ragunan via Semanggi",
    stops: [
      { stop_id: "H00109S", stop_name: "Denpasar Arah Timur", bus_stop_type: "halte" },
      { stop_id: "H00123P", stop_name: "Mampang Prapatan", bus_stop_type: "halte", stop_gates: { G00271: "G00271" } },
    ],
  },
  outbound: {
    trip_id: "6B-R08",
    headsign: "Balai Kota via Semanggi",
    stops: [
      { stop_id: "H00123P", stop_name: "Mampang Prapatan", bus_stop_type: "halte", stop_gates: { G00272: "G00272" } },
      { stop_id: "H00109S", stop_name: "Denpasar Arah Barat", bus_stop_type: "halte" },
    ],
  },
  loop: null,
})!;

describe("RouteDirectionsPanel", () => {
  it("v1.2.2: default TERTUTUP — daftar halte tidak tampil sampai Detail dibuka", () => {
    render(<RouteDirectionsPanel detail={DETAIL} refCode="H00123P" refName="Mampang Prapatan" />);
    expect(screen.getByText(/Arah rute 6B/)).toBeInTheDocument();
    expect(screen.queryByText(/Inbound • Ragunan via Semanggi \(6B-R07\)/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Detail ▾/ })).toBeInTheDocument();
  });
  it("setelah Detail dibuka, menampilkan kedua arah dengan trip_id, patokan disorot, gate per arah", () => {
    render(<RouteDirectionsPanel detail={DETAIL} refCode="H00123P" refName="Mampang Prapatan" />);
    fireEvent.click(screen.getByRole("button", { name: /Detail/ }));
    expect(screen.getByText(/Inbound • Ragunan via Semanggi \(6B-R07\)/)).toBeInTheDocument();
    expect(screen.getByText(/Outbound • Balai Kota via Semanggi \(6B-R08\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/gate G00271/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/gate G00272/).length).toBeGreaterThan(0);
  });
  it("patokan tak ada di rute -> peringatan jujur, bukan ditebak", () => {
    render(<RouteDirectionsPanel detail={DETAIL} refCode="H00154P" refName="Patra Kuningan" />);
    expect(screen.getByText(/TIDAK ADA di rute ini/)).toBeInTheDocument();
  });
});
