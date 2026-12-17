// 집(가까운 지하철역) — 일반 사용자가 처음 올 때 반디가 묻는다. 막차를 '집 방향'으로 계산하는 데만 쓴다.
// 계정 없이 이 기기 localStorage에만 둔다(서버로 보내지 않는다). '나중에'를 누르면 막차를 켤 때 다시 묻는다.
import { useSyncExternalStore } from "react";
import { allStations, cleanStation } from "./transit";

const HOME_KEY = "gatchi-late-home";
const SKIP_KEY = "gatchi-late-home-later";
/** 예전 '어디로 가세요?' 최근 목적지 — 첫 번째를 집으로 옮겨 온다 */
const OLD_DEST_KEY = "gatchi-late-recent-dest";

export type HomeState = { home: string | null; later: boolean };

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* 저장 못 해도 이번 화면에서는 쓴다 */
  }
};

function read(): HomeState {
  let home = get(HOME_KEY);
  if (!home) {
    try {
      const old = JSON.parse(get(OLD_DEST_KEY) ?? "[]");
      if (Array.isArray(old) && typeof old[0] === "string") home = old[0];
    } catch {
      /* 없음 */
    }
  }
  return { home: home && allStations[home] ? home : null, later: get(SKIP_KEY) === "1" };
}

let state: HomeState = typeof localStorage === "undefined" ? { home: null, later: false } : read();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** 집 역을 정한다. 모르는 역 이름이면 false */
export function setHome(name: string): boolean {
  const n = cleanStation(name);
  if (!allStations[n]) return false;
  put(HOME_KEY, n);
  put(SKIP_KEY, null);
  state = { home: n, later: false };
  emit();
  return true;
}
/** '나중에' — 지역 고르기로 넘어가고, 막차를 켤 때 다시 묻는다 */
export function homeLater() {
  put(SKIP_KEY, "1");
  state = { ...state, later: true };
  emit();
}
export function clearHome() {
  put(HOME_KEY, null);
  state = { home: null, later: state.later };
  emit();
}

export const homeNow = () => state;

export function useHome(): HomeState {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}
