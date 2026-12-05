// Generator seed halte koridor 1–13 (v1.9.0).
//
// Menggabungkan halte dari GET /v2/route/{1..13} (tijeapi) ke
// src/data/seeds.ts yang sudah ada — 183 seed lama TIDAK disentuh
// kecuali routes-nya digabung (union) bila API menyebut rute tambahan.
//
// Aturan gabung (terverifikasi 4 Des 2026 — KOREKSI dari draf pertama):
// - Dedupe per stop_id; kemunculan pertama menang untuk nama/lat/lon/type
//   (inbound dulu, lalu outbound, lalu loop; koridor 1 → 13).
// - routes halte BARU = HANYA rute yang file-nya sendiri memuat halte itu
//   (GET /v2/route/{kode} dicek satu per satu, 81 kandidat). Array
//   `routes` di objek halte API TIDAK DIPAKAI — terbukti berisi rute
//   hantu: "1" di Rawa Barat/Pasar Santa/Petamburan (file rute 1 tidak
//   memuat ketiganya), "3F"/"9C" di Rawa Barat, "6B" di Kuningan
//   (file 6B "via Semanggi" tidak memuat Kuningan; yang benar 6A).
//   Kandidat yang file-nya gagal diunduh → generator GAGAL (bukan diam
//   menulis data yang salah).
// - Seed lama: routes dipertahankan + koridor yang file-nya memuat halte
//   itu; SATU koreksi: "6B" dihapus dari H00043P Kuningan (tambahan
//   v1.7.0 dari array yang sama — file 6B tidak memuat Kuningan).
// - type baru = bus_stop_type API ("halte" untuk halte BRT, "bus_stop"
//   untuk 4 halte temporer koridor 4). Seed lama: type tidak diubah.
// - Entri baru diurutkan per koridor kemunculan pertama (1 → 13).
//
// Pemakaian (TJ_API + TJ_DEVICE_ID harus ada di environment — isi dari
// frontend/.env, mis. `set -a; source .env; set +a` sebelum menjalankan):
//   npm run seeds:corridors                 # tarik live dari API
//   npm run seeds:corridors -- --from-dir <dir>  # pakai route-*.json lokal
//   npm run seeds:corridors -- --dry-run    # hanya tampilkan ringkasan
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Konfigurasi TJ dibaca dari env var — tidak ada lagi nilai hardcode di sini.
const TJ_API = process.env.TJ_API?.trim();
const DEVICE_ID = process.env.TJ_DEVICE_ID?.trim();
if (!TJ_API || !DEVICE_ID) {
  console.error("Env var TJ_API dan TJ_DEVICE_ID belum di-set — isi dari frontend/.env (lihat .env.example) lalu export sebelum menjalankan.");
  process.exit(1);
}
const SEEDS_PATH = new URL("../src/data/seeds.ts", import.meta.url);

// Koreksi v1.7.0: "6B" di Kuningan berasal dari array routes API yang
// terbukti hantu (file 6B "via Semanggi" tidak memuat H00043P; yang
// benar 6A). Seed pra-v1.7.0 juga tidak punya 6B di sini.
const ROUTE_REMOVALS = { H00043P: ["6B"] };

// Urut rute natural: awalan angka dulu (1, 2, ..., 6A, 13E), lalu huruf
// (B25, L13E). Sama dengan urutan routes seed yang sudah ada.
function routeKey(r) {
  const m = /^(\d+)(.*)$/.exec(r);
  return m ? [Number(m[1]), m[2]] : [Infinity, r];
}
function sortRoutes(routes) {
  return [...routes].sort((a, b) => {
    const [na, sa] = routeKey(a);
    const [nb, sb] = routeKey(b);
    return na - nb || (sa < sb ? -1 : sa > sb ? 1 : 0);
  });
}

function parseSeeds(src) {
  const eq = src.indexOf("=", src.indexOf("SEED_STOPS"));
  const start = src.indexOf("[", eq);
  const end = src.indexOf("\n];", start);
  if (start < 0 || end < 0) throw new Error("array SEED_STOPS tidak ditemukan");
  return { prefix: src.slice(0, start), arr: JSON.parse(src.slice(start, end + 2)), suffix: src.slice(end + 2) };
}

