# APK Android — Live Bus TJ v1.2.0

BUKAN aplikasi resmi Transjakarta. APK ini hanya WebView yang memuat
bundle React lokal (di `assets/www`), yang berbicara langsung ke
API/MQTT Transjakarta lewat mode langsung (token guest hanya di memori
app, sama seperti halaman HTML lama). Tidak ada akun pribadi, tidak ada
data yang disimpan di server mana pun.

## File

- `live-bus-tj-v1.2.0.apk` — APK yang sudah dibangun dan ditandatangani
  debug (bisa diinstall langsung).
- `app/src/main/AndroidManifest.xml` — paket `com.busmonitor.tj`,
  minSdk 24, targetSdk 34, izin INTERNET, ACCESS_NETWORK_STATE, lokasi.
- `app/src/main/java/com/busmonitor/tj/MainActivity.java` — satu Activity
  WebView, tanpa kode native lain.
- `build-apk.sh` — skrip build tanpa Gradle (aapt2/d8/zipalign/apksigner).

## Install di HP

1. Salin APK ke HP, ketuk file, izinkan "Install dari sumber tak dikenal"
   bila diminta (APK ini bukan dari Play Store).
2. Buka aplikasi "Live Bus TJ". Auto-connect live aktif seperti di web.
3. Coba WiFi dulu bila data seluler gagal handshake — operator seluler
   pernah memblokir port 8084 broker MQTT, dan itu berlaku sama di APK
   maupun di Chrome (bukan bug APK).
4. "Cari halte di sekitar saya" butuh izin lokasi: berikan izin lokasi
   saat diminta, lalu ketuk tombol itu lagi bila prompt pertama ditolak.

## Yang baru di v1.2.0 (juga di web)

- Panel "Arah rute" saat chip rute dipilih: inbound/outbound/loop persis
  API, dengan urutan halte, gate per arah, dan tipe halte/bus_stop per
  arah (bukan dari detail halte induk yang pernah salah).
- Kartu/tabel bus menampilkan "Inbound • … (trip_id) — dari urutan
  halte rute" bila arahnya bisa diklasifikasikan dari urutan halte live.
- Filter arah memakai headsign per arah, bukan hanya termini "A - B".
- Contoh yang dikunci: 6B di Mampang = Inbound Ragunan via Semanggi
  (6B-R07, gate G00271) vs Outbound Balai Kota via Semanggi (6B-R08,
  gate G00272) — BUKAN Galunggung; Galunggung hanya outbound rute 6.

## Build ulang APK

```bash
# 1. Build web mode-langsung, base relatif (wajib untuk file:// WebView)
cd frontend && VITE_DIRECT_MODE=1 npx vite build --base ./
# 2. Build APK (butuh JDK 17 + SDK build-tools 34.0.0 di VM ini)
cd ../android && bash build-apk.sh
# Output: android/live-bus-tj-v1.2.0.apk
```

Keystore debug (`android/debug.keystore`, password `android`) dibuat
sekali oleh skrip dan dipakai ulang, supaya update APK berikutnya
dianggap update aplikasi yang sama. Jangan pakai keystore ini untuk
distribusi publik — ini hanya untuk install pribadi.

## Batasan yang jujur (sama seperti versi web)

- Verifikasi struktur APK sudah dilakukan di VM (apksigner verify v2+v3,
  aapt2 dump badging, isi assets/www + classes.dex diperiksa), TAPI
  install dan jalan di HP nyata belum bisa diverifikasi dari VM
  (emulator di VM ini tidak bisa boot penuh) — jadi install di HP
  adalah uji finalnya, seperti uji live web sebelumnya.
- Bila API TJ berubah bentuk respons rute, panel arah hilang saja dan
  UI jatuh kembali ke termini lama — tidak ada tebakan.
- API rute hanya memberi SATU trip per arah; varian trip live bisa
  berbeda, jadi klasifikasi arah selalu dilabeli sumbernya.
