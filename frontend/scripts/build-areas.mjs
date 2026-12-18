// 핫플 지역 3D 데이터 → src/data/areas/<key>.json + src/data/areas/index.json  (일반 사용자 '오늘 밤' 3단계 지도)
//   실행:  npm run areas                       — 건물 OSM
//          VWORLD_KEY=… VWORLD_DOMAIN=… npm run areas   — 건물 국토교통부 GIS건물통합정보(브이월드). 키는 저장소에 넣지 않는다
//   한 지역만:  npm run areas -- gangnam
//
// 지역마다 핫플 중심에서 BOX_M × BOX_M 상자 (900m — 삼청동 골목 상자 약 410×900m보다 조금 넓게, 핵심 상권이 들어오게)
//  - 건물: 브이월드 LT_C_BLDGINFO(키가 있으면) 또는 OpenStreetMap building=* — 높이는 height → 층수 × 3.2 → 모르면 바닥 면적으로 층수 추정(kind 2)
//  - 도로: OpenStreetMap highway=* (계단 제외) — 굵은 길은 primary~living_street
//  - 지형: AWS Open Data Terrain Tiles(terrarium z15, 키 없음) — 10m 격자
//  - 랜드마크: OpenStreetMap 이름 있는 관광지·박물관·공원·대학·백화점·유적 — 서로 120m 넘게 떨어진 것 6곳까지
// 출력 꼴은 삼청동(buildings.json · terrain.json · demo.alley.streets · landmarks.json)과 같다 → src/twin/scene.ts가 그대로 그린다.
// 저작권: © OpenStreetMap contributors (ODbL 1.0) · AWS Terrain Tiles — 3D 화면 크레딧과 docs/data-sources.md에 적는다.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, "../src/data/areas");
const HOT = JSON.parse(fs.readFileSync(path.resolve(HERE, "../src/data/hotspots.json"), "utf8"));

// key → 핫플 코드 (서울 실시간 도시데이터 121장소)
const AREAS = [
  ["hongdae", "POI007"],
  ["yeonnam", "POI073"],
  ["seongsu", "POI068"],
  ["itaewon", "POI004"],
  ["ikseon", "POI116"],
  ["seochon", "POI067"],
  ["gangnam", "POI014"],
  ["kondae", "POI015"],
];
const BOX_M = 900;
const BLD_PAD_M = 40;
const Z = 15, STEP_M = 10, TERRAIN_PAD_M = 60;
const MIN_AREA_M2 = 20;
const MAJOR = new Set(["primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "trunk"]);
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const only = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r6 = (v) => +v.toFixed(6);

async function overpass(q) {
  for (let round = 0; round < 2; round++)
    for (const url of MIRRORS) {
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "gatchi-late-build/1.0" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(150_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        if (!Array.isArray(j.elements)) throw new Error("형식");
        return j.elements;
      } catch (e) {
        console.warn(`  Overpass 실패: ${url} (${e.message})`);
        await sleep(4000);
      }
    }
  throw new Error("모든 Overpass 미러 실패");
}

const num = (v) => {
  const m = /-?\d+(\.\d+)?/.exec(String(v ?? ""));
  return m ? parseFloat(m[0]) : NaN;
};

function build(key, code) {
  const h = HOT.find((x) => x.code === code);
  if (!h) throw new Error(`핫플 ${code} 없음`);
  const M_LAT = 111_320, M_LON = 111_320 * Math.cos((h.lat * Math.PI) / 180);
  const half = BOX_M / 2;
  const bbox = { west: r6(h.lon - half / M_LON), east: r6(h.lon + half / M_LON), south: r6(h.lat - half / M_LAT), north: r6(h.lat + half / M_LAT) };
  const pad = (b, m) => ({ west: b.west - m / M_LON, east: b.east + m / M_LON, south: b.south - m / M_LAT, north: b.north + m / M_LAT });
  const ringArea = (ring) => {
    let s = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
      s += x1 * M_LON * (y2 * M_LAT) - x2 * M_LON * (y1 * M_LAT);
    }
    return Math.abs(s) / 2;
  };
  return { h, bbox, pad, ringArea, M_LAT, M_LON };
}

function clean(geom) {
  const r = [];
  for (const p of geom) {
    const pt = [r6(p.lon), r6(p.lat)];
    const last = r[r.length - 1];
    if (!last || last[0] !== pt[0] || last[1] !== pt[1]) r.push(pt);
  }
  if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
  return r;
}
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

async function vworld(b, A) {
  const { VWORLD_KEY: key, VWORLD_DOMAIN: domain } = process.env;
  const box = `BOX(${b.west.toFixed(6)},${b.south.toFixed(6)},${b.east.toFixed(6)},${b.north.toFixed(6)})`;
  const all = [];
  for (let page = 1; ; page++) {
    const u = new URL("https://api.vworld.kr/req/data");
    const q = { service: "data", version: "2.0", request: "GetFeature", data: "LT_C_BLDGINFO", key, geomFilter: box, crs: "EPSG:4326", format: "json", size: "1000", page: String(page), geometry: "true", attribute: "true" };
    if (domain) q.domain = domain;
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const j = await (await fetch(u, { signal: AbortSignal.timeout(60_000) })).json();
    const R = j.response;
    if (R.status !== "OK") throw new Error(`브이월드 ${R.status}`); // 응답 본문은 출력하지 않는다
    all.push(...R.result.featureCollection.features);
    if (page >= +R.page.total) break;
  }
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
    h = Math.round(Math.min(120, Math.max(2.5, h)) * 10) / 10;
    for (const poly of f.geometry.coordinates) {
      const ring = clean(poly[0].map(([lon, lat]) => ({ lon, lat })));
      if (ring.length < 3 || A.ringArea(ring) < MIN_AREA_M2) continue;
      out.push([h, ring, kind]);
    }
  }
  return out;
}

