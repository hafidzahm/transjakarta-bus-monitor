#!/bin/bash
# Build APK Live Bus TJ tanpa Gradle — hanya aapt2/d8/zipalign/apksigner
# dari Android SDK + javac/keytool dari JDK. Sengaja tanpa Gradle karena
# Gradle butuh unduhan plugin/Maven yang tidak bisa diandalkan di VM ini.
# Output: android/live-bus-tj-v<versionName>.apk (bisa diinstall langsung;
# instalasi dari sumber tak dikenal harus diizinkan di HP, karena APK ini
# bukan dari Play Store dan bukan aplikasi resmi TJ).
# Penandatanganan (v1.10.13, issue #51): bila env ANDROID_KEYSTORE_PATH
# diset (CI: keystore rilis stabil dari GitHub Secrets) → APK
# ditandatangani kunci rilis yang sama tiap rilis; bila tidak diset →
# fallback debug keystore (build lokal tidak berubah).
# Nama file diambil otomatis dari android:versionName di AndroidManifest,
# jadi naik versi cukup ubah versionName (+ frontend/package.json).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SDK="${ANDROID_SDK:-${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/workspace/tools/android-sdk-manual/sdk}}}"
BT="$SDK/build-tools/34.0.0"
JDK="${JDK_HOME:-${JAVA_HOME:-$HOME/workspace/tools/jdk-17.0.21+9}}"
export PATH="$JDK/bin:$PATH"

if [ ! -f "$SDK/platforms/android-34/android.jar" ]; then
  echo "ERROR: android.jar tidak ditemukan di $SDK/platforms/android-34/android.jar"
  echo "  ANDROID_SDK=${ANDROID_SDK:-} ANDROID_SDK_ROOT=${ANDROID_SDK_ROOT:-} ANDROID_HOME=${ANDROID_HOME:-}"
  exit 1
fi

FE_DIST="$ROOT/frontend/dist"
WWW="$SCRIPT_DIR/assets/www"
VERSION="$(grep -o 'android:versionName="[^"]*"' "$SCRIPT_DIR/app/src/main/AndroidManifest.xml" | cut -d'"' -f2)"
OUT="$SCRIPT_DIR/live-bus-tj-v${VERSION}.apk"
KEYSTORE="$SCRIPT_DIR/debug.keystore"

if [ ! -d "$FE_DIST" ] || [ ! -f "$FE_DIST/index.html" ]; then
  echo "ERROR: frontend/dist tidak ada. Build dulu:"
  echo "  cd frontend && VITE_DIRECT_MODE=1 npx vite build --base ./"
  exit 1
fi
if ! grep -q '\./assets/' "$FE_DIST/index.html"; then
  echo "ERROR: frontend/dist harus dibangun dengan --base ./ agar path aset relatif (file:// WebView)."
  exit 1
fi

# 1. Salin bundle web mode-langsung ke assets APK (assets/www/...).
rm -rf "$WWW"
mkdir -p "$WWW"
cp -r "$FE_DIST"/. "$WWW"/

# 2. Keystore debug (dibuat sekali, dipakai ulang agar update APK nanti
#    dianggap update aplikasi yang sama, bukan aplikasi baru).
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Live Bus TJ Debug, OU=Personal, O=Personal, L=Jakarta, C=ID" >/dev/null
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# 3. Kompilasi Java -> dex.
mkdir -p "$WORK/classes"
javac -encoding UTF-8 -source 8 -target 8 -cp "$SDK/platforms/android-34/android.jar" \
  -d "$WORK/classes" \
  "$SCRIPT_DIR/app/src/main/java/com/busmonitor/tj/MainActivity.java"
# PENTING (bug v1.2.0): d8 harus diberi SEMUA file .class, bukan satu
# file MainActivity.class saja. File tunggal itu menghilangkan kelas
# dalam (MainActivity$1 WebViewClient, MainActivity$2 WebChromeClient)
# dari dex, sehingga aplikasi crash NoClassDefFoundError saat dibuka —
# persis dialog "terus berhenti" di HP Infinix GT 30 Pro, 27 Okt 2026.
# (d8 8.2.2 di build-tools ini menolak input direktori, jadi pakai glob.)
"$BT/d8" --min-api 24 --output "$WORK" "$WORK"/classes/com/busmonitor/tj/*.class

# 4. Kompilasi resources (ikon) -> link APK (manifest + resources + assets).
"$BT/aapt2" compile --dir "$SCRIPT_DIR/app/src/main/res" -o "$WORK/compiled.zip"
"$BT/aapt2" link \
  -I "$SDK/platforms/android-34/android.jar" \
  --manifest "$SCRIPT_DIR/app/src/main/AndroidManifest.xml" \
  -R "$WORK/compiled.zip" \
  -A "$SCRIPT_DIR/assets" \
  -o "$WORK/unsigned.apk" \
  --auto-add-overlay

# 5. Tambahkan classes.dex, align, tanda tangani, verifikasi.
( cd "$WORK" && zip -q unsigned.apk classes.dex )
"$BT/zipalign" -f 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"
# Penandatanganan (v1.10.13, issue #51): bila ANDROID_KEYSTORE_PATH
# diset → pakai keystore rilis stabil itu (CI mengembalikannya dari
# GitHub Secrets; semua env wajib ada — bila ada yang kurang, gagal
# dengan jelas, jangan diam-diam fallback ke debug: APK rilis harus
# memakai kunci yang sama supaya update timpa jalan dan Play Protect
# mengenalinya). Bila tidak diset → debug keystore seperti sebelumnya.
if [ -n "${ANDROID_KEYSTORE_PATH:-}" ]; then
  : "${ANDROID_KEYSTORE_STOREPASS:?ANDROID_KEYSTORE_STOREPASS tidak diset}"
  : "${ANDROID_KEYSTORE_KEYPASS:?ANDROID_KEYSTORE_KEYPASS tidak diset}"
  : "${ANDROID_KEYSTORE_ALIAS:?ANDROID_KEYSTORE_ALIAS tidak diset}"
  if [ ! -f "$ANDROID_KEYSTORE_PATH" ]; then
    echo "ERROR: ANDROID_KEYSTORE_PATH=$ANDROID_KEYSTORE_PATH tidak ada" >&2
    exit 1
  fi
  echo "Menandatangani dengan keystore rilis: $ANDROID_KEYSTORE_PATH (alias $ANDROID_KEYSTORE_ALIAS)"
  "$BT/apksigner" sign --ks "$ANDROID_KEYSTORE_PATH" \
    --ks-pass "env:ANDROID_KEYSTORE_STOREPASS" \
    --key-pass "env:ANDROID_KEYSTORE_KEYPASS" \
    --ks-key-alias "$ANDROID_KEYSTORE_ALIAS" \
    --out "$OUT" "$WORK/aligned.apk"
else
  "$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
    --ks-key-alias androiddebugkey --out "$OUT" "$WORK/aligned.apk"
fi
"$BT/apksigner" verify --verbose "$OUT"
"$BT/aapt2" dump badging "$OUT" | head -20
ls -lh "$OUT"
