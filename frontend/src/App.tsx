import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MqttClient } from "mqtt";
import { SEED_STOPS, ROUTE_INFO } from "./data/seeds";
import type { SeedStop } from "./data/seeds";
import {
  BusStore,
  COLUMNS,
  DEFAULT_HIDDEN_COLS,
  DEFAULT_REF_STOP,
  buildRouteTopics,
  buildTopics,
  dirMatchesFilter,
  directionOptions,
  liveProvenRoutes,
  mergeStopsIntoList,
  normalizeV2Stop,
  reconnectDelayMs,
  refDisplay,
  routeBannerFromData,
  routeInfoFromData,
  terminiForRoute,
  type AreaLevel,
  type BusRecord,
  type NoiseLevel,
  type StopRef,
} from "./lib/bus";
import { DIRECT_MODE, api, stopsFromResponse } from "./lib/api";
import { getBrokerFallback } from "./lib/tjDirect";
import {
  classifyBusDirection,
  confidenceLabel,
  parseRouteDetail,
  type RouteDetail,
  type RouteDirection,
} from "./lib/routeDirections";
import { geoChips, geoDirectionForBus } from "./lib/geoDirection";
import { isViaFilter, passesViaStop, viaCodeOf, viaLabel, viaShortcutsFor } from "./lib/viaDirection";
import { sortRouteRows } from "./lib/routeMode";
import { routeDisplay, routesFromApi, routesFromSeed, type RouteSearchItem } from "./lib/routes";
import { useViewport } from "./lib/useViewport";
import {
  clampHalteSheetDragHeight,
  halteSheetStopHeightPx,
  nextHalteSheetPos,
  parseHalteSheetPos,
  snapHalteSheetHeight,
  type HalteSheetPos,
} from "./lib/halteSheet";
import {
  busesInBounds,
  nearestBusesToCenter,
  shouldRefetchViewport,
  zoomToRadius,
  type MapViewportReport,
  type ViewportState,
} from "./lib/mapViewport";
import type { MyLocation } from "./lib/useMyLocation";
import { BusList } from "./components/BusCard";
import { BusTable } from "./components/BusTable";
import { BusDetail } from "./components/BusDetail";
import { LiveMap } from "./components/LiveMap";
import { loadTheme, saveTheme, type AppTheme } from "./lib/mapStyle";
import { nearestStopToPoint } from "./lib/mapData";
import { RouteDirectionsPanel } from "./components/RouteDirections";
import { RefSearch } from "./components/RefSearch";
import { RouteSearch } from "./components/RouteSearch";
import { CorridorPicker } from "./components/CorridorPicker";
import { corridorCenter, corridorLong, corridorRouteLines, corridorStops, halteMapLines, halteMapStops } from "./lib/corridors";
import { resolveInitialView } from "./lib/viewMode";
import { detailStateOf, goBackEntries, planStateOf, pushHistoryState, pushPlanHistoryState, replaceHistoryState, replacePlanHistoryState } from "./lib/detailHistory";
import { TAB_BAR_HEIGHT_PX, TabBar, swipeNextIndex } from "./components/TabBar";
import {
  enabledPlanRouteCodes,
  isPlanFetchEnabled,
  loadActivePlanId,
  loadPlans,
  planRouteCodes,
  saveActivePlanId,
  savePlans,
  type TravelPlan,
} from "./lib/plans";
import { PlanSlide } from "./components/PlanSlide";


function loadNum(key: string, fallback: number, min: number, max: number): number {
  try {
    const v = parseInt(localStorage.getItem(key) || "", 10);
    return v >= min && v <= max ? v : fallback;
  } catch {
    return fallback;
  }
}

function loadHiddenCols(): Set<number> {
  try {
    const raw = localStorage.getItem("tjHiddenCols");
    if (raw === null) return new Set(DEFAULT_HIDDEN_COLS);
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return new Set(arr.filter((i: number) => i >= 1 && i <= COLUMNS.length));
  } catch {
    /* abaikan */
  }
  return new Set(DEFAULT_HIDDEN_COLS);
}

interface RoutePanel {
  chip: string;
  banner: { text: string; bg: string; fg: string } | null;
  info: string | null;
}

