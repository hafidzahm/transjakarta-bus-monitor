// v1.10.16 (issue #58) — tab bar bawah tetap menggantikan carousel
// kartu pencarian. Komponen ini HANYA navigasi: mode daftar
// (halte/rute/koridor/rencana) tetap ditentukan App dari cardIndex,
// sama seperti SearchCarousel sebelumnya.
export const TAB_BAR_HEIGHT_PX = 64;

// Geser loop antar tab (dulu di SearchCarousel, perilaku TIDAK
// berubah): ambang 50 px, dari tab terakhir geser kiri kembali ke
// tab pertama dan sebaliknya.
export function swipeNextIndex(current: number, count: number, deltaX: number, threshold = 50): number {
  if (deltaX <= -threshold) return (current + 1) % count;
  if (deltaX >= threshold) return (current - 1 + count) % count;
  return current;
}

export interface TabBarProps {
  index: number;
  onChange: (index: number) => void;
  // v1.10.3 (issue #31) — dimatikan saat Detail Rencana terbuka,
  // sama seperti `disabled` carousel dulu: pengguna tidak bisa
  // pindah tab keluar dari slide Rencana selagi Detail terbuka.
  disabled?: boolean;
}

const TABS = [
  {
    label: "Halte",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="3" width="16" height="14" rx="2" />
        <path d="M4 10h16" />
        <path d="M7 21l1.5-4M17 21l-1.5-4" />
        <circle cx="8" cy="14" r="0.5" fill="currentColor" />
        <circle cx="16" cy="14" r="0.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    label: "Rute",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="6" cy="19" r="2.5" />
        <circle cx="18" cy="5" r="2.5" />
        <path d="M8.5 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h.5" strokeDasharray="3 3" />
      </svg>
    ),
  },
  {
    label: "Koridor",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 13 9 5 9-5" />
      </svg>
    ),
  },
  {
    label: "Rencana",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
        <path d="m8.5 15.5 2.5 2.5 4.5-4.5" />
      </svg>
    ),
  },
];

export function TabBar({ index, onChange, disabled }: TabBarProps) {
  return (
    <nav className="tab-bar" role="tablist" aria-label="Layar utama">
      {TABS.map((tab, i) => (
        <button
          key={tab.label}
          type="button"
          role="tab"
          aria-selected={i === index}
          className={"tab-bar-tab" + (i === index ? " tab-bar-tab-sel" : "")}
          disabled={disabled}
          onClick={() => onChange(i)}
        >
          <span className="tab-bar-pill">
            {tab.icon}
            <span className="tab-bar-label">{tab.label}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}
