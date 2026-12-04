// DATA HASIL GENERATOR — jangan edit tangan.
// Regenerasi: npm run seeds:corridors  (frontend/scripts/fetch-corridor-seeds.mjs)
// Sumber: 183 halte awal dari workspace/tj-analysis/mqtt-live-7b-browser.html (v13.26)
//   + 220 halte koridor 1–13 dari GET /v2/route/{1..13} (tijeapi, 4 Des 2026).
// Total: 403 halte.
export interface SeedStop { code: string; name: string; lat?: number; lon?: number; routes?: string[]; type?: string }
export interface RouteInfo { long: string; color: string; text: string }
export const SEED_STOPS: SeedStop[] = [
  {
    "code": "H00123P",
    "name": "Mampang Prapatan",
    "lat": -6.242748,
    "lon": 106.825685,
    "routes": [
      "5N",
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V",
      "7B"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06782P",
    "name": "Mampang 10",
    "lat": -6.249742,
    "lon": 106.826708,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02140P",
    "name": "Lintas Atas Kuningan Mampang",
    "lat": -6.237898,
    "lon": 106.82676,
    "routes": [
      "5N",
      "7B"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00049P",
    "name": "Duren Tiga",
    "lat": -6.252395,
    "lon": 106.826956,
    "routes": [
      "5N",
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V",
      "6W",
      "7B"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00249P",
    "name": "Pasar Santa",
    "lat": -6.239239,
    "lon": 106.807681,
    "routes": [
      "4K",
      "6V",
      "7B",
      "13",
      "13B",
      "13E",
      "P11"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00192P",
    "name": "Rawa Barat",
    "lat": -6.23894596,
    "lon": 106.81621671,
    "routes": [
      "4K",
      "6V",
      "7B",
      "13",
      "13B",
      "13E",
      "P11"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05517P",
    "name": "STE KPI",
    "lat": -6.25555,
    "lon": 106.849985,
    "routes": [
      "7B",
      "7Q",
      "JAK.43B"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00938P",
    "name": "Jln. Bina Harapan",
    "lat": -6.254258,
    "lon": 106.84271,
    "routes": [
      "4B",
      "7B",
      "7Q",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05764P",
    "name": "TMP Kalibata",
    "lat": -6.25547,
    "lon": 106.84402,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00177P",
    "name": "BPJS Jaksel",
    "lat": -6.249682,
    "lon": 106.84318,
    "routes": [
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00178P",
    "name": "BPJS Kesehatan Sultan Hasanudin",
    "lat": -6.242517,
    "lon": 106.80229,
    "routes": [
      "6W",
      "JAK.102",
      "JAK.31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00101P",
    "name": "Balai Kartini",
    "lat": -6.234791,
    "lon": 106.82457,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00209P",
    "name": "Bulog",
    "lat": -6.237665,
    "lon": 106.82917,
    "routes": [
      "6P",
      "B14"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00250P",
    "name": "Cikajang Wolter Monginsidi",
    "lat": -6.239122,
    "lon": 106.81084,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00290P",
    "name": "Dammara",
    "lat": -6.25419,
    "lon": 106.83146,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00329P",
    "name": "Duren Tiga 1",
    "lat": -6.252132,
    "lon": 106.82702,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06638P",
    "name": "Duren Tiga 2",
    "lat": -6.251908,
    "lon": 106.82677,
    "routes": [
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00454P",
    "name": "Gg. H. Abdul Wahab",
    "lat": -6.254462,
    "lon": 106.826383,
    "routes": [
      "5N"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00683P",
    "name": "Graha Sucofindo",
    "lat": -6.251886,
    "lon": 106.84248,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00718P",
    "name": "Gunawarman 1",
    "lat": -6.237947,
    "lon": 106.80724,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00719P",
    "name": "Gunawarman 2",
    "lat": -6.234276,
    "lon": 106.80756,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00772P",
    "name": "Hotel Ambhara Blok M",
    "lat": -6.243499,
    "lon": 106.80318,
    "routes": [
      "6N",
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00776P",
    "name": "Hotel Maharadja",
    "lat": -6.240241,
    "lon": 106.825109,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06630P",
    "name": "Imigrasi 2",
    "lat": -6.256774,
    "lon": 106.8282,
    "routes": [
      "5N",
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07474P",
    "name": "Jln. Adityawarman",
    "lat": -6.244835,
    "lon": 106.80489,
    "routes": [
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00895P",
    "name": "Jln. Bangka I",
    "lat": -6.240656,
    "lon": 106.82043,
    "routes": [
      "6U",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07478P",
    "name": "Jln. Cibulan 1",
    "lat": -6.239619,
    "lon": 106.81054,
    "routes": [
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07477P",
    "name": "Jln. Cibulan Raya",
    "lat": -6.241672,
    "lon": 106.810223,
    "routes": [
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07476P",
    "name": "Jln. Cikajang",
    "lat": -6.243002,
    "lon": 106.809275,
    "routes": [
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07710P",
    "name": "Jln. Duren Tiga Raya",
    "lat": -6.25341,
    "lon": 106.837249,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01403P",
    "name": "Jln. Minyak Raya",
    "lat": -6.253372,
    "lon": 106.83813,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01437P",
    "name": "Jln. Palatehan",
    "lat": -6.240057,
    "lon": 106.800758,
    "routes": [
      "1C",
      "1M",
      "1P",
      "6N",
      "6U",
      "6W",
      "7Q",
      "8D",
      "8E",
      "S21"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01438P",
    "name": "Jln. Palatehan II",
    "lat": -6.241135,
    "lon": 106.80129,
    "routes": [
      "JAK.102",
      "JAK.31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01449P",
    "name": "Jln. Pancoran Indah 1",
    "lat": -6.2515,
    "lon": 106.842747,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01450P",
    "name": "Jln. Pancoran Timur III",
    "lat": -6.249482,
    "lon": 106.84661,
    "routes": [
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01451P",
    "name": "Jln. Pancoran Timur V",
    "lat": -6.249467,
    "lon": 106.84703,
    "routes": [
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01825P",
    "name": "Kantor Pos Mampang",
    "lat": -6.240216,
    "lon": 106.82259,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01971P",
    "name": "Kementerian PUPR",
    "lat": -6.236169,
    "lon": 106.80156,
    "routes": [
      "1K",
      "1P",
      "B13"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02062P",
    "name": "Komplek Polri Duren Tiga",
    "lat": -6.254275,
    "lon": 106.830853,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02102P",
    "name": "Kuningan Barat 1",
    "lat": -6.237361,
    "lon": 106.82759,
    "routes": [
      "6P"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05698P",
    "name": "Kuningan Timur 1",
    "lat": -6.235112,
    "lon": 106.82885,
    "routes": [
      "6P",
      "B14"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02105P",
    "name": "Kuningan Timur 2",
    "lat": -6.235912,
    "lon": 106.82765,
    "routes": [
      "6P",
      "B14"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02114P",
    "name": "Lapangan Blok S",
    "lat": -6.237034,
    "lon": 106.814301,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07490P",
    "name": "Makam Pahlawan",
    "lat": -6.255675,
    "lon": 106.844019,
    "routes": [
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02197P",
    "name": "Mampang 5",
    "lat": -6.24539,
    "lon": 106.82584,
    "routes": [
      "6U",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02198P",
    "name": "Mampang Prapatan 1",
    "lat": -6.242554,
    "lon": 106.82585,
    "routes": [
      "5N",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02199P",
    "name": "Mampang Prapatan 2",
    "lat": -6.242094,
    "lon": 106.82556,
    "routes": [
      "6U",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B08417P",
    "name": "Mampang VI",
    "lat": -6.246821,
    "lon": 106.826244,
    "routes": [
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02209P",
    "name": "Mandiri Griya Mampang",
    "lat": -6.240269,
    "lon": 106.82884,
    "routes": [
      "5N",
      "6U",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02300P",
    "name": "Masjid Guru Amin",
    "lat": -6.258186,
    "lon": 106.8434,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02877P",
    "name": "PLN Duren Tiga 1",
    "lat": -6.254389,
    "lon": 106.83416,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02880P",
    "name": "PLN Pusat",
    "lat": -6.240011,
    "lon": 106.80376,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02716P",
    "name": "Pemadam Mampang Prapatan",
    "lat": -6.239988,
    "lon": 106.82684,
    "routes": [
      "5N"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02736P",
    "name": "Perdatam",
    "lat": -6.249502,
    "lon": 106.84284,
    "routes": [
      "4B",
      "9D",
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02762P",
    "name": "Pertani",
    "lat": -6.256308,
    "lon": 106.84325,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02772P",
    "name": "Pertigaan Duren Tiga Raya",
    "lat": -6.254231,
    "lon": 106.827971,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02982P",
    "name": "Potlot",
    "lat": -6.254634,
    "lon": 106.84265,
    "routes": [
      "4B",
      "7B",
      "7Q",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02678P",
    "name": "Ps. Santa",
    "lat": -6.238971,
    "lon": 106.8126,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02695P",
    "name": "Ps. Warung Buncit",
    "lat": -6.255166,
    "lon": 106.82493,
    "routes": [
      "5N"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03183P",
    "name": "RS Tria Dipa",
    "lat": -6.250297,
    "lon": 106.84261,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03195P",
    "name": "RSIA Duren Tiga 1",
    "lat": -6.253592,
    "lon": 106.8413,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03196P",
    "name": "RSIA Duren Tiga 2",
    "lat": -6.253509,
    "lon": 106.84135,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05273P",
    "name": "SMAN 55",
    "lat": -6.253441,
    "lon": 106.838278,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05296P",
    "name": "SMK Karya Teladan",
    "lat": -6.258596,
    "lon": 106.84351,
    "routes": [
      "4B",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07475P",
    "name": "SMKN 6 Kebayoran Baru",
    "lat": -6.243225,
    "lon": 106.80792,
    "routes": [
      "6W"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05384P",
    "name": "SMPN 43",
    "lat": -6.240281,
    "lon": 106.82639,
    "routes": [
      "5N",
      "6U",
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03462P",
    "name": "Sbr. BPJS Jaksel",
    "lat": -6.249724,
    "lon": 106.84327,
    "routes": [
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06640P",
    "name": "Sbr. Jln. Mampang Prapatan VI",
    "lat": -6.247118,
    "lon": 106.82606,
    "routes": [
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07957P",
    "name": "Sbr. Kementerian PUPR",
    "lat": -6.236633,
    "lon": 106.801954,
    "routes": [
      "1K",
      "1P",
      "B13"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04927P",
    "name": "Simpang Kemang Utara IX",
    "lat": -6.257808,
    "lon": 106.82444,
    "routes": [
      "5N"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00113P",
    "name": "Simpang Kuningan",
    "lat": -6.23725,
    "lon": 106.82794,
    "routes": [
      "13E",
      "7R",
      "9",
      "9A",
      "9C",
      "9D",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "B05568P",
    "name": "Swadaya",
    "lat": -6.253975,
    "lon": 106.83288,
    "routes": [
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00246P",
    "name": "Tegal Mampang",
    "lat": -6.240213,
    "lon": 106.83102,
    "routes": [
      "13",
      "13B",
      "13E",
      "4K",
      "5N",
      "6U",
      "6V",
      "7B",
      "L13E",
      "P11"
    ],
    "type": "halte"
  },
  {
    "code": "B05688P",
    "name": "Tegal Parang 2",
    "lat": -6.238571,
    "lon": 106.83054,
    "routes": [
      "6P",
      "9D",
      "B14"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00244S",
    "name": "Tegal Parang Arah Barat",
    "lat": -6.238863,
    "lon": 106.83022,
    "routes": [
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00243S",
    "name": "Tegal Parang Arah Timur",
    "lat": -6.239005,
    "lon": 106.83106,
    "routes": [
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "B05744P",
    "name": "Tirtayasa 1",
    "lat": -6.239279,
    "lon": 106.80756,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05802P",
    "name": "Transvision",
    "lat": -6.240036,
    "lon": 106.82842,
    "routes": [
      "5N",
      "6U",
      "7B",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00115P",
    "name": "Underpass Kuningan",
    "lat": -6.234731,
    "lon": 106.82902,
    "routes": [
      "13E",
      "6",
      "6A",
      "6H",
      "6M",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00075P",
    "name": "Warung Buncit",
    "lat": -6.256977,
    "lon": 106.82808,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V",
      "6W"
    ],
    "type": "halte"
  },
  {
    "code": "B05899P",
    "name": "Wolter Monginsidi",
    "lat": -6.238799,
    "lon": 106.81376,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05938P",
    "name": "YTKI",
    "lat": -6.235142,
    "lon": 106.82424,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00154P",
    "name": "Patra Kuningan",
    "lat": -6.232677,
    "lon": 106.832087,
    "routes": [
      "13E",
      "4D",
      "6",
      "6A",
      "6H",
      "6M",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "B02697P",
    "name": "Patra Kuningan 1",
    "lat": -6.233264,
    "lon": 106.8318,
    "routes": [
      "6P",
      "B14",
      "D31",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00596P",
    "name": "Patra Kuningan 2",
    "lat": -6.231311,
    "lon": 106.83301,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00064P",
    "name": "Kuningan 1",
    "lat": -6.227471,
    "lon": 106.83328,
    "routes": [
      "6C",
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00114P",
    "name": "UPT. LLHD 1",
    "lat": -6.22577,
    "lon": 106.83507,
    "routes": [
      "5F",
      "6C",
      "6D",
      "6Q",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00115P",
    "name": "UPT. LLHD 2",
    "lat": -6.225501,
    "lon": 106.83489,
    "routes": [
      "5F",
      "6C",
      "6D",
      "6K",
      "6Q",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00125P",
    "name": "Benhil 1",
    "lat": -6.217304,
    "lon": 106.8154,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00126P",
    "name": "Benhil PAM Jaya",
    "lat": -6.216775,
    "lon": 106.8154,
    "routes": [
      "1B",
      "1T"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00163P",
    "name": "BNI Syariah",
    "lat": -6.227256,
    "lon": 106.83291,
    "routes": [
      "6K",
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00214P",
    "name": "Bumiputera",
    "lat": -6.206839,
    "lon": 106.82234,
    "routes": [
      "1B",
      "1P",
      "1T",
      "4C",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00241P",
    "name": "Centennial Tower",
    "lat": -6.230377,
    "lon": 106.82026,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00244P",
    "name": "Chase Plaza",
    "lat": -6.210571,
    "lon": 106.82129,
    "routes": [
      "1P",
      "1T",
      "4C",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00278P",
    "name": "City Walk Sudirman",
    "lat": -6.209468,
    "lon": 106.81783,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.09",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00313P",
    "name": "Wisma Danantara",
    "lat": -6.223916,
    "lon": 106.815096,
    "routes": [
      "1K",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00340P",
    "name": "Epiwalk Epicentrum",
    "lat": -6.217666,
    "lon": 106.83547,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00360P",
    "name": "Flyover Karet 2",
    "lat": -6.214808,
    "lon": 106.81847,
    "routes": [
      "1P",
      "4C",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00389P",
    "name": "Epicentrum Selatan",
    "lat": -6.22414,
    "lon": 106.83303,
    "routes": [
      "6C",
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00586P",
    "name": "Gatot Subroto LIPI 1",
    "lat": -6.226962,
    "lon": 106.81723,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00587P",
    "name": "Gatot Subroto LIPI 2",
    "lat": -6.226792,
    "lon": 106.81771,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00589P",
    "name": "GBK Pintu 7",
    "lat": -6.222095,
    "lon": 106.80861,
    "routes": [
      "1K",
      "1P",
      "4C",
      "6D",
      "B13",
      "BW4",
      "D32"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00663P",
    "name": "GOR Sumantri 1",
    "lat": -6.220899,
    "lon": 106.83225,
    "routes": [
      "6C",
      "6K",
      "6P",
      "B14",
      "D31",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00664P",
    "name": "GOR Sumantri 2",
    "lat": -6.221038,
    "lon": 106.83189,
    "routes": [
      "6P",
      "B14",
      "D31",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00694P",
    "name": "Grand Sahid",
    "lat": -6.210975,
    "lon": 106.82059,
    "routes": [
      "1P",
      "1T",
      "4C",
      "6D",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B00795P",
    "name": "Setiabudi Integritas 1",
    "lat": -6.210363,
    "lon": 106.83059,
    "routes": [
      "6P",
      "B14",
      "D31",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01207P",
    "name": "Jln. Karet Pasar Baru Barat VII",
    "lat": -6.211216,
    "lon": 106.817647,
    "routes": [
      "5F",
      "6K",
      "JAK.09",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01510P",
    "name": "Jln. Poncol Jaya 2",
    "lat": -6.239441,
    "lon": 106.81883,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01720P",
    "name": "Jamsostek",
    "lat": -6.233804,
    "lon": 106.82229,
    "routes": [],
    "type": "bus_stop"
  },
  {
    "code": "B01721P",
    "name": "Jamsostek Gatot Subroto",
    "lat": -6.232879,
    "lon": 106.822007,
    "routes": [],
    "type": "bus_stop"
  },
  {
    "code": "B01831P",
    "name": "Karet Kuningan 1",
    "lat": -6.217406,
    "lon": 106.83108,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01832P",
    "name": "Karet Kuningan 2",
    "lat": -6.217312,
    "lon": 106.83068,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01833P",
    "name": "Karet Pedurenan 1",
    "lat": -6.221933,
    "lon": 106.82093,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01834P",
    "name": "Karet Pedurenan 2",
    "lat": -6.221462,
    "lon": 106.82109,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01835P",
    "name": "Karet Sudirman 1",
    "lat": -6.212995,
    "lon": 106.82,
    "routes": [
      "1P",
      "1T",
      "4C",
      "9D",
      "BW4"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01836P",
    "name": "Karet Sudirman 2",
    "lat": -6.213105,
    "lon": 106.81936,
    "routes": [
      "1P",
      "1T",
      "4C",
      "6D",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01837P",
    "name": "Karet Sudirman 3",
    "lat": -6.212197,
    "lon": 106.81995,
    "routes": [
      "1P",
      "1T",
      "4C",
      "6D",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01839P",
    "name": "Kartika Candra",
    "lat": -6.228333,
    "lon": 106.81878,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01893P",
    "name": "Kedubes Malaysia",
    "lat": -6.22384,
    "lon": 106.83259,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B01963P",
    "name": "Kemenkes 2",
    "lat": -6.2287,
    "lon": 106.83302,
    "routes": [
      "6P",
      "B14",
      "D31",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02012P",
    "name": "Komdak 1",
    "lat": -6.222333,
    "lon": 106.81407,
    "routes": [
      "1K",
      "1T",
      "9D",
      "B13",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02013P",
    "name": "Komdak 2",
    "lat": -6.221715,
    "lon": 106.81426,
    "routes": [
      "1T",
      "9D",
      "B13",
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02103P",
    "name": "Kuningan Madya 2",
    "lat": -6.213358,
    "lon": 106.83027,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02130P",
    "name": "Lembaga Ilmu Pengetahuan 1",
    "lat": -6.228921,
    "lon": 106.81852,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02154P",
    "name": "Lotte Mall Kuningan 1",
    "lat": -6.223317,
    "lon": 106.822903,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02155P",
    "name": "Satrio 6",
    "lat": -6.222992,
    "lon": 106.82306,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02183P",
    "name": "Ambassador",
    "lat": -6.224125,
    "lon": 106.82663,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02215P",
    "name": "Kuningan 18",
    "lat": -6.225239,
    "lon": 106.83015,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02396P",
    "name": "Mega Kuningan",
    "lat": -6.224556,
    "lon": 106.82677,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02398P",
    "name": "Kuningan 1",
    "lat": -6.228294,
    "lon": 106.83335,
    "routes": [
      "HC2"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02408P",
    "name": "Menara Astra",
    "lat": -6.207361,
    "lon": 106.8219,
    "routes": [
      "1P",
      "1T",
      "4C",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02414P",
    "name": "Menara Mandiri",
    "lat": -6.223667,
    "lon": 106.8071,
    "routes": [
      "D32"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02416P",
    "name": "Menara Mulia",
    "lat": -6.225452,
    "lon": 106.81678,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02494P",
    "name": "Multivision Tower",
    "lat": -6.212282,
    "lon": 106.83292,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02504P",
    "name": "Museum Satria Mandala",
    "lat": -6.230525,
    "lon": 106.81963,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02541P",
    "name": "Otorita Asahan",
    "lat": -6.223991,
    "lon": 106.8159,
    "routes": [
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02756P",
    "name": "Perpustakaan Jakarta | Nyi Ageng Serang",
    "lat": -6.222302,
    "lon": 106.83261,
    "routes": [
      "6C",
      "6K",
      "6P",
      "B14"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02862P",
    "name": "Plaza Festival",
    "lat": -6.220212,
    "lon": 106.833047,
    "routes": [
      "6K"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02873P",
    "name": "Plaza Sentral",
    "lat": -6.216247,
    "lon": 106.81676,
    "routes": [
      "1B",
      "1P",
      "4C",
      "6D",
      "9D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02896P",
    "name": "Polda Metro Jaya 1",
    "lat": -6.221726,
    "lon": 106.80984,
    "routes": [
      "1K",
      "B13",
      "D32"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B02965P",
    "name": "Pos Polisi Satrio",
    "lat": -6.225044,
    "lon": 106.82827,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03012P",
    "name": "Puri Casablanca",
    "lat": -6.225081,
    "lon": 106.8384,
    "routes": [
      "5F",
      "6C",
      "6D",
      "6Q",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03014P",
    "name": "Puri Imperium",
    "lat": -6.210463,
    "lon": 106.83229,
    "routes": [
      "6Q",
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03079P",
    "name": "Rawa Barat 1",
    "lat": -6.238813,
    "lon": 106.8159,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03093P",
    "name": "Rengas",
    "lat": -6.238871,
    "lon": 106.81704,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03305P",
    "name": "Sahid Sudirman Center",
    "lat": -6.211581,
    "lon": 106.817992,
    "routes": [
      "5F",
      "6D",
      "JAK.09"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03307P",
    "name": "Sampoerna Strategic",
    "lat": -6.217152,
    "lon": 106.81892,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03319P",
    "name": "SD 01 Taman Mpu Sendok",
    "lat": -6.231785,
    "lon": 106.81025,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B03992P",
    "name": "Sbr. Kuningan Place",
    "lat": -6.213158,
    "lon": 106.83499,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04016P",
    "name": "Sbr. Manhattan Hotel",
    "lat": -6.225591,
    "lon": 106.83013,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04109P",
    "name": "Sbr. Multivision Tower",
    "lat": -6.212375,
    "lon": 106.83303,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04505P",
    "name": "Sbr. Standard Chartered",
    "lat": -6.217407,
    "lon": 106.81934,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04549P",
    "name": "Sbr. The Wave",
    "lat": -6.214426,
    "lon": 106.8363,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04678P",
    "name": "Senopati",
    "lat": -6.230687,
    "lon": 106.80809,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B04907P",
    "name": "Simpang Kawi Raya",
    "lat": -6.209476,
    "lon": 106.83322,
    "routes": [
      "6Q",
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05099P",
    "name": "Simpang Rawa Barat",
    "lat": -6.238408,
    "lon": 106.81489,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05397P",
    "name": "SMU 79",
    "lat": -6.225412,
    "lon": 106.83865,
    "routes": [
      "5F",
      "6C",
      "6D",
      "6Q",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05423P",
    "name": "Viva Futsal",
    "lat": -6.218724,
    "lon": 106.81944,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05644P",
    "name": "Taman Rasuna Tower 17",
    "lat": -6.217105,
    "lon": 106.83598,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05658P",
    "name": "Taman Suryo",
    "lat": -6.233753,
    "lon": 106.81265,
    "routes": [
      "6U",
      "6W",
      "7Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05739P",
    "name": "The Wave",
    "lat": -6.214587,
    "lon": 106.83642,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B05954P",
    "name": "Jln. Tiong",
    "lat": -6.219243,
    "lon": 106.81991,
    "routes": [
      "5F",
      "6D",
      "6K",
      "JAK.48A"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06057P",
    "name": "Kuningan Madya Dalam",
    "lat": -6.210548,
    "lon": 106.8324,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06058P",
    "name": "Kuningan Utama",
    "lat": -6.21335,
    "lon": 106.83547,
    "routes": [
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06530P",
    "name": "Jln. Kawi Guntur",
    "lat": -6.20973,
    "lon": 106.8333,
    "routes": [
      "JAK.18"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06651P",
    "name": "Jln. Karet Pasar Baru Timur 5",
    "lat": -6.208563,
    "lon": 106.82011,
    "routes": [
      "6D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B06924P",
    "name": "Jln. Raya Casablanca",
    "lat": -6.225525,
    "lon": 106.833807,
    "routes": [
      "6C",
      "6Q"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B07233P",
    "name": "Pusat Edukasi Anti Korupsi KPK",
    "lat": -6.21177,
    "lon": 106.83069,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "B08610P",
    "name": "Tugu Insurance",
    "lat": -6.215254,
    "lon": 106.830852,
    "routes": [
      "6P",
      "B14",
      "D31"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00010P",
    "name": "Bendungan Hilir",
    "lat": -6.217137,
    "lon": 106.81528,
    "routes": [
      "1",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00027C",
    "name": "Semanggi",
    "lat": -6.22111,
    "lon": 106.81354,
    "routes": [
      "6B",
      "6M",
      "7R",
      "9",
      "9A",
      "9C",
      "9D"
    ],
    "type": "halte"
  },
  {
    "code": "H00043P",
    "name": "Kuningan",
    "lat": -6.228794,
    "lon": 106.833205,
    "routes": [
      "4D",
      "6",
      "6A",
      "6C",
      "6H",
      "6K",
      "6M",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00067P",
    "name": "Senayan Bank Jakarta",
    "lat": -6.224217,
    "lon": 106.8058,
    "routes": [
      "1",
      "1F",
      "1W",
      "3F",
      "6M",
      "6V",
      "9C",
      "10H",
      "51ST",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00069P",
    "name": "Rasuna Said",
    "lat": -6.221618,
    "lon": 106.832245,
    "routes": [
      "4D",
      "6",
      "6A",
      "6C",
      "6H",
      "6M",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00098P",
    "name": "Karet Kuningan",
    "lat": -6.21667,
    "lon": 106.830737,
    "routes": [
      "4D",
      "6",
      "6A",
      "6H",
      "6M",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00099P",
    "name": "Karet",
    "lat": -6.212457,
    "lon": 106.82003,
    "routes": [
      "1",
      "1B",
      "6B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00109S",
    "name": "Denpasar Arah Timur",
    "lat": -6.232602,
    "lon": 106.82162,
    "routes": [
      "6B",
      "6M",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00114P",
    "name": "Kuningan Madya",
    "lat": -6.213414,
    "lon": 106.830472,
    "routes": [
      "4D",
      "6",
      "6A",
      "6H",
      "6M",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00119S",
    "name": "Denpasar Arah Barat",
    "lat": -6.233551,
    "lon": 106.82208,
    "routes": [
      "6B",
      "6M",
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00120S",
    "name": "Widya Chandra Telkomsel Arah Timur",
    "lat": -6.226549,
    "lon": 106.8174,
    "routes": [
      "6B",
      "6M",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00137S",
    "name": "Widya Chandra Telkomsel Arah Barat",
    "lat": -6.227392,
    "lon": 106.81763,
    "routes": [
      "6B",
      "6M",
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00176P",
    "name": "Polda Metro Jaya",
    "lat": -6.221094,
    "lon": 106.81028,
    "routes": [
      "1",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00118P",
    "name": "Flyover Kuningan",
    "lat": -6.202779,
    "lon": 106.827655,
    "routes": [
      "6",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00093P",
    "name": "Kali Besar",
    "lat": -6.135355,
    "lon": 106.81143,
    "routes": [
      "1",
      "1A",
      "3H",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00132P",
    "name": "Museum Sejarah Jakarta",
    "lat": -6.133882,
    "lon": 106.81214,
    "routes": [
      "1",
      "1A",
      "3H",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00275P",
    "name": "Kota",
    "lat": -6.136827,
    "lon": 106.814876,
    "routes": [
      "1",
      "1A",
      "3H",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00068P",
    "name": "Glodok",
    "lat": -6.144438,
    "lon": 106.815498,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00133P",
    "name": "Taman Sari",
    "lat": -6.149291,
    "lon": 106.816732,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00282P",
    "name": "Mangga Besar Arah Selatan",
    "lat": -6.153943,
    "lon": 106.817952,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00280P",
    "name": "Sawah Besar",
    "lat": -6.157366,
    "lon": 106.818702,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00278P",
    "name": "Harmoni",
    "lat": -6.162764,
    "lon": 106.819961,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00131P",
    "name": "Monumen Nasional",
    "lat": -6.17635751,
    "lon": 106.8229276,
    "routes": [
      "1",
      "1A",
      "2",
      "3",
      "5C",
      "7F",
      "14A",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00268S",
    "name": "Kebon Sirih Arah Selatan",
    "lat": -6.184195,
    "lon": 106.8232317,
    "routes": [
      "1",
      "6A",
      "6B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00207P",
    "name": "MH Thamrin",
    "lat": -6.188262,
    "lon": 106.82304,
    "routes": [
      "1",
      "6A",
      "6B",
      "9D",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00022P",
    "name": "Bundaran HI Astra",
    "lat": -6.193596,
    "lon": 106.82306,
    "routes": [
      "1",
      "6A",
      "6B",
      "9D",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00251P",
    "name": "Tosari",
    "lat": -6.19695,
    "lon": 106.823131,
    "routes": [
      "1",
      "1B",
      "6B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00047P",
    "name": "Dukuh Atas",
    "lat": -6.205627,
    "lon": 106.822295,
    "routes": [
      "1",
      "1B",
      "6B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00023P",
    "name": "Bundaran Senayan",
    "lat": -6.227941,
    "lon": 106.800905,
    "routes": [
      "1",
      "1F",
      "1W",
      "6M",
      "6V",
      "9C",
      "10H",
      "51ST",
      "S61"
    ],
    "type": "halte"
  },
  {
    "code": "H00127P",
    "name": "Masjid Agung",
    "lat": -6.236477,
    "lon": 106.798482,
    "routes": [
      "1",
      "1W",
      "6M",
      "6V",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00266P",
    "name": "Kejaksaan Agung",
    "lat": -6.24046,
    "lon": 106.798482,
    "routes": [
      "1",
      "1W",
      "4K",
      "6M",
      "6N",
      "7B",
      "8E",
      "P11",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00014P",
    "name": "Blok M",
    "lat": -6.243312,
    "lon": 106.80175,
    "routes": [
      "1"
    ],
    "type": "halte"
  },
  {
    "code": "H00265P",
    "name": "ASEAN",
    "lat": -6.239911,
    "lon": 106.79897,
    "routes": [
      "1",
      "1W",
      "6M",
      "6V",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00267S",
    "name": "Kebon Sirih Arah Utara",
    "lat": -6.182776,
    "lon": 106.8228,
    "routes": [
      "1",
      "6A",
      "6B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00277P",
    "name": "Harmoni Arah Utara",
    "lat": -6.162684,
    "lon": 106.819639,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00279P",
    "name": "Sawah Besar Arah Utara",
    "lat": -6.157418,
    "lon": 106.81846,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00281P",
    "name": "Mangga Besar",
    "lat": -6.153266,
    "lon": 106.817481,
    "routes": [
      "1",
      "1A",
      "3H"
    ],
    "type": "halte"
  },
  {
    "code": "H00184P",
    "name": "Pulo Gadung",
    "lat": -6.183276,
    "lon": 106.909064,
    "routes": [
      "2",
      "2A",
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00011P",
    "name": "Bermis",
    "lat": -6.178218,
    "lon": 106.898465,
    "routes": [
      "2",
      "2A"
    ],
    "type": "halte"
  },
  {
    "code": "H00187P",
    "name": "Pulo Mas",
    "lat": -6.174765,
    "lon": 106.892757,
    "routes": [
      "2",
      "2A"
    ],
    "type": "halte"
  },
  {
    "code": "H00004P",
    "name": "Perintis Kemerdekaan",
    "lat": -6.171755,
    "lon": 106.88869,
    "routes": [
      "2",
      "2A"
    ],
    "type": "halte"
  },
  {
    "code": "H00157P",
    "name": "Pedongkelan",
    "lat": -6.167996,
    "lon": 106.88244,
    "routes": [
      "2",
      "2A"
    ],
    "type": "halte"
  },
  {
    "code": "H00035P",
    "name": "Cempaka Mas",
    "lat": -6.166614,
    "lon": 106.875923,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00199P",
    "name": "Sumur Batu",
    "lat": -6.168716,
    "lon": 106.87029,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00034P",
    "name": "Cempaka Baru",
    "lat": -6.170428,
    "lon": 106.86661,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00144P",
    "name": "Pasar Cempaka Putih",
    "lat": -6.172374,
    "lon": 106.862485,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00194P",
    "name": "Rawa Selatan",
    "lat": -6.173958,
    "lon": 106.858102,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00057P",
    "name": "Galur",
    "lat": -6.174422,
    "lon": 106.854857,
    "routes": [
      "2",
      "2A",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00212P",
    "name": "Senen TOYOTA Rangga",
    "lat": -6.178257,
    "lon": 106.842492,
    "routes": [
      "2",
      "2A",
      "7F",
      "14",
      "14B"
    ],
    "type": "halte"
  },
  {
    "code": "H00005P",
    "name": "Senen Raya",
    "lat": -6.176251,
    "lon": 106.84023,
    "routes": [
      "2",
      "14"
    ],
    "type": "halte"
  },
  {
    "code": "H00202P",
    "name": "RSPAD",
    "lat": -6.175485,
    "lon": 106.83674,
    "routes": [
      "2"
    ],
    "type": "halte"
  },
  {
    "code": "H00045P",
    "name": "Pejambon",
    "lat": -6.173503,
    "lon": 106.83472,
    "routes": [
      "2"
    ],
    "type": "halte"
  },
  {
    "code": "H00058P",
    "name": "Gambir",
    "lat": -6.174612,
    "lon": 106.8304,
    "routes": [
      "2",
      "6H"
    ],
    "type": "halte"
  },
  {
    "code": "H00078P",
    "name": "Istiqlal",
    "lat": -6.172252,
    "lon": 106.83093,
    "routes": [
      "2",
      "6H"
    ],
    "type": "halte"
  },
  {
    "code": "H00092P",
    "name": "Juanda",
    "lat": -6.168086,
    "lon": 106.830792,
    "routes": [
      "2",
      "5C",
      "7F",
      "8",
      "10H",
      "14A",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00155P",
    "name": "Pecenongan",
    "lat": -6.167825,
    "lon": 106.828169,
    "routes": [
      "2",
      "5C",
      "7F",
      "8",
      "10H",
      "14A",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00006P",
    "name": "Balai Kota",
    "lat": -6.180428,
    "lon": 106.826431,
    "routes": [
      "1A",
      "2",
      "2A",
      "5C",
      "6A",
      "6B",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00059P",
    "name": "Gambir 2",
    "lat": -6.178929,
    "lon": 106.83106,
    "routes": [
      "2",
      "2A"
    ],
    "type": "halte"
  },
  {
    "code": "H00116P",
    "name": "Kwitang",
    "lat": -6.181014,
    "lon": 106.838645,
    "routes": [
      "2",
      "2A",
      "5C",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00170P",
    "name": "Petojo",
    "lat": -6.17001,
    "lon": 106.81699,
    "routes": [
      "2A",
      "3",
      "3H",
      "8",
      "10H"
    ],
    "type": "halte"
  },
  {
    "code": "H00200P",
    "name": "Roxy",
    "lat": -6.166316,
    "lon": 106.796808,
    "routes": [
      "2A",
      "3",
      "3H",
      "9ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00070P",
    "name": "Grogol",
    "lat": -6.166853,
    "lon": 106.789668,
    "routes": [
      "2A",
      "3",
      "3H",
      "9ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00083P",
    "name": "Jelambar",
    "lat": -6.166614,
    "lon": 106.78661,
    "routes": [
      "2A",
      "3",
      "3F",
      "3H",
      "8",
      "9E"
    ],
    "type": "halte"
  },
  {
    "code": "H00077P",
    "name": "Damai",
    "lat": -6.163413,
    "lon": 106.77522,
    "routes": [
      "2A",
      "3",
      "3D",
      "3F",
      "3H",
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00235P",
    "name": "Taman Kota",
    "lat": -6.157211,
    "lon": 106.757884,
    "routes": [
      "2A",
      "3",
      "3D",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00087P",
    "name": "Jembatan Gantung",
    "lat": -6.155563,
    "lon": 106.749457,
    "routes": [
      "2A",
      "3",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00046P",
    "name": "Pulo Nangka",
    "lat": -6.154657,
    "lon": 106.738095,
    "routes": [
      "2A",
      "3",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00084P",
    "name": "Jembatan Baru",
    "lat": -6.154861,
    "lon": 106.730332,
    "routes": [
      "2A",
      "3",
      "3E",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00193P",
    "name": "Rawa Buaya",
    "lat": -6.153942,
    "lon": 106.726191,
    "routes": [
      "2A",
      "3",
      "3E",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00229P",
    "name": "Sumur Bor",
    "lat": -6.153071,
    "lon": 106.719303,
    "routes": [
      "3",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00169P",
    "name": "Pesakih",
    "lat": -6.154838,
    "lon": 106.715307,
    "routes": [
      "3",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00094P",
    "name": "Kalideres",
    "lat": -6.154449,
    "lon": 106.7055,
    "routes": [
      "3",
      "3F"
    ],
    "type": "halte"
  },
  {
    "code": "H00283P",
    "name": "Galunggung",
    "lat": -6.204373,
    "lon": 106.823432,
    "routes": [
      "4",
      "6",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00073P",
    "name": "Halimun",
    "lat": -6.20509323,
    "lon": 106.8333936,
    "routes": [
      "4",
      "4D",
      "6M",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00153P",
    "name": "Pasar Rumput",
    "lat": -6.207067,
    "lon": 106.841128,
    "routes": [
      "4",
      "4D",
      "6M",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "B08301P",
    "name": "Halte Manggarai Temporer 1",
    "lat": -6.209127,
    "lon": 106.847159,
    "routes": [
      "4",
      "4D",
      "6M",
      "B25"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00129P",
    "name": "Flyover Pramuka",
    "lat": -6.198864,
    "lon": 106.854454,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00146P",
    "name": "Pasar Genjing",
    "lat": -6.19439,
    "lon": 106.860875,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00255P",
    "name": "Utan Kayu",
    "lat": -6.192651,
    "lon": 106.864555,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00182P",
    "name": "Pramuka Sari",
    "lat": -6.192155,
    "lon": 106.868584,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "B08047P",
    "name": "Simpang Pramuka 1",
    "lat": -6.191823,
    "lon": 106.873279,
    "routes": [
      "4",
      "4D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00254P",
    "name": "Rawamangun",
    "lat": -6.192881,
    "lon": 106.880338,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00230P",
    "name": "Kayu Jati",
    "lat": -6.193211,
    "lon": 106.883674,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00258P",
    "name": "Velodrome",
    "lat": -6.193414,
    "lon": 106.888298,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00161P",
    "name": "Pemuda Rawamangun",
    "lat": -6.193435,
    "lon": 106.891694,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00121P",
    "name": "Layur",
    "lat": -6.193489,
    "lon": 106.899097,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00252P",
    "name": "Pemuda Merdeka",
    "lat": -6.192395,
    "lon": 106.904849,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "H00152P",
    "name": "Pasar Pulo Gadung",
    "lat": -6.187451,
    "lon": 106.905867,
    "routes": [
      "4",
      "4D"
    ],
    "type": "halte"
  },
  {
    "code": "B08048P",
    "name": "Simpang Pramuka 2",
    "lat": -6.192457,
    "lon": 106.874554,
    "routes": [
      "4",
      "4D"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00128P",
    "name": "Matraman",
    "lat": -6.199931,
    "lon": 106.854476,
    "routes": [
      "4",
      "4D",
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00245P",
    "name": "Tegalan",
    "lat": -6.203072,
    "lon": 106.857212,
    "routes": [
      "4",
      "4D",
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00217P",
    "name": "Kesatrian",
    "lat": -6.208506,
    "lon": 106.859373,
    "routes": [
      "4",
      "4D",
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "B08302P",
    "name": "Halte Manggarai Temporer 2",
    "lat": -6.209383,
    "lon": 106.847603,
    "routes": [
      "4",
      "4D",
      "6M",
      "B25"
    ],
    "type": "bus_stop"
  },
  {
    "code": "H00003P",
    "name": "Ancol",
    "lat": -6.127563,
    "lon": 106.83039,
    "routes": [
      "1W",
      "5",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00134P",
    "name": "Pademangan",
    "lat": -6.13369,
    "lon": 106.831688,
    "routes": [
      "5",
      "7U",
      "10H",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00072P",
    "name": "Gunung Sahari",
    "lat": -6.136805,
    "lon": 106.832428,
    "routes": [
      "5",
      "7U",
      "10H",
      "12",
      "12B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00088P",
    "name": "Jembatan Merah",
    "lat": -6.146731,
    "lon": 106.834332,
    "routes": [
      "5",
      "7U",
      "10H",
      "12",
      "12B",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00142P",
    "name": "Pasar Baru Timur",
    "lat": -6.162262,
    "lon": 106.838163,
    "routes": [
      "5",
      "7U",
      "10H",
      "12B",
      "14A",
      "51ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00018P",
    "name": "Lapangan Banteng",
    "lat": -6.166049,
    "lon": 106.839112,
    "routes": [
      "5",
      "5C",
      "6H",
      "7U",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00213P",
    "name": "Jaga Jakarta",
    "lat": -6.178167,
    "lon": 106.842064,
    "routes": [
      "5",
      "6H",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00136P",
    "name": "Pal Putih",
    "lat": -6.184598,
    "lon": 106.844069,
    "routes": [
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00112P",
    "name": "Kramat Sentiong",
    "lat": -6.187953,
    "lon": 106.846011,
    "routes": [
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00206P",
    "name": "Salemba",
    "lat": -6.193345,
    "lon": 106.848961,
    "routes": [
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00205P",
    "name": "Paseban",
    "lat": -6.196736,
    "lon": 106.851064,
    "routes": [
      "5",
      "5C",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00104P",
    "name": "Matraman Baru",
    "lat": -6.212847,
    "lon": 106.861176,
    "routes": [
      "5",
      "5C",
      "7U",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00148P",
    "name": "Bali Mester",
    "lat": -6.21578,
    "lon": 106.866369,
    "routes": [
      "5",
      "5B",
      "5C"
    ],
    "type": "halte"
  },
  {
    "code": "H00082P",
    "name": "Jatinegara",
    "lat": -6.221451,
    "lon": 106.868087,
    "routes": [
      "5",
      "5B",
      "5C",
      "11",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00095P",
    "name": "Kampung Melayu",
    "lat": -6.224589,
    "lon": 106.867061,
    "routes": [
      "5",
      "5B",
      "5C",
      "5N",
      "7",
      "7U",
      "11",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00215P",
    "name": "Setiabudi Integritas",
    "lat": -6.209205,
    "lon": 106.830271,
    "routes": [
      "4D",
      "6",
      "6A",
      "6H",
      "6M",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00262P",
    "name": "Warung Jati",
    "lat": -6.262356,
    "lon": 106.829783,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V"
    ],
    "type": "halte"
  },
  {
    "code": "H00021P",
    "name": "Buncit Indah",
    "lat": -6.274348,
    "lon": 106.830336,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V"
    ],
    "type": "halte"
  },
  {
    "code": "H00158P",
    "name": "Pejaten",
    "lat": -6.278422,
    "lon": 106.829762,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V"
    ],
    "type": "halte"
  },
  {
    "code": "H00081P",
    "name": "Jati Padang",
    "lat": -6.285349,
    "lon": 106.826329,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6U",
      "6V"
    ],
    "type": "halte"
  },
  {
    "code": "H00221P",
    "name": "Jati Barat",
    "lat": -6.290979,
    "lon": 106.823689,
    "routes": [
      "6",
      "6A",
      "6B",
      "6H",
      "6V"
    ],
    "type": "halte"
  },
  {
    "code": "H00044P",
    "name": "Simpang Ragunan Ar-Raudhah",
    "lat": -6.294671,
    "lon": 106.822135,
    "routes": [
      "6",
      "6A",
      "6B",
      "6N",
      "6V",
      "7E"
    ],
    "type": "halte"
  },
  {
    "code": "H00191P",
    "name": "Ragunan",
    "lat": -6.30573,
    "lon": 106.81895,
    "routes": [
      "6",
      "6A",
      "6B",
      "6V",
      "7E"
    ],
    "type": "halte"
  },
  {
    "code": "H00012P",
    "name": "Bidara Cina",
    "lat": -6.229726,
    "lon": 106.867262,
    "routes": [
      "5B",
      "5C",
      "5N",
      "7",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00066P",
    "name": "Gelanggang Remaja",
    "lat": -6.235433,
    "lon": 106.867994,
    "routes": [
      "5B",
      "5C",
      "5N",
      "7",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00028P",
    "name": "Cawang Baru",
    "lat": -6.243619,
    "lon": 106.868804,
    "routes": [
      "5C",
      "7",
      "7U"
    ],
    "type": "halte"
  },
  {
    "code": "H00276P",
    "name": "Cawang",
    "lat": -6.245836,
    "lon": 106.871212,
    "routes": [
      "4K",
      "5C",
      "7",
      "7D",
      "7R",
      "7U",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00030P",
    "name": "Cawang Sentral",
    "lat": -6.250384,
    "lon": 106.873616,
    "routes": [
      "5C",
      "7",
      "7D",
      "9",
      "9C",
      "9N",
      "10",
      "B41"
    ],
    "type": "halte"
  },
  {
    "code": "H00013P",
    "name": "Cawang Cililitan",
    "lat": -6.257707,
    "lon": 106.870045,
    "routes": [
      "5C",
      "7",
      "7C",
      "7P",
      "7Q",
      "9A",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00171P",
    "name": "Cililitan",
    "lat": -6.262484,
    "lon": 106.866388,
    "routes": [
      "5C",
      "7",
      "7Q",
      "9A"
    ],
    "type": "halte"
  },
  {
    "code": "H00150P",
    "name": "Kramat Jati",
    "lat": -6.26876,
    "lon": 106.866674,
    "routes": [
      "7",
      "7B"
    ],
    "type": "halte"
  },
  {
    "code": "H00147P",
    "name": "Pasar Induk",
    "lat": -6.294223,
    "lon": 106.8721,
    "routes": [
      "7",
      "7B",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00196P",
    "name": "Trikora",
    "lat": -6.301977,
    "lon": 106.868061,
    "routes": [
      "7",
      "7B",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00056P",
    "name": "Flyover Raya Bogor",
    "lat": -6.3065,
    "lon": 106.8657,
    "routes": [
      "7",
      "7B",
      "7E",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00239S",
    "name": "Tanah Merdeka Arah Timur",
    "lat": -6.307866,
    "lon": 106.87389,
    "routes": [
      "7",
      "7B",
      "7E",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00096P",
    "name": "Kampung Rambutan",
    "lat": -6.309801,
    "lon": 106.882101,
    "routes": [
      "7",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00238S",
    "name": "Tanah Merdeka Arah Barat",
    "lat": -6.308216,
    "lon": 106.87393,
    "routes": [
      "7",
      "7B",
      "7E",
      "7F"
    ],
    "type": "halte"
  },
  {
    "code": "H00141P",
    "name": "Pasar Baru",
    "lat": -6.166129,
    "lon": 106.83483,
    "routes": [
      "7F",
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00201P",
    "name": "Tarakan",
    "lat": -6.17118,
    "lon": 106.810133,
    "routes": [
      "8",
      "10H"
    ],
    "type": "halte"
  },
  {
    "code": "H00250P",
    "name": "Tomang Raya",
    "lat": -6.176897,
    "lon": 106.800386,
    "routes": [
      "8",
      "10H"
    ],
    "type": "halte"
  },
  {
    "code": "H00210S",
    "name": "Tanjung Duren Arah Barat",
    "lat": -6.175635,
    "lon": 106.792248,
    "routes": [
      "3F",
      "7R",
      "8",
      "8M",
      "9",
      "9A",
      "9E",
      "9ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00106P",
    "name": "Kedoya",
    "lat": -6.164433,
    "lon": 106.763061,
    "routes": [
      "3D",
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00105P",
    "name": "Kedoya Panjang",
    "lat": -6.174498,
    "lon": 106.765904,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00050P",
    "name": "Duri Kepa",
    "lat": -6.185256,
    "lon": 106.768467,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00103P",
    "name": "Kebon Jeruk",
    "lat": -6.19431,
    "lon": 106.768926,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00107P",
    "name": "Kelapa Dua Sasak",
    "lat": -6.205554,
    "lon": 106.769539,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00180P",
    "name": "Pos Pengumben",
    "lat": -6.212933,
    "lon": 106.772289,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00167P",
    "name": "Arteri",
    "lat": -6.218374,
    "lon": 106.77763,
    "routes": [
      "8",
      "8D"
    ],
    "type": "halte"
  },
  {
    "code": "H00166P",
    "name": "Permata Hijau",
    "lat": -6.221417,
    "lon": 106.783267,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00216P",
    "name": "Simprug",
    "lat": -6.233964,
    "lon": 106.786495,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00149P",
    "name": "Kebayoran",
    "lat": -6.238436,
    "lon": 106.783263,
    "routes": [
      "8",
      "8D",
      "8E",
      "8N",
      "9E"
    ],
    "type": "halte"
  },
  {
    "code": "H00102P",
    "name": "Bungur",
    "lat": -6.252688,
    "lon": 106.781668,
    "routes": [
      "1Q",
      "8",
      "8E"
    ],
    "type": "halte"
  },
  {
    "code": "H00237P",
    "name": "Tanah Kusir",
    "lat": -6.256997,
    "lon": 106.781727,
    "routes": [
      "1Q",
      "8",
      "8E"
    ],
    "type": "halte"
  },
  {
    "code": "H00178P",
    "name": "Pondok Indah",
    "lat": -6.267225,
    "lon": 106.783691,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00177P",
    "name": "Underpass Lebak Bulus",
    "lat": -6.286787,
    "lon": 106.780011,
    "routes": [
      "8"
    ],
    "type": "halte"
  },
  {
    "code": "H00122P",
    "name": "Lebak Bulus",
    "lat": -6.28938,
    "lon": 106.774076,
    "routes": [
      "6H",
      "8",
      "D41"
    ],
    "type": "halte"
  },
  {
    "code": "H00179P",
    "name": "Pondok Pinang",
    "lat": -6.282128,
    "lon": 106.772028,
    "routes": [
      "6H",
      "8",
      "D41"
    ],
    "type": "halte"
  },
  {
    "code": "H00071P",
    "name": "Grogol Reformasi",
    "lat": -6.16737698,
    "lon": 106.7885256,
    "routes": [
      "3F",
      "8",
      "8K",
      "8M",
      "9",
      "9A",
      "9ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00211S",
    "name": "Tanjung Duren Arah Timur",
    "lat": -6.175783,
    "lon": 106.793104,
    "routes": [
      "3F",
      "8",
      "8M",
      "9",
      "9A",
      "9E",
      "9ST"
    ],
    "type": "halte"
  },
  {
    "code": "H00174P",
    "name": "Pluit",
    "lat": -6.115788,
    "lon": 106.79125,
    "routes": [
      "7R",
      "9",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00164P",
    "name": "Penjaringan",
    "lat": -6.126303,
    "lon": 106.792088,
    "routes": [
      "1A",
      "3C",
      "3D",
      "7R",
      "9",
      "12",
      "12A",
      "12C"
    ],
    "type": "halte"
  },
  {
    "code": "H00089P",
    "name": "Jembatan Tiga",
    "lat": -6.133377,
    "lon": 106.79273,
    "routes": [
      "3C",
      "7R",
      "9"
    ],
    "type": "halte"
  },
  {
    "code": "H00086P",
    "name": "Jembatan Dua",
    "lat": -6.14328,
    "lon": 106.793546,
    "routes": [
      "3C",
      "7R",
      "9"
    ],
    "type": "halte"
  },
  {
    "code": "H00085P",
    "name": "Jembatan Besi",
    "lat": -6.151997,
    "lon": 106.794912,
    "routes": [
      "3C",
      "7R",
      "9"
    ],
    "type": "halte"
  },
  {
    "code": "H00197S",
    "name": "Kali Grogol Arah Selatan",
    "lat": -6.159755,
    "lon": 106.791453,
    "routes": [
      "3C",
      "9"
    ],
    "type": "halte"
  },
  {
    "code": "H00209S",
    "name": "Kota Bambu Arah Selatan",
    "lat": -6.185194,
    "lon": 106.79709,
    "routes": [
      "3F",
      "9",
      "9A",
      "9E",
      "10H",
      "S61"
    ],
    "type": "halte"
  },
  {
    "code": "H00224S",
    "name": "Kemanggisan Arah Selatan",
    "lat": -6.189783,
    "lon": 106.797265,
    "routes": [
      "1W",
      "3F",
      "9",
      "9A",
      "9E",
      "10H",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00036C",
    "name": "Petamburan",
    "lat": -6.201973,
    "lon": 106.800059,
    "routes": [
      "1W",
      "3F",
      "7R",
      "8N",
      "9",
      "9A",
      "9E",
      "10H",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00219S",
    "name": "Gerbang Pemuda Arah Timur",
    "lat": -6.214159,
    "lon": 106.809044,
    "routes": [
      "1B",
      "1F",
      "1W",
      "3F",
      "9",
      "9A",
      "10H",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00198S",
    "name": "Pancoran Arah Timur",
    "lat": -6.241525,
    "lon": 106.837825,
    "routes": [
      "4K",
      "5N",
      "9",
      "9A",
      "9C",
      "9D",
      "13B",
      "P11"
    ],
    "type": "halte"
  },
  {
    "code": "H00139P",
    "name": "Pancoran Tugu",
    "lat": -6.243082,
    "lon": 106.84392,
    "routes": [
      "4K",
      "7D",
      "7R",
      "9",
      "9A",
      "9C",
      "P11"
    ],
    "type": "halte"
  },
  {
    "code": "H00241S",
    "name": "Tebet Eco Park Arah Timur",
    "lat": -6.243056,
    "lon": 106.85208,
    "routes": [
      "4K",
      "7D",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00063S",
    "name": "Cikoko Arah Timur",
    "lat": -6.242996,
    "lon": 106.858144,
    "routes": [
      "4K",
      "7D",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00061S",
    "name": "Ciliwung Arah Timur",
    "lat": -6.243005,
    "lon": 106.863512,
    "routes": [
      "4K",
      "7D",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00060P",
    "name": "Makasar",
    "lat": -6.290144,
    "lon": 106.88119,
    "routes": [
      "9",
      "9C",
      "9N"
    ],
    "type": "halte"
  },
  {
    "code": "H00173P",
    "name": "Pinang Ranti",
    "lat": -6.291098,
    "lon": 106.886348,
    "routes": [
      "9",
      "9C",
      "9N"
    ],
    "type": "halte"
  },
  {
    "code": "H00062S",
    "name": "Ciliwung Arah Barat",
    "lat": -6.243292,
    "lon": 106.86356,
    "routes": [
      "4K",
      "7D",
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00064S",
    "name": "Cikoko Arah Barat",
    "lat": -6.243376,
    "lon": 106.858187,
    "routes": [
      "4K",
      "7D",
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00242S",
    "name": "Tebet Eco Park Arah Barat",
    "lat": -6.243338,
    "lon": 106.85212,
    "routes": [
      "4K",
      "7D",
      "7R",
      "9",
      "9A",
      "9C"
    ],
    "type": "halte"
  },
  {
    "code": "H00203S",
    "name": "Pancoran Arah Barat",
    "lat": -6.241691,
    "lon": 106.8373759,
    "routes": [
      "4K",
      "5N",
      "9",
      "9A",
      "9C",
      "9D",
      "13B",
      "P11"
    ],
    "type": "halte"
  },
  {
    "code": "H00218S",
    "name": "Gerbang Pemuda Arah Barat",
    "lat": -6.213962,
    "lon": 106.808428,
    "routes": [
      "1B",
      "1F",
      "1W",
      "3F",
      "7R",
      "9",
      "9A",
      "10H",
      "S61",
      "T31"
    ],
    "type": "halte"
  },
  {
    "code": "H00220S",
    "name": "Kemanggisan Arah Utara",
    "lat": -6.18991,
    "lon": 106.796939,
    "routes": [
      "3F",
      "7R",
      "9",
      "9A",
      "9E",
      "10H",
      "S61"
    ],
    "type": "halte"
  },
  {
    "code": "H00204S",
    "name": "Kota Bambu Arah Utara",
    "lat": -6.184506,
    "lon": 106.796739,
    "routes": [
      "3F",
      "7R",
      "9",
      "9A",
      "9E",
      "10H",
      "S61"
    ],
    "type": "halte"
  },
  {
    "code": "H00138S",
    "name": "Kali Grogol Arah Utara",
    "lat": -6.160164,
    "lon": 106.790684,
    "routes": [
      "3C",
      "7R",
      "9"
    ],
    "type": "halte"
  },
  {
    "code": "H00172P",
    "name": "PGC",
    "lat": -6.2619,
    "lon": 106.8657,
    "routes": [
      "5C",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00029P",
    "name": "Simpang Cawang",
    "lat": -6.244773,
    "lon": 106.875959,
    "routes": [
      "7P",
      "7T",
      "9N",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00162P",
    "name": "Halim",
    "lat": -6.239069,
    "lon": 106.877984,
    "routes": [
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00039P",
    "name": "Kebon Nanas",
    "lat": -6.231671,
    "lon": 106.876339,
    "routes": [
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00156P",
    "name": "Pedati Prumpung",
    "lat": -6.220159,
    "lon": 106.874368,
    "routes": [
      "4K",
      "7T",
      "10",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00037C",
    "name": "Flyover Jatinegara",
    "lat": -6.21542,
    "lon": 106.8742,
    "routes": [
      "4K",
      "7T",
      "10",
      "11",
      "11M",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00002P",
    "name": "Pisangan",
    "lat": -6.205525,
    "lon": 106.873771,
    "routes": [
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00256P",
    "name": "Utan Kayu Rawamangun",
    "lat": -6.197544,
    "lon": 106.874008,
    "routes": [
      "7F",
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00160P",
    "name": "Pemuda Pramuka",
    "lat": -6.192821,
    "lon": 106.874931,
    "routes": [
      "7F",
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00100P",
    "name": "Kayu Putih Rawasari",
    "lat": -6.187474,
    "lon": 106.875382,
    "routes": [
      "7F",
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00188P",
    "name": "Pulo Mas Bypass",
    "lat": -6.176988,
    "lon": 106.875987,
    "routes": [
      "7F",
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00033P",
    "name": "Cempaka Putih",
    "lat": -6.174225,
    "lon": 106.876412,
    "routes": [
      "7F",
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00032P",
    "name": "Simpang Cempaka",
    "lat": -6.165886,
    "lon": 106.879175,
    "routes": [
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00263P",
    "name": "Kodamar",
    "lat": -6.16205,
    "lon": 106.881665,
    "routes": [
      "7T",
      "10"
    ],
    "type": "halte"
  },
  {
    "code": "H00233P",
    "name": "Sunter Kelapa Gading",
    "lat": -6.14293,
    "lon": 106.890714,
    "routes": [
      "7T",
      "10",
      "12",
      "12P"
    ],
    "type": "halte"
  },
  {
    "code": "H00175P",
    "name": "Plumpang",
    "lat": -6.128475,
    "lon": 106.89373,
    "routes": [
      "7T",
      "10",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00260S",
    "name": "Walikota Jakarta Utara Arah Utara",
    "lat": -6.118845,
    "lon": 106.893125,
    "routes": [
      "7T",
      "10",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00165P",
    "name": "Koja",
    "lat": -6.114165,
    "lon": 106.893085,
    "routes": [
      "7T",
      "10",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00051P",
    "name": "Mambo",
    "lat": -6.110132,
    "lon": 106.892389,
    "routes": [
      "7T",
      "10",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00240P",
    "name": "Tanjung Priok",
    "lat": -6.10956,
    "lon": 106.882156,
    "routes": [
      "7T",
      "10",
      "10H",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00261S",
    "name": "Walikota Jakarta Utara Arah Selatan",
    "lat": -6.118867,
    "lon": 106.89344,
    "routes": [
      "10",
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00225P",
    "name": "Stasiun Jatinegara",
    "lat": -6.215562,
    "lon": 106.868058,
    "routes": [
      "11",
      "11M",
      "B25"
    ],
    "type": "halte"
  },
  {
    "code": "H00145P",
    "name": "Pasar Enjo",
    "lat": -6.214854,
    "lon": 106.878174,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00076P",
    "name": "Flyover Cipinang",
    "lat": -6.21462,
    "lon": 106.88224,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00038P",
    "name": "Cipinang",
    "lat": -6.213631,
    "lon": 106.889877,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00226P",
    "name": "Stasiun Klender",
    "lat": -6.213498,
    "lon": 106.898648,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00054P",
    "name": "Klender",
    "lat": -6.213567,
    "lon": 106.903081,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00097P",
    "name": "Kampung Sumur",
    "lat": -6.214381,
    "lon": 106.911898,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00017P",
    "name": "Buaran",
    "lat": -6.215092,
    "lon": 106.91771,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00055P",
    "name": "Simpang Buaran",
    "lat": -6.21593,
    "lon": 106.924384,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00168P",
    "name": "Flyover Pondok Kopi",
    "lat": -6.216653,
    "lon": 106.930552,
    "routes": [
      "11",
      "11M"
    ],
    "type": "halte"
  },
  {
    "code": "H00163P",
    "name": "Penggilingan",
    "lat": -6.214133,
    "lon": 106.939575,
    "routes": [
      "11",
      "11D",
      "11M",
      "11R"
    ],
    "type": "halte"
  },
  {
    "code": "H00259P",
    "name": "Walikota Jakarta Timur",
    "lat": -6.212499,
    "lon": 106.94537,
    "routes": [
      "11",
      "11D",
      "11M",
      "11R"
    ],
    "type": "halte"
  },
  {
    "code": "H00186P",
    "name": "Pulo Gebang",
    "lat": -6.213309,
    "lon": 106.95327,
    "routes": [
      "11",
      "11D",
      "11Q"
    ],
    "type": "halte"
  },
  {
    "code": "H00117P",
    "name": "Pluit Selatan",
    "lat": -6.125236,
    "lon": 106.79971,
    "routes": [
      "1A",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00135P",
    "name": "Pakin",
    "lat": -6.127951,
    "lon": 106.804748,
    "routes": [
      "1A",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00065P",
    "name": "Gedong Panjang",
    "lat": -6.132576,
    "lon": 106.806024,
    "routes": [
      "1A",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00140P",
    "name": "Mangga Dua Raya",
    "lat": -6.13757,
    "lon": 106.817935,
    "routes": [
      "12",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00125P",
    "name": "Mangga Dua",
    "lat": -6.136117,
    "lon": 106.826003,
    "routes": [
      "12",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00108P",
    "name": "Landasan Pacu",
    "lat": -6.152119,
    "lon": 106.85423,
    "routes": [
      "12",
      "14",
      "14A"
    ],
    "type": "halte"
  },
  {
    "code": "H00042P",
    "name": "Danau Agung",
    "lat": -6.146869,
    "lon": 106.858043,
    "routes": [
      "12",
      "14",
      "14A"
    ],
    "type": "halte"
  },
  {
    "code": "H00286P",
    "name": "Danau Sunter",
    "lat": -6.14122,
    "lon": 106.856896,
    "routes": [
      "12",
      "14",
      "14A",
      "14B"
    ],
    "type": "halte"
  },
  {
    "code": "H00222P",
    "name": "Sunter Utara",
    "lat": -6.139717,
    "lon": 106.859198,
    "routes": [
      "12",
      "12P"
    ],
    "type": "halte"
  },
  {
    "code": "H00232P",
    "name": "Sunter Karya",
    "lat": -6.137576,
    "lon": 106.870787,
    "routes": [
      "12",
      "12P"
    ],
    "type": "halte"
  },
  {
    "code": "H00231P",
    "name": "Sunter Boulevard Barat",
    "lat": -6.149644,
    "lon": 106.888982,
    "routes": [
      "12"
    ],
    "type": "halte"
  },
  {
    "code": "H00007P",
    "name": "Bandengan",
    "lat": -6.136318,
    "lon": 106.80347,
    "routes": [
      "1A",
      "3D",
      "12",
      "12A",
      "12B"
    ],
    "type": "halte"
  },
  {
    "code": "H00041P",
    "name": "CSW 1",
    "lat": -6.239927,
    "lon": 106.798428,
    "routes": [
      "13",
      "13B",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00130P",
    "name": "Mayestik",
    "lat": -6.241938,
    "lon": 106.790765,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00257P",
    "name": "Velbak",
    "lat": -6.239463,
    "lon": 106.785485,
    "routes": [
      "13",
      "13B",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00101P",
    "name": "Kebayoran Lama",
    "lat": -6.238344,
    "lon": 106.777524,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00214P",
    "name": "Seskoal",
    "lat": -6.238071,
    "lon": 106.771215,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00040P",
    "name": "Cipulir",
    "lat": -6.237854,
    "lon": 106.76541,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00234P",
    "name": "Swadarma ParagonCorp",
    "lat": -6.237569,
    "lon": 106.760657,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00091P",
    "name": "JORR",
    "lat": -6.236174,
    "lon": 106.754926,
    "routes": [
      "13",
      "13B",
      "13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00001P",
    "name": "Petukangan D'MASIV",
    "lat": -6.23644,
    "lon": 106.747589,
    "routes": [
      "13",
      "13B",
      "13E",
      "L13E"
    ],
    "type": "halte"
  },
  {
    "code": "H00031P",
    "name": "CBD Ciledug",
    "lat": -6.223631,
    "lon": 106.709014,
    "routes": [
      "13"
    ],
    "type": "halte"
  },
  {
    "code": "H00189P",
    "name": "Puri Beta 1",
    "lat": -6.230596,
    "lon": 106.72602,
    "routes": [
      "13",
      "13B",
      "13E",
      "L13E"
    ],
    "type": "halte"
  }
];
export const ROUTE_INFO: Record<string, RouteInfo> = {
  "1": {
    "long": "Blok M - Kota",
    "color": "D62126",
    "text": "FFFFFF"
  },
  "6": {
    "long": "Ragunan - Galunggung",
    "color": "1BAC47",
    "text": "FFFFFF"
  },
  "9": {
    "long": "Pinang Ranti - Pluit",
    "color": "45A49E",
    "text": "FFFFFF"
  },
  "13": {
    "long": "Ciledug - Tegal Mampang",
    "color": "7A357B",
    "text": "FFFFFF"
  },
  "5N": {
    "long": "Kampung Melayu - Ragunan",
    "color": "D48961",
    "text": "000000"
  },
  "6A": {
    "long": "Ragunan - Balai Kota via Kuningan",
    "color": "1BAC47",
    "text": "FFFFFF"
  },
  "6B": {
    "long": "Ragunan - Balai Kota via Semanggi",
    "color": "1BAC47",
    "text": "FFFFFF"
  },
  "6H": {
    "long": "Senen - Lebak Bulus",
    "color": "4CAC67",
    "text": "000000"
  },
  "6U": {
    "long": "Blok M - Pasar Minggu",
    "color": "4CAC67",
    "text": "000000"
  },
  "6V": {
    "long": "Ragunan - Senayan Bank Jakarta",
    "color": "1BAC47",
    "text": "FFFFFF"
  },
  "7B": {
    "long": "Kampung Rambutan - Blok M",
    "color": "916131",
    "text": "FFFFFF"
  },
  "7Q": {
    "long": "Blok M - Cawang Cililitan",
    "color": "916131",
    "text": "FFFFFF"
  },
  "6W": {
    "long": "Duren Tiga - Blok M via Bangka Raya",
    "color": "4CAC67",
    "text": "000000"
  },
  "4K": {
    "long": "Pulo Gadung - Kejaksaan Agung",
    "color": "512C62",
    "text": "FFFFFF"
  },
  "13B": {
    "long": "Puri Beta - Pancoran",
    "color": "7A357B",
    "text": "FFFFFF"
  },
  "13E": {
    "long": "Puri Beta - Flyover Kuningan",
    "color": "7A357B",
    "text": "FFFFFF"
  },
  "P11": {
    "long": "Bogor - Blok M",
    "color": "ffff6d",
    "text": "000000"
  },
  "3F": {
    "long": "Kalideres - Senayan Bank Jakarta",
    "color": "FDCB1C",
    "text": "000000"
  },
  "9C": {
    "long": "Pinang Ranti - Bundaran Senayan",
    "color": "45A49E",
    "text": "FFFFFF"
  },
  "JAK.43B": {
    "long": "Tongtek - Tebet Eco Park (TEP) - Cililitan",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "4B": {
    "long": "Stasiun Manggarai - UI",
    "color": "553C62",
    "text": "FFFFFF"
  },
  "9D": {
    "long": "Pasar Minggu - Tanah Abang",
    "color": "66A4A0",
    "text": "FFFFFF"
  },
  "1C": {
    "long": "Pesanggrahan - Blok M",
    "color": "D65E62",
    "text": "000000"
  },
  "1K": {
    "long": "Cibubur Junction - Blok M",
    "color": "9c4782",
    "text": "FFFFFF"
  },
  "1M": {
    "long": "Meruya - Blok M",
    "color": "D65E62",
    "text": "000000"
  },
  "1P": {
    "long": "Senen - Blok M",
    "color": "D65E62",
    "text": "000000"
  },
  "6M": {
    "long": "Stasiun Manggarai - Blok M",
    "color": "4CAC67",
    "text": "000000"
  },
  "6N": {
    "long": "Ragunan - Blok M via Kemang",
    "color": "4CAC67",
    "text": "000000"
  },
  "6P": {
    "long": "Cibubur - Kuningan",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "7R": {
    "long": "Cibubur - Pluit",
    "color": "916131",
    "text": "FFFFFF"
  },
  "8D": {
    "long": "Joglo - Blok M via Meruya Selatan",
    "color": "DD6AAB",
    "text": "000000"
  },
  "8E": {
    "long": "Bintaro - Blok M",
    "color": "DD6AAB",
    "text": "000000"
  },
  "9A": {
    "long": "Cililitan - Grogol",
    "color": "45A49E",
    "text": "FFFFFF"
  },
  "B13": {
    "long": "Summarecon Bekasi - Blok M",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "B14": {
    "long": "Bekasi Barat - Kuningan",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "JAK.102": {
    "long": "Blok M - Lebak Bulus",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "JAK.18": {
    "long": "Kalibata - Kuningan",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "JAK.31": {
    "long": "Blok M - Andara",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "L13E": {
    "long": "Puri Beta - Flyover Kuningan (Express)",
    "color": "7A357B",
    "text": "FFFFFF"
  },
  "S21": {
    "long": "Ciputat - CSW",
    "color": "FFFF6D",
    "text": "000000"
  },
  "D31": {
    "long": "Cinere - Kuningan",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "4D": {
    "long": "Pulo Gadung - Kuningan",
    "color": "512C62",
    "text": "FFFFFF"
  },
  "HC2": {
    "long": "PIK 2 - Dukuh Atas",
    "color": "0754d2",
    "text": "FFFFFF"
  },
  "10H": {
    "long": "Tanjung Priok - Bundaran Senayan",
    "color": "9B1F21",
    "text": "FFFFFF"
  },
  "1B": {
    "long": "Stasiun Palmerah - Transport Hub Dukuh Atas",
    "color": "D65E62",
    "text": "000000"
  },
  "1F": {
    "long": "Stasiun Palmerah - Bundaran Senayan",
    "color": "D65E62",
    "text": "000000"
  },
  "1T": {
    "long": "Cibubur - Balai Kota",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "1W": {
    "long": "Blok M - Ancol",
    "color": "D65E62",
    "text": "000000"
  },
  "4C": {
    "long": "JIEP - Bundaran Senayan",
    "color": "553C62",
    "text": "FFFFFF"
  },
  "51ST": {
    "long": "Shuttle HBKB Ancol",
    "color": "D46425",
    "text": "000000"
  },
  "5F": {
    "long": "Kampung Melayu - Tanah Abang",
    "color": "D48961",
    "text": "000000"
  },
  "6C": {
    "long": "Stasiun Tebet - Kuningan",
    "color": "4CAC67",
    "text": "000000"
  },
  "6D": {
    "long": "Stasiun Tebet - Bundaran Senayan",
    "color": "4CAC67",
    "text": "000000"
  },
  "6K": {
    "long": "Kuningan - Karet",
    "color": "4CAC67",
    "text": "000000"
  },
  "6Q": {
    "long": "Galunggung - Casablanca via Epicentrum Raya",
    "color": "4CAC67",
    "text": "000000"
  },
  "BW4": {
    "long": "Pencakar Langit",
    "color": "FFB6DB",
    "text": "000000"
  },
  "D32": {
    "long": "Cinere - Bundaran Senayan",
    "color": "9C4782",
    "text": "FFFFFF"
  },
  "JAK.09": {
    "long": "Tanah Abang - Karet via Roxy",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "JAK.48A": {
    "long": "Stasiun Tebet - Karet",
    "color": "00609C",
    "text": "FFFFFF"
  },
  "S61": {
    "long": "Alam Sutera - Blok M",
    "color": "ffff6d",
    "text": "000000"
  },
  "T31": {
    "long": "PIK 2 - Blok M",
    "color": "ffff6d",
    "text": "000000"
  }
};
export const DEFAULT_REF_STOP: SeedStop & { internalId?: string } = { code: "H00123P", name: "Mampang Prapatan", lat: -6.242748, lon: 106.825685, routes: ["5N", "6", "6A", "6B", "6H", "6U", "6V", "7B"], type: "bus_stop", internalId: "G00272" };
