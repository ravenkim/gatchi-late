// 실시간 도시데이터 장소 목록 → src/data/hotspots.json + server/hotspots.gen.ts
//   npm run hotspots   (레포 루트 .env의 SEOUL_API_KEY)
//
// ① 서울 열린데이터광장 OA-21285 첨부 「서울시 주요 121장소 영역」(zip, shapefile, WGS84)에서 코드·분류·영역 중심 좌표
// ② citydata_ppltn/1/5/POI001…POI140을 5개씩 호출해 지금 실제로 응답하는 장소와 이름 (없는 코드는 건너뜀)
// ①을 못 받으면 분류·좌표 없이 ②만으로 만든다. 서버(/api/live 허용 목록)는 server/hotspots.gen.ts를 쓴다 —
// Vercel 함수가 JSON import 없이 작은 TS 상수만 읽게 (server/seed.gen.ts와 같은 방식). 손으로 고치지 말 것.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KEY = readKey(path.join(root, "..", ".env"));
const MAX = 140;
const CONCURRENCY = 5;
const ZIP_URL = "https://datafile.seoul.go.kr/bigfile/iot/inf/nio_download.do?&useCache=false";
const ZIP_FORM = "infId=OA-21285&seqNo=&seq=24&infSeq=2"; // 「서울시 주요 121장소 영역.zip」 — 첨부가 바뀌면 seq 확인
const CATS = ["관광특구", "고궁·문화유산", "인구밀집지역", "발달상권", "공원"];

function readKey(file) {
  const line = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*SEOUL_API_KEY\s*=/.test(l)) : undefined;
  const v = line?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!v) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");
  return v;
}
const scrub = (s) => String(s).split(KEY).join("***");

// ── ① 공식 장소 목록 (shapefile) ─────────────────────────────
/** 아주 작은 zip 읽기 — 중앙 디렉터리에서 이름·위치, 저장(0)·deflate(8)만 */
function unzip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("zip 아님");
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), cmtLen = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("latin1"); // 확장자만 본다
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(start, start + size);
    files.set(name, method === 8 ? zlib.inflateRawSync(raw) : raw);
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return files;
}

function readDbf(buf) {
  const count = buf.readUInt32LE(4), headLen = buf.readUInt16LE(8), recLen = buf.readUInt16LE(10);
  const fields = [];
  for (let o = 32, at = 1; buf[o] !== 0x0d; o += 32) {
    const len = buf[o + 16];
    fields.push({ name: buf.subarray(o, o + 11).toString("latin1").replace(/\0.*$/, ""), at, len });
    at += len;
  }
  return Array.from({ length: count }, (_, i) => {
    const r = headLen + i * recLen;
    return Object.fromEntries(fields.map((f) => [f.name, buf.subarray(r + f.at, r + f.at + f.len).toString("utf8").trim()]));
  });
}

/** 폴리곤 레코드마다 면적 가중 중심 (모든 링, 구멍은 부호로 빠짐) */
function readShpCentroids(buf) {
  const out = [];
  for (let p = 100; p + 8 <= buf.length; ) {
    const len = buf.readInt32BE(p + 4) * 2, c = p + 8;
    p = c + len;
    if (buf.readInt32LE(c) !== 5) { out.push(null); continue; }
    const nParts = buf.readInt32LE(c + 36), nPts = buf.readInt32LE(c + 40);
    const parts = Array.from({ length: nParts }, (_, i) => buf.readInt32LE(c + 44 + i * 4));
    const pts = c + 44 + nParts * 4;
    const pt = (i) => [buf.readDoubleLE(pts + i * 16), buf.readDoubleLE(pts + i * 16 + 8)];
    let A = 0, cx = 0, cy = 0;
    parts.forEach((s, k) => {
      const e = k + 1 < nParts ? parts[k + 1] : nPts;
      for (let i = s; i < e - 1; i++) {
        const [x0, y0] = pt(i), [x1, y1] = pt(i + 1);
        const f = x0 * y1 - x1 * y0;
        A += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
      }
    });
    out.push(A ? { lon: cx / (3 * A), lat: cy / (3 * A) } : null);
  }
  return out;
}

