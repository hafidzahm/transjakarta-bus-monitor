import { Children, useEffect, useRef, useState, type ReactNode } from "react";

// Carousel kartu pencarian (v1.3.0): Halte <-> Rute <-> Koridor, geser loop.
// - Geser sentuh kiri/kanan memindahkan kartu aktif; loop = bolak-balik
//   tanpa ujung buntu (dari Koridor geser kiri kembali ke Halte).
// - Ambang geser 50 px, supaya geser kecil saat scroll vertikal tidak
//   memindahkan kartu.
// - v1.3.2 — tombol panah ◀ ▶ DIHAPUS atas perintah Abdul 21:03 WIB
//   (screenshot: kedua panah dicoret hijau). Selain swipe, yang tersisa
//   hanya titik indikator ● ○ yang bisa diketuk untuk pindah kartu —
//   supaya pengguna tetap tahu ada 3 kartu dan tetap bisa pindah
//   tanpa sentuh (tanpa titik pun, kartu Rute/Koridor bisa tidak ditemukan).
// - Komponen ini HANYA memindahkan kartu; mode daftar (halte/rute/
//   koridor) ditentukan App dari kartu aktif + rute/koridor terpilih.
// - v1.9.2 (M1) — tinggi track mengikuti slide aktif (ref +
//   ResizeObserver, dianimasikan 250ms di CSS): sebelumnya track
//   setinggi slide tertinggi (Koridor), sehingga di slide Halte/Rute
//   ada ruang kosong ~80px antara input dan titik navigasi.
export function swipeNextIndex(current: number, count: number, deltaX: number, threshold = 50): number {
  if (deltaX <= -threshold) return (current + 1) % count;
  if (deltaX >= threshold) return (current - 1 + count) % count;
  return current;
}

export interface SearchCarouselProps {
  index: number;
  onChange: (index: number) => void;
  labels: string[];
  children: ReactNode;
  // v1.10.3 (issue #31) — dimatikan saat Detail Rencana terbuka:
  // pengguna tidak bisa geser/ketuk titik keluar dari slide Rencana
  // selagi Detail terbuka (Detail ditutup lewat tombol "← Kembali"
  // atau tombol back HP); tanpa ini, geser ke Halte selagi
  // detailPlanId terpasang akan menyembunyikan Detail tanpa menutupnya.
  disabled?: boolean;
}

export function SearchCarousel({ index, onChange, labels, children, disabled }: SearchCarouselProps) {
  const startX = useRef<number | null>(null);
  const slides = Children.toArray(children);
  const count = slides.length;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackHeight, setTrackHeight] = useState<number | undefined>(undefined);

  // M1 — ukur tinggi slide aktif dan setel sebagai tinggi track, supaya
  // kartu tidak mencadangkan tinggi slide tertinggi. ResizeObserver
  // menangkap perubahan isi (dropdown terbuka, hasil muncul, dsb.).
  // Guard `h > 0`: di jsdom offsetHeight selalu 0 — jangan setel tinggi 0.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const active = track.children[index] as HTMLElement | undefined;
    if (!active) return;
    const measure = () => {
      const h = active.offsetHeight;
      if (h > 0) setTrackHeight(h);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(active);
    return () => ro.disconnect();
  }, [index]);

  return (
    <div
      className="search-carousel"
      onTouchStart={(e) => {
        startX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (disabled || startX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? startX.current;
        onChange(swipeNextIndex(index, count, endX - startX.current));
        startX.current = null;
      }}
    >
      <div
        ref={trackRef}
        className="search-carousel-track"
        style={{ transform: `translateX(-${index * 100}%)`, height: trackHeight }}
      >
        {slides.map((child, i) => (
          <div className="search-carousel-slide" key={labels[i] || i} aria-hidden={i !== index}>
            {child}
          </div>
        ))}
      </div>
      <div className="search-carousel-nav" role="group" aria-label="Kartu pencarian">
        <span className="search-carousel-dots">
          {labels.map((label, i) => (
            <button
              key={label}
              type="button"
              className={"search-carousel-dot" + (i === index ? " search-carousel-dot-sel" : "")}
              aria-label={`Kartu ${label}`}
              disabled={disabled}
              onClick={() => onChange(i)}
            >
              {i === index ? "●" : "○"}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
