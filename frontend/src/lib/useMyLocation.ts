// Lokasi saya (realtime) untuk peta — hook React di atas Geolocation API.
// - watchPosition (bukan getCurrentPosition sekali): posisi mengikuti
//   perjalanan selama peta aktif.
// - Lokasi TIDAK PERNAH di-upload: koordinat hanya dipakai lokal
//   (marker titik biru + pusat peta + patokan efektif mode peta).
//   Satu-satunya pengecualian: bila fetch topik memakai titik lokasi
//   saya sebagai pusat, koordinat itu terkirim ke POST /v1/bus lewat
//   api.topics — sama seperti patokan mana pun (lihat D3 rencana).
// - Berhenti otomatis saat komponen unmount (clearWatch).
// - WebView APK: izin geolocation sudah diberikan MainActivity
//   (onGeolocationPermissionsShowPrompt); di browser, izin diminta
//   sistem saat watchPosition pertama kali dipanggil.
import { useCallback, useEffect, useRef, useState } from "react";

export interface MyLocation {
  lat: number;
  lon: number;
  accuracyM?: number;
  updatedAtMs: number;
}

export type MyLocationStatus = "idle" | "watching" | "denied" | "unavailable" | "error";

export function geolocationErrorMessage(code: number): string {
  switch (code) {
    case 1:
      return "Izin lokasi ditolak — nyalakan izin lokasi untuk aplikasi/browser ini, lalu coba lagi.";
    case 2:
      return "Posisi tidak tersedia — periksa GPS/sinyal, lalu coba lagi.";
    case 3:
      return "Permintaan lokasi kehabisan waktu — coba lagi.";
    default:
      return "Lokasi tidak bisa dibaca.";
  }
}

export interface UseMyLocation {
  status: MyLocationStatus;
  location: MyLocation | null;
  error: string | null;
  start: () => void;
  stop: () => void;
}

export function useMyLocation(): UseMyLocation {
  const [status, setStatus] = useState<MyLocationStatus>("idle");
  const [location, setLocation] = useState<MyLocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      try {
        navigator.geolocation.clearWatch(watchIdRef.current);
      } catch {
        /* abaikan */
      }
      watchIdRef.current = null;
    }
    setStatus((s) => (s === "watching" ? "idle" : s));
  }, []);

  const start = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unavailable");
      setError("Perangkat ini tidak mendukung geolocation.");
      return;
    }
    if (watchIdRef.current !== null) return;
    setError(null);
    setStatus("watching");
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
          updatedAtMs: Date.now(),
        });
        setStatus("watching");
      },
      (err) => {
        setStatus(err.code === 1 ? "denied" : "error");
        setError(geolocationErrorMessage(err.code));
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 },
    );
    watchIdRef.current = id;
  }, []);

  useEffect(() => stop, [stop]);

  return { status, location, error, start, stop };
}
