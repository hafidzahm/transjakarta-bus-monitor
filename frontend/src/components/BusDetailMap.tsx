// Peta realtime di Detail Bus (v1.6.0) — meniru peta Detail Bus
// aplikasi TJ resmi (analisa `Analisa-APK-TJ-Peta-Detail-Bus.md`):
// garis rute + posisi bus live, khusus bus ini.
// - Garis rute = polyline per arah dari GET /v2/route/:id (Google
//   Encoded Polyline presisi 5, terverifikasi sampel 7B 4 Des 2026).
//   Arah dipilih: classifyBusDirection (urutan halte live) -> arah
//   yang memuat halte berikut. Bila arah tidak dapat dipastikan,
//   garis TIDAK tampil (jangan menebak) + catatan jujur.
// - Fallback: garis lurus antar halte arah itu, dilabeli jelas
//   (bukan bentuk jalan sebenarnya).
// - Bus live bergerak mengikuti record yang sama dengan Detail Bus
//   (App meneruskan record live tiap tick). Tidak ada auto-follow:
//   peta di-fit sekali saat dibuka + tombol "Pusatkan ke bus".
// - v1.7.0 — halte bisa diklik (layer sentuh transparan radius 14):
//   kartu detail singkat (nama, kode, ETA bus ini, status, urutan,
//   tag Patokan) + tombol "Lihat di daftar kedatangan" bila halte
//   masih ada di daftar mendatang.
// - MapLibre dimuat dinamis (seperti mqtt.js di App) + cek WebGL
//   dulu supaya lingkungan tanpa WebGL (mis. jsdom) tidak crash.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { detailStateOf, goBackEntries, pushHistoryState, replaceHistoryState } from "../lib/detailHistory";
import type { BusRecord } from "../lib/bus";
import { contrastRatio, fgForBg, hexToCss } from "../lib/bus";
import { stopCardInfo, type StopCardInfo, type UpcomingStop } from "../lib/busDetail";
import { candidateStyleValue, isStyleFetchError, styleCandidates, type AppTheme } from "../lib/mapStyle";
import { decodePolyline, straightLineCoords, type LngLat } from "../lib/polyline";
import {
  classifyBusDirection,
  directionLabel,
  parseRouteDetail,
  type BusDirectionClass,
  type RouteDetail,
  type RouteDirection,
} from "../lib/routeDirections";
import { setWorkerUrl } from "maplibre-gl";
import workerCode from "maplibre-gl/dist/maplibre-gl-worker.mjs?raw";
// v1.7.0 — CSS MapLibre HARUS diimpor di sini juga, bukan hanya di
// LiveMap: tanpa `.maplibregl-marker { position: absolute }`, marker
// bus jadi elemen statis selebar kontainer di bawah kanvas (terbukti
// di harness Playwright: marker 898px lebar, tidak terlihat di peta).
// Di build produksi CSS-nya memang ikut via LiveMap, tapi bergantung
// pada efek samping itu rapuh — impor ganda di-dedup bundler.
import "maplibre-gl/dist/maplibre-gl.css";
import { BusDetailStopCard } from "./BusDetailStopCard";

let workerBlobUrl: string | null = null;
try {
  workerBlobUrl = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
  setWorkerUrl(workerBlobUrl);
} catch {
  /* bila Blob worker gagal, MapLibre memakai worker default */
}

export interface ChosenDirection {
  direction: RouteDirection | null;
  confidence: BusDirectionClass["confidence"];
  label: string;
}

// Pilih arah rute untuk satu bus live: klasifikasi dari urutan halte
// dulu; bila tidak dapat dipastikan, coba arah yang memuat halte
// berikut; bila tetap tidak ada, kembalikan null (garis tidak tampil).
export function chooseDirectionForBus(bus: BusRecord, detail: RouteDetail): ChosenDirection {
  const c = classifyBusDirection(bus, detail);
  if (c.direction) return c;
  const next = bus.nextStop?.code ? bus.nextStop.code.toUpperCase() : "";
  if (next) {
    const d = detail.directions.find((dir) => dir.stops.some((s) => s.code === next));
    if (d) return { direction: d, confidence: "next-only", label: directionLabel(d) };
  }
  return { direction: null, confidence: "none", label: "Arah tidak dapat dipastikan" };
}

