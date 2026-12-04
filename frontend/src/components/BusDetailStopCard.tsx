// Kartu detail singkat halte yang diklik di peta Detail Bus (v1.7.0).
// Komponen presentasional murni: info sudah dihitung stopCardInfo
// (lib/busDetail.ts) dari urutan halte arah + daftar upcoming — jadi
// ETA di kartu ini SAMA persis dengan angka di daftar Kedatangan Bus.
// Gaya dipakai ulang dari .live-map-card (kartu halte peta utama).
import { etaCellForMinutes, type BusRecord } from "../lib/bus";
import type { StopCardInfo, StopCardStatus } from "../lib/busDetail";

const STATUS_TEXT: Record<StopCardStatus, string> = {
  next: "Halte berikut",
  upcoming: "Akan datang",
  passed: "Sudah lewat",
  unknown: "Status tidak diketahui",
};

export interface BusDetailStopCardProps {
  info: StopCardInfo;
  bus: BusRecord;
  now: number;
  onClose: () => void;
  // Bila ada: tombol "Lihat di daftar kedatangan" (hanya untuk halte
  // yang masih ada di daftar mendatang).
  onShowInList?: (code: string) => void;
}

export function BusDetailStopCard({ info, bus, now, onClose, onShowInList }: BusDetailStopCardProps) {
  const c = info.etaMin !== null ? etaCellForMinutes(info.etaMin, bus.tsMs, now) : null;
  const etaText =
    !c || c.display === "none"
      ? "-"
      : c.display === "now"
        ? "Sekarang"
        : c.display === "minutes"
          ? `${c.etaInt} min · ${c.clock}`
          : c.display === "clockOnly"
            ? c.clock
            : "-";
  const inList = (info.status === "next" || info.status === "upcoming") && !!onShowInList;
  return (
    <div className="live-map-card" role="dialog" aria-label={`Detail halte ${info.name}`}>
      <div className="live-map-card-head">
        <strong>{info.name}</strong>
        <button type="button" className="btn live-map-card-close" aria-label="Tutup detail halte" onClick={onClose}>
          ×
        </button>
      </div>
      <dl className="live-map-card-rows">
        <div>
          <dt>Kode</dt>
          <dd>{info.code}</dd>
        </div>
        <div>
          <dt>ETA bus ini</dt>
          <dd>{etaText}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{STATUS_TEXT[info.status]}</dd>
        </div>
        <div>
          <dt>Urutan</dt>
          <dd>
            Halte ke-{info.index + 1} dari {info.total}
          </dd>
        </div>
        {info.isRef && (
          <div>
            <dt>Patokan</dt>
            <dd>Ya</dd>
          </div>
        )}
      </dl>
      {inList && (
        <button type="button" className="btn" onClick={() => onShowInList(info.code)}>
          Lihat di daftar kedatangan
        </button>
      )}
    </div>
  );
}
