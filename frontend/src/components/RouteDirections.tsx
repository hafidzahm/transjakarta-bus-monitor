// Panel detail arah rute (v1.2.0, diubah v1.2.2): menampilkan struktur
// inbound/outbound/loop persis API, dengan patokan yang disorot per arah.
// Bukan daftar termini dari ROUTE_INFO (itu hanya "A - B" tanpa urutan,
// tanpa gate, tanpa tipe per arah).
//
// v1.2.2 — panel ini TIDAK lagi terbuka otomatis: dulu, begitu chip rute
// dipilih, arah yang memuat patokan langsung terbuka dan menampilkan
// seluruh daftar halte (7B: 44 halte, plus 46 halte arah lawan) sehingga
// daftar bus live terdorong jauh ke bawah dan catatan penjelasan ikut
// memenuhi layar. Sekarang seluruh isi panel disembunyikan di balik satu
// tombol "Detail ▾" (default tertutup), dan tiap arah di dalamnya juga
// tertutup sampai dibuka satu per satu. Isi, urutan, gate, dan tipe
// tidak berubah — hanya visibilitasnya.
import { useState } from "react";
import { directionLabel, findPatokan, kindLabel, type RouteDetail } from "../lib/routeDirections";
import { StopIcon } from "./StopIcon";

export function RouteDirectionsPanel({ detail, refCode, refName }: { detail: RouteDetail; refCode: string; refName: string }) {
  const [open, setOpen] = useState(false);
  const found = findPatokan(detail, refCode);
  const foundByKind = new Map(found.map((f) => [f.direction.kind, f]));
  return (
    <section className="route-directions" aria-label={`Detail arah rute ${detail.id}`}>
      <div className="route-directions-head">
        <h3>
          Arah rute {detail.id}
          {detail.long ? ` — ${detail.long}` : ""}
        </h3>
        <button
          type="button"
          className="btn route-directions-toggle"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          Detail {open ? "▴" : "▾"}
        </button>
      </div>
      <p className="small">
        Patokan {refName} ({refCode})
        {found.length === 0 ? " TIDAK ADA di rute ini menurut API." : ` ada di ${found.length} arah.`}
        {open ? "" : " Ketuk Detail untuk melihat daftar halte per arah."}
      </p>
      {open && (
        <>
          <p className="small">
            Struktur dari API rute (satu trip per arah; varian trip live bisa berbeda).
          </p>
          {detail.directions.map((direction) => {
            const f = foundByKind.get(direction.kind);
            return (
              <details key={direction.kind}>
                <summary>
                  {directionLabel(direction)} — {direction.stops.length} halte, {direction.stops[0]?.name || "-"} →{" "}
                  {direction.stops[direction.stops.length - 1]?.name || "-"}
                  {!f && " (tidak lewat patokan)"}
                </summary>
                {f && (
                  <p className="small">
                    Patokan di urutan {f.index + 1} dari {direction.stops.length}
                    {f.prev ? `, setelah ${f.prev.name}` : " (halte pertama)"}
                    {f.next ? `, sebelum ${f.next.name}` : " (halte terakhir)"}
                    {f.stop.gate ? `, gate ${f.stop.gate}` : ""}
                    {f.stop.type ? `, tipe ${f.stop.type}` : ""}
                    {f.stop.typeInferred ? " (tipe dari awalan kode, bukan API)" : ""}.
                  </p>
                )}
                <ol className="route-stop-list">
                  {direction.stops.map((s) => (
                    <li key={s.code + "-" + s.index} className={s.code === refCode.toUpperCase() ? "route-stop-ref" : undefined}>
                      <StopIcon type={s.type} />
                      <span>
                        {s.code} — {s.name}
                        {s.gate ? <span className="small"> (gate {s.gate})</span> : ""}
                        {s.type ? <span className="small"> · {s.type}</span> : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            );
          })}
          {detail.directions.length === 1 && detail.directions[0].kind === "loop" && (
            <p className="small">
              Rute loop: tidak ada inbound/outbound, satu lintasan melingkar. Bus di lintasan ini tidak diklasifikasikan
              inbound/outbound, melainkan "Loop".
            </p>
          )}
          <p className="small">
            Jenis: {detail.directions.map((d) => kindLabel(d.kind)).join(" + ")}. Tipe halte per arah diambil dari daftar
            halte rute, BUKAN dari detail halte induk (detail induk pernah salah menyebut halte BRT sebagai bus_stop).
          </p>
        </>
      )}
    </section>
  );
}
