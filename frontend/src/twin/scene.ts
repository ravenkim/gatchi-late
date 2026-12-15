// 관제 3D 디지털 트윈 — Cesium 장면. Twin.tsx가 동적 import로만 불러서 다른 화면 번들에 cesium이 섞이지 않는다.
// ion(토큰·지형·위성영상)은 쓰지 않는다: 지형은 타원체, 배경은 CARTO 타일(오프라인이면 globe.baseColor만 보인다).
// 건물: OSM 윤곽(src/data/buildings.json, scripts/build-buildings.mjs) → Primitive 하나로 압출.
import {
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  Color,
  ColorGeometryInstanceAttribute,
  Credit,
  DirectionalLight,
  EllipsoidTerrainProvider,
  GeometryInstance,
  HeadingPitchRange,
  HorizontalOrigin,
  ImageryLayer,
  LabelCollection,
  LabelStyle,
  Material,
  Math as CMath,
  Matrix4,
  NearFarScalar,
  DistanceDisplayCondition,
  PerInstanceColorAppearance,
  PointPrimitiveCollection,
  PolygonGeometry,
  PolygonHierarchy,
  PolylineCollection,
  Primitive,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  UrlTemplateImageryProvider,
  VerticalOrigin,
  Viewer,
  type PointPrimitive,
  type Polyline,
} from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import buildings from "../data/buildings.json";
import { demo } from "../store";

export type RGBA = [number, number, number, number];
export type Theme = { lit: RGBA; background: RGBA; foreground: RGBA; muted: RGBA; border: RGBA; dot: RGBA; street: RGBA; light: boolean };
/** 시각 h에서 한 가게의 상태: lit 열려 있음 · closed 성립했지만 h 전에 닫음 · waiting 약속했지만 조건 미충족 · none 약속 없음 */
export type Status = "lit" | "closed" | "waiting" | "none";
export type ShopView = { status: Status; until?: number };
export type Layers = { buildings: boolean; shops: boolean; pillars: boolean; streets: boolean; basemap: boolean };
export type Preset = "alley" | "lit" | "top";

export type TwinScene = {
  setTheme(t: Theme): void;
  setShops(views: Map<string, ShopView>, hour: number): void;
  setLayers(l: Layers): void;
  setSelected(id: string | null): void;
  fly(target: Preset | { shop: string }, instant?: boolean): void;
  setOrbit(on: boolean): void;
  destroy(): void;
};

type Opts = {
  credits: HTMLElement;
  mobile: boolean;
  reducedMotion: boolean;
  onPick(id: string | null): void;
  onOrbit(on: boolean): void;
};

const SHOPS = demo.alley.shops;
const BBOX = demo.alley.bbox;
const col = (c: RGBA, a = c[3] / 255) => Color.fromBytes(c[0], c[1], c[2], Math.round(a * 255));
const mix = (a: RGBA, b: RGBA, t: number): RGBA => [0, 1, 2, 3].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGBA;
const lum = (c: RGBA) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
/** 마감 시각 → 빛기둥 높이(m). 22시 42m … 새벽 2시 130m */
export const pillarHeight = (until: number) => 20 + (until - 21) * 22;

// 배경 지도. CARTO 래스터(basemaps.cartocdn.com)는 2026년 현재 키 없이 부르면 모든 타일에 'API KEY REQUIRED' 워터마크가 찍혀서 쓰지 않는다.
//   어두운 셋: Esri Canvas Dark Gray Base (한국은 z16까지 — 그 위는 Cesium이 늘려 그린다)
//   낮(밝은) 셋: OpenStreetMap 표준 타일을 채도만 낮춰서 (Esri Light Gray는 한국 구간이 비어 있다)
// 오프라인이면 타일이 비고 globe.baseColor(테마 바탕색)만 보인다.
function basemapLayer(light: boolean) {
  const provider = light
    ? new UrlTemplateImageryProvider({
        url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        maximumLevel: 19,
        credit: new Credit("© OpenStreetMap contributors", true),
      })
    : new UrlTemplateImageryProvider({
        url: "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        maximumLevel: 16,
        credit: new Credit("Esri, HERE, Garmin, © OpenStreetMap contributors", true),
      });
  return new ImageryLayer(provider, light ? { saturation: 0.15, contrast: 0.85, brightness: 1.08 } : { saturation: 0, contrast: 1.1 });
}

