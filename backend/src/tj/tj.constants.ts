// Konfigurasi TJ dibaca dari env var — tidak ada lagi nilai hardcode di file
// ini. ConfigModule (@nestjs/config) memuat backend/.env ke process.env saat
// boot; tanpa env var, backend gagal start dengan pesan yang jelas.
// TJ_API_TIMEOUT_MS tetap konstanta kode (cuma angka, bukan kredensial).
function requiredEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    throw new Error(`Env var ${name} belum di-set — isi file .env di backend/ (lihat .env.example).`);
  }
  return v;
}

export const TJ_API = requiredEnv("TJ_API");
export const DEVICE_ID = requiredEnv("DEVICE_ID");
// Nilai config broker yang terverifikasi (GET /v1/settings/api/config/mqtt_url,
// aktif sejak 2026-02-23). Dipakai sebagai fallback bila fetch config gagal.
export const BROKER_FALLBACK = requiredEnv("BROKER_FALLBACK");
export const TJ_API_TIMEOUT_MS = 15000;
