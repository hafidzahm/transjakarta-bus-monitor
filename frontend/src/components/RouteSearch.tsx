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
}

export function RouteSearch({ routes, selected, onSelect, routesSource }: RouteSearchProps) {
  const [input, setInput] = useState(selected ? routeDisplay(selected) : "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<RouteSearchItem[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestInput = useRef(input);
  latestInput.current = input;
  const routesRef = useRef(routes);
  routesRef.current = routes;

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
    setOpen(true);
  };

  const handleChange = (value: string) => {
    setInput(value);
    clearTimer();
    setNote(null);
    setOpen(false);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      runSearch(latestInput.current);
    }, 1000);
  };

  const revert = () => {
    setInput(selected ? routeDisplay(selected) : "");
    setOpen(false);
    setNote(null);
  };

  const applyInput = () => {
    clearTimer();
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
      <label htmlFor="routeSearch">Rute</label>
      <div className="ref-row">
        <input
          id="routeSearch"
          ref={inputRef}
          type="text"
          value={input}
          autoComplete="off"
          placeholder="Ketik kode atau nama rute, mis. 7B"
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyInput();
            } else if (e.key === "Escape") {
              clearTimer();
              setOpen(false);
              if (latestInput.current === "") revert();
            }
          }}
          onFocus={() => {
            if (hideRef.current) window.clearTimeout(hideRef.current);
            clearTimer();
            setInput("");
            setOpen(false);
            setNote(null);
          }}
          onBlur={() => {
            clearTimer();
            if (latestInput.current === "") revert();
            hideRef.current = window.setTimeout(() => setOpen(false), 200);
          }}
        />
      </div>
      {routesSource === "seed" && <div className="ref-note">Daftar rute dari seed (API rute gagal dimuat) — hanya 61 rute umum.</div>}
      {routesSource === "loading" && <div className="ref-note">Memuat daftar rute…</div>}
      {note && <div className="ref-note">{note}</div>}
      {open && (
        <div className="ref-list" role="listbox">
          {results.length === 0 && <div className="ref-item ref-item-empty">Tidak ada rute yang cocok.</div>}
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              className="ref-item"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(r);
                setOpen(false);
                setNote(null);
              }}
            >
              {routeDisplay(r)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
