import {
  COLUMNS,
  compass,
  dirToRef,
  distToRef,
  etaCell,
  fmtEstMin,
  isPinkBus,
  statusCell,
  type BusRecord,
  type StopRef,
} from "../lib/bus";
import { nextStopEta } from "../lib/routeMode";
import { routeBadge, stopTypeOf } from "./busCells";
import { StopIcon } from "./StopIcon";

function dirCellText(d: BusRecord["dir"], tripId?: string) {
  if (!d || !d.label)
    return (
      <>
        -<br />
        <span className="small">tidak ada di pesan</span>
      </>
    );
  // v1.3.3 — trip_id live ditampilkan di samping label bila ada.
  const label = tripId ? `${d.label} (${tripId})` : d.label;
  if (d.generic)
    return (
      <>
        {label}
        <br />
        <span className="small">segmen halte, bukan tujuan akhir</span>
      </>
    );
  // v13.11: subtitle "dari trip_headsign" dihapus (hanya nama tebal);
  // subtitle sumber lain ("dari direction") dipertahankan.
  if (d.src === "trip_headsign") return <b>{label}</b>;
  return (
    <>
      <b>{label}</b>
      <br />
      <span className="small">dari {d.src}</span>
    </>
  );
}

function etaCellNode(b: BusRecord, ref: StopRef, now: number, routeMode = false) {
  // v1.3.0 mode rute: kolom estimasi = ETA ke halte berikut, label
  // "Tiba di [halte berikut]".
  if (routeMode) {
    const c = nextStopEta(b, now);
    if (c.display === "none") return <>-</>;
    if (c.display === "now") return <span className={c.colorCls}>Sekarang</span>;
    const nextName = b.nextStop?.name || b.nextStop?.raw || "-";
    if (c.display === "clockOnly")
      return (
        <>
          <span className="small">Tiba di {nextName}</span>
          <br />
          <span className={c.colorCls}>{c.clock}</span>
          <br />
          <span className="small">{c.src}</span>
        </>
      );
    return (
      <>
        <span className="small">Tiba di {nextName}</span>
        <br />
        <span className={c.colorCls}>{c.bare ? `${c.etaInt}` : `${c.etaInt} min`}</span>
        {!c.bare && (
          <>
            <br />
            <span className="small">{c.clock}</span>
          </>
        )}
        <br />
        <span className="small">{c.src}</span>
      </>
    );
  }
  const c = etaCell(b, ref, now);
  if (c.display === "passed") return <>sudah lewat</>;
  if (c.display === "away") return <>menjauh dari {c.refName}</>;
  if (c.display === "none") return <>-</>;
  if (c.display === "now") return <span className={c.colorCls}>Sekarang</span>;
  if (c.display === "clockOnly")
    return (
      <>
        <span className="small">Perkiraan Kedatangan</span>
        <br />
        <span className={c.colorCls}>{c.clock}</span>
        <br />
        <span className="small">{c.src}</span>
      </>
    );
  // minutes: suffix "min" + jam hanya bila pesan membawa array stops (I.6)
  return (
    <>
      <span className="small">Perkiraan Kedatangan</span>
      <br />
      <span className={c.colorCls}>{c.bare ? `${c.etaInt}` : `${c.etaInt} min`}</span>
      {!c.bare && (
        <>
          <br />
          <span className="small">{c.clock}</span>
        </>
      )}
      <br />
      <span className="small">{c.src}</span>
    </>
  );
}

export interface BusTableProps {
  rows: BusRecord[];
  emptyState: boolean;
  refStop: StopRef;
  hiddenCols: Set<number>;
  now: number;
  stopListType: (code: string) => string | undefined;
  // v1.2.0: label arah hasil klasifikasi inbound/outbound, bila ada.
  dirText?: (b: BusRecord) => string | null;
  // v1.3.0 mode rute: jarak ke patokan tidak ada (-> "-"), estimasi
  // ke patokan diganti ETA ke halte berikut.
  routeMode?: boolean;
  // v1.4.0 — ketuk baris membuka Detail Bus (penangan yang sama
  // dengan kartu). Isi sel tidak berubah.
  onRowClick?: (b: BusRecord) => void;
}

