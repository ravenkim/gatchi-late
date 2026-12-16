// 건물 윤곽 → src/data/buildings.json  (관제 3D 디오라마 /#/twin 이 압출해서 그린다)
//   실행:  VWORLD_KEY=… VWORLD_DOMAIN=… node scripts/build-buildings.mjs   (키는 저장소에 넣지 않는다 — 실행할 때만 환경변수로)
//
// 입력 1 (VWORLD_KEY가 있으면): 브이월드 데이터 API LT_C_BLDGINFO = 국토교통부 GIS건물통합정보 — 실제 윤곽·높이(m)·지상 층수·구조.
//   높이: height → 지상 층수 × 3.3 → 모름이면 6.4m(2층 추정). 구조 51(일반목구조)은 한옥으로 보고 벽 3m + 기와지붕(장면이 그림).
//   기관 키는 domain(등록한 서비스 주소)을 같이 보내야 한다.
// 출력 끝의 세 번째 값: 0 평지붕 · 1 한옥(목구조) · 2 높이를 몰라 추정
// 입력 2 (키가 없으면): OpenStreetMap Overpass API — 골목 범위(src/data/demo.json alley.bbox)를 사방 ~150m 넓혀 building=* 길·관계를 받는다.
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

async function fetchVworld() {
  const { VWORLD_KEY: key, VWORLD_DOMAIN: domain } = process.env;
  const pad = 40; // 받침대 여백보다 조금 넓게
  const box = `BOX(${(west - pad / M_PER_DEG_LON).toFixed(6)},${(south - pad / M_PER_DEG_LAT).toFixed(6)},${(east + pad / M_PER_DEG_LON).toFixed(6)},${(north + pad / M_PER_DEG_LAT).toFixed(6)})`;
  const all = [];
  for (let page = 1; ; page++) {
    const u = new URL("https://api.vworld.kr/req/data");
    const q = { service: "data", version: "2.0", request: "GetFeature", data: "LT_C_BLDGINFO", key, geomFilter: box, crs: "EPSG:4326", format: "json", size: "1000", page: String(page), geometry: "true", attribute: "true" };
    if (domain) q.domain = domain;
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const j = await (await fetch(u, { signal: AbortSignal.timeout(60_000) })).json();
    const R = j.response;
    if (R.status !== "OK") throw new Error(`브이월드 ${R.status} ${R.error?.text ?? ""}`);
    all.push(...R.result.featureCollection.features);
    if (page >= +R.page.total) break;
  }
  console.log(`브이월드 GIS건물통합정보: ${all.length}동`);
  const out = [];
  for (const f of all) {
    const pr = f.properties;
    const wood = pr.strct_cd === "51";
    const flr = num(pr.grnd_flr), hm = num(pr.height);
    let h, kind;
    if (wood) (h = flr > 1 ? flr * 3.0 : 3), (kind = 1);
    else if (hm > 0) (h = hm), (kind = 0);
    else if (flr > 0) (h = flr * 3.3), (kind = 0);
    else (h = 6.4), (kind = 2);
    h = Math.round(Math.min(60, Math.max(2.5, h)) * 10) / 10;
    for (const poly of f.geometry.coordinates) {
      const ring = clean(poly[0].map(([lon, lat]) => ({ lon, lat })));
      if (ring.length < 3 || area(ring) < MIN_AREA_M2) continue;
      out.push([h, ring, kind]);
    }
  }
  return out;
}

const out = [];
const fromVworld = !!process.env.VWORLD_KEY;
if (fromVworld) out.push(...(await fetchVworld()));
const elements = fromVworld ? [] : await fetchOverpass();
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

const json = JSON.stringify({ attribution: fromVworld ? "국토교통부 GIS건물통합정보(브이월드)" : "© OpenStreetMap contributors (ODbL)", bbox, b: out });
fs.writeFileSync(OUT, json + "\n");
const hs = out.map((x) => x[0]);
console.log(`건물 ${out.length}동 (높이 ${Math.min(...hs)}~${Math.max(...hs)}m, 한옥 ${out.filter((x) => x[2] === 1).length}동, 높이 추정 ${out.filter((x) => x[2] === 2 || (!fromVworld && x[0] === DEFAULT_H)).length}동) → ${path.relative(process.cwd(), OUT)} ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`);
