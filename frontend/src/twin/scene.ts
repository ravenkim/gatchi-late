// 관제 3D — 삼청로 "밤 골목 디오라마" (three.js). Twin.tsx가 동적 import로만 불러서 다른 화면 번들에 three가 섞이지 않는다.
// 지도 타일·외부 요청 없이 OSM 건물 윤곽(src/data/buildings.json)과 도로(demo.alley.streets)만으로 그린다 → 오프라인 시연에서도 같은 화면.
// 좌표: 골목 중심이 원점, x = 동쪽(m), y = 위(m), z = 남쪽(m, 북쪽이 -z).
import {
  MOUSE,
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HalfFloatType,
  HemisphereLight,
  LineBasicMaterial,
  Line,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RingGeometry,
  Scene,
  Shape,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type IUniform,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import buildings from "../data/buildings.json";
import terrain from "../data/terrain.json";
import landmarks from "../data/landmarks.json";
import { demo } from "../store";

export type RGBA = [number, number, number, number];
export type Theme = { lit: RGBA; background: RGBA; foreground: RGBA; muted: RGBA; border: RGBA; dot: RGBA; street: RGBA; light: boolean };
/** 시각 h에서 한 가게의 상태: lit 열려 있음 · closed 성립했지만 h 전에 닫음 · waiting 약속했지만 조건 미충족 · none 약속 없음 */
export type Status = "lit" | "closed" | "waiting" | "none";
export type ShopView = { status: Status; until?: number };
export type Layers = { buildings: boolean; shops: boolean; pillars: boolean; streets: boolean; fireflies: boolean };
export type Preset = "alley" | "lit" | "top";

export type TwinScene = {
  setTheme(t: Theme): void;
  setShops(views: Map<string, ShopView>, hour: number): void;
  setLayers(l: Layers): void;
  setSelected(id: string | null): void;
  fly(target: Preset | { shop: string } | { lat: number; lon: number }, instant?: boolean): void;
  setOrbit(on: boolean): void;
  /** 오른쪽 패널이 가리는 폭(px) — 장면 중심을 그만큼 왼쪽으로 */
  setInset(px: number): void;
  /** 골목 밖 지하철역·행사·야경명소 — 받침대 안이면 제자리, 밖이면 그 방향 가장자리에 표지판으로 */
  setPOIs(pois: POI[]): void;
  /** 끄면 드래그·확대를 받지 않아 페이지 스크롤이 지나간다 (손님 화면 모바일) */
  setInteractive(on: boolean): void;
  destroy(): void;
};

export type POI = {
  id: string;
  /** shop·popup — 오늘 밤 여는 가게와 팝업 (지금은 성수역 근처 예시, lib/tonightDemo.ts) */
  kind: "subway" | "event" | "night" | "shop" | "popup";
  lat: number;
  lon: number;
  /** 굵은 첫 줄 — 예: "안국역" */
  title: string;
  /** 작은 줄들 — 예: ["막차 00:56 독립문행", "대화행 23:52 · 오금행 00:01"] */
  lines: string[];
  /** 앞에 붙는 작은 딱지 — 예: "3호선", "공연" */
  tag?: string;
  /** 딱지·기둥 색 (#rrggbb). 없으면 종류별 기본색 */
  color?: string;
  /** 골목 가운데에서 거리(m) — 표지판에 "남쪽 1.0km"로 */
  dist?: number;
  /** 크게 — 행사로 들어왔을 때 그 행사장 (글자·기둥 머리를 키운다) */
  big?: boolean;
};
const POI_COLOR: Record<POI["kind"], string> = { subway: "#3aa0ff", event: "#ff5fa2", night: "#8fd3ff", shop: "#b57a12", popup: "#8a63f0" };

type Opts = {
  credits: HTMLElement;
  mobile: boolean;
  reducedMotion: boolean;
  onPick(id: string | null): void;
  onOrbit(on: boolean): void;
  /** 그릴 지역 (없으면 삼청동 골목) */
  area?: AreaData;
};

type Street = { name?: string; major?: boolean; pts: number[][] };
type Grid = { west: number; south: number; east: number; north: number; nx: number; ny: number; h: number[]; attribution?: string };
type Landmark = { name: string; kind: string; lat: number; lon: number };
type Shop = (typeof demo.alley.shops)[number];
/** 3D로 그릴 지역 — 삼청동 골목(가게·빛기둥) 또는 핫플 지역(scripts/build-areas.mjs, 가게 없음) */
export type AreaData = {
  key: string;
  name: string;
  bbox: { west: number; east: number; south: number; north: number };
  buildings: { attribution: string; b: unknown[] };
  terrain: Grid;
  streets: Street[];
  landmarks: { items: Landmark[] };
  shops?: Shop[];
  /** 받침대 밖이어도 가장자리에 "○○ 쪽"을 세울 만큼 알려진 곳 */
  edgeOk?: string[];
};
export const SAMCHEONG_3D: AreaData = {
  key: "samcheong",
  name: "삼청로",
  bbox: demo.alley.bbox,
  buildings: buildings as AreaData["buildings"],
  terrain: terrain as Grid,
  streets: demo.alley.streets as Street[],
  landmarks,
  shops: demo.alley.shops,
  edgeOk: ["경복궁", "삼청공원", "감사원", "정독도서관"],
};
// 지금 그리는 지역 — createTwin이 loadArea로 바꾼다 (3D는 화면에 한 번에 하나)
let AREA: AreaData = SAMCHEONG_3D;
let SHOPS: Shop[] = [];
let BBOX = SAMCHEONG_3D.bbox;
/** 마감 시각 → 빛기둥 높이(m). 22시 42m … 새벽 2시 130m */
export const pillarHeight = (until: number) => 20 + (until - 21) * 22;
/** 디오라마라 건물 높이를 과장한다 */
const V = 2.0;

const rgb = (c: RGBA) => new Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, SRGBColorSpace);
const mix = (a: RGBA, b: RGBA, t: number): RGBA => [0, 1, 2, 3].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGBA;
const BLACK: RGBA = [0, 0, 0, 255];
const WHITE: RGBA = [255, 255, 255, 255];

// ── 좌표 ──────────────────────────────────────────────────────────────
let LON0 = 0, LAT0 = 0, M_LON = 1;
const M_LAT = 111_320;
const toX = (lon: number) => (lon - LON0) * M_LON;
const toN = (lat: number) => (lat - LAT0) * M_LAT; // 북쪽(m). 장면 z = -N
let HALF_W = 0, HALF_D = 0;
const PAD = 14;
const PLINTH_T = 30;

// ── 지형: 10m 격자(scripts/build-terrain.mjs) 이중선형 — 가장 낮은 곳이 y = 0 ──
let TG: Grid = SAMCHEONG_3D.terrain;
let H0 = 0;
/** 골목 좌표(동 x m, 북 n m) → 땅 높이(m) */
function ground(x: number, n: number) {
  const lon = LON0 + x / M_LON, lat = LAT0 + n / M_LAT;
  const fi = Math.min(TG.nx - 1.001, Math.max(0, ((lon - TG.west) / (TG.east - TG.west)) * (TG.nx - 1)));
  const fj = Math.min(TG.ny - 1.001, Math.max(0, ((TG.north - lat) / (TG.north - TG.south)) * (TG.ny - 1)));
  const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
  const at = (a: number, b: number) => TG.h[b * TG.nx + a];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v - H0;
}

