// 사장님 첫 방문 — 로그인이 없으므로 처음 들어오면 반디가 지역(주소 검색·내 위치) → 가게 상호·주소를 묻는다.
// 계정 없이 이 기기 localStorage에만 둔다(서버로 보내지 않는다). 삼청동(지원 지역)은 골목 음식점 가운데서 고르고,
// 그 밖 상권은 따로 준비한 가게 목록이 없으니 상호·업종만 받아 그 상권의 가게로 바로 등록한다(lib/place.ts, 2026-12-18).
// 화면 정의: docs/screens.md §4.0
// 2026-12-18(저녁): 처음에는 가게를 묻지 않는다 — '함께하기 / 테마 만들기' 둘 중에서만 고르고(Start) 삼청동 예시 가게로 바로 연다.
// 2026-12-18(밤): 첫 페이지를 다시 짰다 — 1. 가게가 있는 동(Area)부터 묻고 2. 그 동의 신청 · 동네 이벤트 · 행사 일정 · 설명을 한 장에 보여 준다.
// 동은 이 기기에만 둔다. 상호·주소를 묻는 화면은 뺐다(2026-12-18 밤) — 고른 동의 예시 가게로 연다. setOwner·setOwnerRegion은 예전에 저장한 가게를 읽으려고 남겨 둔다.
import { useSyncExternalStore } from "react";
import { demo } from "../store";
import type { Pledge, Tier } from "./match";
import { cleanTheme, DATE_RE } from "./theme";
import { alleyCenter, meters, type LatLon } from "./nearby";

const KEY = "gatchi-late-owner";
/** 상호는 이만큼까지 */
export const NAME_MAX = 30;
/** 지역 가운데가 삼청동 골목에서 이보다 멀면 '아직 시범 운영 지역이 아님' */
export const PILOT_M = 1500;

/** region이 있으면 삼청동 밖 상권의 가게 — shop은 regionShopId(cd) */
export type Owner = { name: string; shop: string; region?: { cd: string; cat: string } } & OwnerExtra;
/**
 * 사장님이 직접 적은 것 (2026-12-18) — 이 기기에만 둔다.
 * addr: 고쳐 적은 주소(위치·목록에서 고른 주소가 틀릴 때), detail: 상세 주소(층·호수), pub: 술집(주점·호프·바) 여부
 */
export type OwnerExtra = { addr?: string; detail?: string; pub?: boolean };
export const ADDR_MAX = 60;
/** 술집이면 손익을 이 업종 평균으로 계산한다 (상권분석서비스 업종 이름) */
export const PUB_CAT = "호프-간이주점";
const clean = (x?: OwnerExtra): OwnerExtra => {
  const addr = x?.addr?.trim().slice(0, ADDR_MAX);
  const detail = x?.detail?.trim().slice(0, ADDR_MAX);
  return { ...(addr ? { addr } : {}), ...(detail ? { detail } : {}), ...(x?.pub ? { pub: true } : {}) };
};
/** 화면에 보일 주소 — 고쳐 적은 주소가 있으면 그것, 없으면 base. 상세 주소는 뒤에 붙인다 */
export const ownerAddr = (o: OwnerExtra | null | undefined, base: string) => [o?.addr || base, o?.detail].filter(Boolean).join(" ");
/** 삼청동 밖 상권에서 등록한 가게의 ID (상권마다 이 기기에 한 곳) */
export const regionShopId = (cd: string) => `r-${cd}`;
const isRegion = (v: Owner) => !!v.region && typeof v.region.cd === "string" && typeof v.region.cat === "string" && v.shop === regionShopId(v.region.cd) && demo.seoul.rows.some((r) => r.cd === v.region!.cd);
/** 지역 고르기 후보 — 서울 상권(상권분석서비스 영역)과 그 행정동 */
export type Region = { key: string; name: string; cat: string; lat: number; lon: number };

const get = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && typeof v.name === "string" && (demo.alley.shops.some((s) => s.id === v.shop) || isRegion(v)) ? (v as Owner) : null;
  } catch {
    return null;
  }
};

