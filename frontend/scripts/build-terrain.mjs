// 지형 높이 격자 → src/data/terrain.json  (관제 3D 디오라마 /#/twin 의 받침대 경사)
//   실행:  node scripts/build-terrain.mjs
//
// 입력: AWS Open Data "Terrain Tiles" (terrarium PNG, 키 없음) — z15 타일을 받아 골목 범위를 10m 간격으로 이중선형 표본.
//   높이(m) = R*256 + G + B/256 - 32768. 한국 구간 원자료는 SRTM 등이라 해상도가 거칠다 — 골목 전체의 경사를 보이는 용도.
//   브이월드 XDServer dem 타일은 기관 키로 ERROR_DB_GENERAL이라 쓰지 않는다(2026-12-16).
// 출력: { attribution, west, south, east, north, nx, ny, h: [북→남 행, 서→동 열, m 소수 1자리] }
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, "../src/data/demo.json");
const OUT = path.resolve(HERE, "../src/data/terrain.json");
const Z = 15, STEP_M = 10, PAD_M = 60;

const bb = JSON.parse(fs.readFileSync(DEMO, "utf8")).alley.bbox;
const midLat = (bb.south + bb.north) / 2;
const M_LAT = 111_320, M_LON = 111_320 * Math.cos((midLat * Math.PI) / 180);
const west = bb.west - PAD_M / M_LON, east = bb.east + PAD_M / M_LON, south = bb.south - PAD_M / M_LAT, north = bb.north + PAD_M / M_LAT;

/** 8비트 RGB/RGBA PNG 풀기 (비월 없음) */
function decodePng(buf) {
  let p = 8, w = 0, h = 0, ct = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString("ascii", p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      ct = data[9];
      if (data[8] !== 8 || data[12] !== 0 || (ct !== 2 && ct !== 6)) throw new Error("지원 안 하는 PNG");
    } else if (type === "IDAT") idat.push(data);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      px[y * stride + x] = r & 255;
    }
  }
  return { w, h, bpp, px };
}

const n = 2 ** Z;
const tx = (lon) => ((lon + 180) / 360) * n;
const ty = (lat) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const tiles = new Map();
for (let x = Math.floor(tx(west)); x <= Math.floor(tx(east)); x++)
  for (let y = Math.floor(ty(north)); y <= Math.floor(ty(south)); y++) {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;
    const r = await fetch(url, { headers: { "User-Agent": "gatchi-late-build/1.0" }, signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`${url} → ${r.status}`);
    tiles.set(`${x}/${y}`, decodePng(Buffer.from(await r.arrayBuffer())));
  }
console.log(`terrarium z${Z} 타일 ${tiles.size}장`);

function px(gx, gy) {
  const X = Math.floor(gx / 256), Y = Math.floor(gy / 256), t = tiles.get(`${X}/${Y}`);
  const i = ((gy - Y * 256) * 256 + (gx - X * 256)) * t.bpp;
  return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768;
}
function sample(lon, lat) {
  const gx = tx(lon) * 256 - 0.5, gy = ty(lat) * 256 - 0.5;
  const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
  return (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy;
}

const nx = Math.round(((east - west) * M_LON) / STEP_M) + 1, ny = Math.round(((north - south) * M_LAT) / STEP_M) + 1;
const h = [];
for (let j = 0; j < ny; j++)
  for (let i = 0; i < nx; i++) h.push(Math.round(sample(west + ((east - west) * i) / (nx - 1), north - ((north - south) * j) / (ny - 1)) * 10) / 10);
const r6 = (v) => +v.toFixed(6);
const json = JSON.stringify({ attribution: "AWS Terrain Tiles(SRTM 등)", west: r6(west), south: r6(south), east: r6(east), north: r6(north), nx, ny, h });
fs.writeFileSync(OUT, json + "\n");
console.log(`지형 ${nx}×${ny} (높이 ${Math.min(...h)}~${Math.max(...h)}m) → ${path.relative(process.cwd(), OUT)} ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`);