export function BusTable({ rows, emptyState, refStop, hiddenCols, now, stopListType, dirText, routeMode = false, onRowClick }: BusTableProps) {
  const visible = (n: number) => !hiddenCols.has(n);
  return (
    <div className="table-wrap">
      <table className="bus-table">
        <thead>
          <tr>
            {COLUMNS.map((label, idx) => {
              const n = idx + 1;
              if (!visible(n)) return null;
              const text = routeMode
                ? n === 4
                  ? "Jarak"
                  : n === 10
                    ? "Tiba di halte berikut"
                    : label
                : n === 4
                  ? `Jarak ke ${refStop.name}`
                  : n === 10
                    ? `Estimasi ke ${refStop.name}`
                    : label;
              return <th key={n} scope="col">{text}</th>;
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const pos = b.lat !== undefined && b.lon !== undefined ? `${(+b.lat).toFixed(5)}, ${(+b.lon).toFixed(5)}` : "-";
            const dRef = routeMode ? undefined : distToRef(b.lat, b.lon, refStop);
            const jarak = dRef !== undefined ? `${dRef.toFixed(2)} km • ${dirToRef(+b.lat!, +b.lon!, refStop)}` : "-";
            const arah = b.bearing !== undefined ? `${compass(b.bearing)} (${b.bearing}°)` : "-";
            const timeHuman = new Date(b.tsMs).toLocaleTimeString("id-ID");
            const status = statusCell(b.tsMs, now);
            const prev = b.prevStop;
            const next = b.nextStop;
            const current =
              prev && next ? (
                <>
                  <StopIcon type={stopTypeOf(prev, stopListType)} />
                  {prev.name || prev.raw}{" "}
                  <span className="cur-next">
                    → <StopIcon type={stopTypeOf(next, stopListType)} />
                    {next.name || next.raw}
                  </span>
                </>
              ) : next ? (
                <>menuju {next.name || next.raw}</>
              ) : (
                <>-</>
              );
            const estNext =
              b.estNum !== null && b.estNum !== undefined ? (
                <>
                  {fmtEstMin(b.estNum)}
                  <br />
                  <span className="small">dari pesan</span>
                </>
              ) : b.est ? (
                <>{String(b.est).slice(0, 80)}</>
              ) : (
                <>-</>
              );
            return (
              <tr
                key={b.id}
                className={onRowClick ? "bus-row-clickable" : undefined}
                onClick={onRowClick ? () => onRowClick(b) : undefined}
                {...(onRowClick
                  ? {
                      role: "button" as const,
                      tabIndex: 0,
                      onKeyDown: (e: React.KeyboardEvent) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(b);
                        }
                      },
                    }
                  : {})}
              >
                {visible(1) && <td>{timeHuman}</td>}
                {visible(2) && (
                  <td>
                    {routeBadge(b.route || "?", b.routeColor, b.routeTextColor)}
                    {isPinkBus(b) && (
                      <span
                        className="bus-pink-badge"
                        title="Bus pink (livery bus_pink dari pesan live)"
                      >
                        pink
                      </span>
                    )}
                    <br />
                    {dirText?.(b) ? (
                      <>
                        <b>{dirText(b)}</b>
                        <br />
                        <span className="small">dari detail rute (bukan label pesan saja)</span>
                      </>
                    ) : (
                      dirCellText(b.dir, b.tripId)
                    )}
                    <br />
                    <span className="small">[{b.bodyNo || "-"}]</span>
                  </td>
                )}
                {visible(3) && <td>{pos}</td>}
                {visible(4) && <td>{jarak}</td>}
                {visible(5) && <td>{arah}</td>}
                {visible(6) && (
                  <td>
                    {prev ? (
                      <>
                        <StopIcon type={stopTypeOf(prev, stopListType)} />
                        {prev.code ? `${prev.code} — ` : ""}
                        {prev.name || prev.raw}
                      </>
                    ) : (
                      <>-</>
                    )}
                  </td>
                )}
                {visible(7) && <td>{current}</td>}
                {visible(8) && (
                  <td>
                    {next ? (
                      <>
                        <StopIcon type={stopTypeOf(next, stopListType)} />
                        {next.code ? `${next.code} — ` : ""}
                        {next.name || next.raw}
                      </>
                    ) : (
                      <>-</>
                    )}
                  </td>
                )}
                {visible(9) && <td>{estNext}</td>}
                {visible(10) && <td>{etaCellNode(b, refStop, now, routeMode)}</td>}
                {visible(11) && <td>{status.colorCls === "plain" ? status.label : <span className={status.colorCls}>{status.label}</span>}</td>}
              </tr>
            );
          })}
          {emptyState && (
            <tr>
              <td colSpan={11} className="small">
                Tidak ada bus yang lolos filter saat ini
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