let state: Owner | null = typeof localStorage === "undefined" ? null : get();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** 가게를 정한다. 상호가 비었거나 골목 가게가 아니면 false */
export function setOwner(name: string, shop: string, extra?: OwnerExtra): boolean {
  const n = name.trim().slice(0, NAME_MAX);
  if (!n || !demo.alley.shops.some((s) => s.id === shop)) return false;
  state = { name: n, shop, ...clean(extra) };
  saveArea(areaOfCd(demo.alley.cd));
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 저장 못 해도 이번 화면에서는 쓴다 */
  }
  emit();
  return true;
}
/** 삼청동 밖 상권의 가게로 정한다 — 상호·업종만 받는다. 상호가 비었거나 모르는 상권이면 false */
export function setOwnerRegion(name: string, cd: string, cat: string, extra?: OwnerExtra): boolean {
  const n = name.trim().slice(0, NAME_MAX);
  const next: Owner = { name: n, shop: regionShopId(cd), region: { cd, cat }, ...clean(extra) };
  if (!n || !isRegion(next)) return false;
  state = next;
  saveArea(areaOfCd(cd));
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 저장 못 해도 이번 화면에서는 쓴다 */
  }
  emit();
  return true;
}
/** 처음부터 다시 — 지역·가게를 다시 묻는다. 삼청동 밖 상권에서 한 약속도 같이 지운다 */
export function clearOwner() {
  state = null;
  regionTiers = null;
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(REGION_KEY);
  } catch {
    /* 없음 */
  }
  emit();
}

// ── 첫 방문에 고른 것 — 이 기기에만 ───────────────────────────────────────────
const START_KEY = "gatchi-late-owner-start";
/** join: 동네 이벤트 참여하기 · lead: 주변 사장님들과 신청하기(대표 신청) · look: (예전 값) 주변 행사 일정 둘러보기 */
export type Start = "join" | "lead" | "look";
/**
 * 첫 페이지에서 고른 것에 딸린 값 — 신청 화면이 이 값으로 열린다. 저장하지 않는다(이번 화면에서만).
 * join: 참여할 테마 묶음(groupKey) 또는 서울시 행사 지역 동참("event") · to: 행사에 맞춘 끝나는 날(YYYY-MM-DD)
 */
export type Intent = { join?: string; from?: string; to?: string };
let intent: Intent = {};
export const intentNow = () => intent;
const readStart = (): Start | null => {
  try {
    const v = localStorage.getItem(START_KEY);
    return v === "join" || v === "lead" || v === "look" ? v : null;
  } catch {
    return null;
  }
};
let start: Start | null = typeof localStorage === "undefined" ? null : readStart();
/** 첫 페이지에서 고른 것을 남긴다. null이면 첫 페이지로 돌아간다 */
export function setStart(v: Start | null, i: Intent = {}) {
  start = v;
  intent = i;
  try {
    if (v === null) localStorage.removeItem(START_KEY);
    else localStorage.setItem(START_KEY, v);
  } catch {
    /* 이번 화면에서만 */
  }
  emit();
}
const sub = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const useStart = (): Start | null => useSyncExternalStore(sub, () => start, () => start);
export const startNow = () => start;