function inside(x: number, y: number, ring: number[][]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ── 건물: 윤곽 → 모서리 둥근 돌출, 하나로 합친다 ─────────────────────────
/** kind 0 평지붕 · 1 한옥(목구조, 기와지붕) · 2 높이 추정. body = 벽 꼭짓점 수(그 뒤가 지붕) */
type Bld = { h: number; ring: number[][]; kind: number; cx: number; cy: number; start: number; count: number; body: number; top: number };
let BLDS: Bld[] = [];
/** 가게가 들어 있는 건물(없으면 15m 안 가장 가까운 건물) */
let shopBuilding = new Map<string, number>();
let STREETS: Street[] = [];

/** 지역을 바꾼다 — 좌표 원점·받침대 크기·지형·건물·도로·가게 */
function loadArea(a: AreaData) {
  AREA = a;
  SHOPS = a.shops ?? [];
  BBOX = a.bbox;
  LON0 = (BBOX.west + BBOX.east) / 2;
  LAT0 = (BBOX.south + BBOX.north) / 2;
  M_LON = 111_320 * Math.cos((LAT0 * Math.PI) / 180);
  HALF_W = ((BBOX.east - BBOX.west) / 2) * M_LON;
  HALF_D = ((BBOX.north - BBOX.south) / 2) * M_LAT;
  TG = a.terrain;
  H0 = TG.h.reduce((m, v) => Math.min(m, v), Infinity);
  STREETS = a.streets;
  BLDS = [];
  for (const [h, ring, kind = 0] of a.buildings.b as [number, number[][], number?][]) {
    let cx = 0, cy = 0;
    for (const [x, y] of ring) (cx += x), (cy += y);
    cx /= ring.length;
    cy /= ring.length;
    // 받침대 밖은 버린다
    if (Math.abs(toX(cx)) > HALF_W || Math.abs(toN(cy)) > HALF_D) continue;
    BLDS.push({ h, ring, kind, cx, cy, start: 0, count: 0, body: 0, top: 0 });
  }
  shopBuilding = new Map();
  for (const s of SHOPS) {
    let best = -1, bd = 15;
    for (let i = 0; i < BLDS.length; i++) {
      const b = BLDS[i];
      const d = Math.hypot((b.cx - s.lon) * M_LON, (b.cy - s.lat) * M_LAT);
      if (d > 80) continue;
      if (inside(s.lon, s.lat, b.ring)) {
        best = i;
        break;
      }
      if (d < bd) (bd = d), (best = i);
    }
    if (best >= 0) shopBuilding.set(s.id, best);
  }
}

/** 더글러스-포이커 단순화 (닫힌 고리) — 지붕 경사를 줄일 때 잔 꼭짓점이 가시처럼 튀지 않게 */
function simplify(pts: Vector2[], tol: number): Vector2[] {
  if (pts.length < 5) return pts;
  const dp = (a: number, b: number, out: number[]) => {
    let md = 0, mi = -1;
    const A = pts[a], B = pts[b], L = A.distanceTo(B) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((B.x - A.x) * (A.y - pts[i].y) - (A.x - pts[i].x) * (B.y - A.y)) / L;
      if (d > md) (md = d), (mi = i);
    }
    if (md > tol && mi > 0) (dp(a, mi, out), out.push(mi), dp(mi, b, out));
  };
  // 가장 먼 두 점으로 고리를 둘로 나눠 각각 단순화
  let far = 1, fd = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[0]) > fd) (fd = pts[i].distanceTo(pts[0])), (far = i);
  const keep = [0];
  dp(0, far, keep);
  keep.push(far);
  pts.push(pts[0]);
  dp(far, pts.length - 1, keep);
  pts.pop();
  const out = [...new Set(keep)].filter((i) => i < pts.length).sort((x, y) => x - y).map((i) => pts[i]);
  return out.length >= 3 ? out : pts;
}
function withAttrs(g: BufferGeometry, amb: number) {
  g.rotateX(-Math.PI / 2); // 모양의 y(북) → -z, 돌출 → +y
  g.deleteAttribute("uv");
  const n = g.getAttribute("position").count;
  g.setAttribute("color", new Float32BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
  // x: 불 켜진 가게 건물(0/1) · y: 평소 창문 불빛(건물마다 다르게)
  const glow = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) glow[k * 2 + 1] = amb;
  g.setAttribute("glow", new Float32BufferAttribute(glow, 2));
  return n;
}
function buildingGeometry() {
  const parts: BufferGeometry[] = [];
  let offset = 0;
  BLDS.forEach((b, i) => {
    const pts = b.ring.map(([x, y]) => new Vector2(toX(x), toN(y)));
    if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.01) pts.pop();
    if (pts.length < 3) return;
    const shape = new Shape(pts);
    const H = Math.max(2.5, b.h) * V;
    const amb = hash(i) > 0.62 ? 0.35 + hash(i + 7) * 0.65 : 0;
    b.start = offset;
    let base = Infinity;
    for (const p of pts) base = Math.min(base, ground(p.x, p.y));
    base -= 0.4; // 비탈에서 뜨지 않게 살짝 묻는다
    if (b.kind === 1) {
      // 한옥: 곧은 벽 + 처마가 나온 우진각 기와지붕(윤곽을 안쪽으로 줄이며 올린다)
      const body = new ExtrudeGeometry(shape, { depth: H, bevelEnabled: false, curveSegments: 1 });
      b.body = withAttrs(body, amb);
      let area = 0, per = 0;
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k], q = pts[(k + 1) % pts.length];
        area += p.x * q.y - q.x * p.y;
        per += p.distanceTo(q);
      }
      const half = Math.abs(area) / per; // 대략 좁은 쪽 폭의 절반
      const inset = Math.max(0.4, Math.min(half * 0.55, 2.4));
      const eave = 0.5;
      const rise = Math.min(2.6, Math.max(1.1, inset * 0.9)) * V;
      const roof = new ExtrudeGeometry(new Shape(simplify(pts.map((p) => p.clone()), 0.7)), { depth: 0.02, bevelEnabled: true, bevelThickness: rise, bevelSize: inset + eave, bevelOffset: -inset, bevelSegments: 1, curveSegments: 1 });
      const rn = withAttrs(roof, 0);
      roof.translate(0, H + base, 0);
      body.translate(0, base, 0);
      b.count = b.body + rn;
      b.top = base + H + rise;
      parts.push(body, roof);
    } else {
      const bevel = Math.min(0.9, H * 0.08);
      const g = new ExtrudeGeometry(shape, { depth: H - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelOffset: -bevel * 0.7, bevelSegments: 2, curveSegments: 1 });
      b.count = b.body = withAttrs(g, amb);
      b.top = base + H + bevel;
      g.translate(0, bevel + base, 0);
      parts.push(g);
    }
    offset += b.count;
  });
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

