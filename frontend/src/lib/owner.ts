// 사장님 첫 방문 — 로그인이 없으므로 처음 들어오면 반디가 지역(주소 검색·내 위치) → 가게 상호·주소를 묻는다.
// 계정 없이 이 기기 localStorage에만 둔다(서버로 보내지 않는다). 가게는 '같이 늦게'가 시범 운영 중인 삼청동 골목 음식점 가운데서 고른다.
// 화면 정의: docs/screens.md §4.0
import { useSyncExternalStore } from "react";
import { demo } from "../store";
import { alleyCenter, meters, type LatLon } from "./nearby";

const KEY = "gatchi-late-owner";
/** 상호는 이만큼까지 */
export const NAME_MAX = 30;
/** 지역 가운데가 삼청동 골목에서 이보다 멀면 '아직 시범 운영 지역이 아님' */
export const PILOT_M = 1500;

export type Owner = { name: string; shop: string };
/** 지역 고르기 후보 — 서울 상권(상권분석서비스 영역)과 그 행정동 */
export type Region = { key: string; name: string; cat: string; lat: number; lon: number };

const get = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && typeof v.name === "string" && demo.alley.shops.some((s) => s.id === v.shop) ? (v as Owner) : null;
  } catch {
    return null;
  }
};

let state: Owner | null = typeof localStorage === "undefined" ? null : get();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** 가게를 정한다. 상호가 비었거나 골목 가게가 아니면 false */
export function setOwner(name: string, shop: string): boolean {
  const n = name.trim().slice(0, NAME_MAX);
  if (!n || !demo.alley.shops.some((s) => s.id === shop)) return false;
  state = { name: n, shop };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 저장 못 해도 이번 화면에서는 쓴다 */
  }
  emit();
  return true;
}
/** 처음부터 다시 — 지역·가게를 다시 묻는다 */
export function clearOwner() {
  state = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 없음 */
  }
  emit();
}

export const ownerNow = () => state;

export function useOwner(): Owner | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}

const rows = demo.seoul.rows.filter((r): r is typeof r & LatLon => typeof (r as Partial<LatLon>).lat === "number");
/** 상권 + 행정동(그 동 상권들의 가운데) */
export const regions: Region[] = (() => {
  const out: Region[] = rows.map((r) => ({ key: `cd-${r.cd}`, name: r.name, cat: `${r.gu} ${r.dong}`, lat: r.lat, lon: r.lon }));
  const dong = new Map<string, { gu: string; lat: number; lon: number; n: number }>();
  for (const r of rows) {
    const d = dong.get(r.dong) ?? { gu: r.gu, lat: 0, lon: 0, n: 0 };
    d.lat += r.lat;
    d.lon += r.lon;
    d.n++;
    dong.set(r.dong, d);
  }
  for (const [name, d] of dong) if (!out.some((x) => x.name === name)) out.push({ key: `dong-${name}`, name, cat: d.gu, lat: d.lat / d.n, lon: d.lon / d.n });
  return out;
})();

/** 이 지역이 시범 운영(삼청동 골목) 안인가 */
export const inPilot = (p: LatLon) => meters(p, alleyCenter) <= PILOT_M;

/** 골목 가게를 이 지점에서 가까운 순으로 */
export const shopsNear = (p: LatLon) =>
  demo.alley.shops.map((s) => ({ s, m: meters(p, s) })).sort((a, b) => a.m - b.m);