// ── 기하 준비 (한 번) ──────────────────────────────────────────────────
type Bld = { h: number; ring: number[][]; cx: number; cy: number };
const BLDS: Bld[] = (buildings.b as [number, number[][]][]).map(([h, ring]) => {
  let cx = 0, cy = 0;
  for (const [x, y] of ring) (cx += x), (cy += y);
  return { h, ring, cx: cx / ring.length, cy: cy / ring.length };
});
function inside(x: number, y: number, ring: number[][]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const M_LON = 111_320 * Math.cos((((BBOX.south + BBOX.north) / 2) * Math.PI) / 180), M_LAT = 111_320;
/** 가게가 들어 있는 건물(없으면 15m 안 가장 가까운 건물) — 불 켜진 가게의 건물을 물들인다 */
const shopBuilding = new Map<string, number>();
for (const s of SHOPS) {
  let best = -1, bd = 15;
  for (let i = 0; i < BLDS.length; i++) {
    const b = BLDS[i];
    const d = Math.hypot((b.cx - s.lon) * M_LON, (b.cy - s.lat) * M_LAT);
    if (d > 80) continue;
    if (inside(s.lon, s.lat, b.ring)) { best = i; break; }
    if (d < bd) (bd = d), (best = i);
  }
  if (best >= 0) shopBuilding.set(s.id, best);
}

function sphereOf(pts: { lon: number; lat: number }[], minR: number) {
  const s = BoundingSphere.fromPoints(pts.map((p) => Cartesian3.fromDegrees(p.lon, p.lat, 0)));
  s.radius = Math.max(minR, s.radius);
  return s;
}
const ALLEY_SPHERE = sphereOf(
  [
    { lon: BBOX.west, lat: BBOX.south },
    { lon: BBOX.east, lat: BBOX.north },
  ],
  200,
);
const HEADING = CMath.toRadians(-20);
const PITCH = CMath.toRadians(-35);

export function createTwin(el: HTMLElement, opts: Opts): TwinScene {
  const viewer = new Viewer(el, {
    animation: false,
    timeline: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    vrButton: false,
    projectionPicker: false,
    baseLayer: false,
    terrainProvider: new EllipsoidTerrainProvider(),
    skyBox: false,
    skyAtmosphere: false,
    shadows: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    creditContainer: opts.credits,
    useBrowserRecommendedResolution: opts.mobile,
    msaaSamples: opts.mobile ? 1 : 4,
  });
  if (!opts.mobile) viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2) / (window.devicePixelRatio || 1);
  viewer.creditDisplay.addStaticCredit(new Credit(`건물 ${buildings.attribution}`, true));
  const scene = viewer.scene;
  const globe = scene.globe;
  globe.showGroundAtmosphere = false;
  globe.enableLighting = false;
  globe.depthTestAgainstTerrain = false;
  globe.maximumScreenSpaceError = 1.5;
  scene.fog.enabled = false;
  if (scene.sun) scene.sun.show = false;
  if (scene.moon) scene.moon.show = false;
  scene.highDynamicRange = false;
  // 시계와 상관없이 늘 같은 빛 — 남동쪽 위에서
  const light = new DirectionalLight({ direction: Cartesian3.normalize(new Cartesian3(-0.4, -0.6, -1), new Cartesian3()), intensity: 2 });
  scene.light = light;
  const ctrl = scene.screenSpaceCameraController;
  ctrl.minimumZoomDistance = 40;
  ctrl.maximumZoomDistance = 6000;

  let theme: Theme | null = null;
  let hour = 22;
  let views = new Map<string, ShopView>();
  let layers: Layers = { buildings: true, shops: true, pillars: true, streets: true, basemap: true };
  let selected: string | null = null;
  let basemap: ImageryLayer | null = null;
  let basemapLight: boolean | null = null;
  let destroyed = false;
  const render = () => !destroyed && scene.requestRender();

  // ── 건물 ──
  const bPrim = scene.primitives.add(
    new Primitive({
      geometryInstances: BLDS.map(
        (b, i) =>
          new GeometryInstance({
            id: `b${i}`,
            geometry: new PolygonGeometry({
              polygonHierarchy: new PolygonHierarchy(Cartesian3.fromDegreesArray(b.ring.flat())),
              height: 0,
              extrudedHeight: b.h,
              vertexFormat: PerInstanceColorAppearance.VERTEX_FORMAT,
            }),
            attributes: { color: ColorGeometryInstanceAttribute.fromColor(Color.GRAY) },
          }),
      ),
      appearance: new PerInstanceColorAppearance({ translucent: false, closed: true }),
      releaseGeometryInstances: true,
      asynchronous: true,
    }),
  ) as Primitive;
  let recolorPending = true;
  function recolorBuildings() {
    if (!theme) return;
    if (!bPrim.ready) return void (recolorPending = true);
    recolorPending = false;
    const base = mix(theme.background, theme.foreground, theme.light ? 0.24 : 0.16);
    const baseV = ColorGeometryInstanceAttribute.toValue(col(base, 1));
    const litV = ColorGeometryInstanceAttribute.toValue(col(mix(base, theme.lit, theme.light ? 0.55 : 0.42), 1));
    const tinted = new Set<number>();
    for (const [id, v] of views) if (v.status === "lit" && shopBuilding.has(id)) tinted.add(shopBuilding.get(id)!);
    for (let i = 0; i < BLDS.length; i++) {
      const a = bPrim.getGeometryInstanceAttributes(`b${i}`);
      if (a) a.color = tinted.has(i) ? litV : baseV;
    }
    render();
  }
  const offPost = scene.postRender.addEventListener(() => {
    if (recolorPending && bPrim.ready) recolorBuildings();
  });

  // ── 도로 ──
  const roads = scene.primitives.add(new PolylineCollection()) as PolylineCollection;
  const roadLabels = scene.primitives.add(new LabelCollection({ scene })) as LabelCollection;
  const roadLines: { line: Polyline; major: boolean }[] = [];
  const labelled = new Set<string>();
  const byName = new Map<string, number[][]>();
  for (const st of demo.alley.streets as { name?: string; major?: boolean; pts: number[][] }[]) {
    if (st.pts.length < 2) continue;
    const line = roads.add({
      positions: Cartesian3.fromDegreesArrayHeights(st.pts.flatMap(([x, y]) => [x, y, 0.6])),
      width: st.major ? 3 : 1.5,
      material: Material.fromType("Color", { color: Color.GRAY }),
    });
    roadLines.push({ line, major: !!st.major });
    if (st.major && st.name) {
      const prev = byName.get(st.name);
      if (!prev || prev.length < st.pts.length) byName.set(st.name, st.pts);
    }
  }
  const labels: ReturnType<LabelCollection["add"]>[] = [];
  for (const [name, pts] of byName) {
    if (labelled.has(name)) continue;
    labelled.add(name);
    const [x, y] = pts[Math.floor(pts.length / 2)];
    labels.push(
      roadLabels.add({
        position: Cartesian3.fromDegrees(x, y, 3),
        text: name,
        font: "600 13px 'Pretendard Variable', Pretendard, system-ui, sans-serif",
        style: LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 4,
        horizontalOrigin: HorizontalOrigin.CENTER,
        verticalOrigin: VerticalOrigin.BOTTOM,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 2500),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      }),
    );
  }

  // ── 가게: 바닥 점 · 빛기둥 · 기둥 끝 점 ──
  const dots = scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
  const pillars = scene.primitives.add(new PolylineCollection()) as PolylineCollection;
  const tops = scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
  const dotOf = new Map<string, PointPrimitive>();
  for (const s of SHOPS) {
    dotOf.set(
      s.id,
      dots.add({
        id: s.id,
        position: Cartesian3.fromDegrees(s.lon, s.lat, 1.5),
        pixelSize: 6,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        scaleByDistance: new NearFarScalar(150, 1.4, 2500, 0.7),
      }),
    );
  }
  const pillarOf = new Map<string, { line: Polyline; top: PointPrimitive; until: number; on?: boolean }>();

  function applyShops() {
    if (!theme) return;
    const t = theme;
    const bg = col(t.background, 1);
    for (const s of SHOPS) {
      const v = views.get(s.id) ?? { status: "none" };
      const d = dotOf.get(s.id)!;
      const sel = s.id === selected;
      d.show = layers.shops || sel;
      if (v.status === "lit") {
        d.color = col(t.lit, 1);
        d.outlineColor = sel ? col(t.foreground, 1) : bg;
        d.outlineWidth = sel ? 3 : 1;
        d.pixelSize = sel ? 13 : 9;
      } else if (v.status === "waiting") {
        d.color = col(t.background, 0.35);
        d.outlineColor = col(t.muted, 1);
        d.outlineWidth = 2;
        d.pixelSize = sel ? 14 : 10;
      } else {
        d.color = col(t.dot, 1);
        d.outlineColor = sel ? col(t.foreground, 1) : bg;
        d.outlineWidth = sel ? 3 : 0;
        d.pixelSize = sel ? 12 : 6;
      }
      // 기둥: 성립한 가게만 (h 이후까지 열면 빛나고, h 전에 닫으면 흐리게)
      let p = pillarOf.get(s.id);
      if (v.until === undefined) {
        if (p) (pillars.remove(p.line), tops.remove(p.top), pillarOf.delete(s.id));
        continue;
      }
      const H = pillarHeight(v.until);
      if (!p || p.until !== v.until) {
        if (p) (pillars.remove(p.line), tops.remove(p.top));
        p = {
          until: v.until,
          line: pillars.add({ id: s.id, positions: Cartesian3.fromDegreesArrayHeights([s.lon, s.lat, 1, s.lon, s.lat, H]), width: 18 }),
          top: tops.add({ id: s.id, position: Cartesian3.fromDegrees(s.lon, s.lat, H), disableDepthTestDistance: Number.POSITIVE_INFINITY }),
        };
        pillarOf.set(s.id, p);
      }
      const on = v.status === "lit";
      p.line.show = layers.pillars;
      p.top.show = layers.pillars && on;
      p.line.width = on ? (sel ? 28 : 18) : 3;
      if (p.on !== on) {
        p.on = on;
        p.line.material = on ? Material.fromType("PolylineGlow", { glowPower: 0.25, taperPower: 1 }) : Material.fromType("Color");
      }
      const u = p.line.material.uniforms as { color: Color; glowPower?: number };
      u.color = on ? col(t.lit, 1) : col(t.lit, 0.22);
      if (on) u.glowPower = t.light ? 0.3 : 0.22;
      p.top.color = col(t.lit, 1);
      p.top.pixelSize = sel ? 14 : 10;
      p.top.outlineColor = col(t.light ? t.foreground : [255, 255, 255, 255], 0.9);
      p.top.outlineWidth = sel ? 2 : 0;
    }
    recolorBuildings();
    render();
  }

  // ── 분위기: 시각이 늦을수록 조금 어두워진다 ──
  function applyMood() {
    if (!theme) return;
    const k = Math.min(1, Math.max(0, (hour - 21) / 5));
    const bg = mix(theme.background, [0, 0, 0, 255], (theme.light ? 0.1 : 0.4) * k);
    scene.backgroundColor = col(bg, 1);
    globe.baseColor = col(bg, 1);
    // 어두운 셋에선 회색 배경 지도를 바탕색 쪽으로 눌러 둔다
    if (basemap) basemap.brightness = theme.light ? 1.08 - 0.18 * k : (0.85 - 0.25 * k) * (0.5 + lum(theme.background) * 4);
    light.intensity = (theme.light ? 2.2 : 2) - 0.8 * k;
    render();
  }

  function applyRoads() {
    if (!theme) return;
    const lum0 = lum(theme.background);
    const street = col(theme.street, 1);
    const minor = col(mix(theme.street, theme.background, 0.45), 1);
    for (const r of roadLines) {
      r.line.show = layers.streets;
      (r.line.material.uniforms as { color: Color }).color = r.major ? street : minor;
    }
    for (const l of labels) {
      l.show = layers.streets;
      l.fillColor = col(theme.muted, 1);
      l.outlineColor = col(theme.background, lum0 > 0.5 ? 0.9 : 1);
    }
  }

  function applyBasemap() {
    if (!theme) return;
    if (basemapLight !== theme.light) {
      if (basemap) viewer.imageryLayers.remove(basemap, true);
      basemap = basemapLayer(theme.light);
      viewer.imageryLayers.add(basemap, 0);
      basemapLight = theme.light;
    }
    if (basemap) basemap.show = layers.basemap;
  }

  // ── 고르기 ──
  const handler = new ScreenSpaceEventHandler(scene.canvas);
  const pickId = (pos: Cartesian2): string | null => {
    const hit = scene.pick(pos, 12, 12) as { id?: unknown } | undefined;
    const id = hit?.id;
    return typeof id === "string" && dotOf.has(id) ? id : null;
  };
  handler.setInputAction((e: { position: Cartesian2 }) => opts.onPick(pickId(e.position)), ScreenSpaceEventType.LEFT_CLICK);
  let hoverT = 0;
  handler.setInputAction((e: { endPosition: Cartesian2 }) => {
    const now = performance.now();
    if (now - hoverT < 120) return;
    hoverT = now;
    scene.canvas.style.cursor = pickId(e.endPosition) ? "pointer" : "";
  }, ScreenSpaceEventType.MOUSE_MOVE);

  // ── 카메라 ──
  function litSphere() {
    const pts = SHOPS.filter((s) => views.get(s.id)?.status === "lit");
    return pts.length ? sphereOf(pts, 120) : ALLEY_SPHERE;
  }
  function presetView(p: Preset): { sphere: BoundingSphere; hpr: HeadingPitchRange } {
    if (p === "top") return { sphere: ALLEY_SPHERE, hpr: new HeadingPitchRange(0, CMath.toRadians(-89.5), ALLEY_SPHERE.radius * 2.6) };
    if (p === "lit") {
      const s = litSphere();
      return { sphere: s, hpr: new HeadingPitchRange(HEADING, PITCH, Math.max(600, s.radius * 2.6)) };
    }
    return { sphere: ALLEY_SPHERE, hpr: new HeadingPitchRange(HEADING, PITCH, ALLEY_SPHERE.radius * 2.4) };
  }

  let orbitRaf = 0;
  let orbit: { center: Cartesian3; heading: number; pitch: number; range: number; t: number } | null = null;
  function setOrbit(on: boolean) {
    if (on && opts.reducedMotion) on = false;
    if (!on) {
      if (orbit) {
        cancelAnimationFrame(orbitRaf);
        orbit = null;
        viewer.camera.lookAtTransform(Matrix4.IDENTITY);
        opts.onOrbit(false);
      }
      return;
    }
    if (orbit) return;
    viewer.camera.cancelFlight();
    const { sphere, hpr } = presetView("lit");
    orbit = { center: sphere.center, heading: viewer.camera.heading, pitch: PITCH, range: hpr.range, t: performance.now() };
    opts.onOrbit(true);
    const step = (now: number) => {
      if (!orbit || destroyed) return;
      const dt = Math.min(100, now - orbit.t);
      orbit.t = now;
      orbit.heading += (dt / 1000) * ((2 * Math.PI) / 120); // 2분에 한 바퀴
      viewer.camera.lookAt(orbit.center, new HeadingPitchRange(orbit.heading, orbit.pitch, orbit.range));
      scene.requestRender();
      orbitRaf = requestAnimationFrame(step);
    };
    orbitRaf = requestAnimationFrame(step);
  }
  // 사용자가 지도를 만지면 회전을 멈춘다
  const stopOnInput = () => setOrbit(false);
  for (const ev of ["pointerdown", "wheel", "touchstart"]) scene.canvas.addEventListener(ev, stopOnInput, { passive: true });
  const onVis = () => document.hidden && setOrbit(false);
  document.addEventListener("visibilitychange", onVis);

  function fly(target: Preset | { shop: string }, instant = false) {
    setOrbit(false);
    let sphere: BoundingSphere, hpr: HeadingPitchRange;
    if (typeof target === "string") ({ sphere, hpr } = presetView(target));
    else {
      const s = SHOPS.find((x) => x.id === target.shop);
      if (!s) return;
      const until = views.get(s.id)?.until;
      sphere = new BoundingSphere(Cartesian3.fromDegrees(s.lon, s.lat, until ? pillarHeight(until) / 3 : 0), 30);
      hpr = new HeadingPitchRange(viewer.camera.heading, CMath.toRadians(-30), 260);
    }
    viewer.camera.flyToBoundingSphere(sphere, { offset: hpr, duration: instant || opts.reducedMotion ? 0 : 1.2 });
    render();
  }

  return {
    setTheme(t) {
      theme = t;
      applyBasemap();
      applyMood();
      applyRoads();
      applyShops();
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
      bPrim.show = l.buildings;
      applyBasemap();
      applyRoads();
      applyShops();
    },
    setSelected(id) {
      selected = id;
      applyShops();
    },
    fly,
    setOrbit,
    destroy() {
      if (destroyed) return;
      cancelAnimationFrame(orbitRaf);
      orbit = null;
      destroyed = true;
      offPost();
      document.removeEventListener("visibilitychange", onVis);
      for (const ev of ["pointerdown", "wheel", "touchstart"]) scene.canvas.removeEventListener(ev, stopOnInput);
      handler.destroy();
      viewer.destroy();
    },
  };
}
