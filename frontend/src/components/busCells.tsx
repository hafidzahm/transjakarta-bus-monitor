import { ROUTE_INFO } from "../data/seeds";
import { contrastRatio, fgForBg, hexToCss } from "../lib/bus";

// Sel bersama tabel & kartu (dipindah dari BusTable agar satu implementasi):
// warna pill rute (dari pesan/API, fallback seed) dan tipe ikon halte.
export function routeColors(route: string, color?: string, textColor?: string) {
  const info = ROUTE_INFO[route];
  const c = color || (info && info.color);
  if (!c) return null;
  const bg = "#" + String(c).replace("#", "");
  const tRaw = textColor || (info && info.text);
  const t = tRaw ? hexToCss(tRaw) : "";
  // Warna teks dari data (pesan live / seed) hanya dipakai bila kontrasnya
  // lolos 4,5:1 terhadap bg; bila tidak, hitung ulang dari bg (C1).
  const fg = t && contrastRatio(t, bg) >= 4.5 ? t : fgForBg(bg);
  return { bg, fg };
}

export function routeBadge(route: string, color?: string, textColor?: string) {
  const rc = routeColors(route, color, textColor);
  if (rc) {
    return (
      <span className="route-badge" style={{ background: rc.bg, color: rc.fg }}>
        {route}
      </span>
    );
  }
  return <span className="route-badge route-badge-plain">{route}</span>;
}

export function stopTypeOf(
  st: { code?: string; type?: string } | null,
  stopListType: (code: string) => string | undefined,
) {
  if (!st) return undefined;
  if (st.type) return st.type;
  if (st.code) return stopListType(st.code);
  return undefined;
}
