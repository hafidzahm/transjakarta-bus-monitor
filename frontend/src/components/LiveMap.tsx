// Peta live bus & halte (OpenFreeMap + MapLibre GL JS).
// - Basemap: tiles.openfreemap.org, style ikut tema (dark -> styles/dark,
//   light -> styles/liberty). Ganti tema = map.setStyle(); source/layer
//   halte ditambah ulang pada event style.load (MapLibre menghapus
//   source/layer kustom saat setStyle — perilaku bawaan, bukan bug).
// - Halte: GeoJSON circle layer (efisien untuk 182 halte), klik via
//   queryRenderedFeatures.
// - Bus: DOM Marker per bus (div warna rute + panah ▲ berputar mengikuti
//   bearing) — marker DOM bertahan saat setStyle dan mudah dirotasi.
// - Klik bus/halte -> kartu detail singkat di atas peta; tombol
//   "Lihat detail lengkap" memanggil onSelectBus (BusDetail yang sudah
//   ada), tombol "Jadikan patokan" memanggil onMakeRef.
// - Data HANYA dari props (store + stopList + filter yang sama dengan
//   Daftar); tidak ada fetch/MQTT baru di sini.
import { useEffect, useRef, useState } from "react";
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
// Worker MapLibre sebagai string (?raw) -> Blob URL, BUKAN file terpisah
// (?worker&url). Alasannya: build single-file (vite-plugin-singlefile)
// tidak meng-inline worker file, sehingga file HTML tunggal akan
// merujuk worker yang tidak ada. Dengan Blob, worker ikut ter-bundle
// (main JS membesar ~550 KB) dan peta jalan di file HTML tunggal maupun
// di build biasa. Diuji di Chromium headless (file://) — lihat Fase 0.2.
import workerCode from "maplibre-gl/dist/maplibre-gl-worker.mjs?raw";
import "maplibre-gl/dist/maplibre-gl.css";
import type { SeedStop } from "../data/seeds";
import { ageLabel, etaCell, type BusRecord, type StopRef } from "../lib/bus";
import { MAP_STYLE_URL, type AppTheme } from "../lib/mapStyle";
import { countStopsWithoutCoords, nearestBusesForStop, stopsToGeoJSON } from "../lib/mapData";
import { routeBadge } from "./busCells";

let workerBlobUrl: string | null = null;
try {
  workerBlobUrl = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
  setWorkerUrl(workerBlobUrl);
} catch {
  /* bila Blob worker gagal (lingkungan lama), MapLibre memakai worker default */
}

export interface LiveMapProps {
  buses: BusRecord[];
  stops: SeedStop[];
  refStop: StopRef;
  now: number;
  theme: AppTheme;
  onSelectBus: (b: BusRecord) => void;
  onMakeRef: (s: SeedStop) => void;
}

function etaText(b: BusRecord, ref: StopRef, now: number): { text: string; cls: string } {
  const c = etaCell(b, ref, now);
  if (c.display === "now") return { text: "Sekarang", cls: c.colorCls };
  if (c.display === "minutes") return { text: `${c.etaInt} min · ${c.clock}`, cls: c.colorCls };
  if (c.display === "clockOnly") return { text: c.clock, cls: c.colorCls };
  if (c.display === "passed") return { text: "Sudah lewat", cls: "plain" };
  if (c.display === "away") return { text: "Menjauh", cls: "plain" };
  return { text: "-", cls: "plain" };
}

