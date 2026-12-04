# Log Tes — Monitor Bus TJ (TDD)

Prinsip: tes ditulis dari spesifikasi halaman v13.26 (red → green per
fitur). Semua tes memakai mock: mqtt.js di-mock (FE), fetch TJ di-stub
(BE), dan fetch BE di-stub (tes App). TIDAK ADA tes yang bergantung broker
live atau API TJ nyata — sesuai fakta VM tidak bisa subscribe broker.

## Cara jalan

```bash
cd frontend && npm test        # Vitest (FE)
cd backend && npm test         # Jest unit (BE)
cd backend && npm run test:e2e # Jest + supertest (BE)
cd frontend && npx tsc -p tsconfig.json --noEmit
cd backend && npm run build
cd frontend && npm run build
```

## Hasil terakhir (27 Okt 2026, sebelum laporan)

| Suite | Hasil |
|---|---|
| FE `src/lib/bus.test.ts` (logika murni) | 40/40 lolos |
| FE `src/components/BusTable.test.tsx` | 5/5 lolos |
| FE `src/components/RefSearch.test.tsx` | 3/3 lolos |
| FE `src/App.test.tsx` (smoke mqtt+BE mock) | 1/1 lolos |
| FE `src/App.test.tsx` (regresi flap 1 detik, 27 Okt 2026) | 1/1 lolos |
| **FE total** | **50/50 lolos** |
| BE `tj.service.spec.ts` | 9/9 lolos |
| BE `tj.controller.spec.ts` | 4/4 lolos |
| BE `app.e2e-spec.ts` | 5/5 lolos |
| **BE total** | **18/18 lolos** |
| `tsc` FE + `tsc` BE + `vite build` + `nest build` | bersih |

## Yang dikunci tes (red → green per fitur)

- Seed: 182 halte, 61 rute, halte pertama H00123P.
- Fuzzy: substring=0, subsequence=1, satu typo lolos, dua typo gagal,
  query &lt;3 karakter substring saja, kode halte tanpa fuzzy, cap 200,
  query kosong = urutan dataset, `parseRefInput` eksak saja.
- Jadwal: hanya 7B (KR +5/+9/+18/+21/+22/+26/+27, BM +64/+69/+73);
  rute lain null.
- Arah: trip_headsign → direction → segmen 7B → generik "menuju X".
- ETA server: kunci publik persis lalu case-insensitive; kunci G tidak
  dipakai; urutan sudah-lewat → server → live → menjauh → kecepatan →
  jadwal; `est=0` tidak dipakai sebagai estimasi berikut (dibuktikan
  sampel 9D: server 3, estimated 0).
- Format ETA: 0 → Sekarang; &lt;30 min+jam bila stops truthy, angka saja
  bila tidak; ≥30 jam saja; segar ≤15 detik hijau, stale oranye.
- Noise: sudah-lewat gugur tanpa grace di semua level (kecuali level 3 =
  semua); ETA server selalu lolos; grace 60 detik; noise 2 = toward +
  unknown.
- Merge anti-kedip: pesan parsial tidak menghapus field lama; map ETA
  baru mengganti map lama; pesan lama/duplikat diabaikan; kecepatan dari
  dua posisi (≥5 detik, ≥10 m, 0,5–80 km/jam).
- Store: dedup `bus_body_no`, cap 200, urutan ETA menaik lalu jarak,
  empty-state, statistik kunci ETA dari map mentah pesan saja.
- Topik: grid 21/48/120, topik rute dedupe, backoff 1/2/5/10/30 detik.
- Panel rute: banner teks+warna, warna saja → label faktual, kosong →
  null; info harga/jam/hari, kosong → null.
- Normalisasi v2 + merge: seed tidak ditimpa, hanya halte baru.
- BE: login guest body `{}`, Bearer dari token (token tidak bocor ke
  hasil), cache token, 401 → login ulang + retry sekali token baru,
  `change_trip` radius 5 + rute_code vs `change_loc` radius 5,
  fallback rute/hardcode, topics kosong → fallback, config → fallback,
  path v2 nearby/search benar.
- FE komponen: pill rute + tujuan + [No. bus] + ETA server berlabel,
  badge pink, kolom tersembunyi tidak dirender, segmen sebelumnya →
  berikut; debounce 6 detik (catatan tunggu, hasil setelah 6 detik,
  ketikan lanjutan tidak me-restart, Escape batal, Enter eksak).
- App smoke: connect mqtt tanpa clientId/username/password,
  `reconnectPeriod: 0`, pesan live → baris "7 min" dalam throttle 3 detik.
- Regresi flap 1 detik (27 Okt 2026, laporan live dari WiFi kantor —
  halaman HTML di jaringan yang sama lancar): close telat dari klien lama
  yang sudah digantikan TIDAK boleh menjadwalkan reconnect. Penyebab:
  `startMqtt` mengakhiri klien lama, tapi event `close` klien lama datang
  belakangan saat `clientRef` sudah menunjuk klien baru, sehingga close
  itu disangka putus baru → timer reconnect → klien sehat dibunuh →
  flap tiap 1 detik selamanya (counter selalu "percobaan 1" karena
  reset tiap CONNECTED). Perbaikan: semua handler per-klien (connect,
  message, error, close) mengabaikan event dari klien yang bukan
  `clientRef.current` lagi.
- Responsif unit: `getBreakpoint` 360/700 → mobile, 701/1024 → tablet,
  1280 → desktop.
- v1.1.0 (tampilan kartu dark + opsi daftar/tabel + pengaturan ke Mode
  developer): `BusCard.test.tsx` (3 tes: kartu menampilkan pill rute +
  nomor bus + chip arah + halte sebelum → berikut + ETA server "2 min" +
  jam + sumber; ETA 0 → "Sekarang"; state kosong tanpa tabel) dan
  `App.test.tsx` (+2 tes: toggle Daftar/Tabel + persistensi `tjView`;
  area/noise/kolom absen di panel utama, muncul di Mode developer).
  Tes lama yang mengasumsikan tabel sebagai default diperbarui (pesan
  live → kartu daftar, nomor bus tanpa kurung siku). FE 55/55.

## Checklist responsif manual (HARUS di browser sungguhan, belum dijalankan)

- [ ] HP ≤700px (Chrome DevTools + HP nyata): panel menumpuk, tombol
      penuh lebar, segmen halte saat ini pecah 2 baris, kolom prioritas
      (Arah tujuan / Halte saat ini / Estimasi ke patokan) terbaca tanpa
      scroll horizontal paksa; target sentuh terasa ≥44px.
- [ ] Tablet 701–1024px: padding mengecil, judul satu tingkat lebih kecil,
      tidak ada elemen meluber.
- [ ] Desktop &gt;1024px: kontainer maks 1280px, panel penuh, tabel penuh.
- [ ] Putar layar HP (portrait ↔ landscape): breakpoint berpindah tanpa
      layout rusak; dropdown patokan tidak terpotong.
- [ ] `prefers-reduced-motion` aktif: tidak ada transisi.
- [ ] Navigasi keyboard saja: Tab mencapai input patokan, chip, dropdown,
      tombol; focus ring terlihat; Escape menutup dropdown.
