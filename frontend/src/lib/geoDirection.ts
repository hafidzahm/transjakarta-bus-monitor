// Filter "Arah jalan" geografis — v1.2.8 (Cara B, riset 27 Okt 2026).
//
// BEDA dengan filter "Arah [tujuan]" (v1.2.7): filter tujuan memakai
// headsign per rute (7B -> Kampung Rambutan, 6 -> Ragunan, dst), filter
// ini memakai ARAH JALAN bus lewat patokan, tanpa peduli tujuannya.
// Di Mampang, "Ke Selatan" = 7B ke Kampung Rambutan + 6/6A/6B ke Ragunan
// + 6H outbound ke Lebak Bulus + 6U/5N outbound ke selatan — semuanya
// selatan, meski tujuannya beda-beda. Itulah gunanya: menyaring arah
// jalan untuk SEMUA rute sekaligus, yang tidak bisa dilakukan filter
// tujuan (tujuan itu per rute, jadi pasti banyak).
//
// Kenapa bukan jenis API (Inbound/Outbound)? Karena jenis API TIDAK
// searah dengan geografis. Bukti di Mampang: 6H inbound = Senen, lewat
// Mampang dari Duren Tiga ke Underpass Kuningan alias ke UTARA,
// sedangkan 6H outbound = Lebak Bulus, dari Underpass Kuningan ke
// Duren Tiga alias ke SELATAN. Chip "Inbound" global akan mencampur
// 6H utara dengan 7B/6/6B selatan — menyesatkan. Filter geografis
// justru benar di sini: 6H outbound (selatan) sekelompok dengan
// 7B inbound (selatan), meski jenis API-nya berlawanan.
//
// Hierarki klasifikasi satu bus (sesuai riset, diperbarui v1.2.9):
//  1. Segmen rute lewat patokan, bila detail rute bus itu dimuat:
//     halte sebelum -> halte sesudah patokan di arah yang
//     terklasifikasi (bukan segmen sembarang). Ini paling stabil,
//     tidak tergantung GPS bus yang sedang berhenti.
//  2. Halte sebelum -> halte berikut bus dari daftar seed (v1.2.9):
//     supaya SEMUA rute ikut, bukan cuma rute terpilih. Batasan:
//     ini arah jalan di posisi bus sekarang, bukan segmen lewat
//     patokan — bila ada belokan tajam antara bus dan patokan,
//     bisa salah, makanya (1) didahulukan bila ada. Batasan kedua
//     (ditemukan 27 Okt 2026, dari screenshot 65 bus di Mampang
//     yang tetap tanpa baris Arah jalan): cakupan seed hanya
//     ~30-50% halte rute (7B inbound 15/44, 6 inbound 9/18, 6B
//     inbound 6/19), jadi pasangan prev->next bus sering tidak
//     keduanya ada di seed — makanya v1.2.10 menambahkan lapis
//     (1b) di App: detail rute SEMUA rute patokan dimuat di latar
//     belakang, sehingga (1) berlaku untuk semua rute, bukan cuma
//     rute terpilih. Lapis seed ini tetap ada sebagai fallback
//     sebelum detail itu tiba.
//  3. Bearing live dari pesan MQTT, bila (1) dan (2) tidak ada:
//     hanya dipercaya bila bus sedang jalan (speedKmh >= 5, atau
//     speed tidak diketahui). Bila speed < 5 (diam di halte),
//     bearing loncat-loncat dan TIDAK boleh dipakai -> null.
//  3. Sufiks "Arah Timur/Barat/Utara/Selatan" di nama halte TIDAK
//     dipakai sebagai nilai arah jalan: itu sisi jalan, bukan arah
//     jalan (jalan Kuningan utara-selatan, sisinya timur/barat).
//     Sufiks itu hanya membantu klasifikasi arah di v1.2.0 (nama,
//     bukan kode), bukan di sini.
//
// Sumbu (axis) per patokan: dari bus-bus yang terklasifikasi saat ini,
// hitung pasangan berlawanan (Utara-Selatan, Timur-Barat,
// Timur Laut-Barat Daya, Tenggara-Barat Laut). Sumbu dominan =
// pasangan dengan bus terbanyak. Baris filter HANYA tampil bila
// sumbu dominan mencakup >= 80% bus terklasifikasi — bila tidak,
// patokan itu (percabangan, terminus, loop penuh) tidak bisa dibagi
// 2 dengan jujur, jadi baris disembunyikan, bukan dipaksakan.
// Bus yang arah jalannya tidak bisa dibuktikan (null) TIDAK pernah
// masuk chip geografis: saat filter geografis aktif, bus itu
// disembunyikan dan JUMLAHNYA ditampilkan sebagai catatan, supaya
// tidak hilang diam-diam (pelajaran dari kasus bus ber-ETA server
// yang hilang karena arahnya belum terverifikasi).
//
// Batas yang sengaja dipertahankan: patokan H00123P tetap H00123P.
// Bus 6U arah Blok M dan 5N arah Ragunan yang lewat Mampang
// Prapatan 1/2 (B02198P/B02199P) adalah halte tetangga yang berbeda,
// bukan bagian dari filter H00123P — kalau digabung, logika ETA ke
// patokannya rusak. Mau bus-bus itu, ganti patokannya ke kode itu.
import { bearingTo, compass, distBetween, type BusRecord, type ParsedStop } from "./bus";
import { classifyBusDirection, type RouteDetail } from "./routeDirections";

