import { useEffect, useRef, useState } from "react";
import { routeDisplay, searchRoutes, type RouteSearchItem } from "../lib/routes";

// Pencarian rute mode rute (v1.3.0) — pola yang sama dengan RefSearch:
// fokus = kosong otomatis (v1.2.16), debounce 1 detik setelah berhenti
// mengetik (v1.2.18), tanpa catatan "Mencari…" selama menunggu.
// Bedanya: sumbernya daftar rute (API 237 + fallback seed 61), bukan
// daftar halte; pencocokan kode + nama panjang; Enter menerapkan
// pencocokan eksak kode, bila tidak ada -> kembali ke rute terpilih
// (atau kosong bila belum ada rute terpilih).
export interface RouteSearchProps {
  routes: RouteSearchItem[];
  selected: RouteSearchItem | null;
  onSelect: (route: RouteSearchItem) => void;
  routesSource: "api" | "seed" | "loading";
  // v1.10.0 — prefix id input/listbox/opsi (default "routeSearch").
  // Wajib diisi bila beberapa RouteSearch tampil di satu halaman (form
  // Rencana punya satu per leg), supaya id unik.
  idPrefix?: string;
}

export function RouteSearch({ routes, selected, onSelect, routesSource, idPrefix = "routeSearch" }: RouteSearchProps) {
  const [input, setInput] = useState(selected ? routeDisplay(selected) : "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<RouteSearchItem[]>([]);
  const [note, setNote] = useState<string | null>(null);
  // v1.9.2 (M5) — "Memfilter…" selama debounce (sama seperti RefSearch):
  // dropdown tetap terbuka menampilkan baris ini, bukan hasil lama.
  // Debounce 1 detik TIDAK diubah (v1.2.18).
  const [filtering, setFiltering] = useState(false);
  // M7 — opsi aktif untuk navigasi keyboard (ArrowUp/Down + Enter).
  // -1 = tidak ada opsi aktif.
  const [active, setActive] = useState(-1);
  const timerRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestInput = useRef(input);
  latestInput.current = input;
  const routesRef = useRef(routes);
  routesRef.current = routes;

  // M7 — daftar tertutup -> tidak ada opsi aktif; opsi aktif digulir
  // ke tampilan bila perlu (daftar max-height + overflow-y auto).
  useEffect(() => {
    if (!open) setActive(-1);
  }, [open ]);
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${idPrefix}-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) setInput(selected ? routeDisplay(selected) : "");
  }, [selected]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (hideRef.current) window.clearTimeout(hideRef.current);
    },
    [],
  );

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const runSearch = (q: string) => {
    const r = searchRoutes(q, routesRef.current);
    setResults(r);
    setNote(r.length ? null : "Tidak ada rute yang cocok.");
    setActive(-1);
    setFiltering(false);
    setOpen(true);
  };

  const handleChange = (value: string) => {
    setInput(value);
    clearTimer();
    setNote(null);
    // v1.9.2 (M5) — selama debounce, dropdown tetap terbuka dengan
    // baris "Memfilter…" (bukan tertutup tanpa kabar, bukan hasil lama).
    setFiltering(true);
    setActive(-1);
    setOpen(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      runSearch(latestInput.current);
    }, 1000);
  };

  const revert = () => {
    setInput(selected ? routeDisplay(selected) : "");
    setOpen(false);
    setNote(null);
    setFiltering(false);
  };

  const applyInput = () => {
    clearTimer();
    setFiltering(false);
    const q = latestInput.current.trim();
    const exact = routesRef.current.find((r) => r.id.toLowerCase() === q.toLowerCase());
    if (exact) {
      onSelect(exact);
      setOpen(false);
      setNote(null);
      return;
    }
    revert();
  };

  return (
    <div className="ref-combo">
      <label htmlFor={idPrefix}>Rute</label>
      <div className="ref-row">
        <input
          id={idPrefix}
          ref={inputRef}
          type="text"
          value={input}
          autoComplete="off"
          placeholder="Ketik kode atau nama rute, mis. 7B"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${idPrefix}-listbox`}
          aria-activedescendant={open && active >= 0 ? `${idPrefix}-option-${active}` : undefined}
          aria-autocomplete="list"
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              // M7 — Enter memilih opsi aktif (bila ada), bila tidak
              // perilaku lama (pencocokan eksak / revert).
              // v1.9.2 (M5) — selama "Memfilter…", opsi aktif tidak
              // berlaku (hasil yang tampil bukan hasil query ini).
              if (!filtering && active >= 0 && results[active]) {
                const r = results[active];
                onSelect(r);
                setOpen(false);
                setNote(null);
                setFiltering(false);
              } else {
                applyInput();
              }
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              // v1.9.2 (M5) — selama "Memfilter…", jangan navigasi
              // hasil lama (bukan hasil query ini).
              if (!filtering && results.length > 0) {
                if (!open) setOpen(true);
                setActive((a) => Math.min(a + 1, results.length - 1));
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, -1));
            } else if (e.key === "Escape") {
              clearTimer();
              setFiltering(false);
              setOpen(false);
              if (latestInput.current === "") revert();
            }
          }}
          onFocus={() => {
            if (hideRef.current) window.clearTimeout(hideRef.current);
            clearTimer();
            setFiltering(false);
            setInput("");
            setOpen(false);
            setNote(null);
          }}
          onBlur={() => {
            clearTimer();
            setFiltering(false);
            if (latestInput.current === "") revert();
            hideRef.current = window.setTimeout(() => setOpen(false), 200);
          }}
        />
      </div>
      {routesSource === "seed" && <div className="ref-note">Daftar rute dari seed (API rute gagal dimuat) — hanya 61 rute umum.</div>}
      {routesSource === "loading" && <div className="ref-note">Memuat daftar rute…</div>}
      {note && <div className="ref-note">{note}</div>}
      {open && (
        <div className="ref-list" id={`${idPrefix}-listbox`} role="listbox">
          {filtering ? (
            <div className="ref-item ref-item-empty">Memfilter…</div>
          ) : (
            <>
              {results.length === 0 && <div className="ref-item ref-item-empty">Tidak ada rute yang cocok.</div>}
              {results.map((r, i) => (
                <button
                  key={r.id}
                  id={`${idPrefix}-option-${i}`}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  className={`ref-item${i === active ? " ref-item-active" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    // v1.9.2 (M5) — batalkan timer debounce yang mungkin
                    // masih berjalan, supaya hasil lama tidak muncul
                    // lagi setelah pilihan diterapkan.
                    clearTimer();
                    setFiltering(false);
                    onSelect(r);
                    setOpen(false);
                    setNote(null);
                  }}
                >
                  {routeDisplay(r)}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
