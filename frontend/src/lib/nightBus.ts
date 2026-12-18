// 서울 심야버스(N버스) — src/data/night-bus.json (scripts/build-night-bus.mjs)
// 정류장이 어느 N노선에 서는지만 안다(정류장 순서·배차 간격·첫차 시각은 없다). 시각은 길찾기로 넘긴다.
import data from "../data/night-bus.json";
import { meters, walkMin, type LatLon } from "./nearby";

type Stop = LatLon & { name: string; routes: string[] };
const stops: Stop[] = (data.stops as [string, number, number, string][]).map(([name, lat, lon, r]) => ({ name, lat, lon, routes: r.split(" ") }));
/** "N26" → "중랑↔강서" */
export const nightRoutes = data.routes as Record<string, string>;
export const nightBusSource = data.source;
export const nightBusMonth = data.month;
const nearStation = data.nearStation as Record<string, string[]>;

/** 막차를 놓친 뒤 걸어갈 만한 거리 (약 25분) — 삼청동 골목 → 안국역 정류장이 약 1.1km */
export const NIGHT_BUS_M = 1300;

export type NightBus = { stop: Stop; m: number; walk: number; routes: string[]; toHome: boolean };

/**
 * 여기서 가장 가까운 심야버스 정류장.
 * 집 역을 알면 집 역 근처(700m)에도 서는 노선이 있는 정류장을 먼저 고른다 — 노선 순서를 몰라 방향은 길찾기로 확인한다.
 */
export function nightBusFrom(center: LatLon, home?: string): NightBus | null {
  const near = stops
    .map((s) => ({ s, m: meters(center, s) }))
    .filter((x) => x.m <= NIGHT_BUS_M)
    .sort((a, b) => a.m - b.m);
  if (!near.length) return null;
  const want = new Set(home ? nearStation[home.replace(/역$/, "")] ?? [] : []);
  const hit = want.size ? near.find((x) => x.s.routes.some((r) => want.has(r))) : undefined;
  const pick = hit ?? near[0];
  return {
    stop: pick.s,
    m: pick.m,
    walk: walkMin(pick.m),
    routes: hit ? pick.s.routes.filter((r) => want.has(r)) : pick.s.routes,
    toHome: !!hit,
  };
}
