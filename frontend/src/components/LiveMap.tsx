// Peta live bus & halte (OpenFreeMap + MapLibre GL JS).
// - Basemap: style mengikuti tema; bila fetch style gagal (mis. di
//   data seluler host OpenFreeMap tidak terjangkau — laporan Abdul
//   5 Des 2026), style berantai otomatis OpenFreeMap -> CARTO ->
//   gaya lokal minimal (lihat lib/mapStyle.ts), supaya peta tetap
//   terbuka dengan marker/garis rute. Ganti tema = map.setStyle();
//   source/layer kustom ditambah ulang pada event style.load
//   (MapLibre menghapus source/layer kustom saat setStyle — perilaku
//   bawaan, bukan bug).
// - Halte: GeoJSON circle layer (efisien untuk 182 halte), klik via
//   queryRenderedFeatures.
// - Bus: DOM Marker per bus (div warna rute + panah ▲ berputar mengikuti
//   bearing) — marker DOM bertahan saat setStyle dan mudah dirotasi.
// - Klik bus/halte -> kartu detail singkat di atas peta; tombol
//   "Lihat detail lengkap" memanggil onSelectBus (BusDetail yang sudah
//   ada), tombol "Jadikan patokan" memanggil onMakeRef.
// - Data HANYA dari props (store + stopList + filter yang sama dengan
//   Daftar); tidak ada fetch/MQTT baru di sini.
// v1.6.0 — semua bus + lokasi saya (hanya saat Mode developer + Peta
// aktif, keputusan Abdul 4 Des 2026): App mengirim SEMUA bus store
// (bukan rows patokan) + LiveMap melaporkan viewport (moveend/zoomend,
// debounce 500 ms) supaya App fetch topik sesuai zoom; lokasi saya
// lewat watchPosition (titik biru + lingkaran akurasi + follow).
// refStop di sini = PATOKAN EFEKTIF mode peta (lokasi saya / pusat
// peta), BUKAN patokan tersimpan — yang tersimpan ada di savedRefStop
// dan hanya dipakai tombol "Jadikan patokan".
// v1.8.0 — scope "refStop" (peta halte patokan, mode normal, perintah
// Abdul 4 Des 2026): App mengirim buses=rows (daftar kedatangan) +
// stops=[patokan] saja; tanpa garis rute, tanpa follow lokasi,
// tanpa tombol "Jadikan patokan"; kamera fit ke patokan + bus.
// Peta ini TIDAK mengubah patokan (gerbang mapActive di App tetap
// mati) dan TIDAK butuh topik baru.
// v1.9.0 — scope "corridor" (slide Koridor): App mengirim buses=rows
// (bus rute utama koridor) + stops=halte koridor dari detail rute;
// tanpa follow/"Jadikan patokan"; kamera fit ke halte + bus koridor.
// refStop di sini = patokan semu "Koridor N" (titik tengah koridor) —
// dipakai center awal + label; baris ETA kartu bus disembunyikan
// (ETA ke titik tengah koridor tidak bermakna). Revisi 22:14 WIB:
// garis rute koridor (prop routeLines) DITAMBAH atas permintaan
// Abdul — satu garis per arah, warna rute koridor.
// v1.9.0 (issue #4) — scope "route" (slide Rute): cermin koridor
// untuk SATU rute (halte rute + garis + bus rute); refStop = patokan
// semu "Rute {kode}"; tanpa baris ETA, tanpa follow/"Jadikan
// patokan"; fit halte + bus rute.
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
import { ageLabel, contrastRatio, etaCell, fgForBg, hexToCss, type BusRecord, type StopRef } from "../lib/bus";
import { candidateStyleValue, isStyleFetchError, styleAttribution, styleCandidates, type AppTheme } from "../lib/mapStyle";
import { countStopsWithoutCoords, nearestBusesForStop, stopsToGeoJSON } from "../lib/mapData";
import { circlePolygon, type MapBounds, type MapViewportReport } from "../lib/mapViewport";
import { routeLineFeatures } from "../lib/corridors";
import type { LngLat } from "../lib/polyline";
import { useMyLocation, type MyLocation } from "../lib/useMyLocation";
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
  // v1.8.0 — "all" (peta semua-bus Mode developer, default) atau
  // "refStop" (peta halte patokan mode normal: buses=rows, stops=
  // [patokan], tanpa follow/"Jadikan patokan", fit patokan+bus).
  // v1.9.0 — "corridor" (slide Koridor: buses=bus rute utama,
  // stops=halte koridor, tanpa follow/"Jadikan patokan", fit
  // halte+bus koridor; refStop = patokan semu "Koridor N").
  // v1.9.0 (issue #4) — "route" (slide Rute: cermin koridor untuk
  // satu rute; refStop = patokan semu "Rute {kode}").
  scope?: "all" | "refStop" | "corridor" | "route";
  // Patokan EFEKTIF mode peta (lokasi saya / pusat peta) — dipakai
  // center awal, ETA kartu bus, legenda, tombol "Pusatkan ke".
  refStop: StopRef;
  // Patokan TERSIMPAN (Mampang bila belum diganti) — hanya untuk
  // tombol "Jadikan patokan" (banding + penanda "Ini patokan saat ini").
  savedRefStop: StopRef;
  now: number;
  theme: AppTheme;
  // Total bus di viewport sebelum cap render (untuk catatan "menampilkan
  // 300 terdekat dari N"). Bila tidak diisi, dianggap = buses.length.
  totalInViewport?: number;
  mapCap?: number;
  // Garis rute (scope tertanam, bukan peta dev): satu [lon, lat][]
  // per arah. routeLineColors[i] = warna garis ke-i (paralel
  // routeLines); entri kosong -> routeLineColor. Tanpa routeLineColors,
  // semua garis memakai routeLineColor (kasus koridor: satu warna).
  routeLines?: LngLat[][];
  routeLineColor?: string;
  routeLineColors?: string[];
  onViewportChange: (v: MapViewportReport) => void;
  // Lokasi saya + apakah sedang diikuti (follow). App memakai follow
  // untuk patokan efektif: lokasi hanya jadi patokan bila diikuti.
  onMyLocationChange: (loc: MyLocation | null, following: boolean) => void;
  onSelectBus: (b: BusRecord) => void;
  onMakeRef: (s: SeedStop) => void;
}

