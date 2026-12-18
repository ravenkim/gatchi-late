// 관제 '지역 추가' — 고른 곳의 3D 데이터를 브라우저에서 바로 만든다. scripts/build-areas.mjs(미리 만든 핫플 8곳)와 같은 방식·같은 꼴.
//  - 건물·도로·랜드마크: OpenStreetMap Overpass API (키 없음, CORS 허용) — 높이 모르면 바닥 면적으로 층수 추정(kind 2)
//  - 지형: AWS Open Data Terrain Tiles(terrarium z15, 키 없음) — 못 받으면 평지
// 받는 데 수십 초 걸릴 수 있다. 결과는 customAreas.ts가 이 기기(IndexedDB)에만 저장한다. 서버로 보내지 않는다.
import type { AreaData } from "./scene";
import type { LatLon } from "../lib/nearby";

export type BBox = { west: number; east: number; south: number; north: number };
type Grid = AreaData["terrain"];
type Landmark = { name: string; kind: string; lat: number; lon: number };
type OsmPt = { lat: number; lon: number };
export type OsmEl = {
  type: "node" | "way" | "relation";
  lat?: number;
  lon?: number;
  center?: OsmPt;
  tags?: Record<string, string>;
  geometry?: OsmPt[];
  members?: { type: string; role: string; geometry?: OsmPt[] }[];
};

