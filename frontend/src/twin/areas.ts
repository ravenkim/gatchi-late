/// <reference types="vite/client" />
// 핫플 지역 3D 목록 — src/data/areas/ (scripts/build-areas.mjs). 지역 데이터(건물·지형·도로)는 고를 때만 받는다.
import index from "../data/areas/index.json";
import type { LatLon } from "../lib/nearby";
import type { AreaData } from "./scene";

export type Area3D = (typeof index)[number];
export const areas3d: Area3D[] = index;

const files = import.meta.glob<AreaData>(["../data/areas/*.json", "!../data/areas/index.json"], { import: "default" });
/** 지역 3D 데이터 — 미리 만든 곳(번들) 또는 관제에서 추가한 곳(이 기기, customAreas.ts) */
export async function loadArea3D(key: string): Promise<AreaData> {
  const f = files[`../data/areas/${key}.json`];
  if (f) return f();
  const c = await import("./customAreas").then((m) => m.loadCustom(key));
  if (c) return c;
  throw new Error(`3D 지역 없음: ${key}`);
}

/** 이 지점을 3D로 볼 수 있는 지역 — 받침대 가장자리 40m 안쪽에 들면, 여럿이면 가운데가 가까운 곳 */
export function area3dAt(p: LatLon): Area3D | undefined {
  const mLon = 111_320 * Math.cos((p.lat * Math.PI) / 180), m = 40;
  return areas3d
    .filter((a) => p.lon >= a.bbox.west + m / mLon && p.lon <= a.bbox.east - m / mLon && p.lat >= a.bbox.south + m / 111_320 && p.lat <= a.bbox.north - m / 111_320)
    .sort((a, b) => dist(p, a) - dist(p, b))[0];
}
const dist = (p: LatLon, a: Area3D) => Math.hypot(p.lon - (a.bbox.west + a.bbox.east) / 2, p.lat - (a.bbox.south + a.bbox.north) / 2);