// Garis rute koridor (v1.9.0 revisi 22:14 WIB): satu source GeoJSON
// (FeatureCollection, satu LineString per arah) + satu layer garis.
// Issue #2 — multi-warna: tiap fitur membawa properties.color
// (routeLineFeatures), paint memakai ["get", "color"]; tampil di
// semua scope TERTANAM bila lines diberikan (peta dev scope "all"
// tidak pernah menerima lines). Pola hapus-dulu-tambah-lagi sama
// seperti BusDetailMap (ganti koridor / ganti tema / setStyle
// menghapus layer kustom). Dipanggil dari effect garis dan dari
// handler style.load (lewat ref, supaya tidak memakai props basi
// dari closure init).
function applyRouteLines(
  map: MapLibreMap,
  scope: "all" | "refStop" | "corridor" | "route",
  lines: LngLat[][] | undefined,
  color: string,
  colors?: (string | undefined)[],
) {
  try {
    if (map.getLayer("route-lines")) map.removeLayer("route-lines");
  } catch {
    /* abaikan */
  }
  try {
    if (map.getSource("route-lines-src")) map.removeSource("route-lines-src");
  } catch {
    /* abaikan */
  }
  if (scope === "all" || !lines) return;
  const features = routeLineFeatures(lines, colors ?? [], color);
  if (!features.length) return;
  map.addSource("route-lines-src", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features,
    },
  });
  map.addLayer({
    id: "route-lines",
    type: "line",
    source: "route-lines-src",
    paint: { "line-color": ["get", "color"], "line-width": 4, "line-opacity": 0.9 },
  });
  // M3 (v1.9.2) — garis rute di BAWAH label halte: pindahkan layer halte
  // ke atas garis (moveLayer tanpa beforeId = ke puncak tumpukan).
  // Guard getLayer: addStopLayers bisa belum berjalan saat ini dipanggil.
  // Layer cluster (M14) ikut dipindah — garis tidak boleh menutupi cluster.
  if (map.getLayer("stops")) map.moveLayer("stops");
  if (map.getLayer("stops-label")) map.moveLayer("stops-label");
  if (map.getLayer("stops-cluster")) map.moveLayer("stops-cluster");
  if (map.getLayer("stops-cluster-count")) map.moveLayer("stops-cluster-count");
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