/** 상자 한 변(m) — 미리 만든 핫플 지역과 같다 */
export const BOX_M = 900;
const BLD_PAD_M = 40;
const Z = 15, STEP_M = 10, TERRAIN_PAD_M = 60;
const MIN_AREA_M2 = 20;
const MAJOR = new Set(["primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "trunk"]);
/** 공개 Overpass 서버 — 본 서버가 가장 큰 대신 자주 붐빈다(502 "at capacity"). 미러는 DB가 비어 HTML 오류를 줄 때가 있어 형식까지 본다 */
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
/** 서버를 한 바퀴 다 돌아도 안 되면 쉬었다 다시 — 최대 이만큼 바퀴 */
const ROUNDS = 4;
export const OSM_ATTR = "© OpenStreetMap contributors (ODbL)";
const r6 = (v: number) => +v.toFixed(6);
const num = (v: unknown) => {
  const m = /-?\d+(\.\d+)?/.exec(String(v ?? ""));
  return m ? parseFloat(m[0]) : NaN;
};

/** 가운데에서 한 변 BOX_M 상자 */
export function boxAround(c: LatLon, side = BOX_M): BBox {
  const mLon = 111_320 * Math.cos((c.lat * Math.PI) / 180), half = side / 2;
  return { west: r6(c.lon - half / mLon), east: r6(c.lon + half / mLon), south: r6(c.lat - half / 111_320), north: r6(c.lat + half / 111_320) };
}
const metersOf = (b: BBox) => ({ M_LAT: 111_320, M_LON: 111_320 * Math.cos((((b.south + b.north) / 2) * Math.PI) / 180) });
function pad(b: BBox, m: number): BBox {
  const { M_LAT, M_LON } = metersOf(b);
  return { west: b.west - m / M_LON, east: b.east + m / M_LON, south: b.south - m / M_LAT, north: b.north + m / M_LAT };
}

function clean(geom: OsmPt[]) {
  const r: number[][] = [];
  for (const p of geom) {
    const pt = [r6(p.lon), r6(p.lat)];
    const last = r[r.length - 1];
    if (!last || last[0] !== pt[0] || last[1] !== pt[1]) r.push(pt);
  }
  if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
  return r;
}
function joinOuter(members: NonNullable<OsmEl["members"]>): OsmPt[][] {
  const parts = members.filter((m) => m.type === "way" && m.role === "outer" && (m.geometry?.length ?? 0) > 1).map((m) => m.geometry!.map((p) => [p.lon, p.lat]));
  const rings: OsmPt[][] = [];
  const eq = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
  while (parts.length) {
    let ring = parts.shift()!;
    for (let grew = true; grew && !eq(ring[0], ring[ring.length - 1]); ) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (eq(ring[ring.length - 1], p[0])) ring = ring.concat(p.slice(1));
        else if (eq(ring[ring.length - 1], p[p.length - 1])) ring = ring.concat([...p].reverse().slice(1));
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (eq(ring[0], ring[ring.length - 1])) rings.push(ring.map(([lon, lat]) => ({ lon, lat })));
  }
  return rings;
}

const KINDS: [string, RegExp, string][] = [
  ["tourism", /^(museum|gallery|attraction|viewpoint)$/, "볼거리"],
  ["historic", /./, "유적"],
  ["leisure", /^park$/, "공원"],
  ["amenity", /^(university|college|marketplace|arts_centre|townhall)$/, "시설"],
  ["shop", /^(mall|department_store)$/, "쇼핑"],
];
const RANK: Record<string, number> = { 쇼핑: 0, 볼거리: 1, 시설: 2, 공원: 3, 유적: 4 };

/** Overpass 질의 — 건물·도로(geom) + 이름 있는 랜드마크(center) */
export function overpassQuery(bbox: BBox) {
  const bb = pad(bbox, BLD_PAD_M);
  const s = `${bb.south.toFixed(6)},${bb.west.toFixed(6)},${bb.north.toFixed(6)},${bb.east.toFixed(6)}`;
  return `[out:json][timeout:90];
(way["building"](${s});relation["building"]["type"="multipolygon"](${s});way["highway"](${s});)->.g; .g out geom tags;
(nwr["name"]["tourism"~"^(museum|gallery|attraction|viewpoint)$"](${s});nwr["name"]["historic"](${s});nwr["name"]["leisure"="park"](${s});nwr["name"]["amenity"~"^(university|college|marketplace|arts_centre|townhall)$"](${s});nwr["name"]["shop"~"^(mall|department_store)$"](${s}););
out center tags;`;
}

/** Overpass 응답 → 건물·도로·랜드마크 (build-areas.mjs와 같은 규칙) */
export function fromOsm(els: OsmEl[], bbox: BBox) {
  const { M_LAT, M_LON } = metersOf(bbox);
  const ringArea = (ring: number[][]) => {
    let s = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
      s += x1 * M_LON * (y2 * M_LAT) - x2 * M_LON * (y1 * M_LAT);
    }
    return Math.abs(s) / 2;
  };
  const blds: [number, number[][], number][] = [];
  const streets: AreaData["streets"] = [];
  const cands: Landmark[] = [];
  for (const el of els) {
    const t = el.tags ?? {};
    if (el.center || el.type === "node") {
      const kind = KINDS.find(([k, re]) => t[k] && re.test(t[k]))?.[2];
      const name = (t["name:ko"] || t.name || "").trim();
      const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
      if (kind && /[가-힣]/.test(name) && !/학원$/.test(name) && typeof lat === "number" && typeof lon === "number") cands.push({ name, kind, lat: r6(lat), lon: r6(lon) });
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
      const ar = ring.length >= 3 ? ringArea(ring) : 0;
      if (ar < MIN_AREA_M2) continue;
      const floors = ar < 80 ? 2 : ar < 200 ? 3 : ar < 450 ? 4 : ar < 1000 ? 6 : ar < 2500 ? 9 : 14;
      const jitter = ((ring[0][0] * 1e6 + ring[0][1] * 1e6) % 7) / 7;
      const hh = known > 0 ? known : (floors + Math.round(jitter * 2 - 0.5)) * 3.3;
      blds.push([Math.round(Math.min(120, Math.max(3, hh)) * 10) / 10, ring, known > 0 ? 0 : 2]);
    }
  }
  blds.sort((a, b) => a[1][0][1] - b[1][0][1] || a[1][0][0] - b[1][0][0]);
  cands.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.name.length - b.name.length);
  const items: Landmark[] = [];
  for (const c of cands) {
    if (items.length >= 6) break;
    if (c.lat < bbox.south || c.lat > bbox.north || c.lon < bbox.west || c.lon > bbox.east) continue;
    if (items.some((x) => x.name === c.name || Math.hypot((x.lon - c.lon) * M_LON, (x.lat - c.lat) * M_LAT) < 120)) continue;
    items.push(c);
  }
  return { buildings: blds, streets, landmarks: items };
}

/** 지형을 못 받았을 때 — 평지 */
export function flatTerrain(bbox: BBox): Grid {
  const b = pad(bbox, TERRAIN_PAD_M);
  return { attribution: "평지(지형 못 받음)", west: r6(b.west), south: r6(b.south), east: r6(b.east), north: r6(b.north), nx: 2, ny: 2, h: [0, 0, 0, 0] };
}

async function overpass(q: string, signal?: AbortSignal, onRetry?: (round: number, of: number) => void): Promise<OsmEl[]> {
  let last = "";
  for (let round = 0; round < ROUNDS; round++) {
    if (round) {
      onRetry?.(round + 1, ROUNDS);
      await wait(4000 * round, signal);
    }
    for (const url of MIRRORS) {
      if (signal?.aborted) throw new DOMException("취소", "AbortError");
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: any(signal, 90_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        if (!Array.isArray(j.elements)) throw new Error("형식");
        return j.elements;
      } catch (e) {
        if (signal?.aborted) throw e;
        last = (e as Error).message;
      }
    }
  }
  throw new Error(`OpenStreetMap 서버가 모두 붐비거나 응답하지 않아요 (${last})`);
}
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok, no) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), no(new DOMException("취소", "AbortError"))), { once: true });
  });
