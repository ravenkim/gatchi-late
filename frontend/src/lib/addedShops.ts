// 공공 데이터 가게(음식점 인허가)와 사장님이 넣어 더한 가게 (2026-12-19 요청
//   "가져온 데이터와 사장님들이 올린 데이터 구분해서 볼 수 있게" · "사장님이 입력했는데 해당 가게가 안 보이면 데이터에 추가 자동으로").
//
// 공공 데이터 — 삼청동 83곳(demo.json, 종로구 인허가) · 성수동 1,968곳(data/public-shops/seongsu.json, 성동구 인허가). 3D '공공 데이터 가게' 층(기본 꺼짐).
// 사장님이 가게 추가에서 적은 주소를 공공 데이터에서 찾는다:
//   · 같은 도로명주소가 있으면 그 자리(src "public")
//   · 없으면 이 기기 지도 데이터에 그 가게를 더한다(src "owner") — 자리는 같은 길에서 번지가 가장 가까운 공공 데이터 가게, 그 길이 없으면 대표 가게 자리(approx)
// 삼청동은 약속이 골목 가게 ID로 묶이므로 더한 가게를 골목 가게 목록(demo.alley.shops)에도 넣는다(로컬 모드만 — 방 모드는 서버가 모르는 가게라 넣지 않는다).
// 모두 이 기기 localStorage에만 둔다. 서버로 보내지 않는다.
import { useMemo, useSyncExternalStore } from "react";
import demo from "../data/demo.json";
import publicIndex from "../data/public-shops/index.json";
import type { LatLon } from "./nearby";

export type PublicShop = { id: string; addr: string; kind: string; lat: number; lon: number };
type AlleyShop = (typeof demo.alley.shops)[number];
/** 사장님이 적은 주소의 자리 */
export type Placed = LatLon & { addr: string; src: "public" | "owner"; /** 같은 길 가까운 번지·대표 가게 자리로 잡은 대략 위치 */ approx?: true; name?: string; kind?: string; /** 삼청동 골목 가게 목록에 더한 ID */ id?: string };

const KEY = "gatchi-late-added-shops";
type Saved = { placed: Record<string, Placed> };

/** "서울 성동구 성수이로 78, 2층" · "성수이로78" → "성수이로 78" (도로명 + 건물번호). 못 읽으면 "" */
export function normAddr(a: string): string {
  const m = a.replace(/\s+/g, " ").match(/([가-힣A-Za-z0-9]+(?:로|길))\s?(\d+(?:-\d+)?)/);
  return m ? `${m[1]} ${m[2]}` : "";
}
const roadOf = (k: string) => k.split(" ")[0];
const numOf = (k: string) => Number(k.split(" ")[1]?.split("-")[0] ?? NaN);

// ── 공공 데이터 ──
/** 삼청동 골목 가게 중 원래 공공 데이터인 것 (더한 가게를 넣기 전) */
const SAM_PUBLIC: PublicShop[] = demo.alley.shops.map(({ id, addr, kind, lat, lon }) => ({ id, addr, kind, lat, lon }));
let seongsu: PublicShop[] | null = null;
/** 성수동 공공 데이터 — 처음 쓸 때 받는다(약 210KB) */
export async function seongsuShops(): Promise<PublicShop[]> {
  if (!seongsu) seongsu = (await import("../data/public-shops/seongsu.json")).default.shops;
  return seongsu;
}
export const SEONGSU_PUBLIC_SOURCE = "서울시 성동구 일반·휴게음식점 인허가";
export const SAMCHEONG_PUBLIC_SOURCE = "서울시 종로구 일반·휴게음식점 인허가";
export const SAMCHEONG_PUBLIC_N = SAM_PUBLIC.length;
/** 성수동 공공 데이터 가게 수 (data/public-shops/index.json — 큰 파일을 받지 않고 글자에 쓴다) */
export const SEONGSU_PUBLIC_N = publicIndex.seongsu.n;

/** 이 3D 지역의 공공 데이터 가게 (삼청로는 장면이 골목 가게로 따로 그린다) */
export async function publicShopsOf(areaKey: string): Promise<PublicShop[]> {
  return areaKey === "seongsu" ? seongsuShops() : [];
}

// ── 이 기기에 둔 자리 ──
const read = (): Saved => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const placed = v && typeof v.placed === "object" && v.placed ? (v.placed as Record<string, Placed>) : {};
    for (const [k, p] of Object.entries(placed)) if (!(typeof p?.lat === "number" && typeof p?.lon === "number" && (p.src === "public" || p.src === "owner"))) delete placed[k];
    return { placed };
  } catch {
    return { placed: {} };
  }
};
let saved: Saved = typeof localStorage === "undefined" ? { placed: {} } : read();
const subs = new Set<() => void>();
function write(next: Saved) {
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* 이번 화면에서만 */
  }
  subs.forEach((f) => f());
}