export interface LineForDirection {
  coords: LngLat[];
  source: "polyline" | "straight" | "none";
}

export function lineForDirection(direction: RouteDirection | null): LineForDirection {
  if (!direction) return { coords: [], source: "none" };
  const decoded = decodePolyline(direction.polyline);
  if (decoded.length >= 2) return { coords: decoded, source: "polyline" };
  const straight = straightLineCoords(direction.stops);
  if (straight.length >= 2) return { coords: straight, source: "straight" };
  return { coords: [], source: "none" };
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl") || canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

type MapEvent = {
  features?: Array<{ properties?: Record<string, unknown> }>;
  point?: [number, number];
  error?: { message?: string };
};

type MapLibreMap = {
  addControl: (c: unknown, pos?: string) => void;
  on: (ev: string, a: string | ((e: MapEvent) => void), b?: (e: MapEvent) => void) => void;
  addSource: (id: string, src: unknown) => void;
  addLayer: (layer: unknown) => void;
  getSource: (id: string) => { setData: (d: unknown) => void } | undefined;
  getLayer: (id: string) => unknown;
  removeLayer: (id: string) => void;
  removeSource: (id: string) => void;
  setStyle: (s: string | object) => void;
  queryRenderedFeatures: (point: [number, number], opts?: { layers?: string[] }) => unknown[];
  flyTo: (o: unknown) => void;
  easeTo: (o: unknown) => void;
  fitBounds: (b: unknown, o?: unknown) => void;
  remove: () => void;
  getCanvas: () => { style: Record<string, string> };
};

export interface BusDetailMapProps {
  bus: BusRecord;
  theme: AppTheme;
  // Daftar halte sisa perjalanan bus ini (sumber ETA kartu — sama
  // persis dengan daftar "Kedatangan Bus" di bawah peta).
  upcoming: UpcomingStop[];
  refCode: string;
  now: number;
  // Bila ada: tombol "Lihat di daftar kedatangan" di kartu.
  onShowInList?: (code: string) => void;
  // v1.9.5 (#21) — bila ada: kartu halte memberi tahu pemilik apakah
  // entry history-nya ada (untuk hitung jumlah entri yang di-pop
  // saat Detail ditutup lewat UI).
  onStopCardHistoryChange?: (hasEntry: boolean) => void;
}

export function BusDetailMap({ bus, theme, upcoming, refCode, now, onShowInList, onStopCardHistoryChange }: BusDetailMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<{ setLngLat: (c: [number, number]) => void; remove: () => void } | null>(null);
  const fitDoneRef = useRef(false);
  const [routeState, setRouteState] = useState<"loading" | "ready" | "no-route">("loading");
  const [detail, setDetail] = useState<RouteDetail | null>(null);
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  // Rantai fallback style (v1.9.0 revisi 5 Des 2026 — sama seperti
  // LiveMap: OpenFreeMap -> CARTO -> gaya lokal; lihat lib/mapStyle.ts).
  const [styleIdx, setStyleIdx] = useState(0);
  const styleIdxRef = useRef(0);
  const styleLoadTimerRef = useRef<number | null>(null);
  const styleLoadedRef = useRef(false);
  const themeRef = useRef(theme);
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
  const markStyleLoaded = () => {
    if (styleLoadedRef.current) return;
    styleLoadedRef.current = true;
    clearLoadTimer();
    setMapError("");
    setMapReady(true);
  };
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
  // v1.7.0 — halte yang diklik di peta (identitas = kode + indeks di
  // arah, karena kode bisa muncul 2x di rute loop).
  const [selStop, setSelStop] = useState<{ code: string; index: number } | null>(null);

  // v1.9.5 (#21) — entry history untuk kartu halte (Opsi A, Q1):
  // buka kartu -> pushState { tjDetail, tjStopCard }; back pertama
  // menutup kartu, back kedua menutup Detail (entry Detail di bawahnya).
  // tjDetail = bodyNo bus yang sama seperti entry Detail di App.
  const stopCardEntryRef = useRef(false);
  const selStopRef = useRef<{ code: string; index: number } | null>(null);
  const closeStopCard = useCallback(
    (fromPopstate: boolean) => {
      const hadEntry = stopCardEntryRef.current;
      stopCardEntryRef.current = false;
      selStopRef.current = null;
      setSelStop(null);
      onStopCardHistoryChange?.(false);
      // Jalur UI/Esc/otomatis: pop entri kartu supaya tidak basi.
      // Jalur popstate: entry sudah di-pop, jangan panggil back lagi.
      if (!fromPopstate && hadEntry) goBackEntries(1);
    },
    [onStopCardHistoryChange],
  );
  const openStopCard = useCallback(
    (sel: { code: string; index: number }) => {
      const bodyNo = bus.bodyNo || bus.id;
      selStopRef.current = sel;
      setSelStop(sel);
      // Satu entry per kartu (replace bila pindah kartu selagi terbuka).
      if (stopCardEntryRef.current) replaceHistoryState({ tjDetail: bodyNo, tjStopCard: sel });
      else stopCardEntryRef.current = pushHistoryState({ tjDetail: bodyNo, tjStopCard: sel });
      onStopCardHistoryChange?.(stopCardEntryRef.current);
    },
    [bus.bodyNo, bus.id, onStopCardHistoryChange],
  );
  // v1.9.5 (#21) — back HP saat kartu halte terbuka: popstate menutup
  // kartu (bukan Detail). State baru masih entry kartu yang sama
  // (forward) -> abaikan; kartu sudah tertutup -> abaikan.
  useEffect(() => {
    const h = (e: PopStateEvent) => {
      const cur = selStopRef.current;
      if (!cur) return;
      const st = detailStateOf(e.state);
      if (
        st?.tjStopCard &&
        st.tjStopCard.code.toUpperCase() === cur.code.toUpperCase() &&
        st.tjStopCard.index === cur.index
      )
        return;
      closeStopCard(true);
    };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, [closeStopCard]);

  // Ambil detail rute bus ini sekali saat dibuka (sumber garis rute).
  useEffect(() => {
    let alive = true;
    setRouteState("loading");
    setDetail(null);
    fitDoneRef.current = false;
    api
      .route(bus.route)
      .then((raw) => {
        if (!alive) return;
        const d = parseRouteDetail(raw);
        setDetail(d);
        setRouteState(d ? "ready" : "no-route");
      })
      .catch(() => {
        if (!alive) return;
        setRouteState("no-route");
      });
    return () => {
      alive = false;
    };
  }, [bus.route]);

  const chosen = useMemo(
    () => (detail ? chooseDirectionForBus(bus, detail) : null),
    // Klasifikasi hanya bergantung pada halte/trip bus + detail rute —
    // memo supaya effect garis tidak jalan ulang tiap tick `now`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [detail, bus.nextStop, bus.prevStop, bus.tripHead, bus.tripId],
  );
  const line = useMemo(() => lineForDirection(chosen?.direction ?? null), [chosen]);
  const routeColor = bus.routeColor ? "#" + String(bus.routeColor).replace("#", "") : "#1d5cb8";
  // Warna teks marker: dari data bila kontrasnya lolos 4,5:1, bila tidak
  // dihitung ulang dari bg (C2 — dulu CSS memaksa putih apa pun warnanya).
  // Fallback bg #1d5cb8 (putih 6,41:1) menggantikan #2f7de1 (putih 4,08:1).
  const routeTextRaw = bus.routeTextColor ? hexToCss(bus.routeTextColor) : "";
  const routeFg =
    routeTextRaw && contrastRatio(routeTextRaw, routeColor) >= 4.5 ? routeTextRaw : fgForBg(routeColor);

  // v1.7.0 — info kartu halte terpilih; null bila halte tidak lagi
  // cocok dengan arah saat ini (kartu tidak dirender).
  let cardInfo: StopCardInfo | null = null;
  if (selStop && chosen?.direction) {
    const s = chosen.direction.stops[selStop.index];
    if (s && s.code.toUpperCase() === selStop.code.toUpperCase()) {
      cardInfo = stopCardInfo(
        { code: selStop.code, name: s.name || selStop.code, index: selStop.index },
        chosen.direction,
        upcoming,
        bus.nextStop?.code,
        refCode,
      );
    }
  }

  // v1.7.0 — Esc menutup kartu (sama seperti kartu halte peta utama).
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeStopCard(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [closeStopCard]);

  // v1.7.0 — ganti bus/arah: bila halte terpilih tidak ada lagi di
  // arah saat ini (kode di indeks itu berubah), tutup kartu.
  useEffect(() => {
    if (!selStop) return;
    const cur = chosen?.direction?.stops[selStop.index];
    if (!cur || cur.code.toUpperCase() !== selStop.code.toUpperCase()) closeStopCard(false);
  }, [selStop, chosen, closeStopCard]);

  // Init peta sekali (setelah detail rute selesai dimuat, apapun hasilnya).
  useEffect(() => {
    if (routeState === "loading" || mapRef.current || !containerRef.current) return;
    if (!webglAvailable()) {
      setMapError("Perangkat/browser ini tidak mendukung WebGL, peta tidak bisa dibuka.");
      return;
    }
    let cancelled = false;
    let map: MapLibreMap | null = null;
    (async () => {
      try {
        const ml = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;
        const m = new ml.Map({
          container: containerRef.current,
          style: candidateStyleValue(styleCandidates(theme)[0]),
          center: bus.lon !== undefined && bus.lat !== undefined ? [bus.lon, bus.lat] : [106.825685, -6.242748],
          zoom: 13,
          }) as unknown as MapLibreMap;
        map = m;
        mapRef.current = m;
        scheduleLoadTimer();
        m.addControl(new ml.NavigationControl({ visualizePitch: false }), "top-right");
        // v1.7.0 — klik halte: buka kartu detail singkat. Layer sentuh
        // transparan "detail-stops-hit" dibuat di effect garis; handler
        // boleh didaftarkan sebelum layer ada (dicocokkan per id).
        m.on("click", "detail-stops-hit", (e) => {
          // v1.9.2 (M14) — bila titik ketuk juga mengenai lingkaran
          // cluster, biarkan handler cluster yang jalan (zoom in);
          // kartu halte tidak ikut terbuka (aksi ganda).
          if (e.point) {
            try {
              const atCluster = m.queryRenderedFeatures(e.point, { layers: ["detail-stops-cluster"] });
              if (atCluster.length > 0) return;
            } catch {
              /* abaikan — lanjut buka kartu */
            }
          }
          const props = e.features?.[0]?.properties;
          const code = props?.code !== undefined && props.code !== null ? String(props.code) : "";
          const index = props?.index !== undefined ? Number(props.index) : NaN;
          if (code && !isNaN(index)) openStopCard({ code, index });
        });
        m.on("mouseenter", "detail-stops-hit", () => {
          m.getCanvas().style.cursor = "pointer";
        });
        m.on("mouseleave", "detail-stops-hit", () => {
          m.getCanvas().style.cursor = "";
        });
        // v1.9.2 (M14) — ketuk cluster = zoom in ke gugusan (Q5 disetujui:
        // ketuk cluster zoom in, ketuk dot tetap buka kartu halte).
        // MapLibre 6.x: getClusterExpansionZoom mengembalikan Promise
        // (bukan callback ala Mapbox lama). Didaftarkan juga pada layer
        // angka cluster, supaya ketuk tepat pada angka tetap zoom.
        const zoomToCluster = (e: { features?: { properties?: Record<string, unknown>; geometry?: { coordinates?: [number, number] } }[] }) => {
          const f = e.features && e.features[0];
          const clusterId = f?.properties?.cluster_id as number | undefined;
          const coords = f?.geometry?.coordinates;
          if (clusterId === undefined || !coords) return;
          const src = m.getSource("detail-stops-src") as unknown as
            | { getClusterExpansionZoom: (id: number) => Promise<number> }
            | undefined;
          src
            ?.getClusterExpansionZoom(clusterId)
            .then((zoom) => {
              if (typeof zoom !== "number") return;
              m.easeTo({ center: coords, zoom });
            })
            .catch(() => {
              /* abaikan — cluster tetap terlihat, zoom tidak berubah */
            });
        };
        m.on("click", "detail-stops-cluster", zoomToCluster);
        m.on("click", "detail-stops-cluster-count", zoomToCluster);
        m.on("mouseenter", "detail-stops-cluster", () => {
          m.getCanvas().style.cursor = "pointer";
        });
        m.on("mouseleave", "detail-stops-cluster", () => {
          m.getCanvas().style.cursor = "";
        });
        m.on("load", () => {
          if (!cancelled) markStyleLoaded();
        });
        // "style.load" menandai juga setStyle hasil fallback/ganti tema
        // selesai dimuat ("load" tidak selalu terulang setelah setStyle).
        m.on("style.load", () => {
          if (!cancelled) markStyleLoaded();
        });
        m.on("error", (e: { error?: { message?: string } }) => {
          const msg = e?.error?.message || "";
          if (!msg) return;
          // Hanya gagal ambil style yang memajukan rantai fallback;
          // error tile/sprite/glyph diabaikan (peta tetap jalan).
          const cur = styleCandidates(themeRef.current)[styleIdxRef.current];
          if (cur?.kind === "url" && isStyleFetchError(msg, cur.url)) {
            advanceStyle(m, msg);
          }
        });
      } catch (e) {
        if (!cancelled) setMapError("Peta gagal dibuka: " + (e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
      clearLoadTimer();
      try {
        markerRef.current?.remove();
        markerRef.current = null;
        map?.remove();
      } catch {
        /* abaikan */
      }
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeState]);

  // Ganti tema -> ganti style peta (layer ditambah ulang di effect garis).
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

  // Garis rute + halte arah: (tambah ulang setelah setStyle, karena
  // MapLibre menghapus source/layer kustom saat ganti style).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const apply = async () => {
      try {
        const ml = await import("maplibre-gl");
        if (!mapRef.current) return;
        // Hapus layer lama bila ada (ganti arah / ganti tema).
        for (const id of ["detail-route-line", "detail-stops", "detail-stops-hit", "detail-stops-cluster", "detail-stops-cluster-count"]) {
          try {
            if (map.getLayer(id)) map.removeLayer(id);
          } catch {
            /* abaikan */
          }
        }
        for (const id of ["detail-route", "detail-stops-src"]) {
          try {
            if (map.getSource(id)) map.removeSource(id);
          } catch {
            /* abaikan */
          }
        }
        if (line.coords.length < 2) return;
        map.addSource("detail-route", {
          type: "geojson",
          data: { type: "Feature", geometry: { type: "LineString", coordinates: line.coords }, properties: {} },
        });
        map.addLayer({
          id: "detail-route-line",
          type: "line",
          source: "detail-route",
          paint: { "line-color": routeColor, "line-width": 4, "line-opacity": 0.9 },
        });
        const stops = (chosen?.direction?.stops || []).filter((s) => s.lat !== undefined && s.lon !== undefined);
        if (stops.length) {
          map.addSource("detail-stops-src", {
            type: "geojson",
            // v1.9.2 (M14) — clustering: dot bertumpuk digabung jadi cluster
            // di zoom fit; radius 30 (lebih kecil dari LiveMap 40 karena
            // peta detail lebih kecil), pecah di zoom >14. Semua halte
            // tetap ada di source — BUKAN penyaringan (bukan opsi A).
            cluster: true,
            clusterRadius: 30,
            clusterMaxZoom: 14,
            data: {
              type: "FeatureCollection",
              // v1.7.0 — feature membawa kode + indeks (identitas klik;
              // indeks = urutan di arah, penting untuk rute loop).
              features: stops.map((s, i) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: [s.lon, s.lat] },
                properties: { name: s.name, code: s.code, index: s.index ?? i },
              })),
            },
          });
          map.addLayer({
            id: "detail-stops",
            type: "circle",
            source: "detail-stops-src",
            // Hanya titik yang TIDAK tergabung di cluster.
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-radius": 5,
              "circle-color": "#ffffff",
              "circle-stroke-color": routeColor,
              "circle-stroke-width": 2,
            },
          });
          // v1.7.0 — layer sentuh transparan (radius 14) supaya titik
          // halte gampang diketuk di HP; klik ditangani di init effect.
          // v1.9.2 — filter yang sama: ketuk cluster tidak boleh membuka
          // kartu halte (cluster punya handler zoom-nya sendiri).
          map.addLayer({
            id: "detail-stops-hit",
            type: "circle",
            source: "detail-stops-src",
            filter: ["!", ["has", "point_count"]],
            paint: { "circle-radius": 14, "circle-color": "#ffffff", "circle-opacity": 0 },
          });
          // v1.9.2 (M14) — cluster: isi warna rute (identitas rute terjaga),
          // angka pakai fgForBg(routeColor) supaya kontras ≥4,5:1 (Wave 1).
          map.addLayer({
            id: "detail-stops-cluster",
            type: "circle",
            source: "detail-stops-src",
            filter: ["has", "point_count"],
            paint: {
              "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 30, 24],
              "circle-color": routeColor,
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 2,
            },
          });
          map.addLayer({
            id: "detail-stops-cluster-count",
            type: "symbol",
            source: "detail-stops-src",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-size": 12,
            },
            paint: { "text-color": fgForBg(routeColor) },
          });
        }
        // Fit sekali saat garis pertama kali tampil.
        if (!fitDoneRef.current) {
          fitDoneRef.current = true;
          let minLon = Infinity;
          let maxLon = -Infinity;
          let minLat = Infinity;
          let maxLat = -Infinity;
          for (const [lo, la] of line.coords) {
            if (lo < minLon) minLon = lo;
            if (lo > maxLon) maxLon = lo;
            if (la < minLat) minLat = la;
            if (la > maxLat) maxLat = la;
          }
          map.fitBounds(
            [
              [minLon, minLat],
              [maxLon, maxLat],
            ],
            { padding: 30, maxZoom: 15, duration: 0 },
          );
        }
      } catch {
        /* peta sudah ditutup / gagal — pesan error utama sudah ada */
      }
    };
    void apply();
  }, [mapReady, line, chosen, routeColor, theme, styleIdx]);

  // v1.7.0 — cincin penanda halte terpilih (tambah ulang setelah
  // setStyle, sama seperti garis; dihapus bila kartu ditutup).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (map.getLayer("detail-stop-sel")) map.removeLayer("detail-stop-sel");
    } catch {
      /* abaikan */
    }
    try {
      if (map.getSource("detail-stop-sel")) map.removeSource("detail-stop-sel");
    } catch {
      /* abaikan */
    }
    const sel =
      selStop && chosen?.direction
        ? chosen.direction.stops[selStop.index]?.code.toUpperCase() === selStop.code.toUpperCase()
          ? chosen.direction.stops[selStop.index]
          : null
        : null;
    if (!sel || sel.lat === undefined || sel.lon === undefined) return;
    try {
      map.addSource("detail-stop-sel", {
        type: "geojson",
        data: { type: "Feature", geometry: { type: "Point", coordinates: [sel.lon, sel.lat] }, properties: {} },
      });
      map.addLayer({
        id: "detail-stop-sel",
        type: "circle",
        source: "detail-stop-sel",
        paint: {
          "circle-radius": 11,
          "circle-color": "#ffffff",
          "circle-opacity": 0,
          "circle-stroke-color": routeColor,
          "circle-stroke-width": 3,
        },
      });
    } catch {
      /* abaikan */
    }
  }, [mapReady, selStop, chosen, routeColor, theme]);

  // Marker bus: buat sekali, pindah mengikuti record live tiap tick.
  useEffect(() => {
    const map = mapRef.current;
    // Tangkap lat/lon lokal supaya TS tahu tidak undefined di closure async.
    const lat = bus.lat;
    const lon = bus.lon;
    if (!map || !mapReady || lat === undefined || lon === undefined) return;
    (async () => {
      try {
        const ml = await import("maplibre-gl");
        if (!mapRef.current) return;
        if (!markerRef.current) {
          const el = document.createElement("div");
          el.className = "bus-detail-map-bus";
          const marker = new ml.Marker({ element: el, anchor: "center" });
          marker.setLngLat([lon, lat]).addTo(map as never);
          markerRef.current = marker as never;
        } else {
          markerRef.current.setLngLat([lon, lat]);
        }
        const el = markerRef.current as unknown as { getElement?: () => HTMLElement };
        const node = el.getElement?.();
        if (node) {
          node.style.background = routeColor;
          node.style.color = routeFg;
          node.innerHTML = `<span style="transform: rotate(${bus.bearing ?? 0}deg); display: inline-block;">▲</span><span>${bus.route || "?"}</span>`;
        }
      } catch {
        /* abaikan */
      }
    })();
  }, [mapReady, bus.lat, bus.lon, bus.bearing, bus.route, routeColor, routeFg]);

  const centerOnBus = () => {
    const map = mapRef.current;
    if (map && bus.lat !== undefined && bus.lon !== undefined) {
      map.flyTo({ center: [bus.lon, bus.lat], zoom: 15 });
    }
  };

  // v1.9.6 (#22) — caption garis rute HANYA untuk fallback yang jujur
  // (garis lurus / rute tidak tersedia / arah tidak dapat dipastikan).
  // Varian polyline ("Garis rute: ... · sumber /v2/route") dihapus:
  // garisnya sudah terlihat di peta, caption-nya coretan hijau.
  const sourceLabel =
    line.source === "polyline"
      ? null
      : line.source === "straight"
        ? "Garis lurus antar halte (polyline rute tidak tersedia) — bentuk jalan sebenarnya bisa berbeda."
        : routeState === "no-route"
          ? "Detail rute tidak tersedia — garis rute tidak tampil."
          : "Arah bus tidak dapat dipastikan dari data live — garis rute tidak tampil.";

  return (
    <div className="bus-detail-map-wrap">
      {routeState === "loading" ? (
        <p className="small">Memuat peta rute…</p>
      ) : (
        <>
          <div ref={containerRef} className="bus-detail-map" role="application" aria-label={`Peta rute bus ${bus.route} ${bus.bodyNo || ""}`} />
          {mapError && (
            <p className="small live-map-error" role="alert">
              Peta tidak termuat ({mapError}). Daftar kedatangan di bawah tetap bisa dipakai.{" "}
              <button type="button" className="btn" onClick={retryStyle}>
                Coba lagi
              </button>
            </p>
          )}
          <div className="btn-row live-map-actions">
            <button type="button" className="btn" onClick={centerOnBus} disabled={bus.lat === undefined || bus.lon === undefined}>
              Pusatkan ke bus
            </button>
            {sourceLabel && <span className="small live-map-count">{sourceLabel}</span>}
          </div>
          {cardInfo && (
            <BusDetailStopCard
              info={cardInfo}
              bus={bus}
              now={now}
              onClose={() => closeStopCard(false)}
              // v1.7.0 — tombol "Lihat di daftar" juga MENUTUP kartu
              // (D2: tutup kartu + scroll ke baris); sebelumnya hanya
              // scroll/flash yang jalan dan kartu tetap terbuka.
              onShowInList={
                onShowInList
                  ? (code) => {
                      closeStopCard(false);
                      onShowInList(code);
                    }
                  : undefined
              }
            />
          )}
        </>
      )}
    </div>
  );
}
