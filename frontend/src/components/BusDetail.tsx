import { useRef, useState } from "react";
import { etaCellForMinutes, type BusRecord, type StopRef } from "../lib/bus";
import { buildUpcomingStops, formatBusType, type UpcomingCtx } from "../lib/busDetail";
import type { AppTheme } from "../lib/mapStyle";
import { routeBadge, routeColors, stopTypeOf } from "./busCells";
import { BusDetailMap } from "./BusDetailMap";
import { StopIcon } from "./StopIcon";

// Halaman Detail Bus (v1.4.0) — dibuka dengan mengetuk kartu/baris bus,
// meniru halaman "Detail Bus" aplikasi TJ (riset 2 Nov 2026): pill rute
// + nomor bodi, kotak Tipe & Tujuan Akhir, lalu daftar "Kedatangan Bus"
// = halte sisa perjalanan dengan ETA server per halte. Data dibaca
// dari record bus yang sama di store (App meneruskan record live, atau
// snapshot terakhir + lost=true bila bus sudah hilang dari store).
// v1.6.0 — peta realtime bus ini + garis rute (BusDetailMap) di antara
// kotak info dan daftar kedatangan, meniru peta Detail Bus TJ resmi.
// v1.7.0 — halte di peta bisa diklik (kartu detail singkat) + tombol
// "Lihat di daftar kedatangan" di kartu: scroll ke baris halte itu
// dan baris berkedip 2 detik.
// Yang SENGAJA tidak ada: tombol Beri Aspirasi (fitur TJ, tidak ada
// tujuannya di sini) dan data penumpang (tidak ada di pesan live).
export interface BusDetailProps {
  bus: BusRecord;
  now: number;
  refStop: StopRef;
  stopName: UpcomingCtx["stopName"];
  stopListType: (code: string) => string | undefined;
  directions?: UpcomingCtx["directions"];
  // v1.9.2 (M12, #12) — tripId + sumber keyakinan arah (dari App,
  // hasil classifyBusDirection bus ini); null bila tidak ada.
  dirTripId?: string | null;
  dirConfidence?: string | null;
  lost?: boolean;
  theme: AppTheme;
  onBack: () => void;
  // v1.9.5 (#21) — diteruskan ke BusDetailMap: kartu halte memberi tahu
  // App apakah entry history-nya ada.
  onStopCardHistoryChange?: (hasEntry: boolean) => void;
}

function etaNode(etaMin: number | null, bus: BusRecord, now: number) {
  const c = etaCellForMinutes(etaMin, bus.tsMs, now);
  if (c.display === "none") return <span className="bus-detail-eta-value">-</span>;
  // Aturan TextEta yang sama seperti kartu: 0 -> "Sekarang" TANPA label.
  if (c.display === "now") return <span className={`bus-detail-eta-value ${c.colorCls}`}>Sekarang</span>;
  if (c.display === "clockOnly")
    return (
      <>
        <span className="bus-detail-eta-label">Perkiraan Kedatangan</span>
        <span className={`bus-detail-eta-value ${c.colorCls}`}>{c.clock}</span>
      </>
    );
  return (
    <>
      <span className="bus-detail-eta-label">Perkiraan Kedatangan</span>
      <span className={`bus-detail-eta-value ${c.colorCls}`}>{c.etaInt} min</span>
      <span className="bus-detail-eta-clock">{c.clock}</span>
    </>
  );
}

export function BusDetail({ bus, now, refStop, stopName, stopListType, directions, lost = false, theme, onBack, onStopCardHistoryChange }: BusDetailProps) {
  const rc = routeColors(bus.route || "?", bus.routeColor, bus.routeTextColor);
  const typeText = formatBusType(bus.type);
  const headText = (bus.tripHead || "").trim().toUpperCase();
  const upcoming = buildUpcomingStops(bus, { stopName, directions, refCode: refStop.code });
  // v1.7.0 — baris daftar yang sedang ditunjuk dari kartu halte peta:
  // berkedip 2 detik supaya mata langsung menemukan barisnya.
  const [flashCode, setFlashCode] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const showStopInList = (code: string) => {
    const row = document.querySelector(`[data-stop-code="${code}"]`);
    if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashCode(code);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashCode(null), 2000);
  };
  return (
    <div className="bus-detail">
      <div className="bus-detail-header">
        <button type="button" className="btn bus-detail-back" aria-label="Kembali" onClick={onBack}>
          ‹
        </button>
        {/* v1.9.2 (M15, #13) — view detail kini punya h1 sendiri
            (sebelumnya hanya h2, dan main return punya h1-nya sendiri);
            tampilan tidak berubah (judul distil .bus-detail-title). */}
        <h1 className="bus-detail-title">Detail Bus</h1>
      </div>
      {lost && (
        <p className="small bus-detail-lost">
          Bus tidak lagi terlacak — menampilkan data terakhir yang diterima.
        </p>
      )}
      <div className="bus-detail-ident">
        {routeBadge(bus.route || "?", bus.routeColor, bus.routeTextColor)}
        <span className="bus-card-body" style={rc ? { background: rc.bg, color: rc.fg } : undefined}>
          {bus.bodyNo || "-"}
        </span>
      </div>
      {(typeText || headText) && (
        <div className="bus-detail-info">
          {typeText && (
            <div className="bus-detail-box">
              <div className="bus-detail-box-label">Tipe</div>
              <div className="bus-detail-box-value">{typeText}</div>
            </div>
          )}
          {headText && (
            <div className="bus-detail-box">
              <div className="bus-detail-box-label">Tujuan Akhir</div>
              <div className="bus-detail-box-value">{headText}</div>
            </div>
          )}
        </div>
      )}
      <BusDetailMap bus={bus} theme={theme} upcoming={upcoming} refCode={refStop.code} now={now} onShowInList={showStopInList} onStopCardHistoryChange={onStopCardHistoryChange} />
      <h3 className="bus-detail-section">Kedatangan Bus</h3>
      <p className="small">
        Waktu kedatangan bus dapat bervariasi tergantung pada kondisi lalu lintas, kondisi bus, dan koneksi
        internet.
      </p>
      {upcoming.length === 0 ? (
        <p className="small">Data kedatangan belum tersedia untuk bus ini.</p>
      ) : (
        <div className="bus-detail-list">
          {upcoming.map((s, i) => (
            <div
              className={`bus-detail-row${s.isRef ? " bus-detail-row-ref" : ""}${flashCode && flashCode.toUpperCase() === s.code.toUpperCase() ? " bus-detail-row-flash" : ""}`}
              key={`${s.code}-${i}`}
              data-stop-code={s.code}
            >
              <div className="bus-detail-stop">
                <StopIcon type={stopTypeOf({ code: s.code }, stopListType)} />
                <span className="bus-detail-stop-name">{s.name}</span>
                {s.isRef && <span className="bus-detail-ref-tag">Patokan</span>}
                {/* v1.10.5 (issue #35) — halte yang muncul dua kali:
                    pertama PENURUNAN (bus tiba), kedua PENAIKAN (bus
                    berangkat lagi). Hanya bila peran diketahui. */}
                {s.role === "pickup" && (
                  <span className="bus-detail-role-tag bus-detail-role-pickup">PENAIKAN</span>
                )}
                {s.role === "dropoff" && (
                  <span className="bus-detail-role-tag bus-detail-role-dropoff">PENURUNAN</span>
                )}
              </div>
              <div className="bus-detail-eta">{etaNode(s.etaMin, bus, now)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
