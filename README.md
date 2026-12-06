# Monitor Bus TJ — React (FE) + NestJS (BE) — v1.10.1

Port halaman tunggal `mqtt-live-7b-browser.html` (v13.26) menjadi aplikasi
terpisah: frontend React + Vite + TypeScript, backend NestJS + TypeScript.
**File HTML lama tidak diubah** — proyek ini hidup berdampingan dengannya.

## v1.10.1 — Rencana: judul leg baru, 3 bus per leg, bus bisa diklik (6 Des 2026)

- Judul leg di slide "Rencana" (issue #27, follow-up v1.10.0): leg 1
  "Mulai di Halte …", leg 2+ "di Halte … transfer ke rute …" (jawaban
  Q1: pakai kata "rute"); label "Leg n —" dan kode halte dihapus dari
  judul leg DAN dari baris tujuan "Turun di …" (jawaban Q2).
- Tiap leg menampilkan 3 bus berikutnya (sebelumnya 2) — `planEta.ts`
  `slice(0, 3)`; urutan ETA menaik tetap.
- Baris bus di Rencana bisa diklik (mouse + Enter/Space) → halaman
  Detail Bus, mengikuti pola `BusTable` (`bus-row-clickable`,
  `role="button"`, `tabIndex 0`); `onSelectBus` diteruskan dari App
  (`openDetail`).
- Verifikasi: Vitest 284/284, tsc bersih; Playwright rencana 42/42,
  koridor 22/22, fallback peta 13/13, halte-rute 27/27, keyboard
  33/33, filter garis rute 11/11, skenario back Detail 18/18.
  (Angka Vitest/keyboard v1.9.6 di README lama — 243/243 dan 34/34 —
  adalah klaim yang tidak cocok dengan hasil ukur ulang di main
  v1.9.6: 241/241 dan 33/33; angka di atas adalah hasil ukur.)

## v1.10.0 — slide ke-4 "Rencana": rencana perjalanan dinamis (6 Des 2026)

- Kartu keempat di carousel pencarian ("Rencana", issue #25): rencana
  perjalanan tersimpan, tiap rencana = beberapa leg (halte naik + rute
  + arah per rute). Tiap leg menampilkan 2 bus berikutnya + ETA live
  (menit) di halte naiknya; langkah terakhir "Turun di …" tanpa ETA.
- Dinamis, bukan hardcode: tambah/ubah/hapus rencana + leg lewat form
  di slide, tersimpan di localStorage (`tjPlans` + `tjActivePlanId`).
  Boleh simpan banyak rencana; satu aktif dipilih dari dropdown.
- Rencana default (sudah terisi): Leg 1 Mampang Prapatan (H00123P)
  rute 6/6A/6H arah Kuningan (6 "Galunggung", 6A "Balai Kota via
  Kuningan", 6H "Senen" — arah terverifikasi dari data rute); Leg 2
  Kuningan (H00043P) rute 6K; turun di Mega Kuningan (B02396P).
- Topik MQTT di mode Rencana = union rute semua leg rencana aktif
  (bukan semua rute); arah difilter via `classifyBusDirection` bila
  detail rute tersedia, fail-open bila tidak ada. ETA memakai
  `serverEtaForRef` + format `etaCellForMinutes` yang sudah ada
  (floor menit, 0 → "Sekarang", ≥30 mnt hanya jam kedatangan).
- v1 ini ETA per leg saja — saran transfer pintar DITUNDA, tanpa
  filter hari, tanpa peta di slide Rencana.
- Verifikasi: Vitest 283/283, tsc bersih; Playwright rencana 37/37,
  koridor 22/22, fallback peta 13/13, halte-rute 27/27, keyboard
  33/33, filter garis rute 11/11, skenario back Detail 18/18.
  (Angka Vitest/keyboard v1.9.6 di README lama — 243/243 dan 34/34 —
  adalah klaim yang tidak cocok dengan hasil ukur ulang di main
  v1.9.6: 241/241 dan 33/33; angka di atas adalah hasil ukur.)

## v1.9.6 — perapihan: hapus teks & tombol yang dicoret (5 Des 2026)

- Hapus semua yang dicoret hijau di 3 screenshot Abdul: baris "Trip
  {tripId} · Arah {sumber}" di Detail Bus (`BusDetail.tsx`); caption
  garis rute varian polyline di peta Detail (`BusDetailMap.tsx` —
  caption fallback yang jujur dipertahankan: garis lurus / rute tidak
  tersedia / arah tidak dapat dipastikan); baris jumlah "X bus · Y halte
  di peta", legenda peta, dan teks atribusi basemap di `LiveMap`
  (atribusi OSM tetap tersedia lewat kontrol "i" MapLibre); dua baris
  footer ("Data live..." + "Versi aplikasi...").
- Tombol Mode developer DIBIARKAN (jawaban Q1 Abdul: "biarin dulu aja")
  — fitur Mode developer tidak disentuh. Baris versi di footer ikut
  terhapus, jadi versi aplikasi kini hanya di package.json /
  AndroidManifest / README (bukan lagi di tampilan footer).
- Verifikasi: Vitest 243/243, tsc bersih; Playwright koridor 22/22,
  fallback peta 13/13, halte-rute 27/27, keyboard 34/34,
  filter garis rute 11/11, skenario back Detail 18/18.

## v1.9.5 — tombol back HP di Detail Bus (5 Des 2026)

- Tombol back HP (system back Android) di Detail Bus kini kembali ke
  daftar (homepage 3 slide), bukan keluar aplikasi: buka Detail
  mendorong satu entry history (`pushState` + `popstate` menutup
  Detail, `frontend/src/lib/detailHistory.ts`). Tombol "‹ Kembali" di UI
  dan tombol Mode developer dari Detail ikut konsisten (pop entri
  supaya tidak basi — mekanisme B: state dibersihkan langsung, lalu
  `history.go(-n)`). Sisi Android tidak diubah
  (`MainActivity.onBackPressed()` sudah benar: `canGoBack()` →
  `goBack()`).
- Kartu halte di peta Detail mendapat entry history sendiri (Q1:
  "Tutup kartu dulu"): back pertama menutup kartu, back kedua
  menutup Detail. `pushState` dibungkus try/catch — bila WebView/
  browser menolak (batasan `file://`), Detail/kartu tetap terbuka
  normal (terdegradasi seperti sebelum v1.9.5).
- Verifikasi: Vitest 243/243 (termasuk 7 test baru helper history),
  tsc bersih; Playwright koridor 22/22, fallback peta 13/13,
  halte-rute 27/27, keyboard 34/34, filter garis rute 11/11,
  skenario back baru 18/18. Catatan: `history.length` tidak kembali
  ke 1 setelah Detail ditutup lewat UI (entry tetap ada di arah
  forward) — yang diverifikasi adalah back berikutnya no-op (tidak
  ada popstate, daftar tetap tampil).

## v1.9.4 — konfigurasi TJ dari env var (5 Des 2026)

- Konstanta TJ (URL API, device ID, URL broker fallback) tidak lagi
  hardcode di repo — frontend membacanya dari `VITE_TJ_API` /
  `VITE_DEVICE_ID` / `VITE_BROKER_FALLBACK` (Vite), backend dari `TJ_API` /
  `DEVICE_ID` / `BROKER_FALLBACK` (`process.env`, dimuat `@nestjs/config` +
  `dotenv` di `main.ts`). Nilai ada di file `.env` (gitignored) dan, untuk
  CI, di GitHub Secrets — **tiga secret wajib dibuat di Settings sebelum
  tag v1.9.4, kalau tidak build CI gagal** (plugin `require-tj-env` di
  `vite.config.ts` membatalkan build bila var kosong; build tanpa env var
  gagal dengan pesan jelas, bukan diam-diam rusak). Timeout 15000 tetap
  konstanta kode (bukan kredensial). `App.tsx` memakai fallback broker
  dari env var bila fetch config gagal; bila itu pun kosong, MQTT tidak
  menghubungkan dan menampilkan pesan yang jelas.
- File test memakai URL/identitas palsu (`wss://broker.test/mqtt`,
  `https://api.test`, `test-device`); script `fetch-corridor-seeds.mjs`
  membaca `TJ_API`/`TJ_DEVICE_ID` dari environment. README dan komentar
  tidak lagi menyebut URL literal.
- Verifikasi: Vitest 236/236 (termasuk 4 test baru env var), tsc bersih;
  test backend 15/15 + e2e 5/5; Playwright koridor 22/22, fallback peta
  13/13, halte-rute 27/27, keyboard 34/34, filter garis rute 11/11.
  Build single-file dengan env var berhasil (nilai dari env tersisip ke
  bundle); tanpa env var build gagal dengan pesan jelas.
- Catatan: nilai tetap ada di hasil build (HTML/APK) karena aplikasi
  client-side butuh URL aslinya — env var menyembunyikan dari repo,
  bukan dari output build. Riwayat commit lama masih berisi nilai lama;
  pembersihannya (tulis ulang riwayat + force-push) adalah pekerjaan
  terpisah (issue #19), setelah v1.9.4 rilis.

## v1.9.3 — filter garis rute peta Halte ikut chip rute (5 Des 2026)

- Filter chip rute ("Rute patokan") kini diterapkan ke garis & halte peta
  Halte: pilih "6" → hanya garis hijau + 19 halte rute 6; pilih "7B" →
  hanya garis cokelat + 80 halte; "Semua rute" → kembali semua garis +
  329 halte; ganti patokan me-reset filter ke "ALL". Hitungan "N halte di
  peta" ikut berubah (berasal dari `stops.length`).
- `halteMapStops`/`halteMapLines` menerima parameter `filterRoute`
  (opsional; "ALL"/kosong/tidak dikenal = semua rute seperti sekarang);
  memo `refStopStops`/`refStopLines` tambah dep `filterRoute`. Dropdown
  "Arah jalan"/"Arah" sengaja tidak ikut memfilter garis (keputusan Q3).
- Verifikasi: Vitest 232/232, tsc bersih; Playwright koridor 22/22,
  fallback peta 13/13, halte-rute 27/27, keyboard 34/34, filter garis
  rute 11/11.

## v1.9.2 — perbaikan desain Gelombang 2: umpan balik, struktur & kebersihan (5 Des 2026)

- Fase 4: tinggi track carousel mengikuti slide aktif; garis rute di bawah
  label halte (label 12px, halo 2px); clustering dot halte di peta Halte
  (radius 40, sampai zoom 14) dan peta Detail Bus (radius 30) — ketuk
  cluster = zoom in, ketuk dot = buka kartu halte; **bukan opsi A: semua
  329/403 halte tetap ada di source**; lantai font kecil naik (xs 12→13px),
  label ETA 14px; skenario v1.2.4 (pill rute satu baris) terverifikasi ulang.
- Fase 5: indikator "Memfilter…" selama debounce pencarian (1 detik);
  indikator "Memuat peta rute…" saat detail rute/koridor dimuat; tombol
  filter berlabel "Filter ▾/▴"; empty state baru tanpa "Hubungkan live";
  umur data di baris sumber ETA saat pesan basi (>15 detik); chip arah
  hanya tujuan ("Kampung Rambutan") — tripId + sumber keyakinan pindah ke
  Detail Bus (perubahan format chip v1.2.7, disetujui eksplisit lewat Q3).
- Fase 6: urutan heading benar (h1 sebelum h2) tanpa ubah tampilan
  (screenshot sebelum/sesudah identik 0 piksel); token `--color-live-soft`
  didefinisikan di kedua tema; atribusi peta 12px (koreksi: prefix class
  MapLibre adalah `maplibregl-`, bukan `maplibre-` — selector rencana
  tidak cocok dengan apa pun); footer dipangkas ("v13.26" + URL broker
  pindah ke panel developer); footer (toggle tema + Mode developer) juga
  tampil di Detail Bus, yang kini punya h1 sendiri; tombol Mode developer
  dari detail kembali ke daftar dengan panel terbuka.
- Verifikasi: Vitest 229/229, tsc bersih; Playwright koridor 22/22,
  fallback peta 13/13, halte-rute 27/27, keyboard 34/34, Gelombang 2
  (V1–V15) 103 cek lolos. Dua suite lama (keyboard K3/K4, halte-rute R1/R7)
  diperbarui untuk menunggu hasil asli melewati "Memfilter…" (Job 5.1).

## v1.9.1 — perbaikan desain Gelombang 1: kontras & keyboard (5 Des 2026)

- Fase 1 (Critical): helper kontras WCAG `fgForBg` — 8 rute terang (6, 6A,
  6B, 6V, 9, 9A, 9C, 9D) kini berteks hitam (≥4,5:1); 7B tetap putih
  (5,31:1); warna teks dari pesan live hanya dipakai bila lolos kontras,
  termasuk marker bus di peta (LiveMap + Detail Bus); fallback marker
  `#1d5cb8` (putih 6,41:1).
- Fase 2 (High): tombol primer memakai token baru `--color-btn-primary`
  `#1d5cb8` (putih 6,41:1, `--color-primary` tidak diubah); legenda halte
  memakai token `--color-stop` (gelap `#6ea8fe`, terang `#155e9c`); badge
  pink berteks `#111111` (7,13:1); dot koneksi hijau/kuning memakai token
  `--color-live`/`--color-stale`.
- Fase 3: outline fokus biru (`--color-accent` gelap `#60a5fa`, terang
  `#1d5cb8`); baris tabel bisa dijangkau keyboard (role button + Enter/
  Spasi) dan semua `<th>` punya `scope="col"`; slide carousel tersembunyi
  tidak lagi bisa di-Tab (`visibility: hidden`); dot koneksi 44×44 px;
  ketiga dropdown pencarian jadi listbox lengkap (panah + Enter +
  `aria-activedescendant`); label "Koridor:" terasosiasi ke input,
  placeholder pencarian halte, ikon dekoratif `aria-hidden`.

## v1.9.0 — slide Koridor + 220 halte koridor 1–13 di pencarian (4 Des 2026)

- Slide ketiga "Koridor" di carousel kartu pencarian (Halte / Rute /
  Koridor, keputusan Abdul 21:49 WIB): atasnya pemilih koridor 1–13
  (dropdown seperti pencarian Rute/Halte — revisi 22:10 WIB: 13 chip
  bertumpuk membuat kartu Koridor sangat tinggi dan slide Halte/Rute
  ikut ketarik tinggi karena track carousel flex; plus
  `align-items: flex-start` di track supaya slide pendek tidak lagi
  ikut meregang), di bawahnya peta live koridor yang dipilih — halte
  koridor + bus live rute UTAMA koridor itu saja (bukan varian
  6A/6B/6K) + **garis rute per arah** (warna rute, decode polyline
  API; fallback garis lurus antar halte bila polyline kosong —
  revisi 22:14 WIB atas permintaan Abdul). Topik MQTT = rute utama
  saja (mekanisme sama dengan mode Rute); tanpa daftar bus di bawah
  map, tanpa tombol "Jadikan patokan", tanpa follow lokasi. Kamera
  fit ke halte + bus koridor sekali saat dipilih / koridor berubah
  (plus sekali saat bus live pertama muncul); tombol "Pusatkan ke
  Koridor N" mengembalikan bingkai itu. Baris ETA di kartu bus
  disembunyikan di mode koridor (ETA ke titik tengah koridor tidak
  bermakna). LiveMap kini punya scope `"corridor"` (selain `"all"` /
  `"refStop"`); kelas wrapper ringkas diganti `.embedded-map`.
- **Bug 22:13 WIB (ditemukan dari screenshot Abdul):** bila
  `tjView="map"` tersimpan (peta dev Mode developer), cabang view
  `"map"` dicek SEBELUM cabang koridor — peta koridor tertelan peta
  dev dan menampilkan SEMUA 403 halte (Velodrome H00258P, koridor 4,
  muncul di peta Koridor 6; bus tetap rute 6 saja karena topik sudah
  koridor). Perbaikan: cabang koridor mendahului view `"map"` —
  peta koridor adalah isi mode Koridor, view tidak berlaku di sana.
  Diverifikasi Playwright dengan `tjView="map"` tersimpan (tetap
  "0 bus · 19 halte di peta", tanpa tombol "Lokasi saya").
- Pencarian halte kini lengkap koridor 1–13: seed 183 → **403 halte**
  (generator baru `frontend/scripts/fetch-corridor-seeds.mjs`,
  `npm run seeds:corridors`). 220 halte baru dari `GET /v2/route/{1..13}`;
  `routes` tiap halte diverifikasi ke file rute-nya sendiri (81 file)
  — array `routes` mentah objek halte API terbukti berisi rute hantu
  ("1" di Rawa Barat/Pasar Santa/Petamburan, "6B" di Kuningan) dan
  tidak dipakai. Koreksi v1.7.0: "6B" dihapus dari H00043P Kuningan
  (file 6B "via Semanggi" tidak memuat Kuningan; yang benar 6A).
  Tanjung Duren (H00210S/H00211S), Petamburan (H00036C), dan Bundaran
  HI Astra (H00022P) kini ketemu di pencarian.
- Tes: FE 185/185 (termasuk 10 tes baru: koridor, CorridorPicker
  dropdown, `searchCorridors`, `corridorRouteLines`, LiveMap scope
  corridor, 3 nama laporan), tsc bersih; verifikasi Playwright
  37/37 (harness sementara: marker bus + kartu bus tanpa baris ETA
  + detail lengkap, kartu halte tanpa "Jadikan patokan"; halaman
  utama nyata dengan intercept login + /v2/route/6: 3 kartu, 3 nama
  laporan, dropdown koridor, tinggi carousel 178 px, peta koridor
  19 halte + garis rute hijau (terlihat di screenshot), topik
  koridor, kembali ke Halte; regresi `tjView="map"` tersimpan: peta
  koridor tetap tampil 19 halte, bukan peta dev 403 halte).
  Harness dihapus setelah tes (pola v1.8.0); skrip tes di
  `workspace/pwcheck/test-corridor.mjs` + screenshot
  `corridor-harness.png` / `corridor-main.png` /
  `corridor-regression.png`.
- **Ketahanan peta di data seluler (revisi 5 Des 2026, laporan Abdul
  05:52 WIB):** di data seluler, fetch style OpenFreeMap gagal
  ("AJAXError: Failed to fetch (0): .../styles/dark") dan MQTT
  putus ("Tidak ada koneksi"); di WiFi keduanya normal. Penyebab:
  jaringan selulernya tampak memblokir host/port itu (broker MQTT
  hanya di port 8084 — tidak ada endpoint 443; config TJ hanya
  mengiklankan satu URL broker). Peta kini berantai
  otomatis per tema (modul murni `lib/mapStyle.ts`): OpenFreeMap →
  CARTO basemaps (host lain, dark-matter/positron, keduanya HTTP 200)
  → gaya lokal minimal inline (tanpa fetch — peta tetap terbuka
  dengan marker bus/halte + garis rute di latar polos). Rantai maju
  hanya bila error memuat URL style yang sedang dipakai (error tile
  diabaikan — dulu setiap error memunculkan banner); penjaga timeout
  15 dtk memajukan rantai bila fetch menggantung; atribusi basemap
  mengikuti provider aktif; banner error kini punya tombol "Coba
  lagi" (reset ke style utama). Pola sama diterapkan ke BusDetailMap
  (garis rute ditambah ulang saat styleIdx berubah). Live data di
  seluler tetap tidak bisa dipaksa dari aplikasi bila port 8084
  diblokir operator — aplikasi sudah me-retry MQTT selamanya
  (backoff maks 30 dtk); pakai WiFi untuk live.
  Revisi peta 5 Des: FE 192/192 (tes baru: rantai fallback +
  `isStyleFetchError` + atribusi di `mapStyle.test.ts`, tombol
  "Coba lagi" di LiveMap/BusDetailMap); Playwright
  `test-map-fallback.mjs` 13/13 (OFM gagal → CARTO; OFM+CARTO gagal
  → gaya lokal; OFM menggantung → timeout 15 dtk → CARTO; tanpa
  banner, tanpa pageerror) + tes koridor halaman utama & regresi
  22/22 lolos ulang.

## v1.8.0 — peta halte patokan menempel di Daftar (4 Des 2026)

- Peta halte patokan di mode normal (bukan Mode developer), menempel
  di atas daftar kedatangan seperti peta di halaman Detail Bus —
  daftar tetap di bawah. Isinya hanya yang ada di rute patokan:
  marker halte patokan + marker bus live dari daftar (tanpa garis
  rute, tanpa halte lain). Klik bus → kartu singkat + tombol detail
  lengkap; klik halte → kartu singkat tanpa tombol "Jadikan
  patokan" (halte itu sudah patokan). Tanpa tombol follow lokasi
  saya. Kamera fit ke patokan + bus sekali saat dibuka / patokan
  berubah (plus sekali saat bus live pertama muncul); tanpa
  auto-follow; tombol "Pusatkan ke {patokan}" mengembalikan
  bingkai itu. Peta tidak mengubah patokan dan tidak butuh topik
  MQTT baru (bus = rows, topik patokan sudah ada). Tinggi peta
  ringkas 320/260 px seperti peta Detail Bus. Hanya tampil di
  tampilan Daftar mode patokan (bukan mode Rute / Tabel).
- LiveMap kini punya prop `scope: "all" | "refStop"` (default
  "all" — peta semua-bus Mode developer tidak berubah).
- Tes: FE 171/171 (termasuk 2 tes baru LiveMap scope), tsc
  bersih; verifikasi Playwright 15/15 (harness sementara:
  marker bus + kartu bus + detail lengkap, kartu halte tanpa
  "Jadikan patokan", peta menempel di halaman utama).

## v1.7.0 — halte di peta Detail Bus bisa diklik (4 Des 2026)

- Klik dot halte di peta Detail Bus → kartu detail singkat: nama + kode
  halte, ETA bus ini ke halte itu (format sama dengan daftar kedatangan,
  satu sumber: `upcoming` dari Detail Bus — bukan hitung ulang), status
  (Halte berikut / Akan datang / Sudah lewat / tidak diketahui), urutan
  (halte ke-N dari total), tag "Patokan" bila halte itu patokan aktif.
  Area sentuh 14 px (dot terlihat 5 px) + cincin seleksi pada halte
  terpilih. Tutup lewat tombol × atau Esc; klik peta kosong tidak
  menutup (konsisten dengan LiveMap). Tanpa tombol "Jadikan patokan"
  (mengubah patokan dari Detail Bus akan mengubah daftar di bawahnya
  secara diam-diam) dan tanpa daftar rute yang lewat halte itu.
- Tombol "Lihat di daftar kedatangan" di kartu (hanya bila halte ada di
  daftar): menutup kartu, smooth-scroll ke baris daftar itu, baris
  berkedip 2 detik. Identitas klik = (kode halte, indeks di arah) —
  rute loop yang mengulang kode halte yang sama tetap terbedakan.
- Perbaikan: `BusDetailMap` kini mengimpor `maplibre-gl.css` sendiri
  (sebelumnya hanya `LiveMap` yang mengimpor — marker bus Detail Bus
  sempat jadi elemen statis selebar kontainer di luar kanvas saat CSS
  itu tidak termuat, terungkap oleh harness Playwright).
- Perbaikan pencarian halte "Kuningan" (4 Des 2026 malam): halte BRT
  Kuningan H00043P ternyata ADA di seed — tapi terkubur di peringkat
  pencarian (semua substring seri skor 0, diputus indeks seed 168 dari
  182, di bawah lipatan dropdown 260 px). Peringkat kini: nama persis
  dulu (-2), lalu awalan nama (-1), baru substring (0) — ketik
  "Kuningan" → "H00043P — Kuningan" langsung pertama; "Kuningan 1"
  mendahului "Lintas Atas Kuningan Mampang". Data: rute "6B"
  ditambahkan ke H00043P (terverifikasi `GET /v2/route/6` + loop 6K),
  seed baru H00118P "Flyover Kuningan" (-6.202779, 106.827655; rute
  6/13E/L13E). Seed kini 183 halte. Verifikasi Playwright dropdown
  8/8 (ketik → item pertama → klik → patokan berubah).
- Tes: FE 169/169 (termasuk 10 tes baru `stopCardInfo` + kartu halte,
  1 tes baru peringkat "Kuningan" + data klaster), tsc bersih;
  verifikasi Playwright 10/10 (klik halte → kartu → tombol
  daftar → scroll + flash → tutup kartu → Esc) + 8/8 dropdown
  pencarian "Kuningan".

## v1.6.0 — peta Detail Bus + semua bus & lokasi saya (4 Des 2026)

- Peta realtime di Detail Bus (`frontend/src/components/BusDetailMap.tsx`):
  garis rute bus itu + posisi bus live, di antara kotak info dan daftar
  "Kedatangan Bus". Garis = polyline per arah dari `GET /v2/route/:id`
  (Google Encoded Polyline presisi 5 — terverifikasi sampel 7B: inbound
  348 titik, median halte→garis 4 m); arah dipilih dari klasifikasi
  urutan halte live; bila arah tidak dapat dipastikan, garis tidak tampil
  (bukan tebakan). Fallback: garis lurus antar halte, dilabeli jujur.
  Fit sekali saat dibuka + tombol "Pusatkan ke bus", tanpa auto-follow.
- Peta Mode developer: fetch SEMUA bus (bukan hanya yang lewat patokan)
  + lokasi saya realtime (watchPosition, titik biru + lingkaran akurasi +
  tombol "Lokasi saya" dengan follow; geser manual mematikan follow).
  Fetch topik sesuai zoom/pusat peta (radius terukur: R1=9, R2=25, R3=42
  topik; zoom ≤10 pakai topik rute 61 rute seed); cap store 2000 saat
  Peta aktif, render cap 300 bus terdekat dari pusat.
- Patokan efektif mode peta (keputusan Abdul 4 Des 2026): HANYA saat Mode
  developer + Peta aktif, patokan bukan Mampang Prapatan melainkan lokasi
  saya (bila follow aktif) atau pusat peta (nama halte bila tepat di
  atas halte); patokan tersimpan tidak ditimpa — keluar dari Peta atau
  matikan Mode developer, patokan kembali ke yang tersimpan.
- Tes: FE 158/158 (termasuk decode polyline sampel 7B nyata, viewport,
  cap store, BusDetailMap), BE 15/15 (termasuk radius viewport); build web + single-file bersih.

## v1.2.0 — format inbound/outbound (27 Okt 2026)

- Panel "Arah rute" saat chip rute dipilih (`frontend/src/components/RouteDirections.tsx`,
  logika murni di `frontend/src/lib/routeDirections.ts`): inbound/outbound/
  loop persis `GET /v1|v2/route/:id`, dengan urutan halte, gate per arah,
  dan tipe halte/bus_stop per arah. Tipe diambil dari daftar halte rute,
  BUKAN detail halte induk (detail induk pernah salah: Setiabudi
  Integritas H00215P disebut bus_stop dengan G00298, padahal di rute 6
  kedua arahnya halte, gate G00299/G00301).
- Klasifikasi bus live ke satu arah dari urutan halte (prev→next
  berurutan), lalu halte berikut saja, lalu trip_headsign — dengan
  pemutus nama bila kode publik sama di dua arah (Denpasar Arah Timur/
  Barat, sama-sama H00109S). Bila tidak bisa diputuskan, tampil
  "tidak dapat dipastikan", bukan tebakan. API hanya memberi satu trip
  per arah, jadi klasifikasi selalu dilabeli sumbernya.
- Filter arah memakai headsign per arah; kartu/tabel menampilkan
  "Inbound • … (trip_id) — dari urutan halte rute" bila terklasifikasi.
- Contoh yang dikunci tes: 6B di Mampang = Inbound Ragunan via Semanggi
  (6B-R07, G00271) vs Outbound Balai Kota via Semanggi (6B-R08, G00272),
  BUKAN Galunggung (itu outbound rute 6, 6-R05, G00273).
- Mode langsung untuk APK (`frontend/src/lib/tjDirect.ts`, build dengan
  `VITE_DIRECT_MODE=1`): FE memanggil tijeapi langsung, token guest hanya
  di memori app. CORS tijeapi = `*`, terverifikasi 27 Okt 2026.
- APK Android: lihat `android/README.md` dan `android/build-apk.sh`
  (tanpa Gradle, aapt2/d8/zipalign/apksigner; paket `com.busmonitor.tj`).
- Tes: FE 68/68 (termasuk 11 tes routeDirections + 2 tes panel arah),
  BE 13/13, build web bersih (chunk utama ~224 kB, mqtt ~345 kB lazy).

Bahasa UI: Indonesia. Data live: MQTT Transjakarta lewat mqtt.js varian
persis aplikasi (tanpa clientId, tanpa auth) dari browser pengguna.

## Menjalankan

```bash
# Backend (port 3001)
cd backend && npm install && npm run start:dev

# Frontend (port 5173, proxy /api -> localhost:3001)
cd frontend && npm install && npm run dev
```

Buka http://localhost:5173. Auto-connect live aktif kecuali `?noauto=1`
(tombol "Hubungkan (persis aplikasi)" untuk memulai manual).

Build produksi:

```bash
cd backend && npm run build && npm start
cd frontend && npm run build && npm run preview
```

## Arsitektur

- `frontend/src/lib/bus.ts` — seluruh logika murni port v13.26 (ETA,
  filter, fuzzy, topik, merge pesan anti-kedip, store bus). Tanpa
  dependensi React/DOM, diuji murni dengan Vitest.
- `frontend/src/components/` — `BusTable`, `RefSearch` (debounce 6 detik),
  `StopIcon` (SVG persis aplikasi), `stopIcons.ts` (string SVG dari F30173).
- `frontend/src/App.tsx` — orkestrasi: MQTT (lazy import mqtt.js),
  topik dinamis via BE, panel patokan, filter, Mode developer.
- `backend/src/tj/` — `TjService` (proxy API TJ, token guest saja di
  memori server, retry 401: login ulang guest + 1 retry), `TjController`
  (`/api/health`, `/api/config`, `/api/seeds`, `/api/topics`,
  `/api/stops`, `/api/routes/:id`), `topics.ts` (grid hardcode + topik rute).
- `backend/src/data/seeds.json` + `frontend/src/data/seeds.ts` — 182 halte
  seed + 61 rute, digenerasi dari SATU sumber (halaman kanonis v13.26)
  lewat `scripts/extract-data.mjs`. Jangan edit tangan; regenerasi bila
  halaman kanonis berubah: `node scripts/extract-data.mjs`.
- FE **tidak pernah** memegang token TJ. Token guest hanya ada di memori
  proses BE, tidak pernah di-log, tidak pernah ditulis ke file, tidak
  pernah dikirim ke FE. Tanpa kredensial pribadi apa pun.

## Perilaku yang diport (v13.26)

- Panel patokan: dropdown fuzzy (ambang edit 1; kode halte substring saja,
  tanpa fuzzy) + debounce 6 detik (timer tunggal berjangkar di ketikan
  pertama; Enter langsung, Escape batal, blur batal + sembunyi 200 ms);
  input eksak saja, kode tak dikenal → lookup server, selain itu kembali
  ke patokan (tidak menebak); tombol halte sekitar (geolocation + radius
  10), cari nama via server (limit 3), segarkan metadata patokan.
- Tampilan default v1.1.0: daftar kartu dark (meniru kartu aplikasi TJ) —
  pill rute + nomor bus, blok ETA di kanan (label sumber, "X min" besar,
  jam kedatangan), chip arah, halte sebelum → berikut; opsi Daftar/Tabel
  di atas daftar (pilihan tersimpan di localStorage `tjView`).
- Tabel 11 kolom (opsi, bukan default), default tampil hanya Arah tujuan /
  Halte saat ini / Estimasi ke patokan (fresh launch v13.22); semua kolom
  bisa di-toggle, tersimpan di localStorage. Toggle kolom + Level luas
  area + Level noise pindah ke Mode developer (v1.1.0); panel utama hanya
  menampilkan filter arah.
- ETA: urutan sudah-lewat → ETA server (`eta_by_parent_stop_id`, kunci =
  kode publik H/B, bukan stop_id G) → ETA live → menjauh → perkiraan
  kecepatan → perkiraan jadwal (hanya 7B). Floor; 0 → "Sekarang" tanpa
  label; &lt;30 → "X min" + jam (suffix "min" + jam hanya bila pesan
  membawa array `stops`); ≥30 → jam saja. Warna kolom ETA: segar
  (≤15 detik) hijau, stale (&gt;15 detik) oranye. Setiap estimasi berlabel
  sumber; nilai tak dikenal tampil "-", bukan tebakan.
- Filter: rute patokan, chip rute, dropdown arah (segmen generik
  disembunyikan saat filter arah aktif), noise 1/2/3 + grace 60 detik,
  dedup `bus_body_no`, merge pesan parsial (pesan tanpa field tidak
  menghapus nilai lama; map ETA baru mengganti map lama), cap 200,
  bus sudah-lewat langsung gugur, urutan ETA menaik lalu jarak.
- Koneksi: mqtt.js tanpa clientId (acak `mqttjs_`) tanpa auth ke broker
  Transjakarta (URL dari config, fallback `VITE_BROKER_FALLBACK`); reconnect manual backoff 1/2/5/10/30
  detik; penolakan broker (rc=5) berhenti setelah 3x; banner "Tidak ada
  koneksi" bila percobaan sudah dilakukan (I.5); render throttle 3 detik.
- Topik dinamis via BE: `change_trip` radius 5 + `rute_code` bila rute
  patokan diketahui, `change_loc` radius 5 bila belum (change_trip tanpa
  rute_code terbukti 500); gagal/kosong → fallback topik rute → grid
  hardcode (level area 1: 21, 2: 48, 3: 120 topik).
- v13.26: badge bus pink (`livery.key === "bus_pink"`), banner pengalihan
  + info rute per-chip dari `/v2/route` (hanya bila field non-empty;
  warna saja → label faktual "Pengalihan rute &lt;chip&gt;"; 7B saat ini
  kosong → tidak tampil), baris empty-state.
- Yang SENGAJA tidak diport (diagnostik halaman lama, bukan perilaku
  monitor): mode WebSocket manual, tombol clientId `id_` (selalu rc=5),
  dan login akun perbandingan guest-vs-akun.

## Desain (skill modern-web-design)

Skill terinstal di `workspace/custom-skills/modern-web-design/`. Yang
diterapkan — disesuaikan ke UI data real-time, tanpa 3D/animasi dekoratif:

- Performance-first: mqtt.js lazy-loaded (chunk awal 213 kB, mqtt
  345 kB hanya saat connect); transisi hanya warna/opacity; tanpa
  animasi dekoratif; render tabel throttle 3 detik.
- Bold minimalism: tipografi fluid `clamp()` (skala xs–xl dari skill),
  whitespace lega, palet terbatas (biru TJ `#174CA1`, netral oklch, aksen
  koral hemat); warna rute tetap dari API/pesan, bukan karangan.
- Aksesibilitas: `focus-visible` 3px, skip link "Lewati ke tabel bus",
  `aria-live`/`role="status"`/`role="alert"`, target sentuh ≥44px,
  `prefers-reduced-motion` mematikan transisi.
- Micro-interaction bermakna saja: hover chip/tombol, active scale 0.98,
  warna kesegaran hijau/oranye.

## Responsif (tergantung layar)

Breakpoint sama di CSS (`index.css`) dan logika (`getBreakpoint`):
mobile ≤700px, tablet ≤1024px, desktop selebihnya.

- HP: panel menumpuk vertikal, tombol memenuhi lebar, segmen "Halte saat
  ini" pecah 2 baris (`.cur-next` block, perilaku halaman lama),
  tabel ringkas + scroll horizontal hanya jalan terakhir, dropdown maks
  260px.
- Tablet: padding mengecil, judul mengecil satu tingkat.
- Desktop: kontainer maks 1280px, panel penuh.
- Tes viewport ada di `TESTS.md` (unit `getBreakpoint` + tes komponen
  + checklist manual yang harus dijalankan di browser sungguhan).

## Uji live (WAJIB dari browser di luar VM)

VM ini **tidak bisa** subscribe broker (egress memblokir port 8084 —
terbukti berulang kali). Maka verifikasi live harus dari HP/browser
pengguna di luar VM:

1. Jalankan BE + FE (atau FE build statis + BE), buka halaman di browser
   HP (coba WiFi dulu bila data seluler gagal handshake — operator
   seluler pernah memblokir port 8084).
2. Tekan "Hubungkan (persis aplikasi)" bila tidak auto-connect; tunggu
   status "LIVE via mqtt.js — tersubscribe … topik".
3. Periksa: tabel terisi bus live; ETA server tampil dengan label "ETA
   server (dari pesan live)"; patokan Mampang Prapatan (H00123P) cocok;
   banner/info chip 7B tetap kosong (sesuai API saat ini); badge pink
   hanya bila ada bus `bus_pink`.
4. Ganti patokan (ketik "patra", tunggu 6 detik, pilih Patra Kuningan),
   ganti chip rute dan arah, ubah level noise/area, kecilkan layar ke
   ≤700px (segmen pecah 2 baris, kolom prioritas tetap terbaca).

## Sisa pekerjaan (Fase 2, jujur)

- Uji live dari browser luar VM (di atas) — belum bisa dilakukan dari VM.
- Checklist responsif manual di perangkat nyata (lihat TESTS.md).
- Mode WebSocket manual + tombol diagnostik `id_` tidak diport (sengaja).
- Sapu halte seluruh Jabodetabek masih berhenti di 138 halte (terpisah
  dari proyek ini); seed 182 saat ini hanya melengkapi area
  Lotte/Kuningan/Satrio + seed awal.
- Bila halaman kanonis berubah, regenerasi seed (`scripts/extract-data.mjs`)
  dan jalankan ulang seluruh suite.