export function LiveMap({ buses, stops, refStop, now, theme, onSelectBus, onMakeRef }: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [selBusId, setSelBusId] = useState<string | null>(null);
  const [selStopCode, setSelStopCode] = useState<string | null>(null);

  const selBus = selBusId ? buses.find((b) => b.id === selBusId) || null : null;
  const selStop = selStopCode ? stops.find((s) => s.code === selStopCode) || null : null;
  const noCoordStops = countStopsWithoutCoords(stops);

  // Init peta sekali. Center awal = patokan.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: MAP_STYLE_URL[theme],
        center: [refStop.lon ?? 106.825685, refStop.lat ?? -6.242748],
        zoom: 13,
        attributionControl: true,
      });
    } catch (e) {
      setMapError("Peta gagal dibuka: " + (e as Error).message);
      return;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ visualizePitch: false }), "top-right");
    const addStopLayers = () => {
      if (map.getSource("stops")) return;
      map.addSource("stops", { type: "geojson", data: stopsToGeoJSON(stops) });
      map.addLayer({
        id: "stops",
        type: "circle",
        source: "stops",
        paint: {
          "circle-radius": 6,
          "circle-color": "#ffffff",
          "circle-stroke-color": "#1d5cb8",
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "stops-label",
        type: "symbol",
        source: "stops",
        minzoom: 15,
        layout: {
          "text-field": ["get", "name"],
          "text-size": 11,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
        },
        paint: {
          "text-color": theme === "dark" ? "#e8edf3" : "#111827",
          "text-halo-color": theme === "dark" ? "#0b0f14" : "#ffffff",
          "text-halo-width": 1.5,
        },
      });
    };
    map.on("load", () => {
      addStopLayers();
      setMapReady(true);
    });
    // setStyle menghapus source/layer kustom -> tambah ulang.
    map.on("style.load", () => {
      addStopLayers();
      if (map.getSource("stops")) {
        (map.getSource("stops") as { setData: (d: unknown) => void }).setData(stopsToGeoJSON(stops));
      }
    });
    map.on("click", "stops", (e) => {
      const f = e.features && e.features[0];
      const code = f?.properties?.code as string | undefined;
      if (code) {
        setSelStopCode(code);
        setSelBusId(null);
      }
    });
    map.on("mouseenter", "stops", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "stops", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("error", (e) => {
      const msg = (e as { error?: { message?: string } }).error?.message || "";
      if (msg) setMapError(msg);
    });
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ganti tema -> ganti style peta (marker bus DOM tetap ada).
  const themeRef = useRef(theme);
  useEffect(() => {
    if (themeRef.current === theme) return;
    themeRef.current = theme;
    const map = mapRef.current;
    if (map) map.setStyle(MAP_STYLE_URL[theme]);
  }, [theme]);

  // Update data halte di layer saat stopList berubah.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("stops") as { setData: (d: unknown) => void } | undefined;
    if (src) src.setData(stopsToGeoJSON(stops));
  }, [stops, mapReady]);

  // Marker bus: buat / pindah / hapus mengikuti props buses (tiap tick).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const seen = new Set<string>();
    for (const b of buses) {
      if (b.lat === undefined || b.lon === undefined) continue;
      seen.add(b.id);
      let marker = markersRef.current.get(b.id);
      if (!marker) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "bus-map-marker";
        el.setAttribute("aria-label", `Bus ${b.route} ${b.bodyNo || b.id}`);
        el.addEventListener("click", () => {
          setSelBusId(b.id);
          setSelStopCode(null);
        });
        marker = new Marker({ element: el, anchor: "center" });
        marker.setLngLat([b.lon, b.lat]).addTo(map);
        markersRef.current.set(b.id, marker);
      } else {
        marker.setLngLat([b.lon, b.lat]);
      }
      const el = marker.getElement();
      const bg = b.routeColor ? "#" + String(b.routeColor).replace("#", "") : "#2f7de1";
      const fg = b.routeTextColor ? "#" + String(b.routeTextColor).replace("#", "") : "#ffffff";
      el.style.background = bg;
      el.style.color = fg;
      el.innerHTML = `<span class="bus-map-marker-arrow" style="transform: rotate(${b.bearing ?? 0}deg)">▲</span><span>${b.route || "?"}</span>`;
      el.classList.toggle("bus-map-marker-sel", selBusId === b.id);
    }
    markersRef.current.forEach((m, id) => {
      if (!seen.has(id)) {
        m.remove();
        markersRef.current.delete(id);
      }
    });
  }, [buses, mapReady, selBusId]);

  // Bila bus terpilih hilang dari live, kartu menutup sendiri.
  useEffect(() => {
    if (selBusId && !buses.some((b) => b.id === selBusId)) setSelBusId(null);
  }, [buses, selBusId]);

  // Esc menutup kartu detail (bus/halte).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelBusId(null);
        setSelStopCode(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const centerOnRef = () => {
    const map = mapRef.current;
    if (map && refStop.lat !== undefined && refStop.lon !== undefined) {
      map.flyTo({ center: [refStop.lon, refStop.lat], zoom: Math.max(map.getZoom(), 13) });
    }
  };

  const nearest = selStop ? nearestBusesForStop(selStop, buses, now, 3) : [];

  return (
    <div className="live-map-wrap">
      <div ref={containerRef} className="live-map" role="application" aria-label="Peta live bus dan halte" />
      {mapError && (
        <p className="small live-map-error" role="alert">
          Peta tidak termuat ({mapError}). Daftar bus di bawah tetap bisa dipakai — periksa koneksi internet, lalu
          pindah tampilan dan kembali ke Peta.
        </p>
      )}
      <div className="btn-row live-map-actions">
        <button type="button" className="btn" onClick={centerOnRef}>
          Pusatkan ke {refStop.name}
        </button>
        <span className="small live-map-count">
          {buses.filter((b) => b.lat !== undefined && b.lon !== undefined).length} bus ·{" "}
          {stops.length - noCoordStops} halte di peta
          {noCoordStops > 0 ? ` · ${noCoordStops} halte tanpa koordinat tidak tampil` : ""}
        </span>
      </div>
      <div className="small live-map-legend" aria-label="Legenda peta">
        <span><span className="live-map-legend-bus">▲</span> Bus live (panah = arah jalan)</span>
        <span><span className="live-map-legend-stop">○</span> Halte</span>
        <span><span className="live-map-legend-ref">◎</span> Patokan: {refStop.name}</span>
      </div>

      {selBus && (
        <div className="live-map-card" role="dialog" aria-label="Detail singkat bus">
          <div className="live-map-card-head">
            {routeBadge(selBus.route || "?", selBus.routeColor, selBus.routeTextColor)}
            <strong>{selBus.bodyNo || "-"}</strong>
            <button type="button" className="btn live-map-card-close" aria-label="Tutup detail bus" onClick={() => setSelBusId(null)}>
              ×
            </button>
          </div>
          <dl className="live-map-card-rows">
            <div><dt>Tujuan</dt><dd>{(selBus.tripHead || "-").trim() || "-"}</dd></div>
            <div><dt>Halte berikut</dt><dd>{selBus.nextStop?.name || "-"}</dd></div>
            <div><dt>ETA ke {refStop.name}</dt><dd className={`eta-${etaText(selBus, refStop, now).cls}`}>{etaText(selBus, refStop, now).text}</dd></div>
            <div><dt>Kecepatan</dt><dd>{selBus.speedKmh !== undefined ? `${selBus.speedKmh.toFixed(0)} km/jam` : "-"}</dd></div>
            <div><dt>Update terakhir</dt><dd>{ageLabel(selBus.tsMs, now)}</dd></div>
          </dl>
          <button type="button" className="btn btn-primary" onClick={() => onSelectBus(selBus)}>
            Lihat detail lengkap
          </button>
        </div>
      )}

      {selStop && !selBus && (
        <div className="live-map-card" role="dialog" aria-label="Detail singkat halte">
          <div className="live-map-card-head">
            <strong>{selStop.name}</strong>
            <button type="button" className="btn live-map-card-close" aria-label="Tutup detail halte" onClick={() => setSelStopCode(null)}>
              ×
            </button>
          </div>
          <dl className="live-map-card-rows">
            <div><dt>Kode</dt><dd>{selStop.code}</dd></div>
            <div><dt>Rute lewat</dt><dd>{(selStop.routes || []).join(", ") || "-"}</dd></div>
            <div><dt>Bus terdekat</dt>
              <dd>
                {nearest.length === 0
                  ? "Belum ada bus live ke halte ini."
                  : nearest.map(({ bus, eta }) => {
                      const e = etaText(bus, { code: selStop.code, name: selStop.name, lat: selStop.lat, lon: selStop.lon }, now);
                      return (
                        <div key={bus.id}>
                          {bus.route} {bus.bodyNo || ""} — <span className={`eta-${e.cls}`}>{e.text}</span>
                        </div>
                      );
                    })}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            className="btn btn-primary"
            disabled={refStop.code === selStop.code}
            onClick={() => onMakeRef(selStop)}
          >
            {refStop.code === selStop.code ? "Ini patokan saat ini" : "Jadikan patokan"}
          </button>
        </div>
      )}
      <span className="small live-map-attr">
        Basemap © OpenStreetMap contributors, style OpenFreeMap (dark/light mengikuti tema aplikasi).
      </span>
    </div>
  );
}