// ── 삼청동 밖 상권의 약속 — 이 기기에만. 삼청동 약속(sync.ts)과 섞이지 않게 따로 둔다 ──────────────
const REGION_KEY = "gatchi-late-region-pledge";
/** theme·perk·mates — 테마 신청: 대표로 적은 테마(필수)·혜택(선택)과, 함께 열기로 합의한 가게 상호 (이 기기에만) */
type RegionPledge = { cd: string; tiers: Tier[]; theme?: string; perk?: string; mates?: string[]; from?: string; to?: string };
/** 함께하는 가게는 이만큼까지 적는다 */
export const MATES_MAX = 7;
/** 삼청동 밖 상권에서 대표가 적은 '함께하는 가게'의 약속 ID */
export const regionMateId = (cd: string, i: number) => `${regionShopId(cd)}-m${i}`;
const readRegion = (): RegionPledge | null => {
  try {
    const v = JSON.parse(localStorage.getItem(REGION_KEY) ?? "null");
    if (!(v && typeof v.cd === "string" && Array.isArray(v.tiers) && v.tiers.every((t: Tier) => typeof t?.until === "number" && typeof t?.minShops === "number"))) return null;
    const theme = typeof v.theme === "string" ? cleanTheme(v.theme) : "";
    const mates = Array.isArray(v.mates) ? cleanMates(v.mates) : [];
    const to = theme && typeof v.to === "string" && DATE_RE.test(v.to) ? v.to : "";
    const from = theme && typeof v.from === "string" && DATE_RE.test(v.from) ? v.from : "";
    const perk = theme && typeof v.perk === "string" ? cleanTheme(v.perk) : "";
    return { cd: v.cd, tiers: v.tiers, ...(theme ? { theme } : {}), ...(perk ? { perk } : {}), ...(theme && mates.length ? { mates } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) };
  } catch {
    return null;
  }
};
const cleanMates = (xs: unknown[]) => [...new Set(xs.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, NAME_MAX)).filter(Boolean))].slice(0, MATES_MAX);
let regionTiers: RegionPledge | null = typeof localStorage === "undefined" ? null : readRegion();
let regionList: Pledge[] = [];
let regionListOf: RegionPledge | null | undefined;
/** 그 상권에서 이 기기가 한 약속 (없으면 빈 목록) — 같은 상태면 같은 배열을 돌려준다 */
function regionPledges(cd: string): Pledge[] {
  if (regionListOf !== regionTiers) {
    regionListOf = regionTiers;
    const r = regionTiers;
    const me = r ? regionShopId(r.cd) : "";
    const group = r?.theme ? { group: { lead: me, theme: r.theme, ...(r.perk ? { perk: r.perk } : {}), ...(r.from ? { from: r.from } : {}), ...(r.to ? { to: r.to } : {}) } } : {};
    // 대표로 신청했으면 합의한 가게도 같은 시각·같은 테마로 함께 올라간다
    regionList = r ? [{ shop: me, tiers: r.tiers, ...group }, ...(r.mates ?? []).map((_, i) => ({ shop: regionMateId(r.cd, i), tiers: r.tiers, ...group }))] : [];
  }
  return regionTiers?.cd === cd ? regionList : NONE;
}
const NONE: Pledge[] = [];
/** 그 상권에서 대표가 적은 함께하는 가게 상호 (regionMateId 순서) */
export const regionMates = (cd: string): string[] => (regionTiers?.cd === cd ? (regionTiers.mates ?? []) : NONE_NAMES);
const NONE_NAMES: string[] = [];
/** 그 상권에서 약속·동참한다 (tiers가 null이면 취소). theme을 주면 테마 신청 — mates는 함께 열기로 합의한 가게 상호, perk은 혜택 한 줄(선택) */
export function setRegionPledge(cd: string, tiers: Tier[] | null, theme?: string, mates: string[] = [], to?: string, perk?: string, from?: string) {
  const t = theme ? cleanTheme(theme) : "";
  const m = t ? cleanMates(mates) : [];
  const k = t && perk ? cleanTheme(perk) : "";
  regionTiers = tiers ? { cd, tiers, ...(t ? { theme: t } : {}), ...(k ? { perk: k } : {}), ...(m.length ? { mates: m } : {}), ...(t && from && DATE_RE.test(from) ? { from } : {}), ...(t && to && DATE_RE.test(to) ? { to } : {}) } : null;
  try {
    if (regionTiers) localStorage.setItem(REGION_KEY, JSON.stringify(regionTiers));
    else localStorage.removeItem(REGION_KEY);
  } catch {
    /* 이번 화면에서만 */
  }
  emit();
}
export function useRegionPledges(cd: string): Pledge[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => regionPledges(cd),
    () => NONE,
  );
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

