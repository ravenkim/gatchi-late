// 건물 윤곽 → src/data/buildings.json  (관제 3D 디지털 트윈 /#/twin 이 압출해서 그린다)
//   실행:  node scripts/build-buildings.mjs
//
// 입력: OpenStreetMap Overpass API — 골목 범위(src/data/demo.json alley.bbox)를 사방 ~150m 넓혀 building=* 길·관계를 받는다.
//       overpass-api.de 가 안 되면 다른 공개 미러를 차례로 시도한다.
// 출력: { attribution, bbox, b: [[높이m, [[lon,lat], ...]], ...] }  — 바깥 고리만, 좌표 소수 6자리, 닫는 점 생략
//   높이: height 태그 → building:levels × 3.2 → 기본 7m(한옥 규모), 3~60m로 자름. 바닥 20m² 미만은 버린다.
// 저작권: © OpenStreetMap contributors (ODbL 1.0) — 화면 크레딧에도 표시한다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, "../src/data/demo.json");
const OUT = path.resolve(HERE, "../src/data/buildings.json");

const PAD_M = 150;
const DEFAULT_H = 7;
const MIN_AREA_M2 = 20;
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const { west, east, south, north } = JSON.parse(fs.readFileSync(DEMO, "utf8")).alley.bbox;
const midLat = (south + north) / 2;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LON = 111_320 * Math.cos((midLat * Math.PI) / 180);
const bbox = {
  west: +(west - PAD_M / M_PER_DEG_LON).toFixed(6),
  east: +(east + PAD_M / M_PER_DEG_LON).toFixed(6),
  south: +(south - PAD_M / M_PER_DEG_LAT).toFixed(6),
  north: +(north + PAD_M / M_PER_DEG_LAT).toFixed(6),
};

const q = `[out:json][timeout:60];
(way["building"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
 relation["building"]["type"="multipolygon"](${bbox.south},${bbox.west},${bbox.north},${bbox.east}););
out geom tags;`;

async function fetchOverpass() {
  for (const url of MIRRORS) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "gatchi-late-build/1.0" },
        body: "data=" + encodeURIComponent(q),
        signal: AbortSignal.timeout(90_000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (!Array.isArray(j.elements)) throw new Error("형식");
      console.log(`Overpass: ${url} → ${j.elements.length}개`);
      return j.elements;
    } catch (e) {
      console.warn(`Overpass 실패: ${url} (${e.message})`);
    }
  }
  throw new Error("모든 Overpass 미러 실패");
}

const num = (v) => {
  const m = /-?\d+(\.\d+)?/.exec(String(v ?? ""));
  return m ? parseFloat(m[0]) : NaN;
};
function heightOf(tags = {}) {
  let h = num(tags.height);
  if (!(h > 0)) {
    const lv = num(tags["building:levels"]);
    h = lv > 0 ? lv * 3.2 : DEFAULT_H;
  }
  return Math.round(Math.min(60, Math.max(3, h)) * 10) / 10;
}
/** 평면 근사 면적 m² (신발끈 공식) */
function area(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    s += x1 * M_PER_DEG_LON * (y2 * M_PER_DEG_LAT) - x2 * M_PER_DEG_LON * (y1 * M_PER_DEG_LAT);
  }
  return Math.abs(s) / 2;
}
function clean(geom) {
  const r = [];
  for (const p of geom) {
    const pt = [+p.lon.toFixed(6), +p.lat.toFixed(6)];
    const last = r[r.length - 1];
    if (!last || last[0] !== pt[0] || last[1] !== pt[1]) r.push(pt);
  }
  if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop(); // 닫는 점 생략
  return r;
}
/** 관계의 outer 조각들을 이어 닫힌 고리로 */
function joinOuter(members) {
  const parts = members.filter((m) => m.type === "way" && m.role === "outer" && m.geometry?.length > 1).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  const rings = [];
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (parts.length) {
    let ring = parts.shift();
    for (let grew = true; grew && !eq(ring[0], ring.at(-1)); ) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (eq(ring.at(-1), p[0])) ring = ring.concat(p.slice(1));
        else if (eq(ring.at(-1), p.at(-1))) ring = ring.concat([...p].reverse().slice(1));
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (eq(ring[0], ring.at(-1))) rings.push(ring.map(([lon, lat]) => ({ lon, lat })));
  }
  return rings;
}

const elements = await fetchOverpass();
const out = [];
for (const el of elements) {
  const rings = el.type === "way" ? (el.geometry ? [el.geometry] : []) : el.type === "relation" ? joinOuter(el.members ?? []) : [];
  const h = heightOf(el.tags);
  for (const g of rings) {
    const ring = clean(g);
    if (ring.length < 3 || area(ring) < MIN_AREA_M2) continue;
    out.push([h, ring]);
  }
}
out.sort((a, b) => a[1][0][1] - b[1][0][1] || a[1][0][0] - b[1][0][0]); // 결과가 매번 같도록

const json = JSON.stringify({ attribution: "© OpenStreetMap contributors (ODbL)", bbox, b: out });
fs.writeFileSync(OUT, json + "\n");
const hs = out.map((x) => x[0]);
console.log(`건물 ${out.length}동 (높이 ${Math.min(...hs)}~${Math.max(...hs)}m, 기본값 ${hs.filter((h) => h === DEFAULT_H).length}동) → ${path.relative(process.cwd(), OUT)} ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`);
