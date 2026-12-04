// Generator data seed: membaca SATU sumber kebenaran (halaman kanonis v13.26)
// dan menulis ulang data yang sama ke FE (TS) dan BE (JSON).
// Jalankan ulang bila halaman kanonis berubah: node scripts/extract-data.mjs
// (path halaman relatif terhadap repo bus-monitor ini).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const htmlPath = path.resolve(
  process.env.HOME,
  "workspace/tj-analysis/mqtt-live-7b-browser.html"
);
const src = fs.readFileSync(htmlPath, "utf-8");

function extractArrayLiteral(name) {
  const start = src.indexOf(`const ${name} = [`);
  if (start === -1) throw new Error(`tidak ketemu ${name}`);
  let i = src.indexOf("[", start);
  let depth = 0, inStr = null, esc = false;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = null;
    } else {
      if (ch === '"' || ch === "'") inStr = ch;
      else if (ch === "[") depth++;
      else if (ch === "]") { depth--; if (depth === 0) return src.slice(i, j + 1); }
    }
  }
  throw new Error(`kurung ${name} tidak seimbang`);
}
function extractObjectLiteral(name) {
  const start = src.indexOf(`const ${name} = {`);
  if (start === -1) throw new Error(`tidak ketemu ${name}`);
  let i = src.indexOf("{", start);
  let depth = 0, inStr = null, esc = false;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = null;
    } else {
      if (ch === '"' || ch === "'") inStr = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") { depth--; if (depth === 0) return src.slice(i, j + 1); }
    }
  }
  throw new Error(`kurung ${name} tidak seimbang`);
}

// File sumber kita sendiri (halaman kanonis) — evaluasi literalnya saja.
const seeds = eval(`(${extractArrayLiteral("SEED_STOPS")})`);
const routes = eval(`(${extractObjectLiteral("ROUTE_INFO")})`);
console.log(`seed: ${seeds.length} halte, rute: ${Object.keys(routes).length}`);
if (seeds.length !== 182) console.warn("PERINGATAN: jumlah seed bukan 182!");
if (Object.keys(routes).length !== 61) console.warn("PERINGATAN: jumlah rute bukan 61!");

const ts =
  `// DATA HASIL GENERATOR — jangan edit tangan. Regenerasi: node scripts/extract-data.mjs\n` +
  `// Sumber: workspace/tj-analysis/mqtt-live-7b-browser.html (v13.26).\n` +
  `export interface SeedStop { code: string; name: string; lat?: number; lon?: number; routes?: string[]; type?: string }\n` +
  `export interface RouteInfo { long: string; color: string; text: string }\n` +
  `export const SEED_STOPS: SeedStop[] = ${JSON.stringify(seeds, null, 2)};\n` +
  `export const ROUTE_INFO: Record<string, RouteInfo> = ${JSON.stringify(routes, null, 2)};\n` +
  `export const DEFAULT_REF_STOP: SeedStop & { internalId?: string } = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, routes: ["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"], type: "bus_stop", internalId: "G00272" };\n`;
fs.mkdirSync(path.join(root, "frontend/src/data"), { recursive: true });
fs.writeFileSync(path.join(root, "frontend/src/data/seeds.ts"), ts);
fs.mkdirSync(path.join(root, "backend/src/data"), { recursive: true });
fs.writeFileSync(
  path.join(root, "backend/src/data/seeds.json"),
  JSON.stringify({ stops: seeds, routes }, null, 2)
);
console.log("tertulis: frontend/src/data/seeds.ts, backend/src/data/seeds.json");