async function fetchRoute(n, token) {
  const r = await fetch(`${TJ_API}/v2/route/${n}`, {
    headers: { "X-Device-ID": DEVICE_ID, Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`GET /v2/route/${n} gagal (http ${r.status})`);
  const d = await r.json();
  return d.data ?? d;
}

async function getToken() {
  const login = await fetch(`${TJ_API}/v1/auth/login/guest`, {
    method: "POST",
    headers: { "X-Device-ID": DEVICE_ID, "Content-Type": "application/json" },
    body: "{}",
  });
  const lj = await login.json();
  const token = lj.token ?? lj.data?.token;
  if (!login.ok || !token) throw new Error(`login guest gagal (http ${login.status})`);
  return token;
}

async function loadRoutes(fromDir, token) {
  if (fromDir) {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => {
      const d = JSON.parse(readFileSync(join(fromDir, `route-${n}.json`), "utf8"));
      return d.data ?? d;
    });
  }
  const out = [];
  for (let n = 1; n <= 13; n++) out.push(await fetchRoute(n, token));
  return out;
}

// File route-*.json lokal di fromDir (bila ada) -> kode rute -> Set stop_id.
function localRouteFiles(fromDir) {
  const out = new Map();
  if (!fromDir) return out;
  for (const f of readdirSync(fromDir)) {
    if (!/^route-.*\.json$/.test(f)) continue;
    try {
      const d = JSON.parse(readFileSync(join(fromDir, f), "utf8"));
      const dd = d.data ?? d;
      const code = dd.route?.route_short_name;
      if (!code) continue;
      const ids = new Set();
      for (const sec of ["inbound", "outbound", "loop"]) {
        for (const s of (dd[sec]?.stops ?? [])) if (s.stop_id) ids.add(s.stop_id);
      }
      out.set(code, ids);
    } catch {
      /* file mentah yang tidak cocok diabaikan */
    }
  }
  return out;
}

function collectStops(routeJsons) {
  // code -> { code, name, lat, lon, type, corridors:Set, candidates:Set, firstCorridor }
  // corridors = koridor 1–13 yang file-nya memuat halte itu (pasti benar).
  // candidates = route_short_name dari array `routes` objek halte API —
  // HANYA kandidat untuk diverifikasi ke file rute-nya sendiri (array-nya
  // terbukti berisi rute hantu, jadi tidak pernah dipakai langsung).
  const map = new Map();
  routeJsons.forEach((d, i) => {
    const n = String(i + 1);
    for (const sec of ["inbound", "outbound", "loop"]) {
      for (const s of (d[sec]?.stops ?? [])) {
        const code = s.stop_id;
        if (!code) continue;
        let e = map.get(code);
        if (!e) {
          e = {
            code,
            name: s.stop_name,
            lat: s.stop_lat,
            lon: s.stop_lon,
            type: s.bus_stop_type || "halte",
            corridors: new Set(),
            candidates: new Set(),
            firstCorridor: i,
          };
          map.set(code, e);
        }
        e.corridors.add(n);
        for (const r of s.routes ?? []) if (r.route_short_name) e.candidates.add(r.route_short_name);
      }
    }
  });
  return map;
}

// Unduh file tiap rute kandidat dan kembalikan peta kode -> Set stop_id.
// Gagal (setelah 1x coba ulang) -> lempar: lebih baik generator gagal
// daripada menulis routes yang salah.
async function loadCandidateStops(codes, token, fromDirFiles) {
  const out = new Map();
  const queue = [...codes];
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const code = queue.shift();
      if (fromDirFiles.has(code)) {
        out.set(code, fromDirFiles.get(code));
        continue;
      }
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const r = await fetch(`${TJ_API}/v2/route/${encodeURIComponent(code)}`, {
            headers: { "X-Device-ID": DEVICE_ID, Authorization: `Bearer ${token}` },
          });
          if (!r.ok) throw new Error(`http ${r.status}`);
          const d = await r.json();
          const dd = d.data ?? d;
          const ids = new Set();
          for (const sec of ["inbound", "outbound", "loop"]) {
            for (const s of (dd[sec]?.stops ?? [])) if (s.stop_id) ids.add(s.stop_id);
          }
          out.set(code, ids);
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
        }
      }
      if (lastErr) throw new Error(`GET /v2/route/${code} gagal (${lastErr.message}) — batal, supaya tidak menulis routes salah`);
    }
  });
  await Promise.all(workers);
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const fromDir = args.includes("--from-dir") ? args[args.indexOf("--from-dir") + 1] : null;
  const dryRun = args.includes("--dry-run");
  const src = readFileSync(SEEDS_PATH, "utf8");
  const { prefix, arr: seeds, suffix } = parseSeeds(src);
  const byCode = new Map(seeds.map((s) => [s.code, s]));
  const token = await getToken();
  const routeJsons = await loadRoutes(fromDir, token);
  const api = collectStops(routeJsons);

  // Verifikasi rute: halte S dilewati rute R hanya bila file R memuat S.
  const candidates = new Set();
  for (const e of api.values()) for (const c of e.candidates) candidates.add(c);
  const localFiles = localRouteFiles(fromDir);
  const verified = await loadCandidateStops(candidates, token, localFiles);
  console.log(`kandidat rute diverifikasi: ${verified.size} file`);
  const verifiedRoutes = (e) => {
    const out = new Set(e.corridors);
    for (const c of e.candidates) if (verified.get(c)?.has(e.code)) out.add(c);
    return out;
  };

  let added = 0;
  let merged = 0;
  let removed = 0;
  const perCorridor = Array(13).fill(0);
  const fresh = [];
  for (const e of api.values()) {
    const old = byCode.get(e.code);
    if (old) {
      const before = new Set(old.routes ?? []);
      const union = new Set([...before, ...e.corridors]);
      for (const r of ROUTE_REMOVALS[e.code] ?? []) {
        if (union.delete(r)) removed++;
      }
      if (union.size !== before.size || ![...union].every((r) => before.has(r))) {
        old.routes = sortRoutes(union);
        merged++;
      }
      continue;
    }
    fresh.push(e);
    perCorridor[e.firstCorridor]++;
    added++;
  }
  // Entri baru: urut koridor kemunculan pertama, lalu urutan ketemu.
  fresh.sort((a, b) => a.firstCorridor - b.firstCorridor);
  const total = seeds.length + fresh.length;
  const header = `// DATA HASIL GENERATOR — jangan edit tangan.
// Regenerasi: npm run seeds:corridors  (frontend/scripts/fetch-corridor-seeds.mjs)
// Sumber: 183 halte awal dari workspace/tj-analysis/mqtt-live-7b-browser.html (v13.26)
//   + ${added} halte koridor 1–13 dari GET /v2/route/{1..13} (tijeapi, 4 Des 2026).
// Total: ${total} halte.
`;
  const body = seeds.concat(
    fresh.map((e) => ({
      code: e.code,
      name: e.name,
      lat: e.lat,
      lon: e.lon,
      routes: sortRoutes(verifiedRoutes(e)),
      type: e.type,
    })),
  );
  // Ganti 2 baris header lama (baris 1–2 file) dengan header baru.
  const headLines = prefix.split("\n");
  const newPrefix = header + headLines.slice(2).join("\n");
  const out = newPrefix + JSON.stringify(body, null, 2) + suffix;
  console.log(`seed lama: ${seeds.length} | halte API koridor 1–13: ${api.size} | baru: ${added} | routes digabung: ${merged} | rute dihapus (koreksi): ${removed} | total: ${total}`);
  console.log("baru per koridor:", perCorridor.map((c, i) => `${i + 1}:${c}`).join(" "));
  if (dryRun) return;
  writeFileSync(SEEDS_PATH, out);
  console.log("ditulis:", SEEDS_PATH.pathname);
}
main().catch((e) => {
  console.error("GAGAL:", e.message);
  process.exit(1);
});
