// Decode Google Encoded Polyline (presisi 5) — format yang dipakai
// field `polyline` di GET /v2/route/:id per arah.
// Terverifikasi 4 Des 2026 dari sampel nyata rute 7B (guest token):
// inbound 7B-R04 = 1024 karakter -> 348 titik (median halte->garis 4 m,
// maks 46 m), outbound 7B-R03 = 1294 karakter -> 453 titik (median 3 m,
// maks 13 m); titik pertama/terakhir = halte pertama/terakhir persis.
// Presisi 6 TERBUKTI salah (koordinat runtuh ke 10.x / -0.6x).
// Modul murni (tanpa React/DOM) supaya bisa diuji Vitest.
// Mengembalikan [lon, lat][] (urutan GeoJSON/MapLibre).

export type LngLat = [number, number];

export function decodePolyline(encoded: string | undefined | null): LngLat[] {
  if (!encoded) return [];
  const coords: LngLat[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  while (i < encoded.length) {
    for (let k = 0; k < 2; k++) {
      let shift = 0;
      let result = 0;
      for (;;) {
        if (i >= encoded.length) return coords;
        const b = encoded.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
        if (b < 0x20) break;
      }
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (k === 0) lat += d;
      else lng += d;
    }
    coords.push([lng / 1e5, lat / 1e5]);
  }
  return coords;
}

// Garis lurus antar halte satu arah (fallback bila polyline tidak ada
// di respons rute). Jujur dilabeli di UI — BUKAN bentuk jalan.
// Hanya halte berkoordinat yang dipakai, berurutan.
export function straightLineCoords(
  stops: Array<{ lat?: number; lon?: number }>,
): LngLat[] {
  const out: LngLat[] = [];
  for (const s of stops) {
    if (s.lat === undefined || s.lon === undefined) continue;
    out.push([s.lon, s.lat]);
  }
  return out;
}
