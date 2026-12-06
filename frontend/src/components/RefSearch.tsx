import { useEffect, useRef, useState } from "react";
import type { SeedStop } from "../data/seeds";
import { parseRefInput, refDisplay, searchStops } from "../lib/bus";

// Dropdown patokan persis perilaku halaman, kecuali debounce:
// - v1.2.18 — debounce 1 detik SETELAH KETIKAN TERAKHIR (permintaan
//   Abdul 20:26 WIB: "waktu tunggunya 1 detik setelah beres mengetik"
//   — istilahnya debounce). Dulu 6 detik berjangkar di ketikan pertama
//   (warisan halaman lama): ketikan lanjutan TIDAK me-restart timer,
//   jadi hasil bisa muncul di tengah mengetik. Sekarang setiap ketikan
//   me-restart timer 1 detik, jadi pencarian jalan 1 detik setelah
//   pengguna BERHENTI mengetik. Pencarian ini lokal (daftar halte di
//   memori), bukan ke server, jadi 1 detik aman.
// - Enter langsung menerapkan; Escape membatalkan timer; blur langsung
//   membatalkan timer dan menyembunyikan daftar setelah 200 ms.
// - Klik item memakai onMouseDown preventDefault (perbaikan urutan
//   blur->change->click di halaman v12.2).
// - Pencocokan eksak saja; kode tak dikenal -> lookup server via parent;
//   selain itu input kembali ke patokan saat ini (tidak pernah menebak).
// - v1.2.16 (permintaan Abdul 20:22 WIB, screenshot kolom Halte):
//   fokus = kosong otomatis. Kolom ini adalah kolom PENCARIAN, bukan
//   kolom edit: isinya selalu dimulai dari nol saat mau mencari halte
//   baru, jadi menghapus "H00123P — Mampang Prapatan" huruf per huruf
//   itu buang-buang waktu. Fokus mengosongkan input, membatalkan timer
//   lama, dan menutup daftar/note lama. Bila fokus lalu blur TANPA
//   mengetik apa pun, input kembali ke patokan saat ini (supaya kolom
//   tidak tertinggal kosong padahal patokannya tetap Mampang) —
//   patokan itu sendiri TIDAK berubah oleh fokus/blur, hanya oleh
//   pemilihan item / Enter yang cocok.
export interface RefSearchProps {
  stopList: SeedStop[];
  refStop: SeedStop;
  onSelect: (stop: SeedStop) => void;
  onLookupCode: (code: string) => Promise<SeedStop | null>;
  onServerSearch: (query: string) => Promise<SeedStop[]>;
  serverSearching: boolean;
  // v1.2.14 — tombol "Cari nama via server" dipindah ke Mode developer:
  // App mengoper false, sehingga tombol tidak tampil di panel utama;
  // versi developer-nya ada di panel Mode developer (App) dengan input
  // sendiri. Default true supaya komponen tetap bisa dipakai mandiri.
  showServerSearchButton?: boolean;
  // v1.10.0 — prefix id input/listbox/opsi (default "refSearch").
  // Wajib diisi bila beberapa RefSearch tampil di satu halaman (form
  // Rencana punya satu per leg + satu untuk tujuan), supaya id unik.
  idPrefix?: string;
}

