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
  const inputRef = useRef<HTMLInputElement>(null);
  const hideRef = useRef<number | null>(null);
  const latestInput = useRef(input);
  latestInput.current = input;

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
      <div className="filter-label">Koridor:</div>
      <div className="ref-combo">
        <div className="ref-row">
          <input
            id="corridorSearch"
            ref={inputRef}
            type="text"
            value={input}
            autoComplete="off"
            placeholder="Ketik nomor atau nama koridor…"
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyInput();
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
          <div className="ref-list" role="listbox">
            {results.length === 0 && <div className="ref-item ref-item-empty">Tidak ada koridor yang cocok.</div>}
            {results.map((c) => (
              <button
                key={c.id}
                type="button"
                className="ref-item"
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
