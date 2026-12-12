import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { act } from "react";
import { App } from "./App";

vi.mock("mqtt", () => {
  const makeClient = () => ({
    connected: false,
    on: vi.fn(),
    subscribe: vi.fn((_t: unknown, _o: unknown, cb?: (err?: Error | null) => void) => cb && cb(null)),
    unsubscribe: vi.fn(),
    end: vi.fn(),
  });
  return { default: { connect: vi.fn(() => makeClient()) } };
});

import mqtt from "mqtt";

function onHandler(client: any, event: string): (...args: any[]) => void {
  const call = client.on.mock.calls.find((c: any[]) => c[0] === event);
  if (!call) throw new Error("handler tidak ditemukan: " + event);
  return call[1];
}

describe("App smoke (mqtt + BE di-mock)", () => {
  const realFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn(async (url: unknown) => {
      const u = String(url);
      if (u.includes("/api/config"))
        return { ok: true, status: 200, json: async () => ({ broker: "wss://broker.test/mqtt", source: "config" }) } as any;
      if (u.includes("/api/topics"))
        return { ok: true, status: 200, json: async () => ({ topics: ["/mobile_armada/+/7B/#"], source: "dynamic" }) } as any;
      return { ok: false, status: 404, json: async () => ({}) } as any;
    }) as any;
    localStorage.clear();
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  it("render patokan default, auto-connect persis aplikasi, pesan live jadi kartu daftar (default)", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    expect(screen.getAllByText(/Mampang Prapatan/).length).toBeGreaterThan(0);

    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    // Opsi connect: tanpa clientId, tanpa auth (persis aplikasi).
    const opts = connectMock.mock.calls[0][1];
    expect(opts.clientId).toBeUndefined();
    expect(opts.username).toBeUndefined();
    expect(opts.password).toBeUndefined();
    expect(opts.reconnectPeriod).toBe(0);

    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    onHandler(client, "message")(
      "/mobile_armada/0021-0020/BMP-240340",
      Buffer.from(
        JSON.stringify({
          bus_body_no: "BMP-240340",
          route_code: "7B",
          snap_latitude: -6.24,
          snap_longitude: 106.82,
          next_stops: "H00123P-Mampang Prapatan",
          eta_by_parent_stop_id: { H00123P: 7 },
          stops: [{ a: 1 }],
          timestamp: Math.floor(Date.now() / 1000),
        }),
      ),
    );
    // Render throttle 3 detik halaman: kartu muncul paling lambat ~3 detik.
    expect(await screen.findByText("7 min", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText("BMP-240340")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    unmount();
  });

  it("v1.2.17 — opsi daftar/tabel hanya di Mode developer: toggle ke Tabel menampilkan tabel dan pilihan tersimpan", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    onHandler(client, "message")(
      "/mobile_armada/0021-0020/BMP-240340",
      Buffer.from(
        JSON.stringify({
          bus_body_no: "BMP-240340",
          route_code: "7B",
          snap_latitude: -6.24,
          snap_longitude: 106.82,
          next_stops: "H00123P-Mampang Prapatan",
          eta_by_parent_stop_id: { H00123P: 7 },
          stops: [{ a: 1 }],
          timestamp: Math.floor(Date.now() / 1000),
        }),
      ),
    );
    expect(await screen.findByText("7 min", {}, { timeout: 5000 })).toBeInTheDocument();
    // Panel utama tidak lagi menampilkan tombol Daftar/Tabel.
    expect(screen.queryByRole("button", { name: "Tabel" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mode developer" }));
    fireEvent.click(screen.getByRole("button", { name: "Tabel" }));
    expect(screen.getByText("[BMP-240340]")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeInTheDocument();
    expect(localStorage.getItem("tjView")).toBe("table");
    unmount();
    // Render baru dengan pilihan tersimpan: langsung tabel, tanpa pesan.
    localStorage.setItem("tjView", "table");
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeInTheDocument();
  });

  it("v1.9.2 (M2) — lipatan filter: panel lanjutan default tersembunyi, baris chip tetap terlihat di sheet; tombol berlabel 'Filter ▾/▴', pilihan tersimpan", async () => {
    localStorage.removeItem("tjFiltersOpen");
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    // v1.10.14: chip rute kini di baris chip sheet — selalu terlihat,
    // bukan di balik Filter. Yang tersembunyi default adalah panel
    // lanjutan ("Cari halte di sekitar saya" + dropdown arah).
    expect(screen.getByRole("button", { name: "Semua rute" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cari halte di sekitar saya" })).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Tampilkan filter" });
    expect(toggle.textContent).toBe("Filter ▾");
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Cari halte di sekitar saya" })).toBeInTheDocument();
    expect(localStorage.getItem("tjFiltersOpen")).toBe("1");
    const toggle2 = screen.getByRole("button", { name: "Sembunyikan filter" });
    expect(toggle2.textContent).toBe("Filter ▴");
    fireEvent.click(toggle2);
    expect(screen.queryByRole("button", { name: "Cari halte di sekitar saya" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Semua rute" })).toBeInTheDocument();
    expect(localStorage.getItem("tjFiltersOpen")).toBe("0");
  });

  it("v1.10.16 — tanpa judul/subjudul sheet + klik chip rute menyaring daftar", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    onHandler(client, "message")(
      "/mobile_armada/0021-0020/BMP-240340",
      Buffer.from(
        JSON.stringify({
          bus_body_no: "BMP-240340",
          route_code: "7B",
          snap_latitude: -6.24,
          snap_longitude: 106.82,
          next_stops: "H00123P-Mampang Prapatan",
          eta_by_parent_stop_id: { H00123P: 7 },
          stops: [{ a: 1 }],
          timestamp: Math.floor(Date.now() / 1000),
        }),
      ),
    );
    expect(await screen.findByText("7 min", {}, { timeout: 5000 })).toBeInTheDocument();
    // Judul + subjudul sheet dihapus (v1.10.16).
    expect(screen.queryByText(/Bus Menuju/)).toBeNull();
    expect(screen.queryByText(/bus · diperbarui/)).toBeNull();
    expect(document.querySelector(".halte-sheet-title")).toBeNull();
    expect(document.querySelector(".halte-sheet-subtitle")).toBeNull();
    // Chip 7B di baris chip sheet; klik -> terpilih (chip-sel).
    const chip7B = screen.getByRole("button", { name: "Filter rute 7B" });
    fireEvent.click(chip7B);
    await vi.waitFor(() => expect(chip7B.className).toContain("chip-sel"));
    unmount();
  });

  it("v1.10.16 — sheet Halte filter Semua rute maksimal 10 bus; filter rute tertentu semua tampil", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    for (let i = 1; i <= 12; i++) {
      const body = `BMP-2403${String(i).padStart(2, "0")}`;
      onHandler(client, "message")(
        `/mobile_armada/0021-0020/${body}`,
        Buffer.from(
          JSON.stringify({
            bus_body_no: body,
            route_code: "7B",
            snap_latitude: -6.24,
            snap_longitude: 106.82,
            next_stops: "H00123P-Mampang Prapatan",
            eta_by_parent_stop_id: { H00123P: i },
            stops: [{ a: 1 }],
            timestamp: Math.floor(Date.now() / 1000),
          }),
        ),
      );
    }
    await vi.waitFor(
      () => expect(document.querySelectorAll(".halte-sheet .bus-card")).toHaveLength(10),
      { timeout: 5000 },
    );
    fireEvent.click(screen.getByRole("button", { name: "Filter rute 7B" }));
    await vi.waitFor(
      () => expect(document.querySelectorAll(".halte-sheet .bus-card")).toHaveLength(12),
      { timeout: 5000 },
    );
    unmount();
  });

  it("v1.10.14 — mode Rute: Filter tetap di section panel (bukan di sheet); sheet tidak ada", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Rute" }));
    expect(document.querySelector(".halte-sheet")).toBeNull();
    // Tombol Filter panel tetap ada; membukanya menampilkan dropdown Arah mode rute.
    const toggle = screen.getByRole("button", { name: "Tampilkan filter" });
    fireEvent.click(toggle);
    expect(screen.getByLabelText("Arah:")).toBeInTheDocument();
  });

  it("v1.3.0 — kartu Rute: geser ke Rute tanpa rute terpilih = daftar kosong + pesan pilih rute dulu", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Rute" }));
    expect(screen.getByText("Pilih rute dulu di kartu Rute di atas untuk melihat bus live rute tersebut.")).toBeInTheDocument();
    // Pilih rute 7B via Enter kode eksak di input Rute.
    const routeInput = screen.getByLabelText("Rute") as HTMLInputElement;
    fireEvent.focus(routeInput);
    fireEvent.change(routeInput, { target: { value: "7B" } });
    fireEvent.keyDown(routeInput, { key: "Enter" });
    await vi.waitFor(() => expect(screen.queryByText("Pilih rute dulu di kartu Rute di atas untuk melihat bus live rute tersebut.")).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "7B — Kampung Rambutan - Blok M" })).toBeInTheDocument();
  });

  it("v1.3.1 — lingkaran sinyal di samping judul: klik menampilkan/menyembunyikan kontainer info koneksi (default tersembunyi)", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    // Default tersembunyi: teks banner koneksi tidak tampil.
    expect(screen.queryByText(/Tidak ada koneksi — tampilan membeku/)).not.toBeInTheDocument();
    const dot = screen.getByRole("button", { name: "Tampilkan info koneksi" });
    fireEvent.click(dot);
    expect(screen.getByText(/Tidak ada koneksi — tampilan membeku/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan info koneksi" }));
    expect(screen.queryByText(/Tidak ada koneksi — tampilan membeku/)).not.toBeInTheDocument();
  });

  it("pengaturan area/noise/kolom tidak tampil di panel utama, hanya di Mode developer", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    expect(screen.queryByText("Level luas area:")).not.toBeInTheDocument();
    expect(screen.queryByText("Kolom tampil:")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mode developer" }));
    expect(screen.getByText("Level luas area:")).toBeInTheDocument();
    expect(screen.getByText("Level noise:")).toBeInTheDocument();
    expect(screen.getByText("Kolom tampil:")).toBeInTheDocument();
  });

  it("close dari klien lama yang sudah digantikan tidak boleh menjadwalkan reconnect (regresi flap 1 detik)", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalledTimes(1));
    const clientA = connectMock.mock.results[0].value;
    onHandler(clientA, "connect")();
    // Putus asli dari klien aktif -> reconnect terjadwal 1000 ms.
    onHandler(clientA, "close")();
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalledTimes(2), { timeout: 5000 });
    const clientB = connectMock.mock.results[1].value;
    onHandler(clientB, "connect")();
    // Close TELAT dari klien lama (sudah digantikan klien B): harus diabaikan,
    // bukan menjadwalkan startMqtt lagi (itu yang membuat flap tiap 1 detik).
    onHandler(clientA, "close")();
    await new Promise((r) => setTimeout(r, 1500));
    expect(connectMock).toHaveBeenCalledTimes(2);
    unmount();
  });

  it("v1.4.0 — ketuk kartu membuka Detail Bus (kedatangan per halte), tombol kembali menutupnya", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    onHandler(client, "message")(
      "/mobile_armada/0021-0020/BMP-240418",
      Buffer.from(
        JSON.stringify({
          bus_body_no: "BMP-240418",
          route_code: "7B",
          snap_latitude: -6.249,
          snap_longitude: 106.824,
          prev_stops: "H00049P-Duren Tiga",
          next_stops: "H00123P-Mampang Prapatan",
          trip_headsign: "Kampung Rambutan via Koridor 13",
          type: "angkutan_umum_integrasi",
          eta_by_parent_stop_id: { H00123P: 4, B06782P: 6 },
          stops: [
            { parent_stop_id: "H00049P", eta: 1 },
            { parent_stop_id: "H00123P", eta: 4 },
            { parent_stop_id: "B06782P", eta: 6 },
          ],
          timestamp: Math.floor(Date.now() / 1000),
        }),
      ),
    );
    const bodyEl = await screen.findByText("BMP-240418", {}, { timeout: 5000 });
    const card = bodyEl.closest("article");
    expect(card).not.toBeNull();
    fireEvent.click(card!);
    // Detail: judul, kotak info terformat, daftar kedatangan dari halte
    // berikutnya (Duren Tiga yang sudah lewat tidak ikut), penanda Patokan.
    expect(await screen.findByRole("heading", { name: "Detail Bus" })).toBeInTheDocument();
    expect(screen.getByText("ANGKUTAN UMUM INTEGRASI")).toBeInTheDocument();
    expect(screen.getByText("KAMPUNG RAMBUTAN VIA KORIDOR 13")).toBeInTheDocument();
    expect(screen.getByText("Kedatangan Bus")).toBeInTheDocument();
    expect(screen.getByText("Mampang 10")).toBeInTheDocument();
    expect(screen.getByText("Patokan")).toBeInTheDocument();
    expect(screen.queryByText("Duren Tiga")).not.toBeInTheDocument();
    // Kembali: daftar tampil lagi persis seperti semula.
    fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect(screen.queryByRole("heading", { name: "Detail Bus" })).not.toBeInTheDocument();
    expect(screen.getByText("BMP-240418")).toBeInTheDocument();
    unmount();
  });

  it("v1.10.16 — Rencana tab ke-4: kartu hanya di tab Rencana, topik per mode (tanpa gabungan)", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    // Mock klien tidak pernah menandai connected sendiri — setel manual
    // supaya applyTopics benar-benar memanggil subscribe.
    client.connected = true;
    onHandler(client, "connect")();
    const activeSlide = () => document.querySelector("#rencana") as HTMLElement;
    const subscribeCalls = () => (client.subscribe as any).mock.calls as unknown[][];
    // Tab bar 4 tab (Halte/Rute/Koridor/Rencana); kartu Rencana
    // TIDAK tampil di tab Halte (hanya di tab ke-4).
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(activeSlide().hidden).toBe(true);
    // Topik mode Halte = topik patokan saja (tanpa rute rencana):
    // tunggu subscribe patokan (mock /api/topics mengembalikan 7B
    // untuk Mampang), lalu pastikan belum ada topik 6K (rute rencana
    // yang tidak lewat patokan).
    await vi.waitFor(() => {
      expect(subscribeCalls().some((c) => (c[0] as string[]).includes("/mobile_armada/+/7B/#"))).toBe(true);
    });
    expect(subscribeCalls().some((c) => (c[0] as string[]).includes("/mobile_armada/+/6K/#"))).toBe(false);
    // Pindah ke tab Rencana: kartu tampil + topik
    // berubah jadi rute semua rencana (termasuk 6K).
    fireEvent.click(screen.getByRole("tab", { name: "Rencana" }));
    expect(activeSlide().hidden).toBe(false);
    await vi.waitFor(() => {
      expect(subscribeCalls().some((c) => (c[0] as string[]).includes("/mobile_armada/+/6K/#"))).toBe(true);
    });
    // v1.10.9 — Home Rencana = daftar kartu hero (judul + asal →
    // tujuan + ETA besar + "Tiba tujuan ~HH:MM"; judul leg / "Turun
    // di" hanya ada di Detail Rencana).
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    expect(screen.queryByText("Mulai di Halte Mampang Prapatan")).toBeNull();
    expect(screen.queryByText("Turun di Mega Kuningan")).toBeNull();
    const rencanaHome = document.querySelector("#rencana") as HTMLElement;
    expect(within(rencanaHome).getAllByText("—")).toHaveLength(2);
    expect(within(rencanaHome).queryByText(/est\. ke/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Rencana" })).toBeInTheDocument();
    // Tombol Filter tidak tampil di slide Rencana.
    expect(screen.queryByRole("button", { name: /Filter/ })).toBeNull();
    // Ubah nama lewat form (di balik menu ⋮) -> tersimpan ke localStorage (savePlan App).
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ubah/ }));
    const nameInput = screen.getByLabelText("Nama rencana:") as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Kerja pagi" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan rencana" }));
    const saved = JSON.parse(localStorage.getItem("tjPlans") || "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Kerja pagi");
    expect(localStorage.getItem("tjActivePlanId")).toBe(saved[0].id);
    unmount();
  });

  it("v1.10.3 — pesan live di kartu Rencana (1 bus/leg) + Detail Rencana (3 bus/leg) + klik bus → Detail Bus", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    client.connected = true;
    onHandler(client, "connect")();
    // v1.10.3 — Rencana adalah slide carousel ke-4: pindah ke slide
    // Rencana DULU (dot ke-4), baru kirim pesan live — efek ganti
    // kartu mengosongkan store, jadi pesan yang dikirim sebelum pindah
    // akan terhapus.
    fireEvent.click(screen.getByRole("tab", { name: "Rencana" }));
    expect(document.querySelector("#bus-table")).toBeNull();
    const send = (bodyNo: string, route: string, etaByParent: Record<string, number>, nextStops: string) => {
      onHandler(client, "message")(
        `/mobile_armada/0021-0020/${bodyNo}`,
        Buffer.from(
          JSON.stringify({
            bus_body_no: bodyNo,
            route_code: route,
            snap_latitude: -6.24,
            snap_longitude: 106.82,
            next_stops: nextStops,
            eta_by_parent_stop_id: etaByParent,
            stops: [{ a: 1 }],
            timestamp: Math.floor(Date.now() / 1000),
          }),
        ),
      );
    };
    send("BMP-61", "6", { H00123P: 9 }, "H00123P-Mampang Prapatan");
    send("BMP-62", "6", { H00123P: 2 }, "H00123P-Mampang Prapatan");
    send("BMP-63", "6", { H00123P: 5 }, "H00123P-Mampang Prapatan");
    send("BMP-64", "6", { H00123P: 12 }, "H00123P-Mampang Prapatan");
    send("BMP-6K1", "6K", { H00043P: 7 }, "H00043P-Kuningan");
    // Render throttle 3 detik: ETA leg tampil paling lambat ~3 detik.
    // Asersi dibatasi ke seksi #rencana: daftar bus Halte di bawah
    // menampilkan bus yang sama (mis. "2 min", "BMP-64"), jadi query
    // dokumen-luas jadi ambigu ("Found multiple elements").
    const rencana = document.querySelector("#rencana") as HTMLElement;
    // Kartu hero: hanya bus tercepat per leg (2 min + 7 min) +
    // jam tiba per leg. v1.10.12 (issue #49, Opsi B) — leg 1 (bukan
    // terakhir) menyebut nama halte transfer: "Tiba di Kuningan";
    // leg terakhir tetap "Tiba tujuan".
    expect(await within(rencana).findByText("2 min", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(within(rencana).getByText("7 min")).toBeInTheDocument();
    expect(within(rencana).getAllByText(/Tiba di Kuningan ~\d{2}:\d{2}/)).toHaveLength(1);
    expect(within(rencana).getAllByText(/Tiba tujuan ~\d{2}:\d{2}/)).toHaveLength(1);
    expect(within(rencana).queryByText(/est\. ke/)).toBeNull();
    expect(within(rencana).queryByText("5 min")).toBeNull();
    expect(within(rencana).queryByText("9 min")).toBeNull();
    expect(within(rencana).queryByText("BMP-61")).toBeNull();
    expect(within(rencana).queryByText("BMP-64")).toBeNull();
    // Ketuk kartu -> Detail Rencana: daftar bus tetap tersembunyi,
    // tapi panel carousel TETAP tampil (PlanSlide di dalamnya) dengan
    // carousel dimatikan (titik-titik disabled) supaya tidak bisa
    // geser keluar dari Detail.
    fireEvent.click(
      within(rencana).getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" }),
    );
    expect(screen.getByText("Mampang Prapatan")).toBeInTheDocument();
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeInTheDocument();
    expect(screen.getByText("Mega Kuningan")).toBeInTheDocument();
    expect(document.querySelector("#bus-table")).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: "Rencana" })).toBeDisabled();
    // Detail: 3 bus per leg (2/5/9 min) + jam tiba tujuan di hero card
    // ("tiba di … —" di sini karena pesan tes tanpa ETA ke halte tujuan leg).
    expect(within(rencana).getByText("5 min")).toBeInTheDocument();
    expect(within(rencana).getByText("9 min")).toBeInTheDocument();
    expect(within(rencana).getByText("BMP-61")).toBeInTheDocument();
    expect(within(rencana).getByText("BMP-62")).toBeInTheDocument();
    expect(within(rencana).getByText("BMP-63")).toBeInTheDocument();
    expect(within(rencana).queryByText("BMP-64")).toBeNull();
    expect(within(rencana).getByText("tiba di Kuningan —")).toBeInTheDocument();
    expect(within(rencana).getByText("tiba di Mega Kuningan —")).toBeInTheDocument();
    // Klik baris bus di Detail -> page Detail Bus.
    fireEvent.click(within(rencana).getByRole("button", { name: /BMP-62/ }));
    expect(document.querySelector("#rencana")).toBeNull();
    expect(screen.getByText("BMP-62")).toBeInTheDocument();
    // Kembali dari Detail Bus -> kembali ke Detail Rencana.
    fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect(screen.getByText("Mampang Prapatan")).toBeInTheDocument();
    // Kembali dari Detail Rencana -> Home Rencana (kartu); tetap di
    // slide Rencana, jadi daftar bus masih tersembunyi; carousel aktif
    // lagi (titik bisa diklik) — geser ke Halte memunculkan daftar bus.
    fireEvent.click(screen.getByRole("button", { name: "← Kembali" }));
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    expect(document.querySelector("#bus-table")).toBeNull();
    expect(screen.getByRole("tab", { name: "Rencana" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("tab", { name: "Halte" }));
    expect(document.querySelector("#bus-table")).not.toBeNull();
    unmount();
  });

  it("v1.10.3 — tombol Kembali HP (popstate) di Detail + Edit Rencana: Edit -> Detail -> daftar", async () => {
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    // Pindah ke slide Rencana.
    fireEvent.click(screen.getByRole("tab", { name: "Rencana" }));
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    // Buka Detail Rencana (ketuk kartu) -> back HP -> kembali ke daftar kartu.
    // (Judul rencana ada di Detail juga sebagai h3, jadi tunggu teks
    // khas Detail yang hilang, bukan judul yang muncul.)
    fireEvent.click(screen.getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" }));
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeInTheDocument();
    window.history.back();
    await vi.waitFor(() => {
      expect(screen.queryByText("Kuningan — transfer ke rute 6K")).toBeNull();
    });
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    // Buka form Edit dari daftar (lewat menu ⋮) -> back HP -> kembali ke daftar (form tertutup).
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ubah/ }));
    expect(screen.getByLabelText("Nama rencana:")).toBeInTheDocument();
    window.history.back();
    await vi.waitFor(() => {
      expect(screen.queryByLabelText("Nama rencana:")).toBeNull();
    });
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    // Buka Detail -> Ubah (Edit dari Detail, lewat menu ⋮) -> back ->
    // kembali ke Detail; back lagi -> kembali ke daftar.
    // Urutan: Edit -> Detail -> daftar.
    fireEvent.click(screen.getByRole("button", { name: "Detail rencana Kerja — Mampang → Mega Kuningan" }));
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Menu rencana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ubah/ }));
    expect(screen.getByLabelText("Nama rencana:")).toBeInTheDocument();
    window.history.back();
    await vi.waitFor(() => {
      expect(screen.queryByLabelText("Nama rencana:")).toBeNull();
    });
    expect(screen.getByText("Kuningan — transfer ke rute 6K")).toBeInTheDocument();
    window.history.back();
    await vi.waitFor(() => {
      expect(screen.queryByText("Kuningan — transfer ke rute 6K")).toBeNull();
    });
    expect(screen.getByText("Kerja — Mampang → Mega Kuningan")).toBeInTheDocument();
    unmount();
  });

  it("v1.10.0 — rencana tersimpan (tjPlans/tjActivePlanId) pulih setelah render ulang", async () => {
    const custom = [
      {
        id: "plan-pulang",
        name: "Pulang",
        legs: [
          {
            id: "leg-p1",
            stopCode: "B02396P",
            stopName: "Mega Kuningan",
            routes: [{ code: "6K" }],
          },
        ],
        destination: { stopCode: "H00123P", stopName: "Mampang Prapatan" },
      },
    ];
    localStorage.setItem("tjPlans", JSON.stringify(custom));
    localStorage.setItem("tjActivePlanId", "plan-pulang");
    const { unmount } = render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    // v1.10.3 — Rencana adalah slide carousel ke-4: pindah ke slide
    // Rencana dulu; rencana tersimpan tampil sebagai kartu (tanpa
    // dropdown aktif).
    fireEvent.click(screen.getByRole("tab", { name: "Rencana" }));
    expect(screen.getByText("Pulang")).toBeInTheDocument();
    expect(screen.queryByText("Mulai di Halte Mega Kuningan")).toBeNull();
    expect(screen.queryByText("Turun di Mampang Prapatan")).toBeNull();
    expect(screen.queryByLabelText("Rencana aktif")).toBeNull();
    expect(localStorage.getItem("tjActivePlanId")).toBe("plan-pulang");
    unmount();
  });

  it("v1.10.14 (issue #54, Opsi B) — layout Halte: peta full + kartu overlay + sheet + handle; baris judul lama hilang; v1.10.15 (issue #56) — overlay 2 baris", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const wrap = document.querySelector(".halte-sheet-map") as HTMLElement;
    expect(wrap).not.toBeNull();
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("352px");
    // Kartu overlay 2 baris: baris 1 nama + ikon cari, baris 2 dot + label (chip kode dihapus v1.10.16).
    const header = document.querySelector(".halte-map-header") as HTMLElement;
    expect(header).not.toBeNull();
    const nameRow = header.querySelector(".halte-map-header-name") as HTMLElement;
    const statusRow = header.querySelector(".halte-map-header-status") as HTMLElement;
    expect(nameRow).not.toBeNull();
    expect(statusRow).not.toBeNull();
    expect(nameRow.querySelector("h2")?.textContent).toBe("Mampang Prapatan");
    expect(header.textContent).not.toContain("H00123P");
    expect(nameRow.querySelector(".halte-map-header-search-icon")).not.toBeNull();
    expect(statusRow.querySelector(".conn-dot")).not.toBeNull();
    // State putus (default di jsdom, tanpa MQTT): label "Tidak tersambung".
    expect(statusRow.textContent).toContain("Tidak tersambung");
    // State tersambung: handler connect MQTT -> label "Live", nama tetap di baris 1.
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    await vi.waitFor(() => expect(statusRow.textContent).toContain("Live"));
    expect(nameRow.querySelector("h2")?.textContent).toBe("Mampang Prapatan");
    // Sheet: handle + baris chip (tanpa judul/subjudul) + peta tetap dirender.
    expect(document.querySelector(".halte-sheet")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Pindah sheet ke daftar" })).toBeInTheDocument();
    expect(screen.queryByText("Bus Menuju Mampang Prapatan")).toBeNull();
    expect(document.querySelector("section#bus-table .live-map-wrap")).not.toBeNull();
    // Baris judul lama tidak ada lagi di mode Halte.
    expect(document.querySelector("section#bus-table .bus-heading-row")).toBeNull();
  });

  it("v1.10.15 (issue #56) — nama halte panjang tampil utuh di baris 1 overlay (bukan runtuh)", async () => {
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    // v1.10.16 — pencarian dibuka dari kartu header (card atas hilang);
    // Escape menutup tanpa mengganti patokan.
    fireEvent.click(screen.getByRole("button", { name: /Cari halte, patokan sekarang Mampang Prapatan/ }));
    let input = document.querySelector("#refSearch") as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(document.querySelector("#refSearch")).toBeNull();
    expect(document.querySelector(".halte-map-header-name h2")?.textContent).toBe("Mampang Prapatan");
    // Buka lagi, ganti patokan lewat pencarian lokal (debounce 1 detik).
    fireEvent.click(screen.getByRole("button", { name: /Cari halte, patokan sekarang Mampang Prapatan/ }));
    input = document.querySelector("#refSearch") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Lintas Atas" } });
    const option = await screen.findByRole("option", { name: /Lintas Atas Kuningan Mampang/ }, { timeout: 5000 });
    fireEvent.mouseDown(option);
    const header = document.querySelector(".halte-map-header") as HTMLElement;
    expect(header.querySelector(".halte-map-header-name h2")?.textContent).toBe("Lintas Atas Kuningan Mampang");
    expect(header.textContent).not.toContain("B02140P");
    // Pencarian tertutup setelah memilih halte.
    expect(document.querySelector("#refSearch")).toBeNull();
  });

  it("v1.10.16 — ketuk handle bersiklus map -> list -> full -> collapsed -> map, tersimpan tjHalteSheet", async () => {
    localStorage.removeItem("tjHalteSheet");
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const wrap = document.querySelector(".halte-sheet-map") as HTMLElement;
    // jsdom innerHeight 768, tab bar fallback 64 -> area konten 704:
    // stop map 352, list 240, full 130 (15% + 24), collapsed 507 (72%).
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("352px");
    fireEvent.click(screen.getByRole("button", { name: "Pindah sheet ke daftar" }));
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("240px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("list");
    fireEvent.click(screen.getByRole("button", { name: "Pindah sheet ke penuh" }));
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("130px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("full");
    fireEvent.click(screen.getByRole("button", { name: "Pindah sheet ke rebah" }));
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("507px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("collapsed");
    fireEvent.click(screen.getByRole("button", { name: "Pindah sheet ke peta" }));
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("352px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("map");
  });

  it("v1.10.16 — drag handle ke atas: snap ke penuh; klik setelah drag tidak bersiklus", async () => {
    localStorage.removeItem("tjHalteSheet");
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const wrap = document.querySelector(".halte-sheet-map") as HTMLElement;
    const handle = screen.getByRole("button", { name: "Pindah sheet ke daftar" });
    // jsdom: area konten 704, stop map 352; drag -300 px dijepit ke stop full 130.
    // fireEvent.pointerDown TIDAK meneruskan clientY di jsdom ini
    // (handler terpanggil dengan clientY undefined) — pakai MouseEvent
    // bertipe pointerdown yang sampai ke handler React dengan clientY.
    // dispatchEvent mentah tidak dibungkus act() oleh fireEvent —
    // bungkus manual supaya update state React ter-flush sebelum asersi.
    act(() => {
      handle.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientY: 600 }));
      handle.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientY: 300 }));
      handle.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientY: 300 }));
    });
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("130px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("full");
    // Klik yang mengikuti drag (browser nyata mengirim click setelah
    // pointerup) harus ditekan — posisi tetap "full".
    fireEvent.click(handle);
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("130px");
    expect(localStorage.getItem("tjHalteSheet")).toBe("full");
  });

  it("v1.10.16 — posisi sheet tersimpan pulih setelah render ulang (termasuk nilai lama)", async () => {
    localStorage.setItem("tjHalteSheet", "list");
    render(<App />);
    expect(await screen.findByText("Monitor Bus TJ — Live")).toBeInTheDocument();
    const wrap = document.querySelector(".halte-sheet-map") as HTMLElement;
    expect(wrap.style.getPropertyValue("--halte-map-h")).toBe("240px");
    expect(screen.getByRole("button", { name: "Pindah sheet ke penuh" })).toBeInTheDocument();
  });

  it("v1.9.2 (M15, #13) — Detail Bus punya footer: toggle tema dari detail, tetap terang setelah kembali; Mode developer kembali ke daftar dengan panel terbuka", async () => {
    const { unmount } = render(<App />);
    const connectMock = (mqtt as any).connect;
    await vi.waitFor(() => expect(connectMock).toHaveBeenCalled());
    const client = connectMock.mock.results[0].value;
    onHandler(client, "connect")();
    onHandler(client, "message")(
      "/mobile_armada/0021-0020/BMP-240418",
      Buffer.from(
        JSON.stringify({
          bus_body_no: "BMP-240418",
          route_code: "7B",
          snap_latitude: -6.249,
          snap_longitude: 106.824,
          prev_stops: "H00049P-Duren Tiga",
          next_stops: "H00123P-Mampang Prapatan",
          trip_headsign: "Kampung Rambutan via Koridor 13",
          type: "angkutan_umum_integrasi",
          eta_by_parent_stop_id: { H00123P: 4, B06782P: 6 },
          stops: [
            { parent_stop_id: "H00049P", eta: 1 },
            { parent_stop_id: "H00123P", eta: 4 },
            { parent_stop_id: "B06782P", eta: 6 },
          ],
          timestamp: Math.floor(Date.now() / 1000),
        }),
      ),
    );
    const openCard = async () => {
      const bodyEl = await screen.findByText("BMP-240418", {}, { timeout: 5000 });
      fireEvent.click(bodyEl.closest("article")!);
      expect(await screen.findByRole("heading", { name: "Detail Bus" })).toBeInTheDocument();
    };
    await openCard();
    // View detail punya satu h1 ("Detail Bus").
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // Footer di detail: tombol tema + Mode developer terlihat.
    fireEvent.click(screen.getByRole("button", { name: "Ganti ke mode terang" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Ganti ke mode gelap" })).toBeInTheDocument();
    // Kembali ke daftar: tema tetap terang.
    fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect(screen.queryByRole("heading", { name: "Detail Bus" })).not.toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Ganti ke mode gelap" })).toBeInTheDocument();
    // Buka detail lagi, tekan Mode developer: kembali ke daftar + panel terbuka.
    await openCard();
    fireEvent.click(screen.getByRole("button", { name: "Mode developer" }));
    expect(screen.queryByRole("heading", { name: "Detail Bus" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Mode developer — koneksi, token, dan log" })).toBeInTheDocument();
    unmount();
  });
});