export function RefSearch({ stopList, refStop, onSelect, onLookupCode, onServerSearch, serverSearching, showServerSearchButton = true, idPrefix = "refSearch" }: RefSearchProps) {
  const [input, setInput] = useState(refDisplay(refStop));
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SeedStop[]>([]);
  const [total, setTotal] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  // v1.9.2 (M5) — "Memfilter…" selama debounce: input sudah berubah,
  // hasil belum diperbarui. Dropdown tetap terbuka menampilkan baris
  // ini (menggantikan hasil lama), supaya hasil query lama tidak
  // pernah tampil tanpa penanda. Nilai debounce 1 detik TIDAK diubah
  // (keputusan v1.2.18). Menimpa keputusan v1.2.18 yang menghapus
  // catatan "Mencari halte…" — disetujui lewat Q1 Gelombang 2.
  const [filtering, setFiltering] = useState(false);
  // M7 — opsi aktif untuk navigasi keyboard (ArrowUp/Down + Enter).
  // -1 = tidak ada opsi aktif.
  const [active, setActive] = useState(-1);
  const timerRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestInput = useRef(input);
  latestInput.current = input;
  const stopListRef = useRef(stopList);
  stopListRef.current = stopList;

  // M7 — daftar tertutup -> tidak ada opsi aktif; opsi aktif digulir
  // ke tampilan bila perlu (daftar max-height + overflow-y auto).
  useEffect(() => {
    if (!open) setActive(-1);
  }, [open ]);
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${idPrefix}-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  // Bila patokan berubah dari luar dan input tidak fokus, tampilkan patokan baru.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setInput(refDisplay(refStop));
  }, [refStop]);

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
    const { results: r, total: t } = searchStops(q, stopListRef.current);
    setResults(r);
    setTotal(t);
    setNote(t > 200 ? `Menampilkan 200 dari ${t} halte` : null);
    setActive(-1);
    setFiltering(false);
    setOpen(true);
  };

  const handleChange = (value: string) => {
    setInput(value);
    // v1.2.18 — debounce klasik: tiap ketikan me-restart timer 1 detik.
    // v1.9.2 (M5) — selama menunggu, dropdown tetap terbuka dengan
    // baris "Memfilter…" (bukan tertutup tanpa kabar seperti dulu,
    // dan bukan menampilkan hasil query lama).
    clearTimer();
    setNote(null);
    setFiltering(true);
    setActive(-1);
    setOpen(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      runSearch(latestInput.current);
    }, 1000);
  };

  const revert = () => {
    setInput(refDisplay(refStop));
    setOpen(false);
    setNote(null);
    setFiltering(false);
  };

  // v1.2.16 — kembalikan tampilan patokan bila kolom ditinggalkan
  // dalam keadaan kosong (fokus lalu blur tanpa mengetik).
  const revertIfEmpty = () => {
    if (latestInput.current === "") revert();
  };

  const applyInput = async () => {
    clearTimer();
    setFiltering(false);
    const value = latestInput.current;
    const found = parseRefInput(value, stopListRef.current);
    if (found) {
      onSelect(found);
      // v1.10.2 (Bug A, issue #29) — sinkronkan input SEGERA ke halte
      // terpilih, supaya tidak tertinggal ketikan lama ("Mampang").
      setInput(refDisplay(found));
      setOpen(false);
      setNote(null);
      return;
    }
    const first = value.split(" — ")[0].trim().toUpperCase();
    if (/^[A-Z]\d/.test(first)) {
      const looked = await onLookupCode(first);
      if (looked) {
        onSelect(looked);
        setInput(refDisplay(looked));
        setOpen(false);
        setNote(null);
        return;
      }
    }
    revert();
  };

  const handleServerSearch = async () => {
    clearTimer();
    setFiltering(false);
    const found = await onServerSearch(latestInput.current);
    setResults(found.slice(0, 200));
    setTotal(found.length);
    setNote(found.length ? null : "Tidak ditemukan di server.");
    setOpen(true);
  };

  return (
    <div className="ref-combo">
      <label htmlFor={idPrefix}>Halte</label>
      <div className="ref-row">
        <input
          id={idPrefix}
          ref={inputRef}
          type="text"
          value={input}
          autoComplete="off"
          placeholder="Ketik nama atau kode halte, mis. Mampang"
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
              // perilaku lama (pencocokan eksak / lookup / revert).
              // v1.9.2 (M5) — selama "Memfilter…", opsi aktif tidak
              // berlaku (hasil yang tampil bukan hasil query ini);
              // Enter jatuh ke applyInput (terapkan input persis).
              if (!filtering && active >= 0 && results[active]) {
                const s = results[active];
                onSelect(s);
                // v1.10.2 (Bug A, issue #29) — sinkronkan input SEGERA.
                setInput(refDisplay(s));
                setOpen(false);
                setNote(null);
                setFiltering(false);
              } else {
                void applyInput();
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
              revertIfEmpty();
            }
          }}
          onFocus={() => {
            if (hideRef.current) window.clearTimeout(hideRef.current);
            // v1.2.16 — kosongkan otomatis saat kolom aktif, supaya
            // tidak perlu menghapus "H00123P — Mampang Prapatan"
            // huruf per huruf sebelum mengetik halte baru.
            clearTimer();
            setFiltering(false);
            setInput("");
            setOpen(false);
            setNote(null);
          }}
          onBlur={() => {
            clearTimer();
            setFiltering(false);
            revertIfEmpty();
            hideRef.current = window.setTimeout(() => setOpen(false), 200);
          }}
        />
        {showServerSearchButton && (
          <button type="button" className="btn" onClick={() => void handleServerSearch()} disabled={serverSearching}>
            Cari nama via server
          </button>
        )}
      </div>
      {note && <div className="ref-note">{note}</div>}
      {open && (
        <div className="ref-list" id={`${idPrefix}-listbox`} role="listbox">
          {filtering ? (
            <div className="ref-item ref-item-empty">Memfilter…</div>
          ) : (
            <>
              {results.length === 0 && <div className="ref-item ref-item-empty">Tidak ada halte yang cocok.</div>}
              {results.map((s, i) => (
                <button
                  key={s.code}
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
                    onSelect(s);
                    // v1.10.2 (Bug A, issue #29) — sinkronkan input
                    // SEGERA ke halte terpilih (dulu input tertinggal
                    // ketikan lama sampai blur + re-render).
                    setInput(refDisplay(s));
                    setOpen(false);
                    setNote(null);
                  }}
                >
                  {refDisplay(s)}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
