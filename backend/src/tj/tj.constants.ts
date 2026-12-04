export const TJ_API = "https://tijeapi.transjakarta.co.id";
export const DEVICE_ID = "bus-monitor-be";
// Nilai config broker yang terverifikasi (GET /v1/settings/api/config/mqtt_url,
// aktif sejak 2026-02-23). Dipakai sebagai fallback bila fetch config gagal.
export const BROKER_FALLBACK = "wss://mqtt.tj.co.id:8084/mqtt";
export const TJ_API_TIMEOUT_MS = 15000;