// ── 가게가 있는 동 — 첫 페이지 1단계에서 묻는다. 이 기기에만 ───────────────────────────
/** 동 하나 — cd는 그 동을 대표하는 상권(외식 점포가 가장 많은 곳). 손익·그래프·행사 목록의 기준이다 */
export type Dong = { key: string; name: string; cat: string; gu: string; lat: number; lon: number; cd: string; n: number; stores: number };
/** 서울 저녁 외식 상권이 있는 행정동 (구 + 동으로 나눈다 — 이름이 같은 동이 있다) */
export const dongs: Dong[] = (() => {
  const by = new Map<string, { d: Dong; top: number }>();
  for (const r of rows) {
    const key = `${r.gu} ${r.dong}`;
    const x = by.get(key) ?? { d: { key, name: r.dong, cat: r.gu, gu: r.gu, lat: r.lat, lon: r.lon, cd: r.cd, n: 0, stores: 0 }, top: -1 };
    x.d.n++;
    x.d.stores += r.stores;
    // 시범 골목(삼청동)이 있는 동은 그 상권이 대표다
    const w = r.cd === demo.alley.cd ? Infinity : r.stores;
    if (w > x.top) (x.top = w), (x.d.cd = r.cd), (x.d.lat = r.lat), (x.d.lon = r.lon);
    by.set(key, x);
  }
  return [...by.values()].map((x) => x.d);
})();
/** 사장님이 고른 동 */
export type Area = { dong: string; gu: string; cd: string };
const AREA_KEY = "gatchi-late-owner-area";
const validArea = (v: unknown): v is Area => {
  const a = v as Area | null;
  return !!a && typeof a.dong === "string" && typeof a.gu === "string" && rows.some((r) => r.cd === a.cd && r.gu === a.gu && r.dong === a.dong);
};
/** 그 상권이 있는 동 */
export function areaOfCd(cd: string): Area | null {
  const r = rows.find((x) => x.cd === cd);
  return r ? { dong: r.dong, gu: r.gu, cd } : null;
}
/** 그 동의 다른 상권들 (대표 상권 포함) — 그래프에서 이 동만 밝힐 때 쓴다 */
export const cdsOf = (a: Area) => rows.filter((r) => r.gu === a.gu && r.dong === a.dong).map((r) => r.cd);
let area: Area | null = (() => {
  if (typeof localStorage === "undefined") return null;
  try {
    const v = JSON.parse(localStorage.getItem(AREA_KEY) ?? "null");
    return validArea(v) ? { dong: v.dong, gu: v.gu, cd: v.cd } : null;
  } catch {
    return null;
  }
})();
function saveArea(a: Area | null) {
  area = a;
  try {
    if (a) localStorage.setItem(AREA_KEY, JSON.stringify(a));
    else localStorage.removeItem(AREA_KEY);
  } catch {
    /* 이번 화면에서만 */
  }
}
/** 가게가 있는 동을 정한다 (null이면 다시 묻는다) */
export function setArea(a: Area | null) {
  saveArea(a && validArea(a) ? { dong: a.dong, gu: a.gu, cd: a.cd } : null);
  emit();
}
export const areaNow = () => area;
export const useOwnerArea = (): Area | null => useSyncExternalStore(sub, () => area, () => area);

/** 이 지역이 시범 운영(삼청동 골목) 안인가 */
export const inPilot = (p: LatLon) => meters(p, alleyCenter) <= PILOT_M;
/** 이 지점에서 가장 가까운 상권 (동 이름·내 위치로 골랐을 때 그 상권으로 등록한다) */
export function nearestRow(p: LatLon) {
  let best = rows[0], d = Infinity;
  for (const r of rows) {
    const m = meters(p, r);
    if (m < d) (best = r), (d = m);
  }
  return { row: best, m: d };
}

/** 골목 가게를 이 지점에서 가까운 순으로 */
export const shopsNear = (p: LatLon) =>
  demo.alley.shops.map((s) => ({ s, m: meters(p, s) })).sort((a, b) => a.m - b.m);