// 삼청동에 더한 가게를 골목 가게 목록에 넣는다 — store.ts가 이 파일을 먼저 불러 shopById에도 들어간다
const ALLEY_ADDED = new Set<string>();
function pushAlley(p: Placed) {
  if (!p.id || ALLEY_ADDED.has(p.id)) return;
  const s: AlleyShop = { id: p.id, addr: p.addr, cat: "기타", kind: p.kind || "음식점", lat: p.lat, lon: p.lon };
  demo.alley.shops.push(s);
  ALLEY_ADDED.add(p.id);
}
for (const p of Object.values(saved.placed)) pushAlley(p);
/** 사장님이 넣어 더한 삼청동 골목 가게인가 */
export const isAddedShop = (id: string) => ALLEY_ADDED.has(id);

/** 적은 주소의 자리 — 이 기기에 둔 것만(먼저 placeShop으로 찾아 둔다) */
export function placeOf(addr?: string): Placed | undefined {
  const k = addr ? normAddr(addr) : "";
  return k ? saved.placed[k] : undefined;
}
/** 사장님이 더한 가게(공공 데이터에 없던 것) — 3D 공공 데이터 층에 따로 칠한다 */
export function useAddedShops(): Placed[] {
  const s = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => saved,
    () => saved,
  );
  return useMemo(() => Object.values(s.placed).filter((p) => p.src === "owner"), [s]);
}

/** 공공 데이터에서 주소를 찾고, 없으면 같은 길 가까운 번지(또는 near) 자리로 더할 자리를 만든다 */
function locate(key: string, pool: PublicShop[], near?: LatLon): Omit<Placed, "addr" | "name" | "kind"> | null {
  const hit = pool.find((s) => normAddr(s.addr) === key);
  if (hit) return { lat: hit.lat, lon: hit.lon, src: "public" };
  const road = roadOf(key), n = numOf(key);
  const same = pool.filter((s) => roadOf(normAddr(s.addr)) === road && Number.isFinite(numOf(normAddr(s.addr))));
  if (same.length && Number.isFinite(n)) {
    const best = same.reduce((a, b) => (Math.abs(numOf(normAddr(b.addr)) - n) < Math.abs(numOf(normAddr(a.addr)) - n) ? b : a));
    return { lat: best.lat, lon: best.lon, src: "owner", approx: true };
  }
  return near ? { lat: near.lat, lon: near.lon, src: "owner", approx: true } : null;
}

/** 삼청동 골목(로컬 모드) — 적은 주소가 골목 가게에 없으면 그 가게를 골목 가게 목록에 더하고 그 가게를 돌려준다.
 *  주소를 못 읽으면 null (도로명 + 건물번호가 있어야 한다) */
export function addAlleyShop(addr: string, kind: string, name: string, near?: LatLon): AlleyShop | null {
  const key = normAddr(addr);
  if (!key) return null;
  const old = saved.placed[key];
  if (old?.id) return demo.alley.shops.find((s) => s.id === old.id) ?? null;
  const at = locate(key, SAM_PUBLIC, near);
  if (!at) return null;
  const p: Placed = { ...at, src: "owner", addr: key, ...(name ? { name } : {}), ...(kind ? { kind } : {}), id: `add-${Date.now().toString(36)}` };
  pushAlley(p);
  write({ placed: { ...saved.placed, [key]: p } });
  return demo.alley.shops.find((s) => s.id === p.id) ?? null;
}

/** 삼청동 밖(성수 등) — 적은 주소의 자리를 공공 데이터에서 찾아 두고, 없으면 사장님이 넣은 가게로 더한다. 자리를 못 잡으면 아무것도 하지 않는다 */
export async function placeShop(addr: string, kind: string, name: string, near?: LatLon): Promise<Placed | null> {
  const key = normAddr(addr);
  if (!key) return null;
  if (saved.placed[key]) return saved.placed[key];
  const pool = [...SAM_PUBLIC, ...(await seongsuShops())];
  const at = locate(key, pool, near);
  if (!at) return null;
  const p: Placed = { ...at, addr: key, ...(name ? { name } : {}), ...(kind ? { kind } : {}) };
  write({ placed: { ...saved.placed, [key]: p } });
  return p;
}
