// 일반 사용자 흐름의 '지역' — 1 지역 고르기 → 2 지역 추천 → 3 상권 3D → 4 막차
// 지역은 핫플(서울 실시간 도시데이터 121곳) · 내 위치 · 같이 늦게 골목(삼청동) 셋 중 하나.
// 기획: docs/screens.md §5.0
import { demo } from "../store";
import { alleyCenter, meters, nearbyEvents, nearbySpots, lateSpot, type LatLon, type Near, type NightSpot } from "./nearby";
import { hotspots } from "./search";
import { fairSort } from "./fair";
import type { CityEvent } from "./events";

export type Area = {
  key: string;
  name: string;
  center: LatLon;
  /** 핫플이면 실시간 도시데이터 코드 */
  code?: string;
  kind: "alley" | "hot" | "my";
};
export type Spot = (typeof demo.seoul.rows)[number] & { lat: number; lon: number };

export const SAMCHEONG: Area = { key: "samcheong", name: "삼청동 골목", center: alleyCenter, kind: "alley" };
/** 추천을 모으는 반경(m) — 걸어서 20분 남짓 */
export const AREA_RADIUS = 1500;

/** 같이 늦게가 열린 골목 — 지금은 삼청동 시범 한 곳. 골목이 늘면 여기에 더한다 */
export const LIT_ALLEYS: Area[] = [SAMCHEONG];
/** 고른 지역에서 걸어갈 만한(반경 안) 같이 늦게 골목, 가까운 순. 없으면 빈 배열 */
export const litAlleysNear = (center: LatLon, radius = AREA_RADIUS): Near<Area>[] =>
  LIT_ALLEYS.map((a) => ({ item: a, m: meters(center, a.center) }))
    .filter((x) => x.m <= radius)
    .sort((a, b) => a.m - b.m);

/** 주소의 area → 지역. my는 위치가 있어야 한다 */
export function areaOf(key: string | null, me?: LatLon): Area | null {
  if (!key) return null;
  if (key === "samcheong") return SAMCHEONG;
  if (key === "my") return me ? { key, name: "내 위치 근처", center: me, kind: "my" } : null;
  const h = hotspots.find((x) => x.code === key);
  if (!h || typeof h.lat !== "number" || typeof h.lon !== "number") return null;
  return { key, name: h.name, center: { lat: h.lat, lon: h.lon }, code: h.code, kind: "hot" };
}

/** 저녁 외식 상권 480곳 (좌표 있는 것) */
export const spots = demo.seoul.rows.filter((r): r is Spot => typeof (r as Partial<Spot>).lat === "number");
export const spotByCd = new Map(spots.map((s) => [s.cd, s]));
/** 같이 늦게 골목이 있는 상권 — 누르면 삼청동 3D로 */
export const SAMCHEONG_CD = spots.find((s) => s.name === "삼청동")?.cd ?? null;

/**
 * 늦게까지 붐비는 상권 — 밤(21~24시) 매출이 저녁 대비 많이 남는 순(10%p 단위 점수대). 닫히는 골목은 뒤로.
 * 같은 점수대 안에서는 기기마다 순서가 다르다 (lib/fair.ts)
 */
export function nearbyLate(center: LatLon, radius = AREA_RADIUS, seed?: string): Near<Spot>[] {
  const near = spots.map((s) => ({ item: s, m: meters(center, s) })).filter((x) => x.m <= radius);
  return fairSort(near, (x) => (x.item.closed ? -1000 : 0) + x.item.salesRet * 100, (x) => x.item.cd, LATE_BAND, seed);
}
/** '늦게까지 붐비는 상권' 점수대 폭 — 밤 매출 유지율 10%p */
export const LATE_BAND = 10;

export type Recs = { events: Near<CityEvent>[]; night: Near<NightSpot>[]; late: Near<Spot>[] };
/** 지역 추천 세 묶음 — 오늘 행사 · 야경 명소(밤에도 여는 곳 먼저) · 늦게까지 붐비는 상권 */
export function recommend(area: Area, events: CityEvent[], dow?: number): Recs {
  const night = nearbySpots(area.center, 2500).sort((a, b) => Number(lateSpot(b.item)) - Number(lateSpot(a.item)) || a.m - b.m);
  return {
    events: nearbyEvents(events, area.center, AREA_RADIUS, dow).slice(0, 4),
    night: night.slice(0, 3),
    late: nearbyLate(area.center).slice(0, 5),
  };
}

/** 핫플 둘러보기 — 오늘 행사가 많은 곳 먼저, 같은 수면 기기마다 다른 순서 (lib/fair.ts) */
export function hotList(events: CityEvent[], dow?: number, seed?: string) {
  const all = hotspots
    .filter((h) => typeof h.lat === "number" && typeof h.lon === "number")
    .map((h) => ({ h, n: nearbyEvents(events, { lat: h.lat!, lon: h.lon! }, 1000, dow).length }));
  return fairSort(all, (x) => x.n, (x) => x.h.code, 1, seed);
}