export interface StopCoord {
  lat: number;
  lon: number;
}
export type StopCoordLookup = (stop: ParsedStop | null) => StopCoord | undefined;

export const GEO_AXES: [string, string][] = [
  ["Utara", "Selatan"],
  ["Timur", "Barat"],
  ["Timur Laut", "Barat Daya"],
  ["Tenggara", "Barat Laut"],
];

export function oppositeCompass(label: string): string | null {
  for (const [a, b] of GEO_AXES) {
    if (label === a) return b;
    if (label === b) return a;
  }
  return null;
}

/**
 * v1.2.11 — menggantikan dominantGeoAxis (>= 80% satu sumbu, baris
 * disembunyikan bila tidak dominan). Alasan perubahan: di patokan
 * percabangan seperti Patra Kuningan, segmen lewat patokan TIDAK
 * mengelompok jadi satu sumbu 80% — ada sumbu Timur Laut-Barat Daya
 * (13E/6/6A/6H), belokan 6M dari Denpasar Timur ke Kuningan (Timur,
 * 72°), dan loop 4D/L13E yang muncul 2x di Patra. Aturan 80% itu
 * membuat baris "Arah jalan" hilang di hampir semua halte, padahal
 * pengguna justru membutuhkannya di semua halte. Aturan baru:
 * tampilkan chip untuk SETIAP arah mata angin yang terbukti ada di
 * bus-bus saat ini (diurutkan terbanyak dulu, maks 4), bukan cuma
 * satu sumbu. Di koridor lurus seperti Mampang hasilnya tetap 2
 * chip (Selatan/Utara); di Patra hasilnya Timur Laut/Barat Daya
 * (+ Timur untuk 6M bila ada busnya) — jujur, bukan dipaksakan 2.
 * Bila tidak ada satu pun bus terklasifikasi, kembalikan [] dan
 * App menampilkan catatan "masih dimuat / tidak bisa dihitung",
 * bukan hilang diam-diam.
 */
export function geoChips(labels: (string | null)[]): string[] {
  const counts = new Map<string, number>();
  for (const l of labels) {
    if (!l) continue;
    counts.set(l, (counts.get(l) || 0) + 1);
  }
  const order = new Map(GEO_AXES.flat().map((c, i) => [c, i]));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (order.get(a[0]) || 0) - (order.get(b[0]) || 0))
    .map(([l]) => l)
    .slice(0, 4);
}

