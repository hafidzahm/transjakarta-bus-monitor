import { etaCell, etaSrcAge, isPinkBus, isRefStop, serverEtaForRef, type BusRecord, type StopRef } from "../lib/bus";
import { nextStopEta } from "../lib/routeMode";
import { routeBadge, routeColors, stopTypeOf } from "./busCells";
import { StopIcon } from "./StopIcon";

// Tampilan kartu default (dark, meniru kartu aplikasi TJ): pill rute + nomor
// bus, blok ETA di kanan, chip arah, dan halte sebelum -> berikut. Logika ETA
// sama persis dengan tabel (etaCell): server > live > estimasi, 0 -> Sekarang.
//
// v1.2.3 — tata letak kartu diubah atas 3 revisi Abdul (screenshot 6U
// MBT-240604, 27 Okt 2026), tanpa mengubah logika ETA, data, atau warna:
//   Rev 1 (kotak pink): chip arah ("Pasar Minggu") tadinya di bawah seluruh
//     baris atas, karena tinggi baris atas = tinggi blok ETA (4 baris), jadi
//     di kiri bawah pill rute/nomor ada ruang kosong. Sekarang chip arah
//     masuk ke kolom kiri, tepat di bawah pill rute/nomor, sejajar ETA.
//   Rev 2 (kotak biru, dikonfirmasi Abdul "Transvision -> / Tegal Mampang"):
//     halte tidak lagi satu baris mendatar "prev → next", melainkan 2 baris
//     bertumpuk: baris 1 halte saat ini diakhiri panah, baris 2 halte berikut.
//   Rev 3 (kotak merah): keterangan sumber ETA ("ETA server (dari pesan
//     live)") tadinya baris ke-4 di dalam kolom ETA, terjepit oleh baris
//     atas. Sekarang sumber dipindah ke baris bawah kartu, kolom kanan,
//     dengan ruang sendiri sebesar kotak merah itu: rata kanan, sejajar
//     dengan baris halte di kiri, dan lebarnya tidak lagi diperebutkan
//     teks halte. Hasil gabungan: kartu jadi grid 2 baris — baris atas:
//     (pill + arah) | (ETA utama); baris bawah: (halte 2 baris) | (sumber
//     ETA). Kartu justru lebih pendek dari sebelumnya, karena arah dan
//     sumber tidak lagi menambah baris berurutan di bawah ETA.
//
// v1.10.14 (issue #54, Q3) — Rev 2 di atas DIBALIK atas perintah Abdul:
//   halte kembali satu baris mendatar "prev → next" (juga di mode Rute,
//   komponen BusList bersama); bila nama halte panjang, baris boleh wrap
//   (.bus-card-stop-row sudah flex-wrap). Grid kartu tetap 2 baris.
function etaMain(b: BusRecord, ref: StopRef, now: number, routeMode = false) {
  // v1.3.0 mode rute: ETA ke halte BERIKUT, label "Tiba di [halte
  // berikut]" (disetujui Abdul 20:47 WIB) — bukan "Perkiraan
  // Kedatangan" ke patokan, karena tidak ada patokan di mode rute.
  if (routeMode) {
    const c = nextStopEta(b, now);
    if (c.display === "none") return <span className="bus-card-eta-value bus-card-eta-muted">-</span>;
    if (c.display === "now") return <span className={`bus-card-eta-value ${c.colorCls}`}>Sekarang</span>;
    const nextName = b.nextStop?.name || b.nextStop?.raw || "-";
    if (c.display === "clockOnly")
      return (
        <>
          <span className={`bus-card-eta-label ${c.colorCls}`}>Tiba di {nextName}</span>
          <span className={`bus-card-eta-value ${c.colorCls}`}>{c.clock}</span>
        </>
      );
    return (
      <>
        <span className={`bus-card-eta-label ${c.colorCls}`}>Tiba di {nextName}</span>
        <span className={`bus-card-eta-value ${c.colorCls}`}>{c.bare ? `${c.etaInt}` : `${c.etaInt} min`}</span>
        {!c.bare && <span className="bus-card-eta-clock">{c.clock}</span>}
      </>
    );
  }
  const c = etaCell(b, ref, now);
  if (c.display === "passed")
    return <span className="bus-card-eta-value bus-card-eta-muted">sudah lewat</span>;
  if (c.display === "away")
    return <span className="bus-card-eta-value bus-card-eta-muted">menjauh dari {c.refName}</span>;
  if (c.display === "none") return <span className="bus-card-eta-value bus-card-eta-muted">-</span>;
  if (c.display === "now") return <span className={`bus-card-eta-value ${c.colorCls}`}>Sekarang</span>;
  if (c.display === "clockOnly")
    return (
      <>
        <span className={`bus-card-eta-label ${c.colorCls}`}>Perkiraan Kedatangan</span>
        <span className={`bus-card-eta-value ${c.colorCls}`}>{c.clock}</span>
      </>
    );
  return (
    <>
      <span className={`bus-card-eta-label ${c.colorCls}`}>Perkiraan Kedatangan</span>
      <span className={`bus-card-eta-value ${c.colorCls}`}>{c.bare ? `${c.etaInt}` : `${c.etaInt} min`}</span>
      {!c.bare && <span className="bus-card-eta-clock">{c.clock}</span>}
    </>
  );
}