async function official() {
  try {
    const r = await fetch(ZIP_URL, { method: "POST", body: ZIP_FORM, headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`http ${r.status}`);
    const files = unzip(Buffer.from(await r.arrayBuffer()));
    const get = (ext) => [...files].find(([n]) => n.toLowerCase().endsWith(ext))?.[1];
    const dbf = get(".dbf"), shp = get(".shp");
    if (!dbf || !shp) throw new Error("zip에 .dbf/.shp 없음");
    const recs = readDbf(dbf), cents = readShpCentroids(shp);
    const r5 = (v) => Math.round(v * 1e5) / 1e5;
    return new Map(recs.map((x, i) => {
      const c = cents[i];
      const ok = c && c.lat > 37.4 && c.lat < 37.75 && c.lon > 126.7 && c.lon < 127.25;
      return [x.AREA_CD, { name: x.AREA_NM, cat: x.CATEGORY, ...(ok ? { lat: r5(c.lat), lon: r5(c.lon) } : {}) }];
    }));
  } catch (e) {
    console.warn(`공식 장소 목록(zip)을 못 받았어요 — 분류·좌표 없이 진행: ${e.message}`);
    return new Map();
  }
}

// ── ② 지금 응답하는 장소 (citydata_ppltn) ─────────────────────
async function probe(code) {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(KEY)}/json/citydata_ppltn/1/5/${code}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
      const j = await r.json();
      const row = j?.["SeoulRtd.citydata_ppltn"]?.[0];
      if (row?.AREA_NM) return String(row.AREA_NM).trim();
      return null; // ERROR-500 = 없는 코드
    } catch (e) {
      if (attempt) console.warn(`${code}: ${scrub(e.message)}`);
    }
  }
  return null;
}

const codes = Array.from({ length: MAX }, (_, i) => `POI${String(i + 1).padStart(3, "0")}`);
const [off, names] = await Promise.all([
  official(),
  (async () => {
    const found = new Map();
    for (let i = 0; i < codes.length; i += CONCURRENCY) {
      const batch = codes.slice(i, i + CONCURRENCY);
      const res = await Promise.all(batch.map(probe));
      batch.forEach((c, k) => res[k] && found.set(c, res[k]));
    }
    return found;
  })(),
]);

const list = [...names].map(([code, name]) => {
  const o = off.get(code);
  const cat = o && CATS.includes(o.cat) ? o.cat : (o?.cat ?? "");
  return { code, name, cat, ...(o?.lat !== undefined ? { lat: o.lat, lon: o.lon } : {}) };
});
if (list.length < 50) throw new Error(`장소가 ${list.length}곳뿐 — API 오류로 보고 쓰지 않음`);

const missing = [...off.keys()].filter((c) => !names.has(c));
const renamed = list.filter((h) => off.get(h.code) && off.get(h.code).name !== h.name).map((h) => `${h.code} ${off.get(h.code).name}→${h.name}`);
fs.writeFileSync(path.join(root, "src/data/hotspots.json"), JSON.stringify(list, null, 0).replace(/\},\{/g, "},\n{") + "\n");
fs.writeFileSync(
  path.join(root, "server/hotspots.gen.ts"),
  `// 자동 생성 — node scripts/build-hotspots.mjs (src/data/hotspots.json과 같은 목록). 손으로 고치지 말 것.
/** 실시간 도시데이터 장소 코드 → 이름·분류 (/api/live 허용 목록) */
export const HOTSPOTS: Record<string, { name: string; cat: string }> = ${JSON.stringify(Object.fromEntries(list.map((h) => [h.code, { name: h.name, cat: h.cat }])))};
`,
);
const byCat = list.reduce((a, h) => ((a[h.cat || "(없음)"] = (a[h.cat || "(없음)"] ?? 0) + 1), a), {});
console.log(`hotspots.json: ${list.length}곳 (좌표 ${list.filter((h) => h.lat).length}곳)`, byCat);
if (missing.length) console.log(`공식 목록엔 있는데 API가 응답 안 함: ${missing.join(", ")}`);
if (renamed.length) console.log(`이름이 다름(API 이름 사용): ${renamed.join(", ")}`);