// v1.9.2 (M15, #13) — tombol footer bersama (toggle tema + Mode
// developer), dipakai footer utama DAN footer view Detail Bus.
// onDevClick berbeda per view: di daftar = toggleDevMode; di detail =
// kembali ke daftar dengan panel terbuka (openDevFromDetail).
function FooterActions({
  theme,
  devMode,
  onToggleTheme,
  onDevClick,
}: {
  theme: AppTheme;
  devMode: boolean;
  onToggleTheme: () => void;
  onDevClick: () => void;
}) {
  return (
    <div className="btn-row">
      <button
        type="button"
        className="btn"
        onClick={onToggleTheme}
        aria-pressed={theme === "light"}
        aria-label={theme === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      >
        {theme === "dark" ? "☀ Mode terang" : "🌙 Mode gelap"}
      </button>
      <button type="button" className="btn" onClick={onDevClick} aria-pressed={devMode}>
        Mode developer
      </button>
    </div>
  );
}

export function App() {
  const [stopList, setStopList] = useState<SeedStop[]>(SEED_STOPS);
  const [refStop, setRefStop] = useState<StopRef>({ ...DEFAULT_REF_STOP });
  const [filterRoute, setFilterRoute] = useState("ALL");
  const [filterDir, setFilterDir] = useState("ALL");
  // v1.2.8 — filter geografis "Arah jalan", lapis kedua di atas filter
  // tujuan. Nilai = label mata angin (mis. "Selatan"), atau "ALL".
  const [filterGeo, setFilterGeo] = useState("ALL");
  const [noiseLevel, setNoiseLevel] = useState<NoiseLevel>(() => loadNum("tjNoiseLevel", 1, 1, 3) as NoiseLevel);
  const [areaLevel, setAreaLevel] = useState<AreaLevel>(() => loadNum("tjAreaLevel", 2, 1, 3) as AreaLevel);
  const [hiddenCols, setHiddenCols] = useState<Set<number>>(loadHiddenCols);
  const [devMode, setDevMode] = useState(false);
  // v1.5.0 — tema gelap/terang (default GELAP, keputusan terkunci v1.1.0).
  // Tersimpan di tjTheme; diterapkan ke documentElement sebelum render
  // pertama di main.tsx supaya tidak kedip saat buka.
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
  const changeTheme = (t: AppTheme) => {
    setTheme(t);
    saveTheme(t);
    try { document.documentElement.dataset.theme = t; } catch { /* abaikan */ }
  };
  // Tampilan default: daftar kartu (dark). Opsi tabel tetap tersedia.
  // v1.9.0 (issue #1) — "map" tersimpan tidak berlaku saat buka awal
  // (lihat resolveInitialView).
  const [view, setView] = useState<"list" | "table" | "map">(() => {
    try {
      return resolveInitialView(localStorage.getItem("tjView"));
    } catch {
      return "list";
    }
  });
  const changeView = (v: "list" | "table" | "map") => {
    setView(v);
    try {
      localStorage.setItem("tjView", v);
    } catch {
      /* abaikan */
    }
  };
  // v1.6.0 — mematikan Mode developer saat sedang di Peta -> kembali
  // ke Daftar (Peta adalah fitur Mode developer; kasus tepi dari
  // keputusan patokan mode peta, 4 Des 2026).
  const toggleDevMode = () => {
    if (devMode && view === "map") changeView("list");
    setDevMode(!devMode);
  };
  // v1.2.19 — lipatan filter (permintaan Abdul 20:29 WIB, screenshot
  // tombol "Cari halte di sekitar saya" s/d dropdown "Arah"): seluruh
  // blok filter di bawah input Halte bisa disembunyikan/ditampilkan
  // dengan satu tombol panah.
  // v1.2.20 — revisi Abdul 20:32 WIB ("cukup arrow aja dengan default
  // sembunyi"): tombolnya HANYA panah (▾ terlipat / ▴ terbuka, tanpa
  // kata "Filter" dan tanpa ringkasan filter aktif), dan DEFAULTNYA
  // TERSEMBUNYI. Pilihan tersimpan di tjFiltersOpen: hanya nilai "1"
  // yang membuka (pilihan eksplisit pengguna), sisanya — termasuk
  // instalasi baru — terlipat. Input Halte sendiri TIDAK ikut
  // terlipat (tetap terlihat di atas tombol lipatan).
  const [filtersOpen, setFiltersOpen] = useState(() => {
    try {
      return localStorage.getItem("tjFiltersOpen") === "1";
    } catch {
      return false;
    }
  });
  // v1.3.1 — kontainer info koneksi (perintah Abdul 20:57 WIB,
  // screenshot banner "Tidak ada koneksi" + lingkaran kuning di
  // samping "Mampang Prapatan"): kontainer di bawah judul daftar,
  // DEFAULT TERSEMBUNYI, dibuka/ditutup dengan mengklik lingkaran
  // sinyal di samping judul (hijau = tersambung live, kuning =
  // tidak tersambung). Pilihan buka/tutup tersimpan di
  // tjConnInfoOpen. Banner lama di atas daftar bus DIHAPUS — info
  // yang sama kini hanya ada di kontainer ini, supaya tidak lagi
  // memakan tempat di atas daftar saat putus.
  const [connInfoOpen, setConnInfoOpen] = useState(() => {
    try {
      return localStorage.getItem("tjConnInfoOpen") === "1";
    } catch {
      return false;
    }
  });
  const toggleConnInfo = () => {
    setConnInfoOpen((v) => {
      try {
        localStorage.setItem("tjConnInfoOpen", v ? "0" : "1");
      } catch {
        /* abaikan */
      }
      return !v;
    });
  };
  const toggleFilters = () => {
    setFiltersOpen((v) => {
      try {
        localStorage.setItem("tjFiltersOpen", v ? "0" : "1");
      } catch {
        /* abaikan */
      }
      return !v;
    });
  };
  // v1.10.14 (issue #54, Opsi B) — bottom sheet Halte, v1.10.16
  // (issue #58) empat posisi (collapsed/map/list/full) dari area
  // konten = viewport - tab bar; tersimpan di tjHalteSheet (nilai
  // lama "map"/"list" tetap sah). Ketuk handle bersiklus
  // collapsed -> map -> list -> full.
  const [halteSheet, setHalteSheet] = useState<HalteSheetPos>(() => {
    try {
      return parseHalteSheetPos(localStorage.getItem("tjHalteSheet"));
    } catch {
      return "map";
    }
  });
  // Tinggi peta live saat drag (px); null = pakai stop dari halteSheet.
  const [halteMapHDrag, setHalteMapHDrag] = useState<number | null>(null);
  const setHalteSheetPos = (pos: HalteSheetPos) => {
    setHalteSheet(pos);
    setHalteMapHDrag(null);
    try {
      localStorage.setItem("tjHalteSheet", pos);
    } catch {
      /* abaikan */
    }
  };
  // Area konten untuk stop sheet: viewport dikurangi tab bar (diukur
  // dari DOM, termasuk safe-area; fallback 64 px). Ukuran viewport
  // dilacak supaya stop px menghitung ulang saat resize/rotasi.
  const [viewportH, setViewportH] = useState(() => window.innerHeight);
  useEffect(() => {
    const onResize = () => setViewportH(window.innerHeight);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [tabBarH, setTabBarH] = useState(TAB_BAR_HEIGHT_PX);
  // Dasar kartu header peta (px dari tepi atas peta) untuk guard
  // posisi "full": diukur dari DOM beneran (nama 2 baris / label
  // "Tidak tersambung" membuat kartu lebih tinggi).
  const [halteHeaderBottomPx, setHalteHeaderBottomPx] = useState(0);
  const halteHeaderWrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const tabBar = document.querySelector(".tab-bar") as HTMLElement | null;
    if (tabBar && tabBar.offsetHeight > 0 && tabBar.offsetHeight !== tabBarH) {
      setTabBarH(tabBar.offsetHeight);
    }
    const wrap = halteHeaderWrapRef.current;
    if (wrap) {
      const bottom = wrap.offsetTop + wrap.offsetHeight;
      if (bottom > 0 && bottom !== halteHeaderBottomPx) setHalteHeaderBottomPx(bottom);
    }
  });
  const halteContentH = Math.max(0, viewportH - tabBarH);
  const halteStopPx = halteSheetStopHeightPx(halteSheet, halteContentH, halteHeaderBottomPx);
  const halteMapH = `${halteMapHDrag !== null ? halteMapHDrag : halteStopPx}px`;
  // Drag handle: pointerdown mencatat Y awal + tinggi awal; pointermove
  // mengubah tinggi live (dijepit stop full – stop collapsed);
  // pointerup tanpa gerakan berarti (<6 px) = ketuk (onClick yang
  // bersiklus); bila bergerak = snap ke stop terdekat + simpan. Klik
  // setelah drag ditekan lewat suppressHandleClickRef supaya tidak
  // bersiklus ganda.
  const handleDragRef = useRef<{ startY: number; startH: number; moved: boolean } | null>(null);
  const suppressHandleClickRef = useRef(false);
  const onHandlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    handleDragRef.current = {
      startY: e.clientY,
      startH: halteMapHDrag !== null ? halteMapHDrag : halteStopPx,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* jsdom / browser lama: tanpa capture, drag tetap jalan via move/up */
    }
  };
  const onHandlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = handleDragRef.current;
    if (!d) return;
    if (Math.abs(d.startY - e.clientY) >= 6) d.moved = true;
    if (!d.moved) return;
    // Tarik handle ke ATAS (clientY mengecil) = sheet naik = peta
    // mengecil; tarik ke bawah = peta membesar.
    setHalteMapHDrag(
      clampHalteSheetDragHeight(d.startH + (e.clientY - d.startY), halteContentH, halteHeaderBottomPx),
    );
  };
  const onHandlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = handleDragRef.current;
    handleDragRef.current = null;
    if (!d || !d.moved) return;
    suppressHandleClickRef.current = true;
    setHalteSheetPos(
      snapHalteSheetHeight(
        clampHalteSheetDragHeight(d.startH + (e.clientY - d.startY), halteContentH, halteHeaderBottomPx),
        halteContentH,
        halteHeaderBottomPx,
      ),
    );
  };
  const onHandleClick = () => {
    if (suppressHandleClickRef.current) {
      suppressHandleClickRef.current = false;
      return;
    }
    setHalteSheetPos(nextHalteSheetPos(halteSheet));
  };
  // v1.3.0 — mode rute: kartu pencarian aktif (0 = Halte, 1 = Rute)
  // dan rute terpilih. Kartu default Halte (perilaku lama); rute
  // terpilih tersimpan di tjSelectedRoute supaya kembali ke kartu Rute
  // tidak perlu mencari ulang. Mode daftar = rute bila kartu Rute
  // aktif; bila kartu Rute aktif tapi belum ada rute terpilih, daftar
  // KOSONG + pesan "pilih rute dulu" (keputusan Abdul 20:47 WIB).
  const [cardIndex, setCardIndex] = useState(0);
  // Cermin cardIndex untuk closure efek (efek `plans` perlu tahu mode
  // saat ini tanpa masuk ke deps-nya).
  const cardIndexRef = useRef(cardIndex);
  cardIndexRef.current = cardIndex;
  const tabSwipeStartXRef = useRef<number | null>(null);
  // v1.10.16 (issue #58) — kartu header peta Halte adalah pemicu
  // pencarian halte: ketuk kartu -> RefSearch (autoFocus); pilih
  // halte/Escape -> kembali ke kartu nama. Dot koneksi tetap tombol
  // info (stopPropagation, tidak membuka pencarian).
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  useEffect(() => {
    if (headerSearchOpen) document.getElementById("refSearch")?.focus();
  }, [headerSearchOpen]);
  const [selectedRouteCode, setSelectedRouteCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem("tjSelectedRoute") || null;
    } catch {
      return null;
    }
  });
  const [routeList, setRouteList] = useState<RouteSearchItem[]>(() => routesFromSeed(ROUTE_INFO));
  const [routeListSource, setRouteListSource] = useState<"api" | "seed" | "loading">("loading");
  const [selectedRouteDetail, setSelectedRouteDetail] = useState<RouteDetail | null>(null);
  // v1.9.2 (M8) — penanda "sedang memuat detail" (terpisah dari detail
  // itu sendiri, yang null baik saat menunggu MAUPUN saat fetch gagal):
  // teks "Memuat peta rute…" hanya tampil selama menunggu; bila fetch
  // gagal, tidak ada peta DAN tidak ada teks loading (keputusan terkunci
  // issue #4 — tanpa detail -> tanpa peta).
  const [routeDetailLoading, setRouteDetailLoading] = useState(false);
  const isRouteMode = cardIndex === 1;
  // v1.9.0 — mode koridor: kartu pencarian ketiga (2 = Koridor).
  // Koridor terpilih tersimpan di tjSelectedCorridor (pola yang sama
  // dengan tjSelectedRoute); daftar = bus rute UTAMA koridor itu saja
  // (keputusan Abdul 21:49 WIB: koridor utamanya aja, bukan varian).
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(() => {
    try {
      return localStorage.getItem("tjSelectedCorridor") || null;
    } catch {
      return null;
    }
  });
  const [selectedCorridorDetail, setSelectedCorridorDetail] = useState<RouteDetail | null>(null);
  // v1.9.2 (M8) — padanan routeDetailLoading untuk koridor.
  const [corridorDetailLoading, setCorridorDetailLoading] = useState(false);
  const isCorridorMode = cardIndex === 2;
  // v1.10.3 (issue #31) — Rencana KEMBALI jadi slide carousel ke-4
  // (cardIndex 3 = Rencana); konten Rencana (daftar kartu + form +
  // Detail) adalah anak ke-4 carousel, bukan lagi seksi selalu tampil.
  // Topik MQTT PER MODE tanpa gabungan: di mode Rencana topik =
  // rute SEMUA rencana (diatur efek ganti kartu); di mode lain topik
  // rencana TIDAK tersubscribe (lihat applyCurrentTopics).
  const isPlanMode = cardIndex === 3;
  // v1.10.14 (issue #54, Opsi B) — layout B hanya untuk Halte Daftar
  // (view list, bukan mode Rute/Koridor/Rencana). Mode lain + tampilan
  // Tabel tidak kena.
  const isHalteListMode = view === "list" && !isRouteMode && !isCorridorMode && !isPlanMode;
  // v1.10.0 — Rencana (issue #25); v1.10.2 (issue #29): Rencana
  // KELUAR dari carousel — seksi sendiri di bawah panel carousel
  // (selalu tampil, daftar kartu). v1.10.3: masuk lagi sebagai slide
  // ke-4 carousel. Rencana tersimpan di localStorage (tjPlans +
  // tjActivePlanId, dipertahankan untuk kompatibilitas).
  const [plans, setPlans] = useState<TravelPlan[]>(() => loadPlans());
  const [activePlanId, setActivePlanId] = useState<string | null>(() => loadActivePlanId());
  // v1.10.2 — page Detail Rencana (null = Home Rencana, daftar kartu).
  // Dibuka dari ketuk kartu; menutupnya kembali ke Home Rencana.
  const [detailPlanId, setDetailPlanId] = useState<string | null>(null);
  const selectedRoute: RouteSearchItem | null = selectedRouteCode
    ? routeList.find((r) => r.id === selectedRouteCode) || null
    : null;
  const [logLines, setLogLines] = useState<string[]>([]);
  const [connStatus, setConnStatus] = useState("Belum terhubung.");
  const [connected, setConnected] = useState(false);
  const [connBanner, setConnBanner] = useState(false);
  const [topicsInfo, setTopicsInfo] = useState({ count: buildTopics(2).length, source: "hardcode" });
  const [routePanel, setRoutePanel] = useState<RoutePanel | null>(null);
  // Detail inbound/outbound rute yang sedang difilter (v1.2.0). Null bila
  // tidak ada rute terpilih, fetch gagal, atau respons tidak bisa diparsing
  // — dalam semua kasus itu UI jatuh kembali ke perilaku lama (termini).
  const [routeDetail, setRouteDetail] = useState<RouteDetail | null>(null);
  // v1.2.10 — detail rute SEMUA rute patokan, dimuat di latar belakang
  // saat patokan berubah, supaya klasifikasi geografis (dan segmen
  // lewat patokan) berlaku untuk semua rute, bukan cuma rute terpilih.
  // Gagal fetch satu rute tidak menggagalkan yang lain; detail yang
  // sudah ada dipakai, yang belum ada jatuh ke lapis seed/bearing.
  const [routeDetailsById, setRouteDetailsById] = useState<Record<string, RouteDetail>>({});
  // v1.2.14 — input pencarian server di panel Mode developer (pengganti
  // tombol "Cari nama via server" yang dipindah dari panel utama).
  const [devServerQuery, setDevServerQuery] = useState("");
  const [actionStat, setActionStat] = useState("");
  const [serverSearching, setServerSearching] = useState(false);
  const [tick, setTick] = useState(0);
  const breakpoint = useViewport();

  const storeRef = useRef(new BusStore());
  const clientRef = useRef<MqttClient | null>(null);
  const topicsRef = useRef<string[]>(buildTopics(2));
  const topicsSourceRef = useRef("hardcode");
  // v1.6.0 — topik peta (semua bus): topik patokan (refTopicsRef) dan
  // topik peta (mapTopicsRef) digabung saat Peta aktif; keluar dari Peta
  // -> kembali ke topik patokan saja. Lihat applyCurrentTopics.
  const refTopicsRef = useRef<string[]>(buildTopics(2));
  // v1.10.2 — topik rencana: gabungan rute SEMUA rencana tersimpan
  // (bukan hanya rencana aktif). Diperbarui efek `plans` di bawah;
  // applyCurrentTopics menggabungkannya dengan topik mode aktif.
  const planTopicsRef = useRef<string[]>([]);
  // v1.10.2 — topik Detail Rencana: HANYA rute rencana yang sedang
  // dibuka (kuota: lepas topik Halte + rencana lain saat Detail
  // dibuka). Kosong = tidak ada Detail yang terbuka.
  const detailPlanTopicsRef = useRef<string[]>([]);
  // Sumber topik sebelum Detail dibuka (dipulihkan saat Detail ditutup,
  // karena applyTopics menimpa topicsSourceRef dengan "plan").
  const detailPrevSourceRef = useRef<string | null>(null);
  const mapTopicsRef = useRef<string[]>([]);
  const lastMapFetchRef = useRef<ViewportState | null>(null);
  const [mapViewport, setMapViewport] = useState<MapViewportReport | null>(null);
  const [myLocationState, setMyLocationState] = useState<{ loc: MyLocation | null; following: boolean }>({
    loc: null,
    following: false,
  });
  // Peta aktif = Mode developer AKTIF dan tampilan Peta aktif. Hanya
  // dalam kondisi inilah patokan efektif bukan Mampang (keputusan Abdul
  // 4 Des 2026) dan topik peta di-fetch.
  const mapActive = devMode && view === "map";
  const mapActiveRef = useRef(mapActive);
  mapActiveRef.current = mapActive;
  const brokerRef = useRef(getBrokerFallback() ?? "");
  const connAttemptedRef = useRef(false);
  const authFailsRef = useRef(0);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const endedRef = useRef(false);
  const authStoppedRef = useRef(false);
  const refStopRef = useRef(refStop);
  refStopRef.current = refStop;
  const areaLevelRef = useRef(areaLevel);
  areaLevelRef.current = areaLevel;
  const stopListRef = useRef(stopList);
  stopListRef.current = stopList;

  const elog = useCallback((msg: string) => {
    setLogLines((prev) => [...prev.slice(-299), `${new Date().toLocaleTimeString("id-ID")} ${msg}`]);
  }, []);

  const applyTopics = useCallback(
    (topics: string[], source: string) => {
      const oldTopics = topicsRef.current;
      topicsRef.current = topics;
      topicsSourceRef.current = source;
      setTopicsInfo({ count: topics.length, source });
      const client = clientRef.current;
      if (client && (client as unknown as { connected: boolean }).connected) {
        const removed = oldTopics.filter((x) => topics.indexOf(x) === -1);
        try {
          if (removed.length) client.unsubscribe(removed);
          // v1.3.0 — topik kosong (mode rute tanpa rute terpilih):
          // cukup unsubscribe semua, jangan subscribe array kosong
          // (mqtt.js bisa menolaknya); daftar kosong sampai rute dipilih.
          if (topics.length) {
            client.subscribe(topics, { qos: 0 }, (err) => {
              elog(err ? "topik: subscribe ulang gagal " + err.message : "topik: subscribe ulang OK, " + topics.length + " topik");
            });
          } else {
            elog("topik: semua topik di-unsubscribe, menunggu rute dipilih.");
          }
        } catch (e) {
          elog("topik: subscribe ulang ERROR " + (e as Error).message);
        }
      } else {
        elog("topik: " + topics.length + " topik (" + source + ") berlaku saat menghubungkan berikutnya.");
      }
    },
    [elog],
  );

  // v1.6.0 — tulis topik AKTIF ke MQTT: gabungan topik patokan +
  // topik peta bila Peta aktif, topik patokan saja bila tidak.
  // v1.10.3 (issue #31) — topik PER MODE tanpa gabungan/union lagi:
  // topik AKTIF = topik mode (ref) + topik peta (bila ada). Topik
  // rencana TIDAK lagi digabung ke mode Halte/Rute/Koridor; di mode
  // Rencana, topik ref ITU SENDIRI adalah rute semua rencana (efek
  // ganti kartu memanggil setRefTopics(planTopicsRef)). Saat Detail
  // Rencana terbuka, topik AKTIF = HANYA rute rencana itu (kuota:
  // topik mode + rencana lain dilepas).
  // Satu-satunya penulis topik ke MQTT; setRefTopics/setMapTopics
  // hanya memperbarui sisi masing-masing lalu memanggil ini.
  const applyCurrentTopics = useCallback(
    (refSource: string) => {
      const detail = detailPlanTopicsRef.current;
      if (detail.length > 0) {
        applyTopics([...detail], "plan");
        return;
      }
      const ref = refTopicsRef.current;
      const map = mapActiveRef.current ? mapTopicsRef.current : [];
      const merged = [...ref];
      for (const t of map) if (!merged.includes(t)) merged.push(t);
      applyTopics(merged, mapActiveRef.current && map.length ? "map" : refSource);
    },
    [applyTopics],
  );

  // Perbarui topik patokan (semua pemanggil lama applyTopics untuk
  // alasan patokan/rute memakai ini supaya topik peta tidak tertimpa).
  const setRefTopics = useCallback(
    (topics: string[], source: string) => {
      refTopicsRef.current = topics;
      topicsSourceRef.current = source;
      applyCurrentTopics(source);
    },
    [applyCurrentTopics],
  );

  const fetchDynamicTopics = useCallback(
    async (ref: StopRef) => {
      if (ref.lat === undefined || ref.lon === undefined) {
        elog("topik dinamis: tidak dipakai — koordinat patokan belum diketahui, pakai topik hardcode.");
        return;
      }
      try {
        const res = await api.topics({
          latitude: ref.lat,
          longitude: ref.lon,
          routes: ref.routes && ref.routes.length ? ref.routes : undefined,
          areaLevel: areaLevelRef.current,
        });
        setRefTopics(res.topics, res.source);
        elog(
          `topik dinamis: OK, ${res.topics.length} topik (sumber: ${res.source}) untuk ${ref.name} (${ref.code}).`,
        );
      } catch (e) {
        // Fallback persis halaman (I.3): topik rute bila rute diketahui, else hardcode.
        if (ref.routes && ref.routes.length) {
          const t = ref.routes.map((r) => "/mobile_armada/+/" + r + "/#").filter((v, i, a) => a.indexOf(v) === i);
          setRefTopics(t, "route-fallback");
        } else {
          setRefTopics(buildTopics(areaLevelRef.current), "hardcode");
        }
        elog("topik dinamis: gagal (" + (e as Error).message + ") — fallback dipakai.");
      }
    },
    [setRefTopics, elog],
  );

  // v1.6.0 — fetch topik peta sesuai viewport (zoom/pusat). Dijaga
  // shouldRefetchViewport supaya tidak fetch tiap geser kecil.
  // Zoom jauh (<=10): topik rute semua rute seed (61), bukan grid.
  // Gagal fetch: topik peta lama dipertahankan, topik patokan aman.
  // Keluar dari Peta: topik peta dibersihkan + kembali ke patokan.
  useEffect(() => {
    if (!mapActive) {
      if (mapTopicsRef.current.length) {
        mapTopicsRef.current = [];
        lastMapFetchRef.current = null;
        applyCurrentTopics(topicsSourceRef.current);
      }
      return;
    }
    const vp = mapViewport;
    if (!vp) return;
    const next: ViewportState = { centerLat: vp.centerLat, centerLon: vp.centerLon, zoom: vp.zoom, fetchedAtMs: Date.now() };
    if (!shouldRefetchViewport(lastMapFetchRef.current, next)) return;
    lastMapFetchRef.current = next;
    const radius = zoomToRadius(vp.zoom);
    if (radius === 0) {
      const t = buildRouteTopics(Object.keys(ROUTE_INFO));
      mapTopicsRef.current = t;
      applyCurrentTopics(topicsSourceRef.current);
      elog(`topik peta: zoom jauh (${vp.zoom.toFixed(1)}) -> topik rute ${t.length} rute seed.`);
      return;
    }
    void (async () => {
      try {
        const res = await api.topics({ latitude: vp.centerLat, longitude: vp.centerLon, radius });
        mapTopicsRef.current = res.topics;
        applyCurrentTopics(topicsSourceRef.current);
        elog(`topik peta: OK, ${res.topics.length} topik (radius ${radius}, zoom ${vp.zoom.toFixed(1)}).`);
      } catch (e) {
        elog("topik peta: gagal (" + (e as Error).message + ") — topik peta lama dipertahankan.");
      }
    })();
  }, [mapActive, mapViewport, applyCurrentTopics, elog]);

  // v1.6.0 — cap store 2000 saat Peta aktif (semua bus), 200 bila tidak.
  useEffect(() => {
    storeRef.current.setMaxBuses(mapActive ? 2000 : 200);
  }, [mapActive]);

  // mqtt.js dimuat malas (dynamic import) supaya bundle awal tetap kecil:
  // pustaka MQTT hanya diunduh saat pengguna benar-benar menghubungkan live.
  const startMqtt = useCallback(async () => {
    let mqttLib: typeof import("mqtt").default;
    try {
      mqttLib = (await import("mqtt")).default;
    } catch (e) {
      setConnStatus("Gagal memuat pustaka mqtt.js: " + (e as Error).message);
      elog("mqtt.js: gagal load: " + (e as Error).message);
      return;
    }
    const prev = clientRef.current;
    if (prev) {
      try {
        prev.end(true);
      } catch {
        /* abaikan */
      }
    }
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    endedRef.current = false;
    authStoppedRef.current = false;
    connAttemptedRef.current = true;
    if (!brokerRef.current) {
      setConnStatus("Broker belum diketahui — config gagal dan VITE_BROKER_FALLBACK belum di-set. Isi file .env di frontend/ (lihat .env.example).");
      elog("mqtt.js: broker kosong (config gagal, tanpa fallback env var) — tidak menghubungkan");
      return;
    }
    setConnStatus("Menghubungkan ke " + brokerRef.current + " ... (persis aplikasi: mqtt.js tanpa clientId, tanpa auth)");
    elog("mqtt.js: connect (tanpa clientId = persis aplikasi: mqtt.js akan pakai mqttjs_ acak)");
    const client = mqttLib.connect(brokerRef.current, { clean: true, keepalive: 30, reconnectPeriod: 0 });
    clientRef.current = client;
    // Penjaga identitas klien: startMqtt mengakhiri klien lama sebelum membuat
    // yang baru, tapi event 'close' klien lama bisa datang belakangan (setelah
    // clientRef menunjuk klien baru). Tanpa penjaga ini, close telat itu
    // disangka putus baru dan menjadwalkan reconnect lagi — flap tiap 1 detik
    // yang membunuh klien sehat berulang-ulang. Berlaku untuk semua handler
    // per-klien di bawah.
    client.on("connect", () => {
      if (clientRef.current !== client) return;
      reconnectAttemptsRef.current = 0;
      authFailsRef.current = 0;
      setConnected(true);
      setConnBanner(false);
      setConnStatus("LIVE via mqtt.js — tersubscribe " + topicsRef.current.length + " topik, menunggu posisi bus ...");
      elog("mqtt.js: CONNECTED");
      client.subscribe(topicsRef.current, { qos: 0 }, (err) => {
        elog(err ? "mqtt.js: subscribe gagal " + err.message : "mqtt.js: SUBSCRIBED " + topicsRef.current.length + " topik");
      });
    });
    client.on("message", (_topic, payload) => {
      if (clientRef.current !== client) return;
      storeRef.current.addPayload(payload.toString(), Date.now());
    });
    client.on("error", (e) => {
      if (clientRef.current !== client) return;
      const msg = e && (e as Error).message ? (e as Error).message : String(e);
      elog("mqtt.js: ERROR " + msg);
      // rc=5 = penolakan broker (varian clientId salah), bukan putus jaringan:
      // beri 3 kesempatan, lalu berhenti total (persis halaman).
      if (/not authorized|return code 5|rc.?5/i.test(msg)) {
        authFailsRef.current++;
        if (authFailsRef.current >= 3) {
          authStoppedRef.current = true;
          setConnected(false);
          setConnBanner(true);
          setConnStatus("mqtt.js ditolak broker 3x (not authorized) — reconnect dihentikan. Tekan Hubungkan untuk mencoba lagi.");
          try {
            client.end(true);
          } catch {
            /* abaikan */
          }
        }
      }
    });
    client.on("close", () => {
      if (clientRef.current !== client) return;
      setConnected(false);
      if (endedRef.current || authStoppedRef.current) return;
      // v13.26 (I.5): banner boleh tampil bila percobaan koneksi sudah dilakukan.
      if (connAttemptedRef.current) setConnBanner(true);
      setConnStatus("Koneksi MQTT terputus — mencoba lagi ...");
      reconnectAttemptsRef.current++;
      const delay = reconnectDelayMs(reconnectAttemptsRef.current);
      elog(`mqtt.js: close, reconnect dalam ${delay} ms (percobaan ${reconnectAttemptsRef.current})`);
      reconnectTimerRef.current = window.setTimeout(() => {
        if (!endedRef.current && !authStoppedRef.current) startMqtt();
      }, delay);
    });
  }, [elog]);

  const stopMqtt = useCallback(() => {
    endedRef.current = true;
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (clientRef.current) {
      try {
        clientRef.current.end(true);
      } catch {
        /* abaikan */
      }
      clientRef.current = null;
    }
    setConnected(false);
    setConnStatus("Diputuskan.");
  }, []);

  // Auto-launch persis aplikasi, kecuali ?noauto=1.
  useEffect(() => {
    const noauto = new URLSearchParams(window.location.search).get("noauto") === "1";
    api
      .config()
      .then((cfg) => {
        brokerRef.current = cfg.broker;
        elog("broker: " + cfg.broker + " (sumber: " + cfg.source + ")");
      })
      .catch((e) => elog("config broker gagal, pakai default: " + (e as Error).message))
      .finally(() => {
        void fetchDynamicTopics(refStopRef.current);
        if (!noauto) startMqtt();
        else setConnStatus("Auto-connect dimatikan (?noauto=1). Tekan Hubungkan untuk live.");
      });
    const interval = window.setInterval(() => setTick((t) => t + 1), 3000);
    return () => {
      window.clearInterval(interval);
      endedRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (clientRef.current) {
        try {
          clientRef.current.end(true);
        } catch {
          /* abaikan */
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setRef = useCallback(
    (stop: SeedStop) => {
      const next: StopRef = {
        code: stop.code,
        name: stop.name,
        lat: stop.lat,
        lon: stop.lon,
        routes: stop.routes ? [...stop.routes] : undefined,
        type: stop.type,
        internalId: (stop as SeedStop & { internalId?: string }).internalId,
      };
      setRefStop(next);
      setFilterRoute("ALL");
      setFilterDir("ALL");
      setRoutePanel(null);
      setRouteDetail(null);
      void fetchDynamicTopics(next);
    },
    [fetchDynamicTopics],
  );

  const resolveRefStopAsync = useCallback(
    async (code: string) => {
      try {
        const data = await api.stop(code);
        const st = normalizeV2Stop(data);
        if (!st) return false;
        const internalId =
          (data as Record<string, unknown>).stop_id !== undefined &&
          String((data as Record<string, unknown>).stop_id).startsWith("G")
            ? String((data as Record<string, unknown>).stop_id)
            : undefined;
        setRefStop((prev) => {
          if (prev.code.toUpperCase() !== code.toUpperCase()) return prev;
          return {
            ...prev,
            lat: st.lat !== undefined ? Number(st.lat) : prev.lat,
            lon: st.lon !== undefined ? Number(st.lon) : prev.lon,
            routes: st.routes || prev.routes,
            type: st.type || prev.type,
            internalId: internalId || prev.internalId,
          };
        });
        return true;
      } catch (e) {
        elog("resolve patokan gagal: " + (e as Error).message);
        return false;
      }
    },
    [elog],
  );

  // Bila patokan terpilih belum punya koordinat/rute, lengkapi dari server.
  useEffect(() => {
    if (refStop.lat === undefined || !refStop.routes) {
      void resolveRefStopAsync(refStop.code);
    }
  }, [refStop.code, refStop.lat, refStop.routes, resolveRefStopAsync]);

  // v1.3.0 — muat daftar rute di latar belakang saat aplikasi dibuka
  // (bukan saat kartu Rute dibuka, supaya saat pengguna menggeser ke
  // kartu Rute daftarnya sudah siap). Sumber utama API 237 rute;
  // gagal/kosong -> seed 61 rute + catatan di kartu Rute.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.routes();
        const list = routesFromApi(data);
        if (!cancelled && list.length) {
          setRouteList(list);
          setRouteListSource("api");
          elog(`daftar rute: OK, ${list.length} rute dari API.`);
          return;
        }
        throw new Error("daftar rute API kosong");
      } catch (e) {
        if (!cancelled) {
          setRouteList(routesFromSeed(ROUTE_INFO));
          setRouteListSource("seed");
          elog("daftar rute: API gagal, pakai seed (" + (e as Error).message + ").");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v1.3.0 — pindah mode (kartu Halte <-> Rute) dan ganti rute:
  // kosongkan store + ganti topik subscribe (applyTopics sudah
  // menangani unsubscribe topik lama + subscribe topik baru bila klien
  // sudah terhubung). Ref pertama dilewati: topik awal sudah diatur
  // efek auto-launch (mode halte).
  // v1.9.0 — kartu ketiga Koridor: topik = rute UTAMA koridor saja.
  const cardInitRef = useRef(false);
  useEffect(() => {
    if (!cardInitRef.current) {
      cardInitRef.current = true;
      return;
    }
    // v1.9.0 (issue #1) — ganti kartu selalu kembali ke Daftar bila
    // sedang di tampilan Peta: peta dev menelan slide Halte & Rute
    // (tjView="map" tersimpan + Mode developer aktif).
    if (view === "map") changeView("list");
    if (isRouteMode) {
      storeRef.current.clear();
      if (selectedRouteCode) {
        setRefTopics(buildRouteTopics([selectedRouteCode]), "route");
        elog(`mode rute: topik rute ${selectedRouteCode}, store dikosongkan.`);
      } else {
        setRefTopics([], "route");
        elog("mode rute: belum ada rute terpilih, daftar kosong.");
      }
      setFilterDir("ALL");
      setFilterGeo("ALL");
    } else if (isCorridorMode) {
      storeRef.current.clear();
      if (selectedCorridorId) {
        setRefTopics(buildRouteTopics([selectedCorridorId]), "corridor");
        elog(`mode koridor: topik koridor ${selectedCorridorId}, store dikosongkan.`);
      } else {
        setRefTopics([], "corridor");
        elog("mode koridor: belum ada koridor terpilih, daftar kosong.");
      }
      setFilterDir("ALL");
      setFilterGeo("ALL");
    } else if (isPlanMode) {
      // v1.10.3 (issue #31) — mode Rencana: topik = rute SEMUA rencana
      // (planTopicsRef, diperbarui efek `plans`); TANPA gabungan topik
      // mode lain. Store tetap dikosongkan (pola lama); kartu Rencana
      // menampilkan status memuat ("—") sampai bus rencana tiba lagi
      // lewat MQTT — bukan bus jauh dari store yang baru terisi sebagian.
      storeRef.current.clear();
      setRefTopics(planTopicsRef.current, "plan");
      elog("mode rencana: topik rute semua rencana, store dikosongkan.");
    } else {
      storeRef.current.clear();
      void fetchDynamicTopics(refStopRef.current);
      elog("mode halte: kembali ke topik patokan, store dikosongkan.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardIndex]);

  // v1.3.0 — rute terpilih berubah (di mode rute): ganti topik,
  // kosongkan store, muat detail rute untuk klasifikasi arah +
  // urutan sepanjang rute, simpan pilihan.
  useEffect(() => {
    if (!isRouteMode || !selectedRouteCode) return;
    storeRef.current.clear();
    setRefTopics(buildRouteTopics([selectedRouteCode]), "route");
    setFilterDir("ALL");
    try {
      localStorage.setItem("tjSelectedRoute", selectedRouteCode);
    } catch {
      /* abaikan */
    }
    // v1.9.2 (M8) — guard `cancelled`: bila rute diganti sebelum fetch
    // selesai, hasil fetch lama tidak boleh menimpa detail rute baru
    // (dan tidak mematikan penanda loading fetch baru).
    let cancelled = false;
    (async () => {
      setRouteDetailLoading(true);
      try {
        const data = await api.route(selectedRouteCode);
        if (cancelled) return;
        const d = parseRouteDetail(data);
        setSelectedRouteDetail(d);
      } catch {
        if (!cancelled) setSelectedRouteDetail(null);
      } finally {
        if (!cancelled) setRouteDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRouteCode, isRouteMode]);

  const selectRoute = useCallback((r: RouteSearchItem) => {
    setSelectedRouteCode(r.id);
  }, []);

  // v1.9.0 — koridor terpilih berubah (di mode koridor): ganti topik,
  // kosongkan store, muat detail koridor untuk halte peta + klasifikasi
  // arah, simpan pilihan. Pola yang sama dengan efek rute di atas.
  useEffect(() => {
    if (!isCorridorMode || !selectedCorridorId) return;
    storeRef.current.clear();
    setRefTopics(buildRouteTopics([selectedCorridorId]), "corridor");
    setFilterDir("ALL");
    try {
      localStorage.setItem("tjSelectedCorridor", selectedCorridorId);
    } catch {
      /* abaikan */
    }
    // v1.9.2 (M8) — guard `cancelled` (sama seperti efek rute).
    let cancelled = false;
    (async () => {
      setCorridorDetailLoading(true);
      try {
        const data = await api.route(selectedCorridorId);
        if (cancelled) return;
        const d = parseRouteDetail(data);
        setSelectedCorridorDetail(d);
      } catch {
        if (!cancelled) setSelectedCorridorDetail(null);
      } finally {
        if (!cancelled) setCorridorDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCorridorId, isCorridorMode]);

  const selectCorridor = useCallback((id: string) => {
    setSelectedCorridorId(id);
  }, []);

  // v1.10.3 (issue #31) — rencana berubah: perbarui daftar topik
  // rencana (rute rencana yang fetch-nya ON saja, v1.10.12 issue #49
  // — rencana OFF tidak ikut, hemat kuota). TIDAK lagi diterapkan ke
  // mode lain (tanpa gabungan/union): daftar ini hanya dipakai saat
  // masuk mode Rencana (efek ganti kartu). Bila sedang di mode
  // Rencana dan Detail tidak terbuka, segarkan topik ref ke daftar
  // terbaru (Detail terbuka = efek Detail yang mengatur topiknya).
  // TIDAK memuat detail rute di sini (kuota: detail rute hanya
  // diambil di Detail Rencana, on-demand). Bila tidak ada rencana
  // (plans kosong), topik rencana kosong. Store dikosongkan saat
  // daftar rencana berubah (pola lama): bus rute rencana yang
  // dihapus tidak tertinggal sebagai stale.
  useEffect(() => {
    storeRef.current.clear();
    planTopicsRef.current = buildRouteTopics(enabledPlanRouteCodes(plans));
    if (cardIndexRef.current === 3 && detailPlanTopicsRef.current.length === 0) {
      setRefTopics(planTopicsRef.current, "plan");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans]);

  // v1.10.2 — Detail Rencana dibuka: PERSEMPIT topik MQTT ke rute
  // rencana itu SAJA (lepas topik Halte + rencana lain; daftar bus
  // Halte tidak tampil di halaman Detail) + muat detail rute rencana
  // itu yang belum ada (on-demand, kuota). Ditutup: kembalikan ke
  // gabungan (topik mode aktif + rute semua rencana). Store TIDAK
  // dikosongkan di sini: bus rencana itu sudah ada di store (yang
  // tampil di kartu) dan Detail memfilter ketat per rute rencana,
  // jadi bus rute lain tidak bocor; mengosongkan justru membuat
  // Detail sesaat kosong sampai pesan MQTT berikutnya. Akurasi: data
  // live (posisi bus, ETA, "est. ke") berasal dari pesan MQTT,
  // bukan dari detail rute — menunda detail rute tidak mengurangi
  // akurasi yang tampil; klasifikasi arah di Detail memakai detail
  // penuh yang baru dimuat.
  useEffect(() => {
    const plan = detailPlanId ? plans.find((p) => p.id === detailPlanId) ?? null : null;
    if (!plan) {
      if (detailPlanTopicsRef.current.length) {
        detailPlanTopicsRef.current = [];
        applyCurrentTopics(detailPrevSourceRef.current ?? topicsSourceRef.current);
        detailPrevSourceRef.current = null;
      }
      return;
    }
    if (detailPrevSourceRef.current === null) {
      detailPrevSourceRef.current = topicsSourceRef.current;
    }
    // v1.10.12 (issue #49) — rencana OFF: tidak fetch (topik Detail
    // kosong; Detail menampilkan "Jeda", bukan data live).
    detailPlanTopicsRef.current = isPlanFetchEnabled(plan)
      ? buildRouteTopics(planRouteCodes(plan))
      : [];
    applyCurrentTopics("plan");
    // Muat detail rute rencana itu yang belum ada (fail-open bila
    // fetch gagal: arah tidak difilter, bukan error).
    let cancelled = false;
    (async () => {
      const codes = planRouteCodes(plan);
      const missing = codes.filter((c) => !routeDetailsById[c]);
      if (missing.length === 0) return;
      try {
        const results = await Promise.all(
          missing.map(async (c) => {
            try {
              return [c, parseRouteDetail(await api.route(c))] as const;
            } catch {
              return null;
            }
          }),
        );
        if (cancelled) return;
        const next: Record<string, RouteDetail> = {};
        for (const r of results) if (r && r[1]) next[r[0]] = r[1];
        if (Object.keys(next).length > 0) {
          setRouteDetailsById((prev) => ({ ...prev, ...next }));
        }
      } catch {
        // Abaikan — arah tidak difilter (fail-open).
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailPlanId, plans]);

  // v1.10.0 — simpan rencana (baru atau hasil ubah): upsert by id,
  // persist ke localStorage, jadikan aktif. Dipakai PlanSlide.
  const savePlan = (plan: TravelPlan) => {
    const exists = plans.some((p) => p.id === plan.id);
    const next = exists ? plans.map((p) => (p.id === plan.id ? plan : p)) : [...plans, plan];
    setPlans(next);
    savePlans(next);
    setActivePlanId(plan.id);
    saveActivePlanId(plan.id);
  };

  // v1.10.0 — hapus rencana: bila yang dihapus adalah rencana aktif,
  // aktifkan rencana pertama yang tersisa (atau null bila habis).
  // v1.10.2 — bila yang dihapus sedang dibuka di Detail Rencana,
  // tutup Detail-nya (kembali ke Home Rencana).
  const deletePlan = (id: string) => {
    const next = plans.filter((p) => p.id !== id);
    setPlans(next);
    savePlans(next);
    if (detailPlanId === id) setDetailPlanId(null);
    if (activePlanId === id) {
      const nextActive = next.length > 0 ? next[0].id : null;
      setActivePlanId(nextActive);
      saveActivePlanId(nextActive);
    }
  };

  // v1.10.12 (issue #49) — susun ulang urutan rencana (tombol ≡ di
  // kartu): ganti array + persist ke localStorage (urutan = urutan
  // array; tanpa mengubah rencana aktif).
  const reorderPlans = (next: TravelPlan[]) => {
    setPlans(next);
    savePlans(next);
  };

  // Halte koridor (dari detail rute) + patokan semu peta koridor.
  // routes halte diperkaya dari seed 403 (lebih lengkap dari [id]).
  const corridorStopsList = useMemo(() => {
    if (!selectedCorridorDetail) return [];
    const seedByCode = new Map(stopList.map((s) => [s.code, s]));
    return corridorStops(selectedCorridorDetail).map((s) => {
      const seed = seedByCode.get(s.code);
      return seed && seed.routes ? { ...s, routes: seed.routes, type: seed.type ?? s.type } : s;
    });
  }, [selectedCorridorDetail, stopList]);
  const corridorRefStop = useMemo((): SeedStop | null => {
    if (!selectedCorridorId || !corridorStopsList.length) return null;
    const c = corridorCenter(corridorStopsList);
    if (!c) return null;
    return {
      code: selectedCorridorId,
      name: `Koridor ${selectedCorridorId}`,
      lat: c.lat,
      lon: c.lon,
      routes: [selectedCorridorId],
      type: "halte",
    };
  }, [selectedCorridorId, corridorStopsList]);

  // Garis rute koridor per arah + warna rute (revisi 22:14 WIB —
  // permintaan Abdul "tambah garis rutenya juga"). Warna dari detail
  // API (route_color, tanpa #); fallback hijau koridor 6 bila kosong.
  const corridorLines = useMemo(
    () => (selectedCorridorDetail ? corridorRouteLines(selectedCorridorDetail) : []),
    [selectedCorridorDetail],
  );
  const corridorLineColor = useMemo(
    () => `#${selectedCorridorDetail?.color || "1BAC47"}`,
    [selectedCorridorDetail],
  );

  // Peta Halte opsi B (issue #3, keputusan Abdul 5 Des 2026): patokan
  // + SEMUA halte di sepanjang rute-rute patokan + garis tiap rute
  // (satu warna per rute). Data dari routeDetailsById (sudah dimuat di
  // latar belakang, tanpa API call baru); garis/halte muncul progresif
  // seiring detail tiba. Rute yang detailnya gagal -> tidak ada
  // garis/haltenya (jujur, tanpa data karangan).
  // Gelombang 3 (issue #15): garis + halte ikut chip filter rute
  // (filterRoute) — pilih rute -> hanya garis + halte rute itu.
  const refStopStops = useMemo(
    () => halteMapStops(refStop, routeDetailsById, stopList, filterRoute),
    [refStop, routeDetailsById, stopList, filterRoute],
  );
  const refStopLines = useMemo(
    () => halteMapLines(refStop, routeDetailsById, filterRoute),
    [refStop, routeDetailsById, filterRoute],
  );

  // Peta Rute (issue #4): halte rute + garis + bus rute terpilih,
  // cermin peta Koridor (patokan semu "Rute {kode}"). Tanpa detail
  // -> tidak ada peta (daftar tetap jalan); sengaja tanpa fallback
  // seed (halte seed parsial + urutan seed bukan urutan rute ->
  // garis lurus akan zigzag = garis karangan).
  const routeStopsList = useMemo(() => {
    if (!selectedRouteDetail) return [];
    const seedByCode = new Map(stopList.map((s) => [s.code, s]));
    return corridorStops(selectedRouteDetail).map((s) => {
      const seed = seedByCode.get(s.code);
      return seed && seed.routes ? { ...s, routes: seed.routes, type: seed.type ?? s.type } : s;
    });
  }, [selectedRouteDetail, stopList]);
  const routeRefStop = useMemo((): SeedStop | null => {
    if (!selectedRouteCode || !routeStopsList.length) return null;
    const c = corridorCenter(routeStopsList);
    if (!c) return null;
    return {
      code: selectedRouteCode,
      name: `Rute ${selectedRouteCode}`,
      lat: c.lat,
      lon: c.lon,
      routes: [selectedRouteCode],
      type: "halte",
    };
  }, [selectedRouteCode, routeStopsList]);
  const routeLines = useMemo(
    () => (selectedRouteDetail ? corridorRouteLines(selectedRouteDetail) : []),
    [selectedRouteDetail],
  );
  const routeLineColor = useMemo(
    () => `#${selectedRouteDetail?.color || "1BAC47"}`,
    [selectedRouteDetail],
  );

  const lookupCode = useCallback(
    async (code: string): Promise<SeedStop | null> => {
      try {
        const data = await api.stop(code);
        const st = normalizeV2Stop(data);
        if (!st) return null;
        const existing = stopListRef.current.find((x) => x.code.toUpperCase() === st.code);
        if (existing) return existing;
        const { list } = mergeStopsIntoList(stopListRef.current, [data]);
        setStopList(list);
        return st;
      } catch (e) {
        elog("lookup kode " + code + " gagal: " + (e as Error).message);
        return null;
      }
    },
    [elog],
  );

  const serverSearch = useCallback(
    async (query: string): Promise<SeedStop[]> => {
      setServerSearching(true);
      try {
        if (refStopRef.current.lat === undefined || refStopRef.current.lon === undefined) {
          setActionStat("Cari nama via server perlu koordinat patokan.");
          return [];
        }
        const data = await api.searchStops(query, refStopRef.current.lat, refStopRef.current.lon, 3);
        const raw = stopsFromResponse(data);
        const normalized = raw.map((r) => normalizeV2Stop(r)).filter((s): s is SeedStop => s !== null);
        const { list, added } = mergeStopsIntoList(stopListRef.current, raw);
        setStopList(list);
        setActionStat(`Cari nama via server: ${normalized.length} hasil, ${added} halte baru ditambahkan.`);
        return normalized;
      } catch (e) {
        setActionStat("Cari nama via server gagal: " + (e as Error).message);
        return [];
      } finally {
        setServerSearching(false);
      }
    },
    [],
  );

  const nearbyStops = useCallback(() => {
    if (!navigator.geolocation) {
      setActionStat("Geolocation tidak didukung browser ini.");
      return;
    }
    setActionStat("Mencari lokasi ...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await api.nearby(pos.coords.latitude, pos.coords.longitude, 10);
          const raw = stopsFromResponse(data);
          const { list, added } = mergeStopsIntoList(stopListRef.current, raw);
          setStopList(list);
          setActionStat(`Halte di sekitar saya: ${raw.length} hasil, ${added} halte baru ditambahkan (seed tidak ditimpa).`);
        } catch (e) {
          setActionStat("Halte di sekitar saya gagal: " + (e as Error).message);
        }
      },
      (err) => {
        const msg =
          err.code === 1
            ? "Izin lokasi ditolak."
            : err.code === 2
              ? "Posisi tidak tersedia."
              : err.code === 3
                ? "Timeout lokasi (10 detik)."
                : "Geolocation gagal.";
        setActionStat(msg);
      },
      { timeout: 10000 },
    );
  }, []);

  const refreshRefMetadata = useCallback(async () => {
    const ok = await resolveRefStopAsync(refStopRef.current.code);
    setActionStat(ok ? "Metadata patokan disegarkan." : "Metadata patokan gagal disegarkan. Lihat Mode developer.");
  }, [resolveRefStopAsync]);

  const onChip = useCallback(
    async (value: string) => {
      setFilterRoute(value);
      if (value === "ALL") {
        setRoutePanel(null);
        setRouteDetail(null);
        return;
      }
      try {
        const data = await api.route(value);
        const routeObj = ((data as Record<string, unknown>).data as Record<string, unknown>) || data;
        const banner = routeBannerFromData(routeObj, value);
        const info = routeInfoFromData(routeObj);
        setRoutePanel(banner || info ? { chip: value, banner, info } : null);
        // Detail inbound/outbound dari respons rute yang SAMA (tidak ada
        // fetch tambahan): bila parsing gagal, panel arah hilang saja,
        // panel banner/info di atas tetap tampil — tidak ada regresi.
        setRouteDetail(parseRouteDetail(data));
      } catch (e) {
        elog("panel rute " + value + " gagal: " + (e as Error).message);
        setRouteDetail(null);
      }
    },
    [elog],
  );

  // v1.2.10 — muat detail semua rute patokan di latar belakang.
  // Generasi (gen) membuang hasil fetch patokan lama bila patokan
  // sudah diganti di tengah jalan. Cap 20 rute: patokan dengan rute
  // lebih dari itu tetap jalan, cuma 20 pertama yang dimuat dulu.
  useEffect(() => {
    const routes = (refStop.routes || []).slice(0, 20);
    if (!routes.length) return;
    let cancelled = false;
    setRouteDetailsById({});
    (async () => {
      for (const r of routes) {
        if (cancelled) return;
        try {
          const data = await api.route(r);
          const d = parseRouteDetail(data);
          if (!cancelled && d) setRouteDetailsById((prev) => (prev[r] ? prev : { ...prev, [r]: d }));
        } catch {
          /* satu rute gagal: lanjut ke rute lain, fallback seed/bearing */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refStop.code, refStop.routes]);

  // Bila detail rute terpilih sudah dimuat, opsi arah = headsign per arah
  // (Inbound/Outbound/Loop), bukan termini "A - B" dari ROUTE_INFO.
  // Bila belum dimuat, jatuh kembali ke termini lama.
  // v1.2.15 — ditambah opsi via pribadi Abdul di AKHIR daftar, dengan
  // nilai internal "VIA:<kode>" (bukan headsign/termini), supaya tidak
  // tertukar dengan filter tujuan: "VIA:H00154P" tampil sebagai
  // "Arah Patra Kuningan" di Mampang, "VIA:H00123P" tampil sebagai
  // "Arah Mampang Prapatan" di Patra. Opsi via selalu ada untuk
  // patokan itu, baik rute "Semua" maupun rute tertentu.
  const dirs = useMemo(() => {
    // v1.3.0 mode rute: opsi arah = headsign rute terpilih saja
    // (dari detail rute bila sudah dimuat, else termini nama panjang
    // rute itu). TANPA opsi via patokan — via hanya berlaku di mode
    // halte (keputusan filter mode rute: hanya Arah, lihat §4 riset).
    // v1.9.0 — mode koridor sama: headsign koridor terpilih saja.
    if (isRouteMode || isCorridorMode) {
      const detail = isCorridorMode ? selectedCorridorDetail : selectedRouteDetail;
      if (detail) return detail.directions.map((d) => d.headsign);
      if (isCorridorMode) return selectedCorridorId ? [corridorLong(selectedCorridorId)] : [];
      if (selectedRoute) return terminiForRoute(selectedRoute.id, ROUTE_INFO);
      return [];
    }
    const base =
      routeDetail && filterRoute === routeDetail.id
        ? routeDetail.directions.map((d) => d.headsign)
        : directionOptions(refStop.routes, filterRoute, ROUTE_INFO);
    const via = viaShortcutsFor(refStop.code).map((v) => `VIA:${v.code}`);
    return [...base, ...via];
  }, [refStop.routes, refStop.code, filterRoute, routeDetail, isRouteMode, isCorridorMode, selectedRoute, selectedRouteDetail, selectedCorridorId, selectedCorridorDetail]);
  useEffect(() => {
    if (filterDir !== "ALL" && !dirs.includes(filterDir)) setFilterDir("ALL");
  }, [dirs, filterDir]);
  // v1.3.3 — rute patokan efektif = seed + rute yang TERBUKTI live
  // lewat patokan (liveProvenRoutes). Tanpa ini, bus rute baru yang
  // belum ada di seed hilang diam-diam dari daftar mode Halte, karena
  // store.visible menyaring berdasarkan refStop.routes (seed).
  // Memo ini bergantung pada tick (tiap pesan live menaikkan tick),
  // supaya chip rute live muncul begitu bus pertamanya terbukti.
  const patokanRoutesInfo = useMemo(() => {
    const seed = refStop.routes || [];
    const liveOnly = liveProvenRoutes(storeRef.current.buses.values(), refStop).filter((r) => !seed.includes(r));
    return { all: [...seed, ...liveOnly], liveOnly };
  }, [refStop, tick]);
  useEffect(() => {
    if (filterRoute !== "ALL" && !patokanRoutesInfo.all.includes(filterRoute)) setFilterRoute("ALL");
  }, [filterRoute, patokanRoutesInfo]);

  const now = Date.now();
  // v1.10.0 — bus live untuk slide Rencana (semua rute, tanpa filter
  // patokan; tiap leg menyaring sendiri di PlanSlide/nextBusesForLeg).
  // Memo mengikuti tick supaya ETA live ter-update tiap 3 detik.
  const planBuses = useMemo(() => [...storeRef.current.buses.values()], [tick]);
  void tick;
  // Filter arah dengan detail rute: store.visible dipanggil dengan
  // filterDir="ALL" supaya bus yang arahnya hanya terbukti dari urutan
  // halte (bukan dari label tujuan) tidak gugur oleh pencocokan label
  // lama, lalu disaring di sini oleh klasifikasi arah + fallback label.
  const { rows, emptyState, geoChipList, geoHiddenUnknown, geoLoading, viaHiddenUnknown } = useMemo(() => {
    // v1.3.0 mode rute: JANGAN pakai store.visible (itu patokan-sentris:
    // ETA ke patokan, jarak ke patokan, noise menuju patokan). Daftar =
    // bus store yang rutenya = rute terpilih, disaring arah bila ada,
    // diurutkan sepanjang rute. Tanpa rute terpilih -> daftar kosong
    // (App menampilkan pesan "pilih rute dulu", bukan "belum ada bus").
    // v1.9.0 — mode koridor SAMA, dengan id + detail koridor (rute utama).
    if (isRouteMode || isCorridorMode) {
      const code = isCorridorMode ? selectedCorridorId : selectedRouteCode;
      const detail = isCorridorMode ? selectedCorridorDetail : selectedRouteDetail;
      if (!code) {
        return { rows: [], emptyState: false, geoChipList: [], geoHiddenUnknown: 0, geoLoading: false, viaHiddenUnknown: 0 };
      }
      let rbase = [...storeRef.current.buses.values()].filter((b) => b.route === code);
      if (filterDir !== "ALL") {
        rbase = rbase.filter((b) => {
          if (detail) {
            const c = classifyBusDirection(b, detail);
            if (c.direction && c.direction.headsign === filterDir) return true;
          }
          return dirMatchesFilter(b, filterDir);
        });
      }
      return {
        rows: sortRouteRows(rbase, detail),
        emptyState: rbase.length === 0 && storeRef.current.buses.size > 0,
        geoChipList: [],
        geoHiddenUnknown: 0,
        geoLoading: false,
        viaHiddenUnknown: 0,
      };
    }
    // v1.2.15 — filter via: JANGAN diteruskan ke store.visible sebagai
    // filter tujuan (label tujuan bus tidak akan pernah cocok dengan
    // "VIA:..." dan semua bus akan hilang). Teruskan "ALL", lalu
    // saring di sini dengan passesViaStop.
    const isVia = isViaFilter(filterDir);
    // v1.3.3 — visible() disaring dengan rute patokan EFEKTIF (seed +
    // rute terbukti live), bukan seed saja: ref yang sama persis
    // (kode/koordinat), hanya daftar rutenya yang diperluas, jadi
    // ETA/jarak/noise tidak berubah, yang berubah hanya bus rute
    // baru yang terbukti lewat patokan tidak lagi hilang.
    const visRef = { ...refStop, routes: patokanRoutesInfo.all };
    const vis = storeRef.current.visible(
      visRef,
      { refRouteFilterOn: true, filterRoute, filterDir: routeDetail || isVia ? "ALL" : filterDir, noiseLevel },
      now,
    );
    let base = vis.rows;
    let viaHidden = 0;
    if (isVia) {
      const viaCode = viaCodeOf(filterDir);
      base = base.filter((b) => {
        const d = routeDetailsById[b.route] || (routeDetail && routeDetail.id === b.route ? routeDetail : null);
        // Bus tanpa detail rute: tidak ditebak masuk, tapi dihitung
        // supaya App bisa menampilkan catatannya (bukan hilang diam).
        if (!d) {
          viaHidden += 1;
          return false;
        }
        const ok = passesViaStop(b, d, refStop.code, viaCode);
        if (!ok) {
          // Bedakan "terbukti tidak lewat via" vs "klasifikasi gagal":
          // passesViaStop false untuk keduanya, tapi bila klasifikasi
          // arah bus itu gagal (direction null), hitung sebagai belum
          // bisa dipastikan, bukan sebagai terbukti salah arah.
          if (!classifyBusDirection(b, d).direction) viaHidden += 1;
        }
        return ok;
      });
    } else if (routeDetail && filterDir !== "ALL") {
      base = base.filter((b) => {
        if (b.route !== routeDetail.id) return dirMatchesFilter(b, filterDir);
        const c = classifyBusDirection(b, routeDetail);
        if (c.direction && c.direction.headsign === filterDir) return true;
        return dirMatchesFilter(b, filterDir);
      });
    }
    // v1.2.11 — chip geografis dari bus yang terklasifikasi SAAT INI
    // (setelah filter rute+tujuan, sebelum filter geografis): setiap
    // arah mata angin yang terbukti ada, terbanyak dulu, maks 4.
    // Aturan lama (>= 80% satu sumbu, baris hilang bila tidak dominan)
    // DICABUT karena membuat baris hilang di hampir semua halte
    // (Patra: sumbu Timur Laut-Barat Daya + belokan 6M Timur + loop
    // 4D/L13E) — pengguna justru butuh baris ini di semua halte.
    // v1.2.9 — lookup koordinat seed (daftar halte, termasuk hasil
    // pencarian server yang sudah masuk stopList): cari dulu yang
    // kode DAN namanya cocok (Denpasar Timur vs Barat beda nama),
    // lalu jatuh ke kode saja. Tanpa ini, "Semua rute" hampir tidak
    // pernah punya bus terklasifikasi (routeDetail = null) dan baris
    // "Arah jalan" tidak muncul — bug yang dilaporkan Abdul 19:38.
    const lookup = (stop: { code?: string; name?: string; raw?: string } | null) => {
      if (!stop) return undefined;
      const code = stop.code ? stop.code.toUpperCase() : "";
      const name = (stop.name || stop.raw || "").toLowerCase();
      // v1.2.10 — bila pesan live hanya membawa nama tanpa kode,
      // cari berdasarkan nama saja (bukan langsung gagal).
      if (!code && name) {
        const byNameOnly = stopList.find(
          (s) => s.lat !== undefined && s.lon !== undefined && s.name.toLowerCase().includes(name),
        );
        return byNameOnly ? { lat: byNameOnly.lat as number, lon: byNameOnly.lon as number } : undefined;
      }
      if (!code) return undefined;
      const byName = stopList.find(
        (s) => s.code.toUpperCase() === code && s.lat !== undefined && s.lon !== undefined && name && s.name.toLowerCase().includes(name),
      );
      const hit = byName || stopList.find((s) => s.code.toUpperCase() === code && s.lat !== undefined && s.lon !== undefined);
      return hit ? { lat: hit.lat as number, lon: hit.lon as number } : undefined;
    };
    // v1.2.10 — detail per bus dari peta semua rute patokan (bukan
    // cuma rute terpilih). Bila detail rute bus itu belum tiba,
    // geoDirectionForBus jatuh ke lapis seed/bearing.
    const labels = base.map((b) => {
      const d = routeDetailsById[b.route] || (routeDetail && routeDetail.id === b.route ? routeDetail : null);
      return geoDirectionForBus(b, d, refStop.code, lookup);
    });
    const chips = geoChips(labels);
    const loading =
      base.length > 0 && (refStop.routes || []).some((r) => !routeDetailsById[r]);
    if (chips.length === 0 || filterGeo === "ALL") {
      return {
        rows: base,
        emptyState: base.length === 0 && storeRef.current.buses.size > 0,
        geoChipList: chips,
        geoHiddenUnknown: 0,
        geoLoading: loading,
        viaHiddenUnknown: viaHidden,
      };
    }
    const kept: BusRecord[] = [];
    let hiddenUnknown = 0;
    base.forEach((b, i) => {
      if (labels[i] === filterGeo) kept.push(b);
      else if (labels[i] === null) hiddenUnknown += 1;
    });
    return {
      rows: kept,
      emptyState: kept.length === 0 && storeRef.current.buses.size > 0,
      geoChipList: chips,
      geoHiddenUnknown: hiddenUnknown,
      geoLoading: loading,
      viaHiddenUnknown: viaHidden,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refStop, filterRoute, filterDir, filterGeo, noiseLevel, tick, routeDetail, routeDetailsById, stopList, isRouteMode, isCorridorMode, selectedRouteCode, selectedRouteDetail, selectedCorridorId, selectedCorridorDetail, patokanRoutesInfo]);

  // Bila chip geografis berubah / hilang, filter geografis yang
  // tidak lagi ada kembali ke "ALL" (jangan sampai filter usang
  // menyembunyikan semua bus diam-diam).
  useEffect(() => {
    if (filterGeo !== "ALL" && !geoChipList.includes(filterGeo)) setFilterGeo("ALL");
  }, [geoChipList, filterGeo]);

  // Label arah untuk kartu/tabel bila rute bus = rute detail yang dimuat:
  // v1.9.2 (M12, #12) — chip hanya TUJUAN (headsign), mis. "Kampung
  // Rambutan". tripId + sumber keyakinan pindah ke Detail Bus.
  // Disetujui Abdul lewat Q3; format lama "Inbound • … (trip) — dari …"
  // (v1.2.7) diubah atas persetujuan eksplisit ini — dicatat di PR.
  // Bila tidak ada detail (atau klasifikasi gagal), kembalikan null dan
  // kartu/tabel memakai label lama dari pesan live.
  const dirText = useCallback(
    (b: BusRecord): string | null => {
      // v1.3.0 mode rute: label arah dari detail rute terpilih.
      // v1.3.3 — trip_id di label ini adalah trip_id LIVE bus (bila
      // pesan membawanya), bukan tripId API per arah.
      // v1.9.0 — mode koridor sama: label arah dari detail koridor.
      if (isRouteMode || isCorridorMode) {
        const detail = isCorridorMode ? selectedCorridorDetail : selectedRouteDetail;
        if (!detail || b.route !== detail.id) return null;
        const c = classifyBusDirection(b, detail);
        if (!c.direction) return null;
        return c.direction.headsign;
      }
      if (!routeDetail || b.route !== routeDetail.id) return null;
      const c = classifyBusDirection(b, routeDetail);
      if (!c.direction) return null;
      return c.direction.headsign;
    },
    [routeDetail, isRouteMode, isCorridorMode, selectedRouteDetail, selectedCorridorDetail],
  );

  const stopListType = useCallback(
    (code: string) => {
      const s = stopListRef.current.find((x) => x.code.toUpperCase() === code.toUpperCase());
      return s?.type;
    },
    [],
  );

  // v1.4.0 — Detail Bus: bus terpilih (kunci store = bodyNo, atau id
  // record bila pesan tidak membawa nomor bodi) + snapshot record saat
  // detail dibuka. Snapshot hanya dipakai bila bus sudah hilang dari
  // store (menua/tergusur cap 200) selagi detail terbuka; selama bus
  // masih ada, detail membaca record LIVE dari store. Membuka/menutup
  // detail TIDAK menyentuh state daftar/filter/mode sama sekali.
  const [selectedBodyNo, setSelectedBodyNo] = useState<string | null>(null);
  const [detailSnapshot, setDetailSnapshot] = useState<BusRecord | null>(null);
  // v1.9.5 (#21) — entri history untuk Detail Bus (tombol back HP):
  // buka Detail -> pushState { tjDetail }; popstate -> tutup Detail.
  // Ref (bukan state) supaya handler popstate tidak stale dan jalur
  // tutup tahu ada berapa entri yang harus di-pop.
  const detailHistoryRef = useRef(false); // entry Detail ada di stack?
  const detailStopCardEntryRef = useRef(false); // entry kartu halte ada? (diisi Job 1.3)
  const selectedBodyNoRef = useRef<string | null>(null);
  const openDetail = useCallback((b: BusRecord) => {
    const bodyNo = b.bodyNo || b.id;
    setDetailSnapshot(b);
    selectedBodyNoRef.current = bodyNo;
    setSelectedBodyNo(bodyNo);
    // Satu entry history per Detail (replace bila sudah ada, jangan push kedua).
    if (detailHistoryRef.current) replaceHistoryState({ tjDetail: bodyNo });
    else detailHistoryRef.current = pushHistoryState({ tjDetail: bodyNo });
  }, []);
  const closeDetail = useCallback(() => {
    // v1.9.5 (#21) — mekanisme B: state dibersihkan langsung, lalu
    // pop entri history supaya tidak basi (1 entri, +1 bila kartu
    // halte terbuka). Bila pushState dulu gagal (entry tidak ada),
    // jangan panggil history.back() — dari daftar, back harus keluar
    // aplikasi, bukan mundur melewati entry awal. popstate yang
    // menyusul jadi no-op (Detail sudah tertutup).
    const hadEntry = detailHistoryRef.current;
    const hadCardEntry = detailStopCardEntryRef.current;
    detailStopCardEntryRef.current = false;
    detailHistoryRef.current = false;
    selectedBodyNoRef.current = null;
    setSelectedBodyNo(null);
    setDetailSnapshot(null);
    if (hadEntry) goBackEntries(hadCardEntry ? 2 : 1);
  }, []);
  // v1.9.2 (M15, #13) — tombol Mode developer dari view Detail Bus:
  // kembali ke daftar dengan panel terbuka. Bukan toggle: bila panel
  // sudah aktif, ia tetap terbuka (bukan malah tertutup).
  const openDevFromDetail = useCallback(() => {
    // v1.9.5 (#21) — sama seperti closeDetail: bersihkan state +
    // pop entri history (1, +1 bila kartu halte terbuka) supaya
    // tidak ada entri basi saat kembali ke daftar.
    const hadEntry = detailHistoryRef.current;
    const hadCardEntry = detailStopCardEntryRef.current;
    detailStopCardEntryRef.current = false;
    detailHistoryRef.current = false;
    selectedBodyNoRef.current = null;
    setSelectedBodyNo(null);
    setDetailSnapshot(null);
    setDevMode(true);
    if (hadEntry) goBackEntries(hadCardEntry ? 2 : 1);
  }, []);
  // v1.9.5 (#21) — tombol back HP/browser di Detail Bus: popstate
  // menutup Detail (tanpa history.back() — kita sudah sedang kembali).
  // Bila state baru masih entry Detail bus ini, yang di-pop adalah
  // kartu halte — Detail tetap terbuka, kartu ditutup handler-nya sendiri.
  useEffect(() => {
    const h = (e: PopStateEvent) => {
      const bodyNo = selectedBodyNoRef.current;
      if (!bodyNo) return;
      const st = detailStateOf(e.state);
      if (st && st.tjDetail === bodyNo) return;
      detailHistoryRef.current = false;
      detailStopCardEntryRef.current = false;
      selectedBodyNoRef.current = null;
      setSelectedBodyNo(null);
      setDetailSnapshot(null);
    };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, []);
  // v1.9.5 (#21) — kartu halte di peta Detail memberi tahu App apakah
  // entry history-nya ada, supaya closeDetail/openDevFromDetail mem-pop
  // jumlah entri yang tepat (1, atau 2 bila kartu terbuka). Hanya ref,
  // tidak memicu render ulang.
  const onDetailStopCardHistoryChange = useCallback((hasEntry: boolean) => {
    detailStopCardEntryRef.current = hasEntry;
  }, []);
  // v1.10.3 (issue #31) — entri history untuk Detail Rencana (tombol
  // back HP), pola yang sama seperti Detail Bus (v1.9.5): buka Detail
  // -> pushState { tjPlan }; popstate -> tutup Detail. Ref (bukan
  // state) supaya handler popstate tidak stale dan jalur tutup tahu
  // ada berapa entri yang harus di-pop. Cermin detailPlanId (pola
  // cardIndexRef/refStopRef) supaya handler selalu membaca nilai kini.
  const planDetailHistoryRef = useRef(false); // entry Detail Rencana ada di stack?
  const detailPlanIdRef = useRef<string | null>(null);
  detailPlanIdRef.current = detailPlanId;
  const openPlanDetail = useCallback((id: string) => {
    detailPlanIdRef.current = id;
    setDetailPlanId(id);
    // Satu entry history per Detail (replace bila sudah ada, jangan push kedua).
    if (planDetailHistoryRef.current) replacePlanHistoryState({ tjPlan: id });
    else planDetailHistoryRef.current = pushPlanHistoryState({ tjPlan: id });
  }, []);
  const closePlanDetail = useCallback(() => {
    // Mekanisme B (seperti closeDetail): state dibersihkan langsung,
    // lalu pop entri history supaya tidak basi (1 entri). Bila
    // pushState dulu gagal (entry tidak ada), jangan panggil
    // history.back() — dari daftar Rencana, back harus keluar
    // aplikasi, bukan mundur melewati entry awal. popstate yang
    // menyusul jadi no-op (Detail sudah tertutup).
    const hadEntry = planDetailHistoryRef.current;
    planDetailHistoryRef.current = false;
    detailPlanIdRef.current = null;
    setDetailPlanId(null);
    if (hadEntry) goBackEntries(1);
  }, []);
  // v1.10.3 — tombol back HP/browser di Detail Rencana: popstate
  // menutup Detail (tanpa history.back() — kita sudah sedang kembali).
  // Bila state baru masih entry Detail rencana ini (mis. entry Edit
  // di atasnya yang di-pop), Detail tetap terbuka.
  useEffect(() => {
    const h = (e: PopStateEvent) => {
      const id = detailPlanIdRef.current;
      if (!id) return;
      const st = planStateOf(e.state);
      if (st && st.tjPlan === id) return;
      planDetailHistoryRef.current = false;
      detailPlanIdRef.current = null;
      setDetailPlanId(null);
    };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, []);
  // Kamus kode -> nama untuk daftar kedatangan detail: daftar halte
  // yang sama yang sudah dipakai aplikasi (seed + tambahan dari API).
  const stopNameOf = useCallback((code: string) => {
    const s = stopListRef.current.find((x) => x.code.toUpperCase() === code.toUpperCase());
    return s?.name;
  }, []);

  const toggleCol = (n: number, show: boolean) => {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (show) next.delete(n);
      else next.add(n);
      try {
        localStorage.setItem("tjHiddenCols", JSON.stringify([...next]));
      } catch {
        /* abaikan */
      }
      return next;
    });
  };

  const changeArea = (lv: AreaLevel) => {
    setAreaLevel(lv);
    try {
      localStorage.setItem("tjAreaLevel", String(lv));
    } catch {
      /* abaikan */
    }
    if (topicsSourceRef.current === "hardcode") {
      setRefTopics(buildTopics(lv), "hardcode");
    }
  };

  const changeNoise = (lv: NoiseLevel) => {
    setNoiseLevel(lv);
    try {
      localStorage.setItem("tjNoiseLevel", String(lv));
    } catch {
      /* abaikan */
    }
  };

  // v1.6.0 — patokan efektif mode peta (DIKUNCI Abdul 4 Des 2026):
  // HANYA saat Mode developer + Peta aktif: lokasi saya (bila follow
  // aktif — lokasi tersedia DAN sedang diikuti) atau pusat peta.
  // Di luar kondisi itu: patokan tersimpan. refStop state TIDAK
  // PERNAH ditimpa mode peta; keluar dari Peta -> patokan kembali
  // ke yang tersimpan (D8: balik ke Mampang, usulan).
  const effectiveMapRef: StopRef = useMemo(() => {
    if (!mapActive) return refStop;
    if (myLocationState.loc && myLocationState.following)
      return { code: "LOKASI-SAYA", name: "Lokasi saya", lat: myLocationState.loc.lat, lon: myLocationState.loc.lon };
    if (mapViewport) {
      // Pusat peta yang tepat di atas halte memakai nama halte itu
      // (mis. Mampang Prapatan) supaya legenda/ETA tetap bermakna.
      const near = nearestStopToPoint(mapViewport.centerLat, mapViewport.centerLon, stopList);
      if (near)
        return { code: near.code, name: near.name, lat: near.lat, lon: near.lon, routes: near.routes ? [...near.routes] : undefined };
      return { code: "PUSAT-PETA", name: "Pusat peta", lat: mapViewport.centerLat, lon: mapViewport.centerLon };
    }
    return refStop;
  }, [mapActive, myLocationState, mapViewport, refStop, stopList]);

  // v1.6.0 — bus untuk peta: SEMUA bus store di dalam viewport,
  // cap render 300 terdekat dari pusat (D2). Di luar Peta: rows
  // patokan seperti biasa. useMemo mengikuti tick supaya marker
  // bergerak tiap pesan live masuk.
  const mapBuses = useMemo(() => {
    if (!mapActive) return { shown: rows, total: rows.length };
    const all = [...storeRef.current.buses.values()];
    const inView = mapViewport ? busesInBounds(all, mapViewport.bounds) : all;
    const center = {
      lat: mapViewport?.centerLat ?? refStop.lat ?? -6.242748,
      lon: mapViewport?.centerLon ?? refStop.lon ?? 106.825685,
    };
    const capped = nearestBusesToCenter(inView, center, 300);
    return { shown: capped.shown, total: capped.total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapActive, mapViewport, tick, refStop, rows]);

  const handleViewportChange = useCallback((v: MapViewportReport) => {
    setMapViewport(v);
  }, []);

  const handleMyLocationChange = useCallback((loc: MyLocation | null, following: boolean) => {
    setMyLocationState({ loc, following });
  }, []);

  const etaKeys = [...storeRef.current.etaKeyStats.entries()].sort((a, b) => b[1].count - a[1].count);

  // v1.4.0 — Detail Bus menimpa tampilan (daftar di bawah tidak
  // dirender ulang dari awal; semua state-nya utuh dan kembali persis
  // seperti semula saat detail ditutup). Record diambil live dari
  // store berdasarkan nomor bodi, jadi ETA di detail ikut berubah
  // tiap pesan baru masuk (render ulang mengikuti tick yang sama
  // dengan daftar). Bus hilang dari store -> snapshot + catatan.
  if (selectedBodyNo) {
    const liveBus = storeRef.current.buses.get(selectedBodyNo);
    const detailBus = liveBus || detailSnapshot;
    if (detailBus) {
      const dirsForBus: RouteDirection[] = [];
      const pushDirs = (d: RouteDetail | null | undefined) => {
        if (d && d.id === detailBus.route) for (const dir of d.directions) if (!dirsForBus.includes(dir)) dirsForBus.push(dir);
      };
      pushDirs(routeDetailsById[detailBus.route]);
      pushDirs(routeDetail);
      pushDirs(selectedRouteDetail);
      // v1.9.2 (M12, #12) — tripId + sumber keyakinan pindah ke Detail
      // Bus: klasifikasi arah bus ini dari detail rute yang sama dengan
      // yang dipakai dirText (routeDetailsById didahulukan — selalu ada
      // bila rute patokan sudah dimuat di latar). Bila klasifikasi gagal,
      // hanya tripId live yang diteruskan (sumber keyakinan null).
      const detailForBus =
        routeDetailsById[detailBus.route] ||
        (routeDetail?.id === detailBus.route ? routeDetail : null) ||
        (selectedRouteDetail?.id === detailBus.route ? selectedRouteDetail : null) ||
        (selectedCorridorDetail?.id === detailBus.route ? selectedCorridorDetail : null);
      const detailDir = detailForBus ? classifyBusDirection(detailBus, detailForBus) : null;
      const detailTripId = detailBus.tripId || detailDir?.direction?.tripId || null;
      const detailConfidence = detailDir && detailDir.direction ? confidenceLabel(detailDir.confidence) : null;
      return (
        <div className="app" data-theme={theme}>
          <BusDetail
            bus={detailBus}
            now={now}
            refStop={refStop}
            stopName={stopNameOf}
            stopListType={stopListType}
            directions={dirsForBus}
            dirTripId={detailTripId}
            dirConfidence={detailConfidence}
            lost={!liveBus}
            theme={theme}
            onBack={closeDetail}
            onStopCardHistoryChange={onDetailStopCardHistoryChange}
          />
          {/* v1.9.2 (M15, #13) — footer di view Detail Bus: toggle tema
              + Mode developer, supaya tema bisa diganti tanpa menekan
              "Kembali". */}
          <footer className="small">
            <FooterActions
              theme={theme}
              devMode={devMode}
              onToggleTheme={() => changeTheme(theme === "dark" ? "light" : "dark")}
              onDevClick={openDevFromDetail}
            />
          </footer>
        </div>
      );
    }
  }

  // v1.10.16 (issue #58) — geser ganti tab (loop, ambang 50 px,
  // perilaku sama seperti carousel dulu) HANYA di luar peta: sheet
  // Halte + konten non-peta tab lain. Gestur peta (pan/zoom LiveMap),
  // handle sheet (drag vertikal), baris chip + tabel (scroll
  // horizontal), dan elemen interaktif tidak pernah mengganti tab.
  const onMainTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (
      detailPlanIdRef.current ||
      target.closest(
        ".live-map-wrap, .embedded-map, .halte-sheet-handle, .halte-route-chips, .table-wrap, input, select, textarea, button, a, [contenteditable]",
      )
    ) {
      tabSwipeStartXRef.current = null;
      return;
    }
    tabSwipeStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const onMainTouchEnd = (e: React.TouchEvent) => {
    const startX = tabSwipeStartXRef.current;
    tabSwipeStartXRef.current = null;
    if (detailPlanIdRef.current || startX === null) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    setCardIndex(swipeNextIndex(cardIndexRef.current, 4, endX - startX));
  };

  // v1.10.14 (issue #54, Opsi B) — kontainer info koneksi dipakai di
  // dua tempat yang saling lepas: di dalam sheet (mode Halte Daftar)
  // dan di bawah judul lama (mode lain). Hanya satu yang ter-mount.
  const connInfoBox = connInfoOpen ? (
    <div className={connected ? "conn-info" : "conn-banner"} role="status">
      {connected ? (
        <>{connStatus}</>
      ) : (
        <>
          Tidak ada koneksi — tampilan membeku pada data terakhir (bila ada). Aktifkan Mode developer di
          paling bawah untuk menghubungkan lagi.
        </>
      )}
      <div className="small">
        Topik aktif: {topicsInfo.count} (sumber:{" "}
        {topicsInfo.source === "dynamic"
          ? "dinamis dari POST /v1/bus"
          : topicsInfo.source === "route-fallback"
            ? "fallback topik rute (POST gagal/kosong)"
            : topicsInfo.source === "corridor"
              ? "topik koridor"
              : topicsInfo.source === "plan"
                ? "topik rencana"
                : topicsInfo.source === "route"
                  ? "topik rute"
                  : topicsInfo.source === "map"
                    ? "peta + patokan (topik viewport)"
                    : "hardcode"}
        )
      </div>
    </div>
  ) : null;

  // v1.10.14 (issue #54, Opsi B) — panel lanjutan Halte ("Cari halte
  // di sekitar saya" + Arah jalan + Arah) dipakai di dua tempat yang
  // saling lepas: di dalam sheet (mode Halte Daftar) dan di section
  // panel (tampilan Tabel mode Halte). Hanya satu yang ter-mount.
  const halteFilterPanel = (
    <>
      <div className="btn-row">
        <button type="button" className="btn" onClick={nearbyStops}>
          Cari halte di sekitar saya
        </button>
      </div>
      {actionStat && <p className="small">{actionStat}</p>}

      {/* v1.2.7 — filter arah sempat jadi chip (opsi 2 yang dipilih
          Abdul: "Arah [tujuan]", bukan "Inbound"/"Outbound").
          v1.2.12/13 — kedua filter arah kembali ke dropdown atas
          perintah Abdul (20:01 dan 20:04 WIB): chip memakan terlalu
          banyak tempat. Nilai dan logika filter TIDAK berubah dari
          versi chip — hanya bentuknya. */}
      {/* v1.2.12 — "Arah jalan" kembali ke dropdown: default "Semua
          arah jalan", opsi "Ke {mata angin}" dari geoChipList yang
          sama (maks 4, terbanyak dulu). Bila belum ada bus
          terklasifikasi, dropdown hanya berisi "Semua arah jalan"
          + catatan (masih dimuat / tidak bisa dihitung). */}
      <div className="filter-block">
        <label htmlFor="geoSel">Arah jalan:</label>
        <select id="geoSel" value={filterGeo} onChange={(e) => setFilterGeo(e.target.value)}>
          <option value="ALL">Semua arah jalan</option>
          {geoChipList.map((g) => (
            <option key={g} value={g}>
              Ke {g}
            </option>
          ))}
        </select>
        {geoChipList.length === 0 && (
          <div className="small">
            {geoLoading
              ? "Arah jalan masih dimuat — detail rute patokan sedang diambil di latar belakang, tunggu beberapa detik."
              : "Arah jalan belum bisa dihitung dari data bus saat ini."}
          </div>
        )}
        {filterGeo !== "ALL" && geoHiddenUnknown > 0 && (
          <div className="small">
            {geoHiddenUnknown} bus arah jalan belum diketahui disembunyikan — kembali ke Semua arah
            jalan untuk melihatnya.
          </div>
        )}
      </div>

      {/* v1.2.13 — "Arah" tujuan juga kembali ke dropdown (konfirmasi
          Abdul 20:04 WIB: "Arah jalan sudah bener, tinggal Arah
          yang belum"). Sama seperti Arah jalan di v1.2.12: default
          "Semua arah", opsi "Arah {headsign/termini}" dari dirs
          yang sama, nilai filterDir dan logika filter TIDAK
          berubah — hanya bentuknya yang kembali ringkas. Dengan
          ini kedua filter arah kembali dropdown, chip hanya
          tersisa untuk "Rute patokan" (yang memang sedikit dan
          paling sering dipakai).
          v1.2.15 — di AKHIR dropdown ini ditambah opsi via pribadi
          (lihat viaDirection.ts): di Mampang "Arah Patra Kuningan",
          di Patra "Arah Mampang Prapatan". Nilainya "VIA:<kode>",
          bukan headsign, dan disaring dengan passesViaStop, bukan
          dengan pencocokan label tujuan. */}
      <div className="filter-block">
        <label htmlFor="dirSel">Arah:</label>
        <select id="dirSel" value={filterDir} onChange={(e) => setFilterDir(e.target.value)}>
          <option value="ALL">Semua arah</option>
          {dirs.map((d) => (
            <option key={d} value={d}>
              {isViaFilter(d) ? viaLabel(d, refStop.code) : `Arah ${d}`}
            </option>
          ))}
        </select>
        {isViaFilter(filterDir) && viaHiddenUnknown > 0 && (
          <div className="small">
            {viaHiddenUnknown} bus belum bisa dipastikan lewat {viaLabel(filterDir, refStop.code).replace("Arah ", "")}
            disembunyikan — detail rutenya belum dimuat atau arahnya tidak terklasifikasi.
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="app app-with-tab-bar" data-theme={theme}>
      <a className="skip-link" href="#bus-table">
        Lewati ke tabel bus
      </a>
      {/* v1.2.21 — judul + subjudul PINDAH KE BAWAH (perintah Abdul
          20:35 WIB, screenshot header ini): bagian atas halaman kini
          langsung panel Halte, tanpa judul di atas. v1.9.2 (M13, #13):
          .hero (h1) kini di DOM SEBELUM <main> (h2) agar urutan
          heading benar, tapi secara visual tetap di bawah daftar bus
          lewat `order` di index.css (main 1, .hero 2, footer 3). */}
      <div className="hero">
        <h1>Monitor Bus TJ — Live</h1>
        <p className="subtitle">Data live dari MQTT Transjakarta · Estimasi selalu berlabel sumber</p>
      </div>
      <main onTouchStart={onMainTouchStart} onTouchEnd={onMainTouchEnd}>
        {/* v1.10.3 (issue #31) — Rencana KEMBALI jadi slide carousel
            ke-4 (Halte/Rute/Koridor/Rencana); konten Rencana (daftar
            kartu + form + Detail) adalah anak ke-4 carousel. Panel
            TIDAK lagi disembunyikan saat Detail Rencana terbuka
            (v1.10.2 menyembunyikannya, tapi PlanSlide kini di dalam
            panel — menyembunyikan panel = menyembunyikan Detail);
            sebagai gantinya carousel dimatikan saat Detail terbuka
            (prop disabled) supaya pengguna tidak bisa geser keluar
            dari Detail. Daftar bus tetap disembunyikan saat Detail
            terbuka (di bawah). */}
        {/* v1.10.16 (issue #58) — carousel kartu pencarian diganti tab
            bar bawah tetap. Panel ini kini wadah pencarian/pemilih per
            tab (Rute/Koridor/Rencana; pencarian Halte mode daftar ada
            di kartu header peta). Layar-layar tetap
            ter-mount (yang non-aktif hidden) supaya state form/input
            tidak hilang saat pindah tab, sama seperti slide carousel
            dulu yang semua ter-mount. Panel disembunyikan di mode Halte
            Daftar (tanpa card atas; tetap ter-mount demi state
            Rencana). Detail Rencana
            terbuka = tab bar nonaktif (di bawah), pengguna tidak bisa
            keluar dari Detail. */}
        <section className="panel" aria-label="Pencarian" hidden={isHalteListMode}>
          {/* Pencarian halte di panel hanya untuk mode Halte non-daftar
              (tabel/peta Mode developer); mode daftar memakai pencarian
              di kartu header peta (v1.10.16). */}
          {!isHalteListMode && (
          <div className="tab-screen" hidden={cardIndex !== 0}>
            <RefSearch
              stopList={stopList}
              refStop={{ code: refStop.code, name: refStop.name, lat: refStop.lat, lon: refStop.lon, routes: refStop.routes, type: refStop.type }}
              onSelect={setRef}
              onLookupCode={lookupCode}
              onServerSearch={serverSearch}
              serverSearching={serverSearching}
              showServerSearchButton={false}
            />
          </div>
          )}
          <div className="tab-screen" hidden={cardIndex !== 1}>
            <RouteSearch routes={routeList} selected={selectedRoute} onSelect={selectRoute} routesSource={routeListSource} />
          </div>
          <div className="tab-screen" hidden={cardIndex !== 2}>
            <CorridorPicker selected={selectedCorridorId} onSelect={selectCorridor} />
          </div>
            <section id="rencana" aria-label="Rencana perjalanan" hidden={cardIndex !== 3}>
              <h2>Rencana</h2>
              <PlanSlide
                plans={plans}
                detailPlanId={detailPlanId}
                onOpenDetailPlan={openPlanDetail}
                onCloseDetailPlan={closePlanDetail}
                onSavePlan={savePlan}
                onDeletePlan={deletePlan}
                onReorderPlans={reorderPlans}
                stopList={stopList}
                routeList={routeList}
                routesSource={routeListSource}
                routeDetailsById={routeDetailsById}
                buses={planBuses}
                connected={connected}
                onSelectBus={openDetail}
                now={now}
                onLookupCode={lookupCode}
                onServerSearch={serverSearch}
                serverSearching={serverSearching}
              />
            </section>
          {/* v1.2.20 — tombol lipatan filter HANYA panah (revisi Abdul
              20:32 WIB): ▾ = filter tersembunyi, ketuk untuk tampil;
              ▴ = filter tampil, ketuk untuk sembunyi.
              v1.9.2 (M2) — tambah label teks "Filter" (disetujui lewat
              Q1 Gelombang 2): fungsi tombol kini terbaca tanpa
              mengetuk; menimpa keputusan v1.2.20 yang panah saja.
              aria-label + aria-expanded dipertahankan.
              v1.10.3 — tombol Filter disembunyikan di slide Rencana
              (Rencana tidak punya filter; panel filter pun disembunyikan
              di bawah). */}
          {/* v1.10.14 (issue #54, Opsi B) — tombol Filter mode Halte
              Daftar pindah ke ujung baris chip di sheet; di sini
              tombol hanya untuk mode Rute/Koridor/Tabel. */}
          {!isPlanMode && !isHalteListMode && (
          <div className="btn-row">
            <button
              type="button"
              className="btn"
              aria-expanded={filtersOpen}
              aria-label={filtersOpen ? "Sembunyikan filter" : "Tampilkan filter"}
              onClick={toggleFilters}
            >
              Filter {filtersOpen ? "▴" : "▾"}
            </button>
          </div>
          )}
          {/* v1.10.14 (issue #54, Opsi B) — panel lanjutan Halte:
              di mode Halte Daftar isinya pindah ke sheet (di bawah
              baris chip); di sini hanya untuk tampilan Tabel —
              kondisi saling lepas dengan sheet, hanya satu yang
              ter-mount. Blok chip "Rute patokan" dihapus dari panel
              (chip kini di baris chip sheet); panel arah + info rute
              juga pindah ke sheet. */}
          {filtersOpen && !isRouteMode && !isCorridorMode && !isPlanMode && !isHalteListMode && halteFilterPanel}
          {/* v1.3.0 mode rute — filter: HANYA Arah (headsign rute),
              sesuai rekomendasi untuk pertanyaan 4 Abdul (20:47 WIB):
              Rute patokan / Arah jalan / Via semuanya patokan-spesifik
              dan tidak berarti tanpa patokan, jadi disembunyikan.
              Dropdown ini memakai id yang sama (dirSel) supaya tes dan
              label tetap konsisten; opsinya dari `dirs` mode rute. */}
          {filtersOpen && isRouteMode && (
            <div className="filter-block">
              <label htmlFor="dirSel">Arah:</label>
              <select id="dirSel" value={filterDir} onChange={(e) => setFilterDir(e.target.value)} disabled={!selectedRoute}>
                <option value="ALL">Semua arah</option>
                {dirs.map((d) => (
                  <option key={d} value={d}>
                    Arah {d}
                  </option>
                ))}
              </select>
              {!selectedRoute && <div className="small">Pilih rute dulu untuk melihat opsi arah.</div>}
            </div>
          )}
        </section>

        {!detailPlanId && !isPlanMode && (
        <section id="bus-table" aria-label={view === "list" ? "Daftar bus live" : "Tabel bus live"}>
          {/* v1.2.14 — judul daftar bus jadi nama patokan saja, atas
              perintah Abdul 20:09 WIB ("ininya 'Mampang Prapatan'
              aja"): tanpa awalan "Bus live — patokan" dan tanpa
              hitungan "(66 bus)". Hitungan bus tidak ditampilkan
              lagi di judul ini.
              v1.3.0 mode rute: judul = kode + nama panjang rute
              terpilih; tanpa rute terpilih judul = "Rute" dan daftar
              kosong dengan pesan pilih rute dulu (keputusan 20:47). */}
          {/* v1.3.1 — lingkaran sinyal di samping judul (perintah
              Abdul 20:57 WIB): hijau = tersambung live, kuning =
              tidak tersambung. Klik lingkaran = tampil/sembunyikan
              kontainer info koneksi di bawah judul (default
              tersembunyi). Judul sendiri tidak berubah. */}
          {/* v1.10.14 (issue #54, Opsi B) — mode Halte Daftar tidak
              lagi memakai baris judul lama: judul + conn-dot pindah
              ke kartu overlay di atas peta, info koneksi pindah ke
              dalam sheet. Mode lain (Rute/Koridor/Tabel) tetap di sini. */}
          {!isHalteListMode && (
            <>
          <div className="bus-heading-row">
            <h2>{isRouteMode ? (selectedRoute ? routeDisplay(selectedRoute) : "Rute") : isCorridorMode ? (selectedCorridorId ? `Koridor ${selectedCorridorId} — ${corridorLong(selectedCorridorId)}` : "Koridor") : refStop.name}</h2>
            <button
              type="button"
              className="conn-dot"
              aria-expanded={connInfoOpen}
              aria-label={connInfoOpen ? "Sembunyikan info koneksi" : "Tampilkan info koneksi"}
              title={connected ? "Tersambung live" : "Tidak tersambung"}
              onClick={toggleConnInfo}
            >
              <span
                className="conn-dot-visual"
                style={{ backgroundColor: connected ? "var(--color-live)" : "var(--color-stale)" }}
                aria-hidden="true"
              />
            </button>
          </div>
          {connInfoBox}
            </>
          )}
          {/* v1.2.17 — tombol Daftar/Tabel PINDAH ke Mode developer
              (perintah Abdul 20:24 WIB, screenshot tombol ini).
              Daftar bus di panel utama kini selalu memakai tampilan
              yang tersimpan di tjView (default Daftar, kartu gelap),
              dan hanya bisa diganti lewat Mode developer di bawah. */}
          {isRouteMode && !selectedRoute ? (
            <p className="small">Pilih rute dulu di kartu Rute di atas untuk melihat bus live rute tersebut.</p>
          ) : isCorridorMode && !selectedCorridorId ? (
            <p className="small">Pilih koridor dulu di kartu Koridor di atas untuk melihat peta live koridor tersebut.</p>
          ) : isCorridorMode ? (
            /* v1.9.0 — peta koridor (mode Koridor, perintah Abdul
                4 Des 2026): pemilih di kartu Koridor, peta di sini
                (bukan daftar bus di bawah map). Bus = rows (rute
                utama koridor), halte = halte koridor dari detail
                rute; + garis rute per arah (revisi 22:14 WIB);
                tanpa follow/"Jadikan patokan".
                REVISI 22:14 WIB — cabang ini MENDAHULUI view "map":
                bila tjView="map" tersimpan (peta dev semua-halte),
                cabang view di bawah sempat menelan peta koridor dan
                menampilkan SEMUA 403 halte (laporan Abdul 22:13 WIB,
                screenshot Velodrome H00258P di peta Koridor 6).
                Peta koridor adalah isi mode Koridor — view tidak
                berlaku di sini. */
            corridorRefStop ? (
              <LiveMap
                scope="corridor"
                buses={rows}
                stops={corridorStopsList}
                refStop={corridorRefStop}
                savedRefStop={refStop}
                now={now}
                theme={theme}
                routeLines={corridorLines}
                routeLineColor={corridorLineColor}
                onViewportChange={handleViewportChange}
                onMyLocationChange={handleMyLocationChange}
                onSelectBus={openDetail}
                onMakeRef={setRef}
              />
            ) : // v1.9.2 (M8) — koridor dipilih tapi detail belum tiba:
            // tampilkan teks loading (bukan area kosong). Bila fetch
            // gagal, loading=false -> tidak ada teks DAN tidak ada
            // peta (keputusan terkunci issue #4).
            selectedCorridorId && !selectedCorridorDetail && corridorDetailLoading ? (
              <p className="small">Memuat peta rute…</p>
            ) : null
          ) : view === "map" ? (
            <LiveMap
              buses={mapBuses.shown}
              stops={stopList}
              refStop={effectiveMapRef}
              savedRefStop={refStop}
              now={now}
              theme={theme}
              totalInViewport={mapBuses.total}
              mapCap={300}
              onViewportChange={handleViewportChange}
              onMyLocationChange={handleMyLocationChange}
              onSelectBus={openDetail}
              onMakeRef={setRef}
            />
          ) : view === "list" ? (
            isHalteListMode ? (
              /* v1.10.14 (issue #54, Opsi B) — peta full 50vh + bottom
                 sheet: peta tetap isinya (LiveMap scope refStop), header
                 daftar jadi kartu mengambang di atas peta, daftar bus
                 jadi sheet yang menumpang 24 px (handle drag/ketuk,
                 2 posisi, tersimpan tjHalteSheet). */
              <div className="halte-sheet-map" style={{ "--halte-map-h": halteMapH } as React.CSSProperties}>
                {/* v1.8.0 — peta halte patokan (mode normal, perintah
                    Abdul 4 Des 2026, "kaya di halaman detail bus"):
                    menempel di atas daftar, daftar tetap di bawah.
                    Hanya mode patokan (bukan mode Rute) dan hanya
                    tampilan Daftar. Bus = rows.
                    v1.9.0 (issue #3, opsi B): halte = patokan + SEMUA
                    halte di sepanjang rute-rute patokan + garis tiap
                    rute (satu warna per rute); tanpa follow/"Jadikan
                    patokan"; fit tetap patokan + bus. */}
                <LiveMap
                  scope="refStop"
                  buses={rows}
                  stops={refStopStops}
                  refStop={refStop}
                  savedRefStop={refStop}
                  now={now}
                  theme={theme}
                  routeLines={refStopLines.lines}
                  routeLineColors={refStopLines.colors}
                  onViewportChange={handleViewportChange}
                  onMyLocationChange={handleMyLocationChange}
                  onSelectBus={openDetail}
                  onMakeRef={setRef}
                />
                <div className="halte-map-header-wrap" ref={halteHeaderWrapRef}>
                  {headerSearchOpen ? (
                    <div
                      className="halte-map-header halte-map-header-search"
                      onKeyDownCapture={(e) => {
                        if (e.key === "Escape") setHeaderSearchOpen(false);
                      }}
                      onBlur={(e) => {
                        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                        const input = e.currentTarget.querySelector("input");
                        // Tutup hanya bila kolom kosong / sudah kembali ke
                        // tampilan patokan (perilaku revert RefSearch);
                        // ketikan yang belum diterapkan tidak dipaksa tutup.
                        if (!input?.value || input.value === refDisplay(refStop)) setHeaderSearchOpen(false);
                      }}
                    >
                      <RefSearch
                        stopList={stopList}
                        refStop={{ code: refStop.code, name: refStop.name, lat: refStop.lat, lon: refStop.lon, routes: refStop.routes, type: refStop.type }}
                        onSelect={(stop) => {
                          setRef(stop);
                          setHeaderSearchOpen(false);
                        }}
                        onLookupCode={lookupCode}
                        onServerSearch={serverSearch}
                        serverSearching={serverSearching}
                        showServerSearchButton={false}
                      />
                    </div>
                  ) : (
                    <div
                      className="halte-map-header"
                      role="button"
                      tabIndex={0}
                      aria-label={`Cari halte, patokan sekarang ${refStop.name}`}
                      onClick={() => setHeaderSearchOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setHeaderSearchOpen(true);
                        }
                      }}
                    >
                      <div className="halte-map-header-name">
                        <h2>{refStop.name}</h2>
                        <span className="halte-map-header-search-icon" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-3.8-3.8" />
                          </svg>
                        </span>
                      </div>
                      <div className="halte-map-header-status">
                        <button
                          type="button"
                          className="conn-dot"
                          aria-expanded={connInfoOpen}
                          aria-label={connInfoOpen ? "Sembunyikan info koneksi" : "Tampilkan info koneksi"}
                          title={connected ? "Tersambung live" : "Tidak tersambung"}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleConnInfo();
                          }}
                        >
                          <span
                            className="conn-dot-visual"
                            style={{ backgroundColor: connected ? "var(--color-live)" : "var(--color-stale)" }}
                            aria-hidden="true"
                          />
                        </button>
                        <span className="halte-map-header-label">{connected ? "Live" : "Tidak tersambung"}</span>
                      </div>
                    </div>
                  )}
                </div>
                <section className="halte-sheet" aria-label={`Daftar bus menuju ${refStop.name}`}>
                  <button
                    type="button"
                    className="halte-sheet-handle"
                    aria-expanded={halteSheet === "list" || halteSheet === "full"}
                    aria-label={
                      {
                        collapsed: "Pindah sheet ke peta",
                        map: "Pindah sheet ke daftar",
                        list: "Pindah sheet ke penuh",
                        full: "Pindah sheet ke rebah",
                      }[halteSheet]
                    }
                    onPointerDown={onHandlePointerDown}
                    onPointerMove={onHandlePointerMove}
                    onPointerUp={onHandlePointerUp}
                    onClick={onHandleClick}
                  >
                    <span className="halte-sheet-handle-grip" aria-hidden="true" />
                  </button>
                  {connInfoBox}
                  {/* v1.10.16 (issue #58) — judul + subjudul sheet dihapus;
                      sheet mulai dari handle lalu baris chip rute. */}
                  {/* v1.10.14 (issue #54, D8) — baris chip rute di dalam
                      sheet, selalu terlihat (bukan di balik Filter):
                      "Semua" + satu chip per rute patokan (seed +
                      live-only). BUKAN pill gabungan seperti mockup B.
                      Tombol Filter compact di ujung kanan baris, tidak
                      ikut scroll. */}
                  <div className="halte-route-chips-row">
                    <div className="halte-route-chips" role="group" aria-label="Filter rute patokan">
                      <button
                        type="button"
                        className={"chip" + (filterRoute === "ALL" ? " chip-sel" : "")}
                        aria-pressed={filterRoute === "ALL"}
                        aria-label="Semua rute"
                        onClick={() => void onChip("ALL")}
                      >
                        Semua rute
                      </button>
                      {/* v1.3.3 — chip dari rute patokan EFEKTIF (seed +
                          rute terbukti live). Chip rute live-only diberi
                          border hijau + title penjelas, supaya jelas itu
                          bukan dari seed, melainkan terbukti dari pesan live. */}
                      {patokanRoutesInfo.all.map((r) => {
                        const info = ROUTE_INFO[r];
                        const bg = info ? "#" + String(info.color).replace("#", "") : undefined;
                        const fg = info ? "#" + String(info.text || "FFFFFF").replace("#", "") : undefined;
                        const isLiveOnly = patokanRoutesInfo.liveOnly.includes(r);
                        return (
                          <button
                            key={r}
                            type="button"
                            className={"chip" + (filterRoute === r ? " chip-sel" : "") + (isLiveOnly ? " chip-live" : "")}
                            aria-pressed={filterRoute === r}
                            aria-label={`Filter rute ${r}`}
                            title={isLiveOnly ? `${info?.long || r} — terbukti live lewat patokan (belum ada di daftar seed)` : info?.long || r}
                            onClick={() => void onChip(r)}
                          >
                            <span className="route-badge" style={bg ? { background: bg, color: fg } : undefined}>
                              {r}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      className="btn halte-filter-btn"
                      aria-expanded={filtersOpen}
                      aria-label={filtersOpen ? "Sembunyikan filter" : "Tampilkan filter"}
                      onClick={toggleFilters}
                    >
                      Filter {filtersOpen ? "▴" : "▾"}
                    </button>
                  </div>
                  {filtersOpen && halteFilterPanel}
                  {routeDetail && filterRoute !== "ALL" && (
                    <RouteDirectionsPanel detail={routeDetail} refCode={refStop.code} refName={refStop.name} />
                  )}
                  {routePanel && (
                    <div
                      className="route-panel"
                      style={
                        routePanel.banner?.bg
                          ? { background: routePanel.banner.bg, color: routePanel.banner.fg || undefined }
                          : undefined
                      }
                    >
                      {routePanel.banner && <div>{routePanel.banner.text}</div>}
                      {routePanel.info && <div className="small">{routePanel.info}</div>}
                      {!routePanel.banner && !routePanel.info && <div className="small">Tidak ada info rute.</div>}
                    </div>
                  )}
                  {/* v1.10.16 (issue #58) — sheet Halte filter "Semua rute":
                      maksimal 10 bus pertama (setelah sort+filter yang
                      sudah ada). Filter rute tertentu tetap semua;
                      marker peta + daftar mode lain tidak berubah. */}
                  <BusList rows={filterRoute === "ALL" ? rows.slice(0, 10) : rows} emptyState={emptyState} refStop={refStop} now={now} stopListType={stopListType} dirText={dirText} routeMode={isRouteMode} onSelect={openDetail} />
                </section>
              </div>
            ) : (
              <>
              {/* v1.9.0 (issue #4) — peta rute (mode Rute): halte rute
                  + garis + bus rute, cermin peta Koridor. Hanya bila
                  detail rute termuat; tanpa detail -> tidak ada peta
                  (daftar di bawah tetap jalan). Tanpa baris ETA di
                  kartu bus (seperti koridor), tanpa follow/"Jadikan
                  patokan". */}
              {isRouteMode && selectedRouteDetail && routeRefStop && (
                <LiveMap
                  scope="route"
                  buses={rows}
                  stops={routeStopsList}
                  refStop={routeRefStop}
                  savedRefStop={refStop}
                  now={now}
                  theme={theme}
                  routeLines={routeLines}
                  routeLineColor={routeLineColor}
                  onViewportChange={handleViewportChange}
                  onMyLocationChange={handleMyLocationChange}
                  onSelectBus={openDetail}
                  onMakeRef={setRef}
                />
              )}
              {/* v1.9.2 (M8) — rute dipilih tapi detail belum tiba:
                  teks loading di area peta (bukan area kosong).
                  Bila fetch gagal, loading=false -> tidak ada teks
                  DAN tidak ada peta (keputusan terkunci issue #4). */}
              {isRouteMode && selectedRoute && !selectedRouteDetail && routeDetailLoading && (
                <p className="small">Memuat peta rute…</p>
              )}
              <BusList rows={rows} emptyState={emptyState} refStop={refStop} now={now} stopListType={stopListType} dirText={dirText} routeMode={isRouteMode} onSelect={openDetail} />
              </>
            )
          ) : (
            <BusTable rows={rows} emptyState={emptyState} refStop={refStop} hiddenCols={hiddenCols} now={now} stopListType={stopListType} dirText={dirText} routeMode={isRouteMode || isCorridorMode} onRowClick={openDetail} />
          )}
          {(mapActive ? mapBuses.total : rows.length) === 0 && !emptyState && !(isRouteMode && !selectedRoute) && !(isCorridorMode && !selectedCorridorId) && (
            <p className="small">
              {/* v1.9.2 (M9) — kata-kata baru disetujui Abdul (Q6):
                  tidak lagi menyuruh "Hubungkan live" (tombol itu
                  tidak ada di mode normal); penyebab kosong yang
                  jujur adalah jaringan / menunggu pesan pertama. */}
              {isRouteMode
                ? `Belum ada bus live rute ${selectedRouteCode} — menunggu pesan pertama. Bila tetap kosong, periksa koneksi internet; info koneksi ada di titik di samping judul.`
                : isCorridorMode
                  ? `Belum ada bus live koridor ${selectedCorridorId} — menunggu pesan pertama. Bila tetap kosong, periksa koneksi internet; info koneksi ada di titik di samping judul.`
                  : "Belum ada data bus — menunggu pesan pertama. Bila tetap kosong, periksa koneksi internet; info koneksi ada di titik di samping judul."}
            </p>
          )}
        </section>
        )}

        {devMode && (
          <section className="panel" aria-label="Mode developer">
            <h2>Mode developer — koneksi, token, dan log</h2>
            {/* v1.2.14 — pindahan dari header (garis hijau Abdul
                20:11 WIB): status koneksi, Hubungkan/Putuskan, dan
                info topik/layar hanya ada di sini. */}
            <p className="status" role="status">
              {connStatus}
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={startMqtt} disabled={connected}>
                Hubungkan (persis aplikasi)
              </button>
              <button type="button" className="btn" onClick={stopMqtt} disabled={!connected}>
                Putuskan
              </button>
            </div>
            <p className="small">
              Topik aktif: {topicsInfo.count} (level area {areaLevel}, sumber:{" "}
              {topicsInfo.source === "dynamic"
                ? "dinamis dari POST /v1/bus"
                : topicsInfo.source === "route-fallback"
                  ? "fallback topik rute (POST gagal/kosong)"
                  : topicsInfo.source === "corridor"
                    ? "topik koridor"
                    : topicsInfo.source === "plan"
                      ? "topik rencana"
                      : topicsInfo.source === "map"
                        ? "peta + patokan (topik viewport)"
                        : "hardcode"}
              ) · Layar: {breakpoint}
            </p>
            {/* v1.2.17 — pindahan dari atas daftar bus (perintah
                Abdul 20:24 WIB): opsi Daftar/Tabel hanya ada di
                sini. Pilihan tetap tersimpan di tjView, jadi panel
                utama memakai tampilan terakhir yang dipilih. */}
            <h3>Tampilan bus</h3>
            <div className="btn-row view-toggle" role="group" aria-label="Tampilan bus">
              <button
                type="button"
                className={view === "list" ? "btn btn-primary" : "btn"}
                aria-pressed={view === "list"}
                onClick={() => changeView("list")}
              >
                Daftar
              </button>
              <button
                type="button"
                className={view === "table" ? "btn btn-primary" : "btn"}
                aria-pressed={view === "table"}
                onClick={() => changeView("table")}
              >
                Tabel
              </button>
              <button
                type="button"
                className={view === "map" ? "btn btn-primary" : "btn"}
                aria-pressed={view === "map"}
                onClick={() => changeView("map")}
              >
                Peta
              </button>
            </div>
            {/* v1.2.14 — pindahan dari panel utama (garis oren di
                screenshot Abdul 20:09 WIB): "Cari nama via server"
                dan "Segarkan metadata patokan" hanya ada di sini.
                Pencarian server memakai input di bawah ini (bukan
                input panel utama lagi); hasilnya ditambahkan ke
                daftar halte, lalu bisa dipilih lewat input "Halte"
                di panel utama. */}
            <h3>Halte (lanjutan)</h3>
            <div className="filter-block">
              <label htmlFor="devServerSearch">Cari nama via server:</label>
              <div className="ref-row">
                <input
                  id="devServerSearch"
                  type="text"
                  value={devServerQuery}
                  autoComplete="off"
                  placeholder="Nama halte"
                  onChange={(e) => setDevServerQuery(e.target.value)}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => void serverSearch(devServerQuery)}
                  disabled={serverSearching}
                >
                  Cari nama via server
                </button>
              </div>
              <div className="btn-row">
                <button type="button" className="btn" onClick={() => void refreshRefMetadata()}>
                  Segarkan metadata patokan
                </button>
              </div>
              {actionStat && <p className="small">{actionStat}</p>}
            </div>
            <h3>Pengaturan (area, noise, kolom)</h3>
            <div className="filter-block">
              <label htmlFor="areaSel">Level luas area:</label>
              <select id="areaSel" value={areaLevel} onChange={(e) => changeArea(Number(e.target.value) as AreaLevel)}>
                <option value={1}>1 — Mampang/Blok M/Duren Tiga (21 topik)</option>
                <option value={2}>2 — Lebar (48 topik)</option>
                <option value={3}>3 — Sangat lebar (120 topik)</option>
              </select>
              <label htmlFor="noiseSel">Level noise:</label>
              <select id="noiseSel" value={noiseLevel} onChange={(e) => changeNoise(Number(e.target.value) as NoiseLevel)}>
                <option value={1}>1 — hanya menuju patokan</option>
                <option value={2}>2 — menuju + belum terverifikasi</option>
                <option value={3}>3 — semua</option>
              </select>
            </div>
            <p className="small">
              Catatan: saat filter arah aktif, bus yang arahnya hanya diketahui dari segmen (bukan tujuan akhir) dan
              halte berikutnya bukan arah terpilih disembunyikan.
            </p>
            <div className="filter-block">
              <span className="filter-label">Kolom tampil:</span>
              <div className="col-toggles">
                {COLUMNS.map((label, idx) => {
                  const n = idx + 1;
                  return (
                    <label key={n} className="col-toggle">
                      <input type="checkbox" checked={!hiddenCols.has(n)} onChange={(e) => toggleCol(n, e.target.checked)} />{" "}
                      {label}
                    </label>
                  );
                })}
              </div>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setHiddenCols(new Set());
                    try {
                      localStorage.setItem("tjHiddenCols", "[]");
                    } catch {
                      /* abaikan */
                    }
                  }}
                >
                  Semua kolom
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const all = new Set(COLUMNS.map((_, i) => i + 1));
                    setHiddenCols(all);
                    try {
                      localStorage.setItem("tjHiddenCols", JSON.stringify([...all]));
                    } catch {
                      /* abaikan */
                    }
                  }}
                >
                  Tidak ada kolom
                </button>
              </div>
            </div>
            <p className="small">
              Token tidak pernah ditampilkan di sini. Broker: {brokerRef.current} · Port React dari halaman v13.26 (halaman
              HTML v13.26 tidak diubah oleh proyek ini) · Topik: {topicsInfo.count} (sumber: {topicsInfo.source}) · Bus
              tersimpan: {storeRef.current.buses.size} · Status: {connStatus}
            </p>
            <p className="small">
              Mode API:{" "}
              {DIRECT_MODE
                ? "langsung ke TJ (build APK, token guest hanya di memori app)"
                : "via backend NestJS (token guest hanya di memori server)"}
            </p>
            <h3>Kunci ETA server (eta_by_parent_stop_id) — kunci = parent_stop_id = kode publik</h3>
            <p className="small">
              Patokan saat ini: {refStop.name} — kode publik: {refStop.code}, stop_id internal (G, BUKAN kunci ETA):{" "}
              {refStop.internalId || "belum diketahui (resolve via API)"}.
            </p>
            {etaKeys.length === 0 ? (
              <p className="small">
                Belum ada kunci terlihat dari pesan live. Jalankan live, lalu lihat panel ini; bila sudah live tapi panel
                tetap kosong, berarti pesan live tidak membawa field eta_by_parent_stop_id.
              </p>
            ) : (
              <ul className="small">
                {etaKeys.map(([k, v]) => (
                  <li key={k}>
                    {k} —{" "}
                    {k.toUpperCase() === refStop.code.toUpperCase()
                      ? "COCOK kode publik"
                      : refStop.internalId && k.toUpperCase() === refStop.internalId.toUpperCase()
                        ? "sama dengan stop_id internal (G) — BUKAN kunci ETA"
                        : "tidak cocok dengan patokan saat ini"}{" "}
                    — {v.count}x, nilai terakhir {String(v.lastValue)}
                  </li>
                ))}
              </ul>
            )}
            <h3>Log</h3>
            <pre className="log">{logLines.slice(-100).join("\n")}</pre>
          </section>
        )}
      </main>

      <footer className="small">
        {/* v1.9.6 (#22) — dua baris footer ("Data live..." + "Versi
            aplikasi...") dihapus; footer kini hanya tombol Mode
            terang + Mode developer. */}
        {/* v1.2.14 — tombol Mode developer pindah ke paling bawah,
            atas klarifikasi Abdul 20:11 WIB ("tombol modenya
            maksudku"): tombol ini yang dipindah, bukan panelnya
            saja. Panel Mode developer tetap muncul di bawah daftar
            bus saat tombol ini ditekan. */}
        <FooterActions
          theme={theme}
          devMode={devMode}
          onToggleTheme={() => changeTheme(theme === "dark" ? "light" : "dark")}
          onDevClick={toggleDevMode}
        />
      </footer>
      <TabBar index={cardIndex} onChange={setCardIndex} disabled={!!detailPlanId} />
    </div>
  );
}

export default App;
