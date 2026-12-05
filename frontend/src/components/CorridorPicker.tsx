// Pemilih koridor slide Koridor (v1.9.0): dropdown seperti pencarian
// Rute/Halte (input + daftar), BUKAN 13 chip bertumpuk — chip membuat
// kartu Koridor sangat tinggi dan, karena track carousel flex
// (align-items stretch), slide Halte/Rute ikut ketarik tinggi
// (laporan Abdul 22:10 WIB, screenshot kartu Rute kosong panjang).
// Beda dengan RouteSearch: filter instan (tanpa debounce 1 detik),
// karena daftarnya statis cuma 13 dan pencocokan lokal murah.
import { useEffect, useRef, useState } from "react";
import { CORRIDORS, corridorDisplay, searchCorridors, type Corridor } from "../lib/corridors";

export interface CorridorPickerProps {
  selected: string | null;
  onSelect: (id: string) => void;
}

export function CorridorPicker({ selected, onSelect }: CorridorPickerProps) {
  const [input, setInput] = useState(selected ? corridorDisplay(CORRIDORS.find((c) => c.id === selected)!) : "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Corridor[]>([]);
  // M7 — opsi aktif untuk navigasi keyboard (ArrowUp/Down + Enter).
  // -1 = tidak ada opsi aktif.
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const hideRef = useRef<number | null>(null);
  const latestInput = useRef(input);
  latestInput.current = input;

  // M7 — daftar tertutup -> tidak ada opsi aktif; opsi aktif digulir
  // ke tampilan bila perlu (daftar max-height + overflow-y auto).
  useEffect(() => {
    if (!open) setActive(-1);
  }, [open ]);
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`corridorSearch-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setInput(selected ? corridorDisplay(CORRIDORS.find((c) => c.id === selected)!) : "");
    }
  }, [selected]);

  useEffect(
    () => () => {
      if (hideRef.current) window.clearTimeout(hideRef.current);
    },
    [],
  );

  const runSearch = (q: string) => {
    const r = searchCorridors(q);
    setResults(r);
    setActive(-1);
    setOpen(true);
  };

  const handleChange = (value: string) => {
    setInput(value);
    runSearch(value);
  };

  const revert = () => {
    setInput(selected ? corridorDisplay(CORRIDORS.find((c) => c.id === selected)!) : "");
    setOpen(false);
  };

  const applyInput = () => {
    const q = latestInput.current.trim();
    const exact = CORRIDORS.find((c) => c.id.toLowerCase() === q.toLowerCase());
    if (exact) {
      onSelect(exact.id);
      setInput(corridorDisplay(exact));
      setOpen(false);
      return;
    }
    // Satu-satunya hasil filter ikut terpilih (daftar cuma 13).
    const r = searchCorridors(q);
    if (r.length === 1) {
      onSelect(r[0].id);
      setInput(corridorDisplay(r[0]));
      setOpen(false);
      return;
    }
    revert();
  };

  return (
    <div>
      <label className="filter-label" htmlFor="corridorSearch">Koridor:</label>
      <div className="ref-combo">
        <div className="ref-row">
          <input
            id="corridorSearch"
            ref={inputRef}
            type="text"
            value={input}
            autoComplete="off"
            placeholder="Ketik nomor atau nama koridor…"
            role="combobox"
            aria-expanded={open}
            aria-controls="corridorSearch-listbox"
            aria-activedescendant={open && active >= 0 ? `corridorSearch-option-${active}` : undefined}
            aria-autocomplete="list"
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                // M7 — Enter memilih opsi aktif (bila ada), bila tidak
                // perilaku lama (cocok persis / satu-satunya hasil / revert).
                if (active >= 0 && results[active]) {
                  const c = results[active];
                  onSelect(c.id);
                  setInput(corridorDisplay(c));
                  setOpen(false);
                } else {
                  applyInput();
                }
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (results.length > 0) {
                  if (!open) setOpen(true);
                  setActive((a) => Math.min(a + 1, results.length - 1));
                }
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, -1));
              } else if (e.key === "Escape") {
                setOpen(false);
                revert();
              }
            }}
            onFocus={() => {
              if (hideRef.current) window.clearTimeout(hideRef.current);
              // v1.2.16 — kosongkan otomatis saat kolom aktif.
              setInput("");
              setOpen(false);
            }}
            onBlur={() => {
              if (latestInput.current === "") revert();
              hideRef.current = window.setTimeout(() => setOpen(false), 200);
            }}
          />
        </div>
        {open && (
          <div className="ref-list" id="corridorSearch-listbox" role="listbox">
            {results.length === 0 && <div className="ref-item ref-item-empty">Tidak ada koridor yang cocok.</div>}
            {results.map((c, i) => (
              <button
                key={c.id}
                id={`corridorSearch-option-${i}`}
                type="button"
                role="option"
                aria-selected={i === active}
                className={`ref-item${i === active ? " ref-item-active" : ""}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(c.id);
                  setInput(corridorDisplay(c));
                  setOpen(false);
                }}
              >
                {corridorDisplay(c)}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="small">
        {selected
          ? `Koridor ${selected} — ${CORRIDORS.find((c) => c.id === selected)?.long}. Peta di bawah menampilkan halte + bus live rute utama ${selected}.`
          : "Pilih koridor 1–13 di atas untuk melihat peta live-nya."}
      </p>
    </div>
  );
}