const any = (signal: AbortSignal | undefined, ms: number) => (signal && "any" in AbortSignal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : (signal ?? AbortSignal.timeout(ms)));

/** 지형 10m 격자 — AWS Terrain Tiles를 받아 캔버스로 읽는다 */
export async function terrain(bbox: BBox, signal?: AbortSignal): Promise<Grid> {
  const { west, east, south, north } = pad(bbox, TERRAIN_PAD_M);
  const { M_LAT, M_LON } = metersOf(bbox);
  const n = 2 ** Z;
  const tx = (lon: number) => ((lon + 180) / 360) * n;
  const ty = (lat: number) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tiles = new Map<string, Uint8ClampedArray>();
  const jobs: Promise<void>[] = [];
  for (let x = Math.floor(tx(west)); x <= Math.floor(tx(east)); x++)
    for (let y = Math.floor(ty(north)); y <= Math.floor(ty(south)); y++)
      jobs.push(
        (async () => {
          // S3가 가끔 바로 끊는다("Failed to fetch") — 타일마다 3번까지
          let r: Response | null = null;
          for (let k = 0; ; k++) {
            try {
              r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { signal: any(signal, 30_000) });
              if (!r.ok) throw new Error(`지형 ${r.status}`);
              break;
            } catch (e) {
              if (signal?.aborted || k >= 2) throw e;
              await wait(800 * (k + 1), signal);
            }
          }
          const bmp = await createImageBitmap(await r!.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
          const cv = document.createElement("canvas");
          cv.width = 256;
          cv.height = 256;
          const ctx = cv.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(bmp, 0, 0);
          tiles.set(`${x}/${y}`, ctx.getImageData(0, 0, 256, 256).data);
        })(),
      );
  await Promise.all(jobs);
  const px = (gx: number, gy: number) => {
    const X = Math.floor(gx / 256), Y = Math.floor(gy / 256), t = tiles.get(`${X}/${Y}`)!;
    const i = ((gy - Y * 256) * 256 + (gx - X * 256)) * 4;
    return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768;
  };
  const sample = (lon: number, lat: number) => {
    const gx = tx(lon) * 256 - 0.5, gy = ty(lat) * 256 - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    return (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy;
  };
  const nx = Math.round(((east - west) * M_LON) / STEP_M) + 1, ny = Math.round(((north - south) * M_LAT) / STEP_M) + 1;
  const h: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h.push(Math.round(sample(west + ((east - west) * i) / (nx - 1), north - ((north - south) * j) / (ny - 1)) * 10) / 10);
  if (h.some((v) => !Number.isFinite(v) || v < -100 || v > 2000)) throw new Error("지형 값이 이상해요");
  return { attribution: "AWS Terrain Tiles(SRTM 등)", west: r6(west), south: r6(south), east: r6(east), north: r6(north), nx, ny, h };
}

export type BuildStep = "osm" | "terrain" | "save";
export type BuiltArea = AreaData & { code: string; center: LatLon; fetched: string; flat: boolean };

/** 한 지역 3D 데이터 만들기 — 건물·도로(OSM) → 지형(AWS, 실패하면 평지).
 *  radius를 주면 둥근 받침대 — 가운데에서 반지름 radius m(상자는 한 변 2·radius), 원 밖은 장면이 버린다(scene.ts round). 없으면 한 변 BOX_M 네모 */
export async function buildArea(
  p: { key: string; code: string; name: string; center: LatLon; radius?: number },
  onStep?: (s: BuildStep) => void,
  signal?: AbortSignal,
  /** OSM 서버가 붐벼 다시 시도할 때 — 몇 번째 바퀴 / 최대 */
  onRetry?: (round: number, of: number) => void,
): Promise<BuiltArea> {
  const bbox = boxAround(p.center, p.radius ? p.radius * 2 : BOX_M);
  onStep?.("osm");
  const osm = fromOsm(await overpass(overpassQuery(bbox), signal, onRetry), bbox);
  if (!osm.buildings.length && !osm.streets.length) throw new Error("이 근처에서 건물·도로를 찾지 못했어요");
  onStep?.("terrain");
  let ter: Grid, flat = false;
  try {
    ter = await terrain(bbox, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    ter = flatTerrain(bbox);
    flat = true;
  }
  return {
    key: p.key,
    code: p.code,
    name: p.name,
    center: p.center,
    bbox,
    fetched: new Date().toISOString().slice(0, 10),
    flat,
    ...(p.radius ? { round: p.radius } : {}),
    buildings: { attribution: OSM_ATTR, b: osm.buildings },
    terrain: ter,
    streets: osm.streets,
    landmarks: { items: osm.landmarks },
  };
}