// ── 지형 (build-terrain.mjs와 같은 방식) ─────────────────────────────────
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
async function terrain(A) {
  const { west, east, south, north } = A.pad(A.bbox, TERRAIN_PAD_M);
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
  const px = (gx, gy) => {
    const X = Math.floor(gx / 256), Y = Math.floor(gy / 256), t = tiles.get(`${X}/${Y}`);
    const i = ((gy - Y * 256) * 256 + (gx - X * 256)) * t.bpp;
    return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768;
  };
  const sample = (lon, lat) => {
    const gx = tx(lon) * 256 - 0.5, gy = ty(lat) * 256 - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    return (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy;
  };
  const nx = Math.round(((east - west) * A.M_LON) / STEP_M) + 1, ny = Math.round(((north - south) * A.M_LAT) / STEP_M) + 1;
  const h = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) h.push(Math.round(sample(west + ((east - west) * i) / (nx - 1), north - ((north - south) * j) / (ny - 1)) * 10) / 10);
  return { attribution: "AWS Terrain Tiles(SRTM 등)", west: r6(west), south: r6(south), east: r6(east), north: r6(north), nx, ny, h };
}

// ── 랜드마크 분류 ────────────────────────────────────────────────────
const KINDS = [
  ["tourism", /^(museum|gallery|attraction|viewpoint)$/, "볼거리"],
  ["historic", /./, "유적"],
  ["leisure", /^park$/, "공원"],
  ["amenity", /^(university|college|marketplace|arts_centre|townhall)$/, "시설"],
  ["shop", /^(mall|department_store)$/, "쇼핑"],
];
const RANK = { 쇼핑: 0, 볼거리: 1, 시설: 2, 공원: 3, 유적: 4 };