export function LiveMap({
  buses,
  stops,
  scope = "all",
  refStop,
  savedRefStop,
  now,
  theme,
  totalInViewport,
  mapCap = 300,
  routeLines,
  routeLineColor = "#1BAC47",
  routeLineColors,
  onViewportChange,
  onMyLocationChange,
  onSelectBus,
  onMakeRef,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const myLocMarkerRef = useRef<Marker | null>(null);
  const viewportTimerRef = useRef<number | null>(null);
  // Garis rute koridor: ref terbaru untuk handler style.load (closure
  // init hanya melihat props saat mount — sama seperti pola mapActiveRef
  // di App). Tanpa ini, ganti tema menghapus garis dan tidak kembali.
  const routeLinesRef = useRef(routeLines);
  routeLinesRef.current = routeLines;
  const routeLineColorRef = useRef(routeLineColor);
  routeLineColorRef.current = routeLineColor;
  const routeLineColorsRef = useRef(routeLineColors);
  routeLineColorsRef.current = routeLineColors;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  // Rantai fallback style (v1.9.0 revisi 5 Des 2026): indeks kandidat
  // aktif di styleCandidates(theme). Ref dipakai handler peta (error
  // MapLibre / timer) karena state di closure effect bisa basi.
  const [styleIdx, setStyleIdx] = useState(0);
  const styleIdxRef = useRef(0);
  const styleLoadTimerRef = useRef<number | null>(null);
  const styleLoadedRef = useRef(false);
  const themeRef = useRef(theme);
  const styleProvider = styleCandidates(theme)[styleIdx]?.provider ?? "OpenFreeMap";

  // Penjaga hang: bila style tidak kunjung dimuat dalam 15 detik
  // (fetch menggantung tanpa error — umum di jaringan seluler lemah),
  // pindah ke kandidat berikutnya.
  const clearLoadTimer = () => {
    if (styleLoadTimerRef.current !== null) {
      window.clearTimeout(styleLoadTimerRef.current);
      styleLoadTimerRef.current = null;
    }
  };
  const advanceStyle = (map: MapLibreMap, lastMsg: string) => {
    const cands = styleCandidates(themeRef.current);
    const next = styleIdxRef.current + 1;
    if (next >= cands.length) {
      // Semua kandidat habis (gaya lokal pun gagal) — baru tampilkan banner.
      setMapError(lastMsg);
      return;
    }
    styleIdxRef.current = next;
    setStyleIdx(next);
    styleLoadedRef.current = false;
    setMapError("");
    map.setStyle(candidateStyleValue(cands[next]));
    scheduleLoadTimer();
  };
  const scheduleLoadTimer = () => {
    clearLoadTimer();
    styleLoadTimerRef.current = window.setTimeout(() => {
      if (!styleLoadedRef.current && mapRef.current)
        advanceStyle(mapRef.current, "Peta tidak termuat: style tidak kunjung dimuat (timeout 15 dtk).");
    }, 15000);
  };
  // Dipanggil saat style selesai dimuat ("load" maupun "style.load" —
  // yang kedua menandai juga setStyle hasil fallback/ganti tema).
  const markStyleLoaded = () => {
    if (styleLoadedRef.current) return;
    styleLoadedRef.current = true;
    clearLoadTimer();
    setMapError("");
    setMapReady(true);
    reportViewport();
  };
  // Tombol "Coba lagi" di banner error: kembali ke style utama.
  const retryStyle = () => {
    const map = mapRef.current;
    if (!map) return;
    styleIdxRef.current = 0;
    setStyleIdx(0);
    styleLoadedRef.current = false;
    setMapError("");
    map.setStyle(candidateStyleValue(styleCandidates(themeRef.current)[0]));
    scheduleLoadTimer();
  };
  const [selBusId, setSelBusId] = useState<string | null>(null);
  const [selStopCode, setSelStopCode] = useState<string | null>(null);
  // v1.6.0 — lokasi saya: watchPosition hidup selama peta tampil.
  const myLoc = useMyLocation();
  const [follow, setFollow] = useState(false);

  const selBus = selBusId ? buses.find((b) => b.id === selBusId) || null : null;
  const selStop = selStopCode ? stops.find((s) => s.code === selStopCode) || null : null;
  const noCoordStops = countStopsWithoutCoords(stops);
  const totalShown = totalInViewport ?? buses.length;

  // Laporkan lokasi saya + status follow ke App (untuk patokan efektif
  // + fetch topik). Follow ikut dilaporkan: lokasi hanya jadi patokan
  // bila sedang diikuti; bila tidak, patokan = pusat peta.
  const myLocation = myLoc.location;
  useEffect(() => {
    onMyLocationChange(myLocation, follow);
  }, [myLocation, follow, onMyLocationChange]);

  // Laporkan viewport ke App (debounce 500 ms, di moveend/zoomend).
  const reportViewport = () => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    const b = map.getBounds();
    onViewportChange({
      centerLat: c.lat,
      centerLon: c.lng,
      zoom: map.getZoom(),
      bounds: { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() },
    });
  };
  const scheduleViewportReport = () => {
    if (viewportTimerRef.current) window.clearTimeout(viewportTimerRef.current);
    viewportTimerRef.current = window.setTimeout(reportViewport, 500);
  };

  // Init peta sekali. Center awal = patokan.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: candidateStyleValue(styleCandidates(theme)[0]),
        center: [refStop.lon ?? 106.825685, refStop.lat ?? -6.242748],
        zoom: 13,
      });
    } catch (e) {
      setMapError("Peta gagal dibuka: " + (e as Error).message);
      return;
    }
    mapRef.current = map;
    scheduleLoadTimer();
    map.addControl(new NavigationControl({ visualizePitch: false }), "top-right");
    const addStopLayers = () => {
      if (map.getSource("stops")) return;
      // M14 (v1.9.2) — clustering: dot yang berdekatan dikelompokkan di
      // zoom jauh (clusterRadius 40, sampai zoom 14); di zoom >= 15 semua
      // titik terurai dan label tampil seperti sebelumnya. BUKAN opsi A:
      // semua halte tetap ada di source, hanya cara render yang berubah.
      map.addSource("stops", {
        type: "geojson",
        data: stopsToGeoJSON(stops),
        cluster: true,
        clusterRadius: 40,
        clusterMaxZoom: 14,
      });
      map.addLayer({
        id: "stops",
        type: "circle",
        source: "stops",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 6,
          "circle-color": "#ffffff",
          /* H2: stroke dot halte = token --color-stop (MapLibre tidak bisa
             var() CSS, jadi nilai harfiah per tema: gelap #6ea8fe, terang #155e9c). */
          "circle-stroke-color": theme === "dark" ? "#6ea8fe" : "#155e9c",
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "stops-label",
        type: "symbol",
        source: "stops",
        filter: ["!", ["has", "point_count"]],
        minzoom: 15,
        layout: {
          "text-field": ["get", "name"],
          "text-size": 12,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
        },
        paint: {
          "text-color": theme === "dark" ? "#e8edf3" : "#111827",
          "text-halo-color": theme === "dark" ? "#0b0f14" : "#ffffff",
          "text-halo-width": 2,
        },
      });
      // Lingkaran cluster + jumlah halte di dalamnya. Warna isi = token
      // --color-stop (literal per tema, seperti stroke dot); warna angka
      // dipilih per tema supaya kontras ≥4,5:1 — gelap #111111 di #6ea8fe
      // (~7,8:1), terang #ffffff di #155e9c (~6,7:1).
      map.addLayer({
        id: "stops-cluster",
        type: "circle",
        source: "stops",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": theme === "dark" ? "#6ea8fe" : "#155e9c",
          "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 30, 24],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "stops-cluster-count",
        type: "symbol",
        source: "stops",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
        },
        paint: {
          "text-color": theme === "dark" ? "#111111" : "#ffffff",
        },
      });
    };
    map.on("load", () => {
      addStopLayers();
      markStyleLoaded();
    });
    // Viewport berubah -> laporkan ke App (fetch topik sesuai zoom).
    map.on("moveend", scheduleViewportReport);
    map.on("zoomend", scheduleViewportReport);
    // Geser manual -> follow lokasi mati (D5: follow mati default,
    // dan pan manual selalu mematikan follow).
    map.on("dragstart", () => setFollow(false));
    // setStyle menghapus source/layer kustom -> tambah ulang.
    map.on("style.load", () => {
      // "style.load" juga menandai setStyle hasil fallback/ganti tema
      // selesai dimuat ("load" tidak selalu terulang setelah setStyle).
      markStyleLoaded();
      addStopLayers();
      if (map.getSource("stops")) {
        (map.getSource("stops") as unknown as { setData: (d: unknown) => void }).setData(stopsToGeoJSON(stops));
      }
      applyRouteLines(map, scopeRef.current, routeLinesRef.current, routeLineColorRef.current, routeLineColorsRef.current);
    });
    map.on("click", "stops", (e) => {
      const f = e.features && e.features[0];
      const code = f?.properties?.code as string | undefined;
      if (code) {
        setSelStopCode(code);
        setSelBusId(null);
      }
    });
    // M14 — ketuk cluster = zoom in ke gugusan (perilaku standar
    // MapLibre). Didaftarkan juga pada layer angka cluster, supaya ketuk
    // tepat pada angka tetap zoom (angka dirender layer terpisah).
    const zoomToCluster = (e: { features?: { properties?: Record<string, unknown>; geometry?: { coordinates?: [number, number] } }[] }) => {
      const f = e.features && e.features[0];
      const clusterId = f?.properties?.cluster_id as number | undefined;
      const coords = f?.geometry?.coordinates;
      if (clusterId === undefined || !coords) return;
      const src = map.getSource("stops") as unknown as
        | { getClusterExpansionZoom: (id: number) => Promise<number> }
        | undefined;
      // MapLibre 6.x: getClusterExpansionZoom mengembalikan Promise (bukan
      // callback ala Mapbox lama) — callback yang diteruskan akan diabaikan
      // diam-diam dan zoom tidak pernah jalan.
      src
        ?.getClusterExpansionZoom(clusterId)
        .then((zoom) => {
          if (typeof zoom !== "number") return;
          map.easeTo({ center: coords, zoom });
        })
        .catch(() => {
          /* abaikan — cluster tetap terlihat, zoom tidak berubah */
        });
    };
    map.on("click", "stops-cluster", zoomToCluster);
    map.on("click", "stops-cluster-count", zoomToCluster);
    map.on("mouseenter", "stops-cluster", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "stops-cluster", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("mouseenter", "stops", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "stops", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("error", (e) => {
      const msg = (e as { error?: { message?: string } }).error?.message || "";
      if (!msg) return;
      // Hanya gagal ambil style yang memajukan rantai fallback;
      // error tile/sprite/glyph diabaikan (MapLibre me-retry sendiri
      // dan peta tetap jalan — dulu setiap error memunculkan banner).
      const cur = styleCandidates(themeRef.current)[styleIdxRef.current];
      if (cur?.kind === "url" && isStyleFetchError(msg, cur.url)) {
        advanceStyle(map, msg);
      }
    });
    return () => {
      clearLoadTimer();
      if (viewportTimerRef.current) window.clearTimeout(viewportTimerRef.current);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current.clear();
      myLocMarkerRef.current?.remove();
      myLocMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ganti tema -> ganti style peta (marker bus DOM tetap ada).
  // Rantai fallback ikut di-reset ke style utama tema baru.
  useEffect(() => {
    if (themeRef.current === theme) return;
    themeRef.current = theme;
    const map = mapRef.current;
    if (!map) return;
    styleIdxRef.current = 0;
    setStyleIdx(0);
    styleLoadedRef.current = false;
    map.setStyle(candidateStyleValue(styleCandidates(theme)[0]));
    scheduleLoadTimer();
  }, [theme]);

  // Follow lokasi: peta mengikuti posisi saya selama follow aktif.
  // setCenter memicu moveend -> viewport dilaporkan -> fetch topik
  // memakai pusat peta (= lokasi saya saat follow). Geser manual
  // mematikan follow (dragstart di atas).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !follow || !myLocation) return;
    map.setCenter([myLocation.lon, myLocation.lat]);
  }, [follow, myLocation, mapReady]);

  // Marker lokasi saya: titik biru + lingkaran akurasi (meter).
  // Lingkaran digambar ulang saat setStyle (source kustom ikut hilang).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!myLocation) {
      myLocMarkerRef.current?.remove();
      myLocMarkerRef.current = null;
      try {
        if (map.getLayer("my-location-accuracy")) map.removeLayer("my-location-accuracy");
        if (map.getSource("my-location-accuracy")) map.removeSource("my-location-accuracy");
      } catch {
        /* abaikan */
      }
      return;
    }
    if (!myLocMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "live-map-my-location";
      el.setAttribute("aria-label", "Lokasi saya");
      myLocMarkerRef.current = new Marker({ element: el, anchor: "center" });
      myLocMarkerRef.current.setLngLat([myLocation.lon, myLocation.lat]).addTo(map);
    } else {
      myLocMarkerRef.current.setLngLat([myLocation.lon, myLocation.lat]);
    }
    const acc = myLocation.accuracyM;
    if (acc !== undefined && acc > 0 && acc < 100_000) {
      const data = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "Polygon", coordinates: [circlePolygon(myLocation.lon, myLocation.lat, acc)] },
            properties: {},
          },
        ],
      };
      try {
        if (!map.getSource("my-location-accuracy")) {
          map.addSource("my-location-accuracy", { type: "geojson", data });
          map.addLayer({
            id: "my-location-accuracy",
            type: "fill",
            source: "my-location-accuracy",
            paint: { "fill-color": theme === "dark" ? "#6ea8fe" : "#155e9c", "fill-opacity": 0.15 },
          });
        } else {
          (map.getSource("my-location-accuracy") as unknown as { setData: (d: unknown) => void }).setData(data);
        }
      } catch {
        /* abaikan */
      }
    }
  }, [myLocation, mapReady, theme]);

  // Update data halte di layer saat stopList berubah.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("stops") as { setData: (d: unknown) => void } | undefined;
    if (src) src.setData(stopsToGeoJSON(stops));
  }, [stops, mapReady]);

  // Garis rute: tambah ulang saat garis/warna/scope berubah
  // (ganti koridor/rute/patokan, ganti tema via style.load di atas).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    applyRouteLines(map, scope, routeLines, routeLineColor, routeLineColors);
  }, [routeLines, routeLineColor, routeLineColors, scope, mapReady]);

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
      // C1 — fg marker lewat helper kontras (cermin BusDetailMap, Job 1.2):
      // teks dari pesan live hanya dipakai bila lolos ≥4,5:1, bila tidak
      // dihitung ulang dari bg; fallback bg #1d5cb8 (putih 6,41:1)
      // menggantikan #2f7de1 (putih 4,08:1).
      const bg = b.routeColor ? "#" + String(b.routeColor).replace("#", "") : "#1d5cb8";
      const textRaw = b.routeTextColor ? hexToCss(b.routeTextColor) : "";
      const fg = textRaw && contrastRatio(textRaw, bg) >= 4.5 ? textRaw : fgForBg(bg);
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

  // v1.8.0 — mode patokan: bingkai patokan + bus live (bukan sekadar
  // center patokan). Dipakai fit awal dan tombol "Pusatkan ke".
  // v1.9.0 — mode koridor: bingkai HALTE koridor + bus (bukan patokan).
  const fitScope = (animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = [];
    if (scope === "corridor" || scope === "route") {
      for (const s of stops) if (s.lat !== undefined && s.lon !== undefined) pts.push([s.lon, s.lat]);
    } else if (refStop.lat !== undefined && refStop.lon !== undefined) {
      pts.push([refStop.lon, refStop.lat]);
    }
    for (const b of buses) if (b.lat !== undefined && b.lon !== undefined) pts.push([b.lon, b.lat]);
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.flyTo({ center: pts[0], zoom: 15, duration: animate ? 500 : 0 });
      return;
    }
    const lons = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: 40, maxZoom: 16, duration: animate ? 500 : 0 },
    );
  };

  // v1.8.0 — fit sekali saat peta patokan dibuka / patokan berubah,
  // plus sekali lagi saat bus live pertama muncul (bus mengalir
  // masuk beberapa detik setelah ganti patokan). Sesudah itu tidak
  // pernah fit ulang — geser/zoom pengguna tidak diganggu (pola
  // "fit sekali" BusDetailMap).
  // v1.9.0 — sama untuk mode koridor; kunci = refStop.code (kode
  // patokan, atau id koridor untuk patokan semu "Koridor N").
  const fittedRefRef = useRef<string | null>(null);
  const fittedWithBusesRef = useRef(false);
  useEffect(() => {
    if (scope === "all" || !mapReady) return;
    const hasBuses = buses.some((b) => b.lat !== undefined && b.lon !== undefined);
    if (fittedRefRef.current === refStop.code) {
      if (!hasBuses || fittedWithBusesRef.current) return;
      fittedWithBusesRef.current = true;
    } else {
      fittedRefRef.current = refStop.code;
      fittedWithBusesRef.current = hasBuses;
    }
    fitScope(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, mapReady, refStop, buses]);

  const centerOnRef = () => {
    const map = mapRef.current;
    if (!map || refStop.lat === undefined || refStop.lon === undefined) return;
    if (scope !== "all") {
      fitScope(true);
      return;
    }
    map.flyTo({ center: [refStop.lon, refStop.lat], zoom: Math.max(map.getZoom(), 13) });
  };

  // Satu tombol lokasi (D7): ketuk pertama = nyalakan watch + ikuti
  // (pusatkan ke lokasi saya); ketuk berikut = berhenti mengikuti;
  // ketuk lagi = ikuti lagi. Geser manual juga mematikan follow.
  const toggleMyLocation = () => {
    if (myLoc.status === "watching") {
      if (follow) {
        setFollow(false);
      } else {
        setFollow(true);
        const map = mapRef.current;
        if (map && myLocation) map.flyTo({ center: [myLocation.lon, myLocation.lat], zoom: Math.max(map.getZoom(), 14) });
      }
    } else {
      myLoc.start();
      setFollow(true);
    }
  };
  const myLocLabel =
    myLoc.status === "watching" && follow
      ? "Berhenti mengikuti"
      : myLoc.status === "watching"
        ? "Ikuti lokasi saya"
        : "Lokasi saya";
  const myLocDisabled = myLoc.status === "denied" || myLoc.status === "unavailable";

  const nearest = selStop ? nearestBusesForStop(selStop, buses, now, 3) : [];

  return (
    <div className={scope !== "all" ? "live-map-wrap embedded-map" : "live-map-wrap"}>
      <div ref={containerRef} className="live-map" role="application" aria-label="Peta live bus dan halte" />
      {mapError && (
        <p className="small live-map-error" role="alert">
          Peta tidak termuat ({mapError}). Daftar bus di bawah tetap bisa dipakai — periksa koneksi internet, lalu{" "}
          <button type="button" className="btn" onClick={retryStyle}>
            Coba lagi
          </button>
          .
        </p>
      )}
      <div className="btn-row live-map-actions">
        <button type="button" className="btn" onClick={centerOnRef}>
          Pusatkan ke {refStop.name}
        </button>
        {scope === "all" && (
          <button
            type="button"
            className={follow ? "btn btn-primary" : "btn"}
            onClick={toggleMyLocation}
            disabled={myLocDisabled}
            aria-pressed={follow}
          >
            <span aria-hidden="true">📍</span> {myLocLabel}
          </button>
        )}
        <span className="small live-map-count">
          {buses.filter((b) => b.lat !== undefined && b.lon !== undefined).length} bus ·{" "}
          {stops.length - noCoordStops} halte di peta
          {totalShown > buses.length ? ` · menampilkan ${buses.length} terdekat dari ${totalShown} bus di area ini (cap ${mapCap})` : ""}
          {noCoordStops > 0 ? ` · ${noCoordStops} halte tanpa koordinat tidak tampil` : ""}
        </span>
      </div>
      {myLoc.error && (
        <p className="small live-map-error" role="alert">
          Lokasi saya: {myLoc.error}
        </p>
      )}
      <div className="small live-map-legend" aria-label="Legenda peta">
        <span><span className="live-map-legend-bus">▲</span> Bus live (panah = arah jalan)</span>
        <span><span className="live-map-legend-stop">○</span> Halte</span>
        <span><span className="live-map-legend-ref">◎</span> {scope === "corridor" || scope === "route" ? refStop.name : `Patokan: ${refStop.name}`}</span>
        {scope === "all" && <span><span className="live-map-legend-me">●</span> Lokasi saya</span>}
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
            {/* v1.9.0 — mode koridor/rute: tanpa baris ETA (ETA ke
                titik tengah koridor/rute tidak bermakna; ETA ke halte
                ada di kartu halte / daftar kedatangan). */}
            {scope !== "corridor" && scope !== "route" && (
              <div><dt>ETA ke {refStop.name}</dt><dd className={`eta-${etaText(selBus, refStop, now).cls}`}>{etaText(selBus, refStop, now).text}</dd></div>
            )}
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
          {scope === "all" && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={savedRefStop.code === selStop.code}
              onClick={() => onMakeRef(selStop)}
            >
              {savedRefStop.code === selStop.code ? "Ini patokan saat ini" : "Jadikan patokan"}
            </button>
          )}
        </div>
      )}
      <span className="small live-map-attr">
        {styleAttribution(styleProvider)}
      </span>
    </div>
  );
}