// ── 도로: 폴리라인 → 받침대 위 얇은 띠 (받침대 밖은 자른다) ──────────────
function clip(a: Vector2, b: Vector2): [Vector2, Vector2] | null {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  const P = [-dx, dx, -dy, dy], Q = [a.x + HALF_W, HALF_W - a.x, a.y + HALF_D, HALF_D - a.y];
  for (let i = 0; i < 4; i++) {
    if (P[i] === 0) {
      if (Q[i] < 0) return null;
      continue;
    }
    const r = Q[i] / P[i];
    if (P[i] < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [new Vector2(a.x + t0 * dx, a.y + t0 * dy), new Vector2(a.x + t1 * dx, a.y + t1 * dy)];
}
function ribbon(segs0: [Vector2, Vector2][], w: number, y: number) {
  const pos: number[] = [];
  // 비탈을 따라가게 6m 이하로 잘게 나눈다
  const segs: [Vector2, Vector2][] = [];
  for (const [a, b] of segs0) {
    const k = Math.max(1, Math.ceil(a.distanceTo(b) / 6));
    for (let i = 0; i < k; i++) segs.push([a.clone().lerp(b, i / k), a.clone().lerp(b, (i + 1) / k)]);
  }
  for (const [a, b] of segs) {
    const d = new Vector2().subVectors(b, a);
    const len = d.length();
    if (len < 0.01) continue;
    // 이음매가 비지 않게 양 끝을 반 폭만큼 늘린다
    d.multiplyScalar(1 / len);
    const nx = -d.y * (w / 2), ny = d.x * (w / 2);
    const ax = a.x - d.x * (w / 2), ay = a.y - d.y * (w / 2), bx = b.x + d.x * (w / 2), by = b.y + d.y * (w / 2);
    const q = [ax + nx, ay + ny, ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny];
    for (const k of [0, 1, 2, 0, 2, 3]) pos.push(q[k * 2], ground(q[k * 2], q[k * 2 + 1]) + y, -q[k * 2 + 1]);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function streetSegments(major: boolean) {
  const out: [Vector2, Vector2][] = [];
  for (const st of STREETS) {
    if (!!st.major !== major) continue;
    for (let i = 1; i < st.pts.length; i++) {
      const c = clip(new Vector2(toX(st.pts[i - 1][0]), toN(st.pts[i - 1][1])), new Vector2(toX(st.pts[i][0]), toN(st.pts[i][1])));
      if (c) out.push(c);
    }
  }
  return out;
}

// ── 둥근 빛 점 텍스처 (반딧불·바닥 그림자) ─────────────────────────────
function radial(stops: [number, string][], size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// 틸트시프트: 화면 위아래로 갈수록 흐리게 (가운데 띠만 또렷) — 미니어처 느낌
const TiltShift = (dir: [number, number]) => ({
  uniforms: { tDiffuse: { value: null }, uDir: { value: new Vector2(...dir) }, uRes: { value: new Vector2(1, 1) }, uAmount: { value: 1 } } as Record<string, IUniform>,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uRes; uniform float uAmount; varying vec2 vUv;
    void main(){
      float d = smoothstep(0.16, 0.5, abs(vUv.y - 0.52)) * uAmount;
      vec2 st = uDir / uRes * d * 3.2;
      vec4 c = texture2D(tDiffuse, vUv) * 0.2270270270;
      c += (texture2D(tDiffuse, vUv + st * 1.3846153846) + texture2D(tDiffuse, vUv - st * 1.3846153846)) * 0.3162162162;
      c += (texture2D(tDiffuse, vUv + st * 3.2307692308) + texture2D(tDiffuse, vUv - st * 3.2307692308)) * 0.0702702703;
      gl_FragColor = c;
    }`,
});

/** 장면 색에서 NaN·무한대를 걷어 낸다 — 반정밀도(HalfFloat) 버퍼에서 가산 혼합 빛기둥이 넘치면
 *  일부 GPU(Intel + D3D11 등)에서 블룸 흐림이 화면 전체로 NaN을 퍼뜨려 아무것도 안 보인다. */
const Sanitize = {
  uniforms: { tDiffuse: { value: null } } as Record<string, IUniform>,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      // NaN은 비교가 늘 거짓 → 0으로. 너무 밝은 값은 잘라 블룸이 넘치지 않게
      c = vec4(c.r == c.r ? c.r : 0.0, c.g == c.g ? c.g : 0.0, c.b == c.b ? c.b : 0.0, 1.0);
      gl_FragColor = clamp(c, 0.0, 64.0);
    }`,
};

export function createTwin(el: HTMLElement, opts: Opts): TwinScene {
  loadArea(opts.area ?? SAMCHEONG_3D);
  const mobile = opts.mobile;
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.touchAction = "none";
  el.appendChild(renderer.domElement);

  const labelsR = new CSS2DRenderer();
  Object.assign(labelsR.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none" });
  el.appendChild(labelsR.domElement);
  // 나침반 — 카메라 방향을 따라 돌고, 누르면 북쪽이 위로
  const compassBtn = document.createElement("button");
  compassBtn.type = "button";
  compassBtn.setAttribute("aria-label", "북쪽을 위로");
  compassBtn.title = "북쪽을 위로";
  Object.assign(compassBtn.style, {
    position: "absolute", top: "10px", right: "10px", width: "40px", height: "40px", borderRadius: "999px",
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: "0",
    backdropFilter: "blur(6px)", zIndex: "2",
  });
  compassBtn.innerHTML = `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
    <text x="15" y="8" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" fill="currentColor">N</text>
    <path d="M15 9.5 L18.5 18 L15 16.6 L11.5 18 Z" fill="#ef4444"/>
    <path d="M15 26 L11.5 18 L15 19.4 L18.5 18 Z" fill="currentColor" opacity=".4"/></svg>`;
  el.appendChild(compassBtn);
  const compassSvg = compassBtn.querySelector("svg") as SVGElement;
  opts.credits.textContent =
    AREA.key === "samcheong"
      ? `건물 ${AREA.buildings.attribution} · 지형 ${TG.attribution ?? "AWS Terrain Tiles"} · 도로 © OpenStreetMap contributors (ODbL)`
      : `건물·도로·장소 ${AREA.buildings.attribution}${/OpenStreetMap/.test(AREA.buildings.attribution) ? "" : " · 도로 © OpenStreetMap contributors"} · 높이 일부 추정 · 지형 AWS Terrain Tiles`;

  const scene = new Scene();
  scene.fog = new Fog(0x000000, 900, 3200);
  const camera = new PerspectiveCamera(30, 1, 5, 9000);

  // ── 빛 ──
  const hemi = new HemisphereLight(0xffffff, 0x000000, 1);
  scene.add(hemi);
  const sun = new DirectionalLight(0xffffff, 1.5);
  sun.position.set(-420, 620, 320);
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -HALF_D - 80, right: HALF_D + 80, top: HALF_D + 80, bottom: -HALF_D - 80, near: 100, far: 2200 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  scene.add(sun);

  // ── 받침대: 지형을 그대로 잘라 낸 흙덩이 (윗면 = 실제 경사, 옆면 = 흙층 그라데이션) ──
  const W = HALF_W * 2 + PAD * 2, D = HALF_D * 2 + PAD * 2;
  const BOTTOM = -PLINTH_T;
  const plinthMat = new MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const topGeo = new PlaneGeometry(W, D, Math.ceil(W / 6), Math.ceil(D / 6));
  topGeo.rotateX(-Math.PI / 2);
  {
    const a = topGeo.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setY(i, ground(a.getX(i), -a.getZ(i)));
    topGeo.computeVertexNormals();
  }
  const plinth = new Mesh(topGeo, plinthMat);
  plinth.receiveShadow = true;
  scene.add(plinth);
  // 둘레를 따라 위(땅) → 아래(받침 바닥)로 내려오는 옆면
  const rimPts: number[] = [];
  const perim: [number, number][] = [];
  {
    const sx = Math.ceil(W / 6), sz = Math.ceil(D / 6);
    for (let i = 0; i < sx; i++) perim.push([-W / 2 + (W * i) / sx, -D / 2]);
    for (let i = 0; i < sz; i++) perim.push([W / 2, -D / 2 + (D * i) / sz]);
    for (let i = 0; i < sx; i++) perim.push([W / 2 - (W * i) / sx, D / 2]);
    for (let i = 0; i < sz; i++) perim.push([-W / 2, D / 2 - (D * i) / sz]);
  }
  const sidePos: number[] = [], sideT: number[] = [];
  perim.forEach(([x, z], i) => {
    const [x2, z2] = perim[(i + 1) % perim.length];
    const y1 = ground(x, -z), y2 = ground(x2, -z2);
    rimPts.push(x, y1 + 0.2, z);
    // 바깥쪽을 보도록 (시계 반대 둘레 기준)
    sidePos.push(x, y1, z, x, BOTTOM, z, x2, BOTTOM, z2, x, y1, z, x2, BOTTOM, z2, x2, y2, z2);
    sideT.push(0, 1, 1, 0, 1, 0);
  });
  const sideGeo = new BufferGeometry();
  sideGeo.setAttribute("position", new Float32BufferAttribute(sidePos, 3));
  sideGeo.setAttribute("color", new Float32BufferAttribute(new Float32Array(sidePos.length), 3));
  sideGeo.computeVertexNormals();
  const layerMat = new MeshStandardMaterial({ roughness: 1, vertexColors: true, side: DoubleSide });
  scene.add(new Mesh(sideGeo, layerMat));
  const bottom = new Mesh(new PlaneGeometry(W, D), layerMat);
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = BOTTOM;
  scene.add(bottom);
  /** 옆면 색: 위는 땅색, 아래로 갈수록 흙층 색 */
  function paintSides(top: Color, deep: Color) {
    const c = sideGeo.getAttribute("color") as BufferAttribute;
    const P = sideGeo.getAttribute("position") as BufferAttribute;
    const tmp = new Color();
    for (let i = 0; i < c.count; i++) {
      const t = sideT[i] ? 1 : Math.min(1, Math.max(0, 1 - (P.getY(i) - BOTTOM) / 60));
      tmp.copy(top).lerp(deep, 0.35 + 0.65 * t);
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    c.needsUpdate = true;
  }
  // 윗면 가장자리 빛 테두리 (땅을 따라)
  const rimGeo = new BufferGeometry();
  rimGeo.setAttribute("position", new Float32BufferAttribute(rimPts, 3));
  const rimMat = new LineBasicMaterial({ transparent: true, opacity: 0.5 });
  scene.add(new LineLoop(rimGeo, rimMat));
  // 받침대 밑 부드러운 그림자
  const shadowTex = radial([[0, "rgba(0,0,0,0.55)"], [0.55, "rgba(0,0,0,0.25)"], [1, "rgba(0,0,0,0)"]]);
  const floorShadow = new Mesh(new PlaneGeometry(W * 1.7, D * 1.35), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, fog: false }));
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = BOTTOM - 6;
  scene.add(floorShadow);

  // ── 도로 ──
  const majorMat = new MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const minorMat = new MeshStandardMaterial({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const roads = new Group();
  const majorMesh = new Mesh(ribbon(streetSegments(true), 9, 0.08), majorMat);
  const minorMesh = new Mesh(ribbon(streetSegments(false), 4.2, 0.05), minorMat);
  majorMesh.receiveShadow = minorMesh.receiveShadow = true;
  roads.add(minorMesh, majorMesh);
  scene.add(roads);
  // 큰길 이름
  const labelEls: HTMLElement[] = [];
  const byName = new Map<string, number[][]>();
  for (const st of STREETS) {
    if (!st.major || !st.name) continue;
    // 핫플 지역은 큰길 이름만 — 번호 붙은 골목길(강남대로102길 등)까지 달면 글자가 건물을 덮는다
    if (AREA.key !== "samcheong" && (/\d+[가-힣]{0,2}길$/.test(st.name) || !/[가-힣]/.test(st.name))) continue;
    const prev = byName.get(st.name);
    if (!prev || prev.length < st.pts.length) byName.set(st.name, st.pts);
  }
  for (const [name, pts] of byName) {
    const [lon, lat] = pts[Math.floor(pts.length / 2)];
    const x = toX(lon), n = toN(lat);
    if (Math.abs(x) > HALF_W || Math.abs(n) > HALF_D) continue;
    const div = document.createElement("div");
    div.textContent = name;
    Object.assign(div.style, { font: "600 12px 'Pretendard Variable', Pretendard, system-ui, sans-serif", whiteSpace: "nowrap", letterSpacing: "0.02em" });
    labelEls.push(div);
    const o = new CSS2DObject(div);
    o.position.set(x, ground(x, n) + 4, -n);
    roads.add(o);
  }
  // 아는 장소 이름 (OSM) — 처음 보는 사람도 "경복궁 옆 삼청동"인 걸 알게. 받침대 밖이면 그 방향 가장자리에 "○○ 쪽"
  const LM_X = HALF_W + PAD - 4, LM_N = HALF_D + PAD - 4;
  const EDGE_OK = new Set(AREA.edgeOk ?? []); // 밖에 있어도 "○○ 쪽"을 세울 만큼 알려진 곳
  for (const l of AREA.landmarks.items) {
    let x = toX(l.lon), n = toN(l.lat);
    const inside = Math.abs(x) <= LM_X && Math.abs(n) <= LM_N;
    if (!inside && !EDGE_OK.has(l.name)) continue;
    if (!inside) {
      const k = Math.min(LM_X / Math.abs(x || 1e-9), LM_N / Math.abs(n || 1e-9));
      x *= k;
      n *= k;
    }
    const div = document.createElement("div");
    div.textContent = inside ? l.name : `${l.name} 쪽`;
    Object.assign(div.style, {
      font: `${inside ? 500 : 600} ${mobile ? 11 : 12}px 'Pretendard Variable', Pretendard, system-ui, sans-serif`,
      whiteSpace: "nowrap",
      fontStyle: inside ? "normal" : "italic",
    });
    labelEls.push(div);
    const o = new CSS2DObject(div);
    o.position.set(x, ground(x, n) + (inside ? 14 : 6), -n);
    roads.add(o);
  }

  // ── 건물 ──
  const bGeo = buildingGeometry();
  const glowAttr = bGeo.getAttribute("glow") as BufferAttribute;
  const colorAttr = bGeo.getAttribute("color") as BufferAttribute;
  const bUniforms = { uLit: { value: new Color() }, uWarm: { value: new Color() }, uAmb: { value: 0.6 }, uGlowK: { value: 2.2 } };
  const bMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  bMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bUniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 glow;\nvarying vec2 vGlow;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNorm = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLit;\nuniform vec3 uWarm;\nuniform float uAmb;\nuniform float uGlowK;\nvarying vec2 vGlow;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          // 옆면에만 창문 격자: 층(3.2m) × 칸(2.6m)
          float side = 1.0 - smoothstep(0.35, 0.6, abs(vWNorm.y));
          float fy = fract(vWPos.y / 3.2);
          float row = step(0.38, fy) * step(fy, 0.78) * step(1.6, vWPos.y);
          float u = fract((vWPos.x + vWPos.z) / 2.6);
          float col = step(0.22, u) * step(u, 0.72);
          float cell = floor(vWPos.y / 3.2) * 13.0 + floor((vWPos.x + vWPos.z) / 2.6);
          float on = step(0.45, fract(sin(cell * 91.7 + vGlow.y * 37.0) * 4375.5));
          float win = side * row * col;
          totalEmissiveRadiance += uLit * vGlow.x * (win * uGlowK + 0.12);
          totalEmissiveRadiance += uWarm * vGlow.y * win * on * uAmb;
        }`,
      );
  };
  const bMesh = new Mesh(bGeo, bMat);
  bMesh.castShadow = bMesh.receiveShadow = true;
  scene.add(bMesh);

  // ── 가게: 바닥 점 · 대기 고리 · 빛기둥 · 기둥 끝 ──
  const shopGroup = new Group();
  const pillarGroup = new Group();
  scene.add(shopGroup, pillarGroup);
  const dotGeo = new SphereGeometry(3, 16, 12);
  const ringGeo = new RingGeometry(3.4, 4.6, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const selRingGeo = new RingGeometry(6.5, 7.6, 40);
  selRingGeo.rotateX(-Math.PI / 2);
  const pillarGeo = new CylinderGeometry(1.6, 1.6, 1, 16, 1, true);
  pillarGeo.translate(0, 0.5, 0);
  const haloGeo = new CylinderGeometry(6, 6, 1, 24, 1, true);
  haloGeo.translate(0, 0.5, 0);
  const pillarShader = (alpha: number) =>
    new ShaderMaterial({
      uniforms: { uColor: { value: new Color() }, uAlpha: { value: alpha }, uTime: { value: 0 }, uBoost: { value: 1 } },
      vertexShader: "varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "uniform vec3 uColor; uniform float uAlpha; uniform float uTime; uniform float uBoost; varying float vY; void main(){ float a = pow(1.0 - vY, 1.6) * uAlpha * (0.85 + 0.15 * sin(uTime * 2.0 + vY * 8.0)); gl_FragColor = vec4(uColor * (0.8 + (1.0 - vY) * 0.35 * uBoost), a); }",
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
  type ShopObj = { pos: Vector3; dot: Mesh; ring: Mesh; sel: Mesh; stem: Line; pillar: Mesh; halo: Mesh; top: Mesh; until?: number; status?: Status };
  const shopObjs = new Map<string, ShopObj>();
  for (const s of SHOPS) {
    const pos = new Vector3(toX(s.lon), ground(toX(s.lon), toN(s.lat)), -toN(s.lat));
    const dot = new Mesh(dotGeo, new MeshBasicMaterial({ toneMapped: false }));
    // 점은 가게 건물 지붕보다 7m 위에 띄우고, 땅까지 가는 가는 선을 단다 (건물 사이에 묻히지 않게)
    const bi = shopBuilding.get(s.id);
    const floatY = Math.max(bi !== undefined ? BLDS[bi].top : 0, pos.y + 12) + 7;
    dot.position.copy(pos).setY(floatY);
    const stemGeo = new BufferGeometry();
    stemGeo.setAttribute("position", new Float32BufferAttribute([pos.x, pos.y, pos.z, pos.x, floatY, pos.z], 3));
    const stem = new Line(stemGeo, new LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
    const ring = new Mesh(ringGeo, new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    ring.position.copy(pos).setY(floatY);
    const sel = new Mesh(selRingGeo, new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    sel.position.copy(pos).setY(floatY);
    const pillar = new Mesh(pillarGeo, pillarShader(1));
    const halo = new Mesh(haloGeo, pillarShader(0.22));
    pillar.position.copy(pos);
    halo.position.copy(pos);
    const top = new Mesh(dotGeo, new MeshBasicMaterial({ toneMapped: false }));
    shopGroup.add(dot, ring, sel, stem);
    pillarGroup.add(pillar, halo, top);
    shopObjs.set(s.id, { pos, dot, ring, sel, stem, pillar, halo, top });
  }
  // 새로 불 켜진 가게: 바닥에서 퍼지는 고리
  const pulseGeo = new RingGeometry(0.82, 1, 48);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulses: { mesh: Mesh; t0: number }[] = [];

  // ── 반딧불 ──
  const FF = mobile ? 110 : 220;
  const ffPos = new Float32Array(FF * 3), ffSeed = new Float32Array(FF);
  for (let i = 0; i < FF; i++) {
    ffPos[i * 3] = (hash(i * 3.1) * 2 - 1) * HALF_W;
    ffPos[i * 3 + 1] = ground(ffPos[i * 3], -ffPos[i * 3 + 2]) + 3 + hash(i * 5.7) * 30;
    ffPos[i * 3 + 2] = (hash(i * 9.3) * 2 - 1) * HALF_D;
    ffSeed[i] = hash(i * 1.37);
  }
  const ffGeo = new BufferGeometry();
  ffGeo.setAttribute("position", new Float32BufferAttribute(ffPos, 3));
  ffGeo.setAttribute("seed", new Float32BufferAttribute(ffSeed, 1));
  const ffMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new Color() }, uSize: { value: 9 * renderer.getPixelRatio() }, uMap: { value: radial([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]], 64) }, uAlpha: { value: 1 } },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uSize; varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * (0.25 + seed * 0.35) + seed * 40.0;
        p += vec3(sin(t) * 9.0, sin(t * 1.7) * 3.0, cos(t * 0.8) * 9.0);
        vA = 0.15 + 0.85 * pow(0.5 + 0.5 * sin(uTime * (1.2 + seed * 2.0) + seed * 20.0), 3.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.6 + seed * 0.6) * (300.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: "uniform vec3 uColor; uniform sampler2D uMap; uniform float uAlpha; varying float vA; void main(){ vec4 m = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uColor, m.a * vA * uAlpha); }",
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const fireflies = new Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  // ── 후처리: 빛 번짐 · 톤 · 틸트시프트 ──
  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: mobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(Sanitize));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.9, 0.55, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const tiltH = new ShaderPass(TiltShift([1, 0]));
  const tiltV = new ShaderPass(TiltShift([0, 1]));
  composer.addPass(tiltH);
  composer.addPass(tiltV);
  if (mobile) bloom.resolution.set(256, 256);

  // ── 크기 ──
  let inset = 0;
  function resize() {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    composer.setSize(w, h);
    labelsR.setSize(w, h);
    camera.aspect = w / h;
    // 오른쪽 패널만큼 장면 중심을 왼쪽으로 (화면 밖 창을 오른쪽으로 민다)
    compassBtn.style.right = `${inset + 10}px`;
    const sx = Math.min(inset / 2, w / 4);
    if (sx > 0) camera.setViewOffset(w, h, sx, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    for (const p of [tiltH, tiltV]) p.uniforms.uRes.value.set(w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  // ── 바탕 ──
  const bgTex = new CanvasTexture(Object.assign(document.createElement("canvas"), { width: 256, height: 256 }));
  bgTex.colorSpace = SRGBColorSpace;
  function paintBackdrop(c: HTMLCanvasElement, bg: RGBA, glow: RGBA) {
    const g = c.getContext("2d")!;
    const css = (x: RGBA) => `rgb(${x[0]},${x[1]},${x[2]})`;
    g.fillStyle = css(bg);
    g.fillRect(0, 0, 256, 256);
    const gr = g.createRadialGradient(128, 140, 0, 128, 140, 180);
    gr.addColorStop(0, css(glow));
    gr.addColorStop(1, css(bg));
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  }

  // ── 상태 ──
  let theme: Theme | null = null;
  let hour = 22;
  let views = new Map<string, ShopView>();
  let layers: Layers = { buildings: true, shops: true, pillars: true, streets: true, fireflies: true };
  let selected: string | null = null;
  let destroyed = false;
  let litColor = new Color(0xf2b33d);

  function applyMood() {
    if (!theme) return;
    const t = theme;
    const k = Math.min(1, Math.max(0, (hour - 21) / 5)); // 늦을수록 0→1
    const bg = mix(t.background, BLACK, (t.light ? 0.06 : 0.35) * k);
    const bgC = rgb(bg);
    // 장면 뒤에 은은한 빛 (가운데가 조금 밝은 바탕)
    const glowBg = mix(bg, t.light ? WHITE : mix(t.lit, [60, 80, 140, 255], 0.6), t.light ? 0.5 : 0.1);
    paintBackdrop(bgTex.image as HTMLCanvasElement, bg, glowBg);
    bgTex.needsUpdate = true;
    scene.background = bgTex;
    (scene.fog as Fog).color.copy(bgC);
    (scene.fog as Fog).near = t.light ? 1400 : 1000 - 300 * k;
    (scene.fog as Fog).far = t.light ? 4200 : 3400 - 900 * k;
    const soil = mix(t.background, t.foreground, t.light ? 0.1 : 0.12);
    plinthMat.color.copy(rgb(soil));
    paintSides(rgb(soil), rgb(t.light ? mix(mix(t.background, t.lit, 0.3), BLACK, 0.25) : mix(mix(t.background, t.lit, 0.25), BLACK, 0.15)));
    rimMat.color.copy(litColor);
    rimMat.opacity = t.light ? 0.35 : 0.55;
    majorMat.color.copy(rgb(mix(t.street, t.foreground, t.light ? 0 : 0.12)));
    minorMat.color.copy(rgb(mix(t.street, soil, 0.45)));
    // 빛: 밤 셋은 푸른 달빛 + 낮은 하늘빛, 낮 셋은 따뜻한 햇빛
    if (t.light) {
      hemi.color.set(0xfff6ea);
      hemi.groundColor.copy(rgb(mix(t.background, BLACK, 0.4)));
      hemi.intensity = 1.6 - 0.3 * k;
      sun.color.set(0xffe2b8);
      sun.intensity = 2.4 - 0.6 * k;
      renderer.toneMappingExposure = 1.05;
      bloom.strength = 0.28;
      bloom.threshold = 0.9;
      bloom.radius = 0.55;
      bUniforms.uAmb.value = 0;
      bUniforms.uGlowK.value = 1.6;
    } else {
      hemi.color.set(0x9db4ea);
      hemi.groundColor.copy(rgb(mix(t.background, t.lit, 0.15)));
      hemi.intensity = 2.1 - 0.6 * k;
      sun.color.set(0xc4d2ff);
      sun.intensity = 1.6 - 0.5 * k;
      // 빛 양 (2026-12-16 조정): 빛기둥 머리·주변 창이 하얗게 날아가지 않을 만큼
      renderer.toneMappingExposure = 1.08;
      bloom.strength = 0.42;
      bloom.threshold = 0.75;
      bloom.radius = 0.35;
      bUniforms.uAmb.value = 0.75 * (1 - 0.7 * k); // 늦을수록 평소 창문 불이 꺼진다
      bUniforms.uGlowK.value = 0.9;
    }
    ffMat.uniforms.uAlpha.value = t.light ? 0.0 : 0.85;
    // 반딧불은 연두빛이 도는 등불색
    ffMat.uniforms.uColor.value.copy(litColor).lerp(new Color(0xd8ff7a), 0.35).multiplyScalar(1.4);
    bUniforms.uWarm.value.copy(litColor).lerp(new Color(0xffc887), 0.5).multiplyScalar(0.55);
    // 켜진 가게 건물 창 — 불빛 색으로 (이전엔 Color() 기본값인 흰색 그대로라 창이 하얗게 날아갔다)
    bUniforms.uLit.value.copy(litColor).multiplyScalar(t.light ? 0.6 : 0.5);
    // 밝은 셋에선 더하기 혼합이 안 보이니 보통 혼합으로
    for (const o of shopObjs.values())
      for (const m of [o.pillar.material, o.halo.material] as ShaderMaterial[]) {
        m.blending = t.light ? NormalBlending : AdditiveBlending;
        m.needsUpdate = true;
      }
    compassBtn.style.background = `rgba(${bg.slice(0, 3).join(",")},0.78)`;
    compassBtn.style.border = `1px solid rgb(${t.border.slice(0, 3).join(",")})`;
    compassBtn.style.color = `rgb(${t.foreground.slice(0, 3).join(",")})`;
    for (const l of labelEls) {
      l.style.color = `rgb(${t.muted.slice(0, 3).join(",")})`;
      l.style.textShadow = `0 0 3px rgb(${bg.slice(0, 3).join(",")}), 0 0 6px rgb(${bg.slice(0, 3).join(",")})`;
    }
  }

  function recolorBuildings() {
    if (!theme) return;
    const t = theme;
    const base = rgb(mix(t.background, t.foreground, t.light ? 0.3 : 0.26));
    const litBase = rgb(mix(mix(t.background, t.foreground, t.light ? 0.3 : 0.26), t.lit, t.light ? 0.45 : 0.3));
    const tinted = new Set<number>();
    for (const [id, v] of views) if (v.status === "lit" && shopBuilding.has(id)) tinted.add(shopBuilding.get(id)!);
    const ca = colorAttr.array as Float32Array, ga = glowAttr.array as Float32Array;
    // 한옥: 흰 회벽에 가까운 벽, 짙은 기와
    const hanokWall = rgb(mix(mix(t.background, t.foreground, t.light ? 0.3 : 0.26), [236, 226, 206, 255], t.light ? 0.35 : 0.12));
    const tile = rgb(t.light ? mix(t.background, [74, 82, 96, 255], 0.74) : mix(t.background, [110, 124, 156, 255], 0.38));
    BLDS.forEach((b, i) => {
      const on = tinted.has(i);
      // 건물마다 밝기를 조금씩 달리해 덩어리로 안 보이게
      const j = 0.88 + hash(i * 2.3) * 0.22;
      const c = on ? litBase : b.kind === 1 ? hanokWall : base;
      for (let k = b.start; k < b.start + b.count; k++) {
        const roof = k >= b.start + b.body;
        const cc = roof ? tile : c;
        ca[k * 3] = cc.r * j;
        ca[k * 3 + 1] = cc.g * j;
        ca[k * 3 + 2] = cc.b * j;
        ga[k * 2] = on && !roof ? 1 : 0;
      }
    });
    colorAttr.needsUpdate = true;
    glowAttr.needsUpdate = true;
  }

  function applyShops(now = performance.now()) {
    if (!theme) return;
    const t = theme;
    const dotC = rgb(t.dot), mutedC = rgb(t.muted), fg = rgb(t.light ? t.foreground : WHITE);
    for (const s of SHOPS) {
      const o = shopObjs.get(s.id)!;
      const v = views.get(s.id) ?? { status: "none" as Status };
      const isSel = s.id === selected;
      const dm = o.dot.material as MeshBasicMaterial, rm = o.ring.material as MeshBasicMaterial, sm = o.sel.material as MeshBasicMaterial;
      o.dot.visible = layers.shops || isSel;
      o.ring.visible = (layers.shops || isSel) && v.status === "waiting";
      o.sel.visible = isSel;
      o.stem.visible = o.dot.visible;
      const stm = o.stem.material as LineBasicMaterial;
      stm.color.copy(v.status === "lit" ? litColor : mutedC);
      stm.opacity = v.status === "lit" ? 0.75 : isSel ? 0.7 : 0.35;
      sm.color.copy(fg);
      sm.opacity = 0.9;
      if (v.status === "lit") {
        dm.color.copy(litColor).multiplyScalar(t.light ? 1 : 1.6);
        o.dot.scale.setScalar(isSel ? 1.7 : 1.35);
      } else if (v.status === "waiting") {
        dm.color.copy(mutedC).multiplyScalar(0.6);
        o.dot.scale.setScalar(isSel ? 1.2 : 0.85);
        rm.color.copy(mutedC);
        rm.opacity = 0.9;
      } else {
        dm.color.copy(dotC);
        o.dot.scale.setScalar(isSel ? 1.3 : 0.9);
      }
      // 새로 켜짐 → 퍼지는 고리
      if (v.status === "lit" && o.status !== undefined && o.status !== "lit" && !opts.reducedMotion) {
        const mesh = new Mesh(pulseGeo, new MeshBasicMaterial({ color: litColor.clone().multiplyScalar(1.5), transparent: true, toneMapped: false, depthWrite: false }));
        mesh.position.copy(o.pos).setY(o.pos.y + 0.6);
        scene.add(mesh);
        pulses.push({ mesh, t0: now });
      }
      o.status = v.status;
      // 기둥: 성립한 가게만 (h 이후까지 열면 빛나고, h 전에 닫으면 흐리게)
      const has = v.until !== undefined;
      const on = v.status === "lit";
      o.until = v.until;
      const H = has ? pillarHeight(v.until!) : 1;
      o.pillar.visible = layers.pillars && has;
      o.halo.visible = layers.pillars && on;
      o.top.visible = layers.pillars && on;
      o.pillar.scale.set(on ? (isSel ? 1.6 : 1) : 0.6, H, on ? (isSel ? 1.6 : 1) : 0.6);
      o.halo.scale.set(isSel ? 1.4 : 1, H * 0.85, isSel ? 1.4 : 1);
      const pu = (o.pillar.material as ShaderMaterial).uniforms, hu = (o.halo.material as ShaderMaterial).uniforms;
      pu.uColor.value.copy(litColor);
      pu.uAlpha.value = on ? (t.light ? 0.85 : 0.8) : 0.18;
      pu.uBoost.value = hu.uBoost.value = t.light ? 0 : 1;
      hu.uColor.value.copy(litColor);
      hu.uAlpha.value = t.light ? 0.16 : 0.09;
      o.top.position.copy(o.pos).setY(o.pos.y + H);
      o.top.scale.setScalar(isSel ? 1.3 : 0.9);
      (o.top.material as MeshBasicMaterial).color.copy(litColor).multiplyScalar(t.light ? 1 : 1.35);
    }
    recolorBuildings();
  }

  function applyLayers() {
    bMesh.visible = layers.buildings;
    roads.visible = layers.streets;
    for (const l of labelEls) l.style.display = layers.streets ? "" : "none";
    fireflies.visible = layers.fireflies;
  }

  // ── 주변: 지하철역·행사·야경명소 ──
  // 받침대 안에 있으면 제자리에 기둥, 밖이면 골목 가운데에서 그 방향으로 가장자리에 표지판을 세운다.
  // 같은 자리에 겹치는 것(같은 박물관의 전시 둘 등)은 한 표지판에 줄로 합친다.
  const poiGroup = new Group();
  scene.add(poiGroup);
  const poiCards: HTMLElement[] = [];
  /** 행사·역 카드가 3D 상자 밖으로 나가 글자가 잘리지 않게, 상자 안쪽으로 밀어 넣는다(가로) */
  const keepCardsInside = () => {
    if (!poiCards.length) return;
    const box = el.getBoundingClientRect(), pad = 6;
    for (const c of poiCards) {
      if (!c.isConnected || c.style.display === "none") continue;
      const shift = parseFloat(c.style.marginLeft) || 0;
      const r = c.getBoundingClientRect();
      const left = r.left - shift, right = r.right - shift;
      const dx = left < box.left + pad ? box.left + pad - left : right > box.right - pad ? Math.max(box.left + pad - left, box.right - pad - right) : 0;
      if (Math.abs(dx - shift) > 0.5) c.style.marginLeft = `${Math.round(dx)}px`;
    }
  };
  const COMPASS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
  const compass = (x: number, n: number) => COMPASS[Math.round(((Math.atan2(x, n) * 180) / Math.PI + 360) / 45) % 8];
  const km = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`);
  function styleCard(el: HTMLElement) {
    const t = theme;
    const bg = t ? t.background : ([14, 13, 12, 255] as RGBA);
    const fg = t ? t.foreground : ([250, 250, 249, 255] as RGBA);
    const bd = t ? t.border : ([46, 43, 40, 255] as RGBA);
    Object.assign(el.style, {
      background: `rgba(${bg.slice(0, 3).join(",")},0.86)`,
      color: `rgb(${fg.slice(0, 3).join(",")})`,
      border: `1px solid rgb(${bd.slice(0, 3).join(",")})`,
    });
  }
  function setPOIs(pois: POI[]) {
    for (const c of [...poiGroup.children]) {
      poiGroup.remove(c);
      c.traverse((o) => {
        // CSS2DObject는 자기 자신이 빠질 때만 DOM을 치운다 — 부모 묶음째 빼면 직접 지워야 한다
        if (o instanceof CSS2DObject) o.element.remove();
        const m = o as Mesh;
        m.geometry?.dispose();
        (m.material as MeshBasicMaterial | undefined)?.dispose?.();
      });
    }
    poiCards.length = 0;
    const EDGE_X = W / 2 - 5, EDGE_N = D / 2 - 5;
    type Spot = { x: number; n: number; edge: boolean; items: POI[] };
    const spots: Spot[] = [];
    for (const p of pois) {
      let x = toX(p.lon), n = toN(p.lat);
      const edge = Math.abs(x) > EDGE_X || Math.abs(n) > EDGE_N;
      if (edge) {
        const k = Math.min(EDGE_X / Math.max(1e-6, Math.abs(x)), EDGE_N / Math.max(1e-6, Math.abs(n)));
        x *= k;
        n *= k;
      }
      // 가장자리 표지판은 넓게 합친다 (남쪽 역·행사가 한 변에 몰린다)
      const near = spots.find((sp) => sp.edge === edge && Math.hypot(sp.x - x, sp.n - n) < (edge ? 110 : 22));
      if (near) near.items.push(p);
      else spots.push({ x, n, edge, items: [p] });
    }
    for (const sp of spots) {
      const first = sp.items[0];
      const col = new Color(first.color ?? POI_COLOR[first.kind]);
      const y0 = ground(sp.x, sp.n);
      const H = sp.edge ? 34 : 44;
      const g = new Group();
      const pole = new Mesh(new CylinderGeometry(0.7, 0.7, H, 6), new MeshBasicMaterial({ color: col.clone().multiplyScalar(0.8), toneMapped: false }));
      pole.position.set(sp.x, y0 + H / 2, -sp.n);
      const big = sp.items.some((p) => p.big);
      const head = new Mesh(new SphereGeometry((sp.edge ? 3.4 : 3) * (big ? 2 : 1), 16, 12), new MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), toneMapped: false }));
      head.position.set(sp.x, y0 + H, -sp.n);
      const base = new Mesh(new RingGeometry(4, 6.5, 28), new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: DoubleSide, depthWrite: false, toneMapped: false }));
      base.rotation.x = -Math.PI / 2;
      base.position.set(sp.x, y0 + 0.4, -sp.n);
      g.add(pole, head, base);

      const card = document.createElement("div");
      Object.assign(card.style, {
        font: "500 11px/1.35 'Pretendard Variable', Pretendard, system-ui, sans-serif",
        padding: "5px 8px",
        borderRadius: "10px",
        maxWidth: big ? (mobile ? "210px" : "270px") : mobile ? "150px" : "190px",
        ...(big ? { padding: "8px 11px", border: `2px solid ${first.color ?? POI_COLOR[first.kind]}` } : {}),
        transform: "translateY(-58%)",
        boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
        pointerEvents: "none",
      });
      styleCard(card);
      for (const [i, p] of sp.items.slice(0, 4).entries()) {
        const row = document.createElement("div");
        if (i) Object.assign(row.style, { marginTop: "4px", paddingTop: "4px", borderTop: "1px solid rgba(128,128,128,0.25)" });
        const head = document.createElement("div");
        Object.assign(head.style, { display: "flex", alignItems: "flex-start", gap: "5px", fontWeight: "700", fontSize: p.big ? "16px" : "12px" });
        if (p.tag) {
          const tag = document.createElement("span");
          tag.textContent = p.tag;
          Object.assign(tag.style, { background: p.color ?? POI_COLOR[p.kind], color: "#fff", borderRadius: "6px", padding: "0 5px", fontSize: "10px", flexShrink: "0" });
          head.append(tag);
        }
        const name = document.createElement("span");
        // 글자는 자르지 않고 두 줄까지 감싼다(한국어는 어절 단위)
        Object.assign(name.style, { minWidth: "0", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: "2", WebkitBoxOrient: "vertical", wordBreak: "keep-all", overflowWrap: "anywhere" });
        name.textContent = p.title;
        head.append(name);
        row.append(head);
        for (const l of p.lines) {
          const d = document.createElement("div");
          d.textContent = l;
          Object.assign(d.style, { opacity: "0.82", wordBreak: "keep-all", overflowWrap: "anywhere" });
          row.append(d);
        }
        card.append(row);
      }
      if (sp.items.length > 4) {
        const more = document.createElement("div");
        more.textContent = `외 ${sp.items.length - 4}곳`;
        more.style.opacity = "0.7";
        card.append(more);
      }
      if (sp.edge && first.dist !== undefined) {
        const dir = document.createElement("div");
        dir.textContent = `→ ${compass(toX(first.lon), toN(first.lat))}쪽 ${km(first.dist)}`;
        Object.assign(dir.style, { marginTop: "3px", fontSize: "10px", fontWeight: "700", color: first.color ?? POI_COLOR[first.kind] });
        card.append(dir);
      }
      poiCards.push(card);
      const o = new CSS2DObject(card);
      o.position.set(sp.x, y0 + H + 6, -sp.n);
      g.add(o);
      poiGroup.add(g);
    }
  }

  // ── 카메라 ──
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 60;
  controls.maxDistance = 4200;
  controls.maxPolarAngle = (82 * Math.PI) / 180;
  controls.screenSpacePanning = false;
  controls.zoomToCursor = true;
  // 마우스: 왼쪽 = 이동, 오른쪽 = 돌리기·기울이기(tilt), 휠 = 확대 (지도 앱처럼). 터치는 기본 그대로
  controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
  controls.autoRotateSpeed = 0.5; // 2분에 한 바퀴
  controls.addEventListener("change", () => {
    // 받침대 밖으로 못 나가게
    controls.target.x = Math.max(-HALF_W, Math.min(HALF_W, controls.target.x));
    controls.target.z = Math.max(-HALF_D, Math.min(HALF_D, controls.target.z));
    controls.target.y = Math.max(0, Math.min(240, controls.target.y));
  });

  const HEADING = (-20 * Math.PI) / 180, PITCH = (35 * Math.PI) / 180;
  const MID_Y = ground(0, 0) * 0.6;
  /** 반지름 r인 구가 화면에 들어오는 거리 */
  const fitDist = (r: number) => {
    const vf = (camera.fov * Math.PI) / 360;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    return r / Math.sin(Math.min(vf, hf));
  };
  const camAt = (target: Vector3, heading: number, pitch: number, range: number) =>
    new Vector3(target.x - Math.sin(heading) * Math.cos(pitch) * range, target.y + Math.sin(pitch) * range, target.z + Math.cos(heading) * Math.cos(pitch) * range);
  const heading = () => Math.atan2(-(camera.position.x - controls.target.x), camera.position.z - controls.target.z);
  function litSphere(): { c: Vector3; r: number } {
    const pts = SHOPS.filter((s) => views.get(s.id)?.status === "lit").map((s) => shopObjs.get(s.id)!.pos);
    if (!pts.length) return { c: new Vector3(), r: Math.hypot(HALF_W, HALF_D) };
    const c = pts.reduce((a, p) => a.add(p), new Vector3()).multiplyScalar(1 / pts.length);
    const r = Math.max(120, ...pts.map((p) => p.distanceTo(c)));
    return { c, r };
  }
  function presetView(p: Preset): { target: Vector3; pos: Vector3 } {
    if (p === "top") {
      const tgt = new Vector3(0, MID_Y, 0);
      return { target: tgt, pos: new Vector3(0, MID_Y + fitDist(Math.max(HALF_W, HALF_D) * 1.05), 0.01) };
    }
    if (p === "lit") {
      const { c, r } = litSphere();
      c.y += 20;
      return { target: c, pos: camAt(c, HEADING, PITCH, Math.max(520, fitDist(r * 1.15))) };
    }
    const tgt = new Vector3(0, MID_Y, 0);
    return { target: tgt, pos: camAt(tgt, HEADING, PITCH, fitDist(Math.hypot(HALF_W, HALF_D) * 0.95)) };
  }

  let flight: { p0: Vector3; t0v: Vector3; p1: Vector3; t1v: Vector3; start: number; dur: number } | null = null;
  function flyTo(target: Vector3, pos: Vector3, instant: boolean) {
    if (instant || opts.reducedMotion) {
      flight = null;
      controls.target.copy(target);
      camera.position.copy(pos);
      controls.update();
      return;
    }
    flight = { p0: camera.position.clone(), t0v: controls.target.clone(), p1: pos, t1v: target, start: performance.now(), dur: 1200 };
  }
  // 나침반을 누르면 지금 보는 곳·거리·기울기 그대로 북쪽이 위로
  compassBtn.addEventListener("click", () => {
    const t = controls.target.clone();
    const off = camera.position.clone().sub(t);
    const range = off.length();
    flyTo(t, camAt(t, 0, Math.asin(Math.min(1, Math.max(-1, off.y / range))), range), false);
  });


  let orbiting = false;
  function setOrbit(on: boolean) {
    if (on && opts.reducedMotion) on = false;
    if (on === orbiting) return;
    orbiting = on;
    controls.autoRotate = on;
    opts.onOrbit(on);
  }
  controls.addEventListener("start", () => {
    flight = null;
    setOrbit(false);
  });
  const onVis = () => document.hidden && setOrbit(false);
  document.addEventListener("visibilitychange", onVis);

  function fly(target: Preset | { shop: string } | { lat: number; lon: number }, instant = false) {
    if (typeof target === "string") {
      const wasOrbit = orbiting && target === "lit";
      if (!wasOrbit) setOrbit(false);
      const v = presetView(target);
      flyTo(v.target, v.pos, instant);
      return;
    }
    setOrbit(false);
    if ("lat" in target) {
      // 상권 가운데로 — 받침대 안으로 당겨서, 둘레가 보이게 조금 멀리
      const x = Math.max(-HALF_W * 0.8, Math.min(HALF_W * 0.8, toX(target.lon)));
      const n = Math.max(-HALF_D * 0.8, Math.min(HALF_D * 0.8, toN(target.lat)));
      const tgt = new Vector3(x, ground(x, n) + 6, -n);
      // 세로로 좁은 폰에서는 폭에 맞추면 안개 너머로 멀어지므로 1.15km 안으로 (상권 둘레가 보이면 된다)
      flyTo(tgt, camAt(tgt, HEADING, PITCH, Math.min(1150, fitDist(Math.hypot(HALF_W, HALF_D) * 0.62))), instant);
      return;
    }
    const o = shopObjs.get(target.shop);
    if (!o) return;
    const tgt = o.pos.clone().setY(o.pos.y + (o.until ? pillarHeight(o.until) / 3 : 8));
    flyTo(tgt, camAt(tgt, heading(), (30 * Math.PI) / 180, 300), instant);
  }

  // ── 고르기: 화면에서 가장 가까운 가게(점 또는 기둥 끝) 18px 안 ──
  const proj = new Vector3();
  function pickAt(cx: number, cy: number): string | null {
    const r = renderer.domElement.getBoundingClientRect();
    const x = cx - r.left, y = cy - r.top;
    let best: string | null = null, bd = mobile ? 24 : 18;
    for (const s of SHOPS) {
      const o = shopObjs.get(s.id)!;
      const cands = [o.dot.visible ? o.dot.position : null, o.top.visible ? o.top.position : null];
      for (const c of cands) {
        if (!c) continue;
        proj.copy(c).project(camera);
        if (proj.z > 1) continue;
        const d = Math.hypot(((proj.x + 1) / 2) * r.width - x, ((1 - proj.y) / 2) * r.height - y);
        if (d < bd) (bd = d), (best = s.id);
      }
    }
    return best;
  }
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
  const onUp = (e: PointerEvent) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) opts.onPick(pickAt(e.clientX, e.clientY));
    down = null;
  };
  let hoverT = 0;
  const onMove = (e: PointerEvent) => {
    if (e.buttons) return;
    const now = performance.now();
    if (now - hoverT < 100) return;
    hoverT = now;
    renderer.domElement.style.cursor = pickAt(e.clientX, e.clientY) ? "pointer" : "";
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("pointermove", onMove);

  // ── 그리기 ──
  let raf = 0;
  let lastHd = NaN;
  let post: "msaa" | "plain" | "off" = mobile ? "plain" : "msaa";
  let frames = 0;
  const px = new Uint8Array(4);
  /** 방금 그린 화면 다섯 곳이 모두 투명하면 true (장면 바탕은 늘 불투명) */
  function blankOutput() {
    const gl = renderer.getContext();
    renderer.setRenderTarget(null);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
      gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (px[3] !== 0) return false;
    }
    return true;
  }
  const t0 = performance.now();
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const frame = (now: number) => {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const time = opts.reducedMotion ? 0 : (now - t0) / 1000;
    if (flight) {
      const x = Math.min(1, (now - flight.start) / flight.dur);
      const e = ease(x);
      // 너무 가까이 지나치지 않게 중간에 살짝 위로
      camera.position.lerpVectors(flight.p0, flight.p1, e).y += Math.sin(Math.PI * e) * 0.12 * flight.p0.distanceTo(flight.p1);
      controls.target.lerpVectors(flight.t0v, flight.t1v, e);
      if (x >= 1) flight = null;
    }
    controls.update();
    // 비스듬히 볼수록 틸트시프트를 세게 (위에서 내려다보면 끈다)
    const tilt = Math.min(1, Math.max(0, (controls.getPolarAngle() - 0.25) / 0.5));
    tiltH.uniforms.uAmount.value = tiltV.uniforms.uAmount.value = tilt;
    ffMat.uniforms.uTime.value = time;
    for (const o of shopObjs.values()) {
      (o.pillar.material as ShaderMaterial).uniforms.uTime.value = time;
      (o.halo.material as ShaderMaterial).uniforms.uTime.value = time * 0.7;
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      const x = (now - p.t0) / 1600;
      if (x >= 1) {
        scene.remove(p.mesh);
        (p.mesh.material as MeshBasicMaterial).dispose();
        pulses.splice(i, 1);
        continue;
      }
      p.mesh.scale.setScalar(4 + x * 60);
      (p.mesh.material as MeshBasicMaterial).opacity = (1 - x) * 0.9;
    }
    const hd = Math.round((heading() * 180) / Math.PI);
    if (hd !== lastHd) {
      lastHd = hd;
      compassSvg.style.transform = `rotate(${-hd}deg)`;
    }
    if (post === "off") renderer.render(scene, camera);
    else composer.render();
    // 첫 몇 프레임에 화면이 통째로 비었는지(알파 0) 본다 — 비었으면 MSAA를 끄고, 그래도 비면 후처리 없이 그린다
    if (post !== "off" && ++frames % 12 === 0 && frames <= 36 && blankOutput()) {
      if (post === "msaa") {
        post = "plain";
        for (const t of [composer.renderTarget1, composer.renderTarget2]) {
          t.samples = 0;
          t.dispose();
        }
        console.warn("3D: 후처리 화면이 비어 MSAA를 껐어요");
      } else {
        post = "off";
        console.warn("3D: 후처리 화면이 비어 후처리 없이 그려요");
      }
    }
    labelsR.render(scene, camera);
    keepCardsInside();
  };
  raf = requestAnimationFrame(frame);

  return {
    setTheme(t) {
      theme = t;
      litColor = rgb(t.lit);
      applyMood();
      applyShops();
      poiCards.forEach(styleCard);
    },
    setShops(v, h) {
      const hourChanged = h !== hour;
      views = v;
      hour = h;
      applyShops();
      if (hourChanged) applyMood();
    },
    setLayers(l) {
      layers = l;
      applyLayers();
      applyShops();
    },
    setSelected(id) {
      selected = id;
      applyShops();
    },
    fly,
    setOrbit,
    setInset(px) {
      if (px === inset) return;
      inset = px;
      resize();
    },
    setPOIs,
    setInteractive(on) {
      controls.enabled = on;
      renderer.domElement.style.touchAction = on ? "none" : "auto";
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointermove", onMove);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mat = m.material as MeshBasicMaterial | MeshBasicMaterial[] | undefined;
        for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          x.map?.dispose();
          x.dispose();
        }
      });
      (ffMat.uniforms.uMap.value as CanvasTexture).dispose();
      bgTex.dispose();
      composer.dispose();
      rt.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      labelsR.domElement.remove();
      compassBtn.remove();
      opts.credits.textContent = "";
    },
  };
}