const index = fs.existsSync(path.join(OUT, "index.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "index.json"), "utf8")) : [];
fs.mkdirSync(OUT, { recursive: true });
const fromVworld = !!process.env.VWORLD_KEY;
for (const [key, code] of AREAS) {
  if (only && only !== key) continue;
  const A = build(key, code);
  const bb = A.pad(A.bbox, BLD_PAD_M);
  const s = `${bb.south.toFixed(6)},${bb.west.toFixed(6)},${bb.north.toFixed(6)},${bb.east.toFixed(6)}`;
  console.log(`${key} ${A.h.name} (${code})`);
  const q = `[out:json][timeout:120];
(${fromVworld ? "" : `way["building"](${s});relation["building"]["type"="multipolygon"](${s});`}way["highway"](${s});)->.g; .g out geom tags;
(nwr["name"]["tourism"~"^(museum|gallery|attraction|viewpoint)$"](${s});nwr["name"]["historic"](${s});nwr["name"]["leisure"="park"](${s});nwr["name"]["amenity"~"^(university|college|marketplace|arts_centre|townhall)$"](${s});nwr["name"]["shop"~"^(mall|department_store)$"](${s}););
out center tags;`;
  const els = await overpass(q);
  const blds = fromVworld ? await vworld(bb, A) : [];
  const streets = [];
  const cands = [];
  for (const el of els) {
    const t = el.tags ?? {};
    if (el.center || el.type === "node") {
      const kind = KINDS.find(([k, re]) => t[k] && re.test(t[k]))?.[2];
      const name = (t["name:ko"] || t.name || "").trim();
      const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
      if (kind && /[가-힣]/.test(name) && !/학원$/.test(name) && typeof lat === "number") cands.push({ name, kind, lat: r6(lat), lon: r6(lon) });
      continue;
    }
    if (t.highway) {
      if (t.highway === "steps" || !el.geometry) continue;
      streets.push({ name: t.name || "", major: MAJOR.has(t.highway), pts: el.geometry.map((g) => [r6(g.lon), r6(g.lat)]) });
      continue;
    }
    if (!t.building) continue;
    const rings = el.type === "way" ? (el.geometry ? [el.geometry] : []) : joinOuter(el.members ?? []);
    const known = num(t.height) > 0 ? num(t.height) : num(t["building:levels"]) > 0 ? num(t["building:levels"]) * 3.2 : NaN;
    for (const g of rings) {
      const ring = clean(g);
      const ar = ring.length >= 3 ? A.ringArea(ring) : 0;
      if (ar < MIN_AREA_M2) continue;
      // 높이를 모르면 바닥 면적으로 층수를 어림한다(추정 — kind 2): 상권 골목의 작은 건물은 2~4층, 큰 건물은 더 높게
      const floors = ar < 80 ? 2 : ar < 200 ? 3 : ar < 450 ? 4 : ar < 1000 ? 6 : ar < 2500 ? 9 : 14;
      const jitter = ((ring[0][0] * 1e6 + ring[0][1] * 1e6) % 7) / 7; // 같은 크기끼리도 조금 다르게(결과는 매번 같음)
      const hh = known > 0 ? known : (floors + Math.round(jitter * 2 - 0.5)) * 3.3;
      blds.push([Math.round(Math.min(120, Math.max(3, hh)) * 10) / 10, ring, known > 0 ? 0 : 2]);
    }
  }
  blds.sort((a, b) => a[1][0][1] - b[1][0][1] || a[1][0][0] - b[1][0][0]);
  // 랜드마크: 종류 순 → 이름 짧은 순, 120m 안에 이미 있으면 뺀다
  cands.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.name.length - b.name.length);
  const items = [];
  for (const c of cands) {
    if (items.length >= 6) break;
    if (c.lat < A.bbox.south || c.lat > A.bbox.north || c.lon < A.bbox.west || c.lon > A.bbox.east) continue;
    if (items.some((x) => x.name === c.name || Math.hypot((x.lon - c.lon) * A.M_LON, (x.lat - c.lat) * A.M_LAT) < 120)) continue;
    items.push(c);
  }
  const ter = await terrain(A);
  const attribution = fromVworld ? "국토교통부 GIS건물통합정보(브이월드)" : "© OpenStreetMap contributors (ODbL)";
  const data = {
    key, code, name: A.h.name, center: { lat: A.h.lat, lon: A.h.lon }, bbox: A.bbox, fetched: new Date().toISOString().slice(0, 10),
    buildings: { attribution, b: blds },
    terrain: ter,
    streets,
    landmarks: { attribution: "© OpenStreetMap contributors (ODbL)", items },
  };
  const json = JSON.stringify(data);
  fs.writeFileSync(path.join(OUT, `${key}.json`), json + "\n");
  const est = blds.filter((b) => b[2] === 2).length;
  console.log(`  건물 ${blds.length}동(높이 추정 ${est}) · 도로 ${streets.length} · 랜드마크 ${items.map((x) => x.name).join(", ")} · 지형 ${Math.min(...ter.h)}~${Math.max(...ter.h)}m · ${(json.length / 1024).toFixed(0)}KB`);
  const row = { key, code, name: A.h.name, bbox: A.bbox, buildings: attribution };
  const i = index.findIndex((x) => x.key === key);
  if (i >= 0) index[i] = row;
  else index.push(row);
  // 지역마다 바로 쓴다 — 중간에 Overpass가 끊겨도 받은 지역의 상자와 목록이 어긋나지 않게
  index.sort((a, b) => AREAS.findIndex(([k]) => k === a.key) - AREAS.findIndex(([k]) => k === b.key));
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1) + "\n");
  await sleep(3000);
}
console.log(`→ ${path.relative(process.cwd(), OUT)}/ (${index.length}곳)`);
