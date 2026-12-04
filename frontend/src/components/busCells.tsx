import { ROUTE_INFO } from "../data/seeds";

// Sel bersama tabel & kartu (dipindah dari BusTable agar satu implementasi):
// warna pill rute (dari pesan/API, fallback seed) dan tipe ikon halte.
export function routeColors(route: string, color?: string, textColor?: string) {
  const info = ROUTE_INFO[route];
  const c = color || (info && info.color);
  if (!c) return null;
  const t = textColor || (info && info.text);
  return { bg: "#" + String(c).replace("#", ""), fg: "#" + String(t || "FFFFFF").replace("#", "") };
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
