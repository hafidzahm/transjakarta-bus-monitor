// Stub env var TJ (nilai palsu) untuk test — supaya modul tj.constants.ts
// tidak throw saat diimpor. Test menguji wiring, bukan nilai asli.
// Dipakai jest.config.js (unit) dan test/jest-e2e.js (e2e).
process.env.TJ_API = "https://api.test";
process.env.DEVICE_ID = "test-device";
process.env.BROKER_FALLBACK = "wss://broker.test/mqtt";
