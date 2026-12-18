// 관제에서 추가한 3D 지역 — 이 기기에만 둔다. 목록은 localStorage, 건물·지형 데이터(수백 KB)는 IndexedDB.
// 막혀 있으면(사생활 보호 창 등) 이번 화면에서만 메모리에 둔다. 서버로 보내지 않는다.
import { useSyncExternalStore } from "react";
import type { AreaData } from "./scene";
import type { Area3D } from "./areas";
import type { BuiltArea } from "./areaBuild";

/** 추가한 지역 — 미리 만든 지역(index.json)과 같은 꼴 + 추가한 표시 */
/** by: "owner" — 서울시가 고른 곳이 아니라, 그 상권 첫 사장님이 신청할 때 자동으로 만들어진 지도 (lib/regionMap.ts) */
export type CustomArea = Area3D & { custom: true; flat?: boolean; fetched?: string; by?: "owner" };

const LIST_KEY = "gatchi.city.areas";
const DB = "gatchi-areas", STORE = "areas";
const mem = new Map<string, AreaData>();
const subs = new Set<() => void>();

function readList(): CustomArea[] {
  try {
    const v = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((a) => a && typeof a.key === "string" && typeof a.code === "string" && a.bbox) : [];
  } catch {
    return [];
  }
}
let list: CustomArea[] = typeof localStorage === "undefined" ? [] : readList();
function setList(next: CustomArea[]) {
  list = next;
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(next));
  } catch {
    /* 이번 화면에서만 */
  }
  subs.forEach((f) => f());
}

function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    if (typeof indexedDB === "undefined") return no(new Error("IndexedDB 없음"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((ok, no) => {
    const req = run(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => ok(req.result as T);
    req.onerror = () => no(req.error);
  });
}

export const customAreas = () => list;
export function useCustomAreas(): CustomArea[] {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => list,
    () => list,
  );
}

/** 추가한 지역의 3D 데이터 */
export async function loadCustom(key: string): Promise<AreaData | undefined> {
  if (mem.has(key)) return mem.get(key);
  if (!list.some((a) => a.key === key)) return undefined;
  const d = await idb<AreaData | undefined>("readonly", (s) => s.get(key)).catch(() => undefined);
  if (d) mem.set(key, d);
  return d;
}

/** 만든 지역을 저장하고 목록 맨 뒤에 더한다 (같은 곳이면 바꾼다) */
export async function saveCustom(a: BuiltArea, by?: "owner"): Promise<CustomArea> {
  mem.set(a.key, a);
  await idb("readwrite", (s) => s.put(a, a.key)).catch(() => undefined);
  const row: CustomArea = { key: a.key, code: a.code, name: a.name, bbox: a.bbox, buildings: a.buildings.attribution, custom: true, flat: a.flat, fetched: a.fetched, ...(by ? { by } : {}) };
  setList([...list.filter((x) => x.key !== a.key), row]);
  return row;
}

export async function removeCustom(key: string) {
  mem.delete(key);
  setList(list.filter((x) => x.key !== key));
  await idb("readwrite", (s) => s.delete(key)).catch(() => undefined);
}