/** Arah jalan satu bus lewat patokan, atau null bila tidak terbukti. */
export function geoDirectionForBus(
  bus: BusRecord,
  routeDetail: RouteDetail | null,
  refCode: string,
  lookup?: StopCoordLookup,
): string | null {
  // 1. Segmen rute lewat patokan (paling stabil).
  if (routeDetail && bus.route === routeDetail.id) {
    const c = classifyBusDirection(bus, routeDetail);
    if (c.direction) {
      const stops = c.direction.stops;
      // v1.2.11 — gabungkan kemunculan patokan BERURUTAN (loop 4D/L13E
      // di Patra: Patra muncul 2x berturut-turut, 3 m apart). Segmen
      // "Patra -> Patra" itu degenerate (bearing Selatan/Utara palsu);
      // segmen yang benar = halte sebelum kelompok pertama ->
      // halte sesudah kelompok terakhir.
      const groups: { first: number; last: number }[] = [];
      for (let i = 0; i < stops.length; i++) {
        if (stops[i].code !== refCode) continue;
        if (groups.length && groups[groups.length - 1].last === i - 1) groups[groups.length - 1].last = i;
        else groups.push({ first: i, last: i });
      }
      for (const g of groups) {
        const s = stops[g.first];
        const prev = g.first > 0 ? stops[g.first - 1] : null;
        const next = g.last + 1 < stops.length ? stops[g.last + 1] : null;
        if (prev && next && prev.lat !== undefined && prev.lon !== undefined && next.lat !== undefined && next.lon !== undefined) {
          return compass(bearingTo(prev.lat, prev.lon, next.lat, next.lon));
        }
        // Fallback per kemunculan di dalam kelompok (ujung rute).
        for (let i = g.first; i <= g.last; i++) {
          const si = stops[i];
          const p = i > 0 ? stops[i - 1] : null;
          const n = i + 1 < stops.length ? stops[i + 1] : null;
          if (p && si.lat !== undefined && si.lon !== undefined && p.lat !== undefined && p.lon !== undefined) {
            return compass(bearingTo(p.lat, p.lon, si.lat, si.lon));
          }
          if (n && si.lat !== undefined && si.lon !== undefined && n.lat !== undefined && n.lon !== undefined) {
            return compass(bearingTo(si.lat, si.lon, n.lat, n.lon));
          }
        }
      }
    }
  }
  // 2. v1.2.9 — halte sebelum -> halte berikut bus dari daftar seed,
  //    supaya SEMUA rute ikut, bukan cuma rute terpilih. Ini yang
  //    memperbaiki bug v1.2.8: saat "Semua rute", routeDetail = null,
  //    jadi klasifikasi hanya dari bearing live (sering hilang /
  //    bus diam) dan baris "Arah jalan" hampir tidak pernah muncul.
  //    Segmen seed ini BUKAN segmen lewat patokan: ini arah jalan bus
  //    di posisinya sekarang. Untuk bus yang mendekati patokan di
  //    koridor lurus, arahnya sama dengan arah lewat patokan; bila
  //    ada belokan tajam antara posisi bus dan patokan, metode ini
  //    bisa salah — makanya metode (1) di atas tetap didahulukan
  //    bila detail rute bus itu ada. Syarat jarak >= 0,2 km: segmen
  //    yang lebih pendek dari itu bisa didominasi selisih sisi jalan
  //    (Timur/Barat ~100 m) dan bearing-nya tidak stabil.
  if (lookup) {
    const pc = lookup(bus.prevStop);
    const nc = lookup(bus.nextStop);
    if (pc && nc) {
      const d = distBetween(pc.lat, pc.lon, nc.lat, nc.lon);
      if (d >= 0.2) return compass(bearingTo(pc.lat, pc.lon, nc.lat, nc.lon));
    }
  }
  // 3. Bearing live, hanya bila bus sedang jalan (atau speed tak diketahui).
  if (bus.bearing !== undefined && bus.bearing !== null) {
    if (bus.speedKmh === undefined || bus.speedKmh >= 5) {
      return compass(Number(bus.bearing));
    }
    return null; // diam di halte: bearing tidak dipercaya
  }
  return null;
}

/**
 * Sumbu dominan dari daftar arah jalan yang terklasifikasi, atau null
 * bila tidak ada bus terklasifikasi atau sumbu dominan < 80%.
 * Mengembalikan pasangan [a, b] dalam urutan GEO_AXES (mis. Utara dulu).
 */
export function dominantGeoAxis(labels: (string | null)[]): [string, string] | null {
  const classified = labels.filter((l): l is string => l !== null);
  if (!classified.length) return null;
  let best: [string, string] | null = null;
  let bestCount = 0;
  for (const axis of GEO_AXES) {
    const n = classified.filter((l) => l === axis[0] || l === axis[1]).length;
    if (n > bestCount) {
      bestCount = n;
      best = axis;
    }
  }
  if (!best || bestCount / classified.length < 0.8) return null;
  return best;
}