// v1.9.2 (M10, #12) — baris sumber ETA ditempel umur data saat pesan
// basi (>15 detik): "ETA server (dari pesan live) · 20 detik lalu".
// Saat segar, sumber tampil apa adanya. Format ETA TIDAK berubah.
// v1.10.14 (issue #54, Q4) — kartu "Sekarang" juga dapat baris
// freshness. PENYIMPANGAN dari plan: etaCell/nextStopEta TIDAK
// membawa src untuk display "now" (dan lib/bus.ts tidak disentuh),
// jadi sumber diturunkan di sini dari data bus dengan prioritas yang
// sama seperti etaRef: server (eta_by_parent_stop_id) > live (estNum
// ke patokan) — bila keduanya tidak ada (perkiraan/jadwal), baris
// freshness disembunyikan daripada menampilkan sumber yang salah.
function etaSrc(b: BusRecord, ref: StopRef, now: number, routeMode = false): string | null {
  if (routeMode) {
    const c = nextStopEta(b, now);
    if (c.display === "now") {
      // Mode rute: ETA ke halte berikut; "now" di sini hanya bisa dari
      // server (nextStopEta hanya memakai estNum bila > 0).
      const next = b.nextStop;
      if (next?.code && serverEtaForRef(b, { code: next.code, name: next.name || next.raw }) !== null)
        return etaSrcAge("ETA server (dari pesan live)", b.tsMs, now);
      return null;
    }
    if (c.display === "minutes" || c.display === "clockOnly") return etaSrcAge(c.src || null, b.tsMs, now);
    return null;
  }
  const c = etaCell(b, ref, now);
  if (c.display === "now") {
    if (serverEtaForRef(b, ref) !== null) return etaSrcAge("ETA server (dari pesan live)", b.tsMs, now);
    if (isRefStop(b.nextStop, ref) && b.estNum !== null && b.estNum !== undefined)
      return etaSrcAge("ETA live dari pesan", b.tsMs, now);
    return null;
  }
  if (c.display === "minutes" || c.display === "clockOnly") return etaSrcAge(c.src || null, b.tsMs, now);
  return null;
}

export interface BusListProps {
  rows: BusRecord[];
  emptyState: boolean;
  refStop: StopRef;
  now: number;
  stopListType: (code: string) => string | undefined;
  // v1.2.0: label arah hasil klasifikasi inbound/outbound, bila ada.
  // Null = pakai label lama dari pesan live.
  dirText?: (b: BusRecord) => string | null;
  // v1.3.0 mode rute: ETA ke halte berikut, bukan ke patokan.
  routeMode?: boolean;
  // v1.4.0 — ketuk kartu membuka Detail Bus. Isi/tampilan kartu TIDAK
  // berubah sama sekali (keputusan Abdul 2 Nov 2026); hanya handler.
  onSelect?: (b: BusRecord) => void;
}

export function BusList({ rows, emptyState, refStop, now, stopListType, dirText, routeMode = false, onSelect }: BusListProps) {
  return (
    <div className="bus-list">
      {rows.map((b) => {
        const rc = routeColors(b.route || "?", b.routeColor, b.routeTextColor);
        const prev = b.prevStop;
        const next = b.nextStop;
        // v1.3.3 — tanpa detail rute, label fallback dari pesan live
        // tetap menampilkan trip_id live bila ada (bukan ditebak).
        // v1.9.2 (M12, #12) — chip arah hanya tujuan; tripId pindah ke
        // Detail Bus (bila dirText null = tanpa detail rute, label pesan
        // live dipakai apa adanya, tanpa tripId).
        const dir = dirText?.(b) || (b.dir && b.dir.label ? b.dir.label : undefined);
        const src = etaSrc(b, refStop, now, routeMode);
        return (
          <article
            className={`bus-card${isPinkBus(b) ? " bus-card-pink" : ""}${onSelect ? " bus-card-clickable" : ""}`}
            key={b.id}
            onClick={onSelect ? () => onSelect(b) : undefined}
            {...(onSelect
              ? {
                  role: "button" as const,
                  tabIndex: 0,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(b);
                    }
                  },
                }
              : {})}
          >
            <div className="bus-card-top">
              <div className="bus-card-left">
                <div className="bus-card-ident">
                  <span className="bus-card-icon" aria-hidden="true">
                    🚌
                  </span>
                  {routeBadge(b.route || "?", b.routeColor, b.routeTextColor)}
                  <span
                    className="bus-card-body"
                    style={rc ? { background: rc.bg, color: rc.fg } : undefined}
                  >
                    {b.bodyNo || "-"}
                  </span>
                </div>
                {dir && <div className="bus-card-dir">{dir}</div>}
              </div>
              <div className="bus-card-eta">{etaMain(b, refStop, now, routeMode)}</div>
            </div>
            <div className="bus-card-bottom">
              <div className="bus-card-stops">
                {prev && next ? (
                  <div className="bus-card-stop-row">
                    <StopIcon type={stopTypeOf(prev, stopListType)} />
                    <span className="bus-card-stop">{prev.name || prev.raw}</span>
                    <span aria-hidden="true"> → </span>
                    <StopIcon type={stopTypeOf(next, stopListType)} />
                    <span className="bus-card-stop">{next.name || next.raw}</span>
                  </div>
                ) : next ? (
                  <div className="bus-card-stop-row">
                    menuju <span className="bus-card-stop">{next.name || next.raw}</span>
                  </div>
                ) : (
                  <div className="bus-card-stop-row">-</div>
                )}
              </div>
              {src && <div className="bus-card-eta-src">{src}</div>}
            </div>
          </article>
        );
      })}
      {emptyState && <p className="small">Tidak ada bus yang lolos filter saat ini</p>}
    </div>
  );
}
