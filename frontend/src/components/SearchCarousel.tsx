import { Children, useRef, type ReactNode } from "react";

// Carousel kartu pencarian (v1.3.0): Halte <-> Rute, geser loop.
// - Geser sentuh kiri/kanan memindahkan kartu aktif; karena hanya 2
//   kartu, loop = bolak-balik tanpa ujung buntu (dari Rute geser kiri
//   kembali ke Halte, dari Halte geser kanan ke Rute).
// - Ambang geser 50 px, supaya geser kecil saat scroll vertikal tidak
//   memindahkan kartu.
// - v1.3.2 — tombol panah ◀ ▶ DIHAPUS atas perintah Abdul 21:03 WIB
//   (screenshot: kedua panah dicoret hijau). Selain swipe, yang tersisa
//   hanya titik indikator ● ○ yang bisa diketuk untuk pindah kartu —
//   supaya pengguna tetap tahu ada 2 kartu dan tetap bisa pindah
//   tanpa sentuh (tanpa titik pun, kartu Rute bisa tidak ditemukan).
// - Komponen ini HANYA memindahkan kartu; mode daftar (halte/rute)
//   ditentukan App dari kartu aktif + rute terpilih.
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
}

export function SearchCarousel({ index, onChange, labels, children }: SearchCarouselProps) {
  const startX = useRef<number | null>(null);
  const slides = Children.toArray(children);
  const count = slides.length;
  return (
    <div
      className="search-carousel"
      onTouchStart={(e) => {
        startX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (startX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? startX.current;
        onChange(swipeNextIndex(index, count, endX - startX.current));
        startX.current = null;
      }}
    >
      <div className="search-carousel-track" style={{ transform: `translateX(-${index * 100}%)` }}>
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
