// 내 위치 — 손님이 버튼을 눌렀을 때만 묻고, 이 브라우저 메모리 안에서만 쓴다.
// 서버로 보내지 않고 저장하지도 않는다(새로고침하면 잊음). 설계: docs/screens.md §5.6
import { useSyncExternalStore } from "react";
import { distLabel, walkMin, type LatLon } from "./nearby";

export type GeoStatus = "off" | "asking" | "on" | "denied" | "unavailable" | "outside";
export type Geo = { status: GeoStatus; pos?: LatLon & { acc: number } };

/** 서울 대략 범위 — 밖이면 내 위치 대신 삼청동 골목을 기준으로 둔다 */
const SEOUL = { south: 37.41, north: 37.72, west: 126.76, east: 127.19 };
export const inSeoul = (p: LatLon) => p.lat >= SEOUL.south && p.lat <= SEOUL.north && p.lon >= SEOUL.west && p.lon <= SEOUL.east;

let state: Geo = { status: "off" };
const subs = new Set<() => void>();
function set(next: Geo) {
  state = next;
  for (const f of subs) f();
}

/** 위치 묻기 — 반드시 사용자가 누른 뒤에만 부른다 */
export function locate() {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return set({ status: "unavailable" });
  set({ status: "asking" });
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) };
      set(inSeoul(pos) ? { status: "on", pos } : { status: "outside" });
    },
    (e) => set({ status: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable" }),
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
  );
}
export const forget = () => set({ status: "off" });

export function useGeo(): Geo {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}

/** 거리 기준점 — 내 위치를 쓸 수 있으면 내 위치, 아니면 undefined(= 삼청동 골목) */
export const myCenter = (g: Geo): LatLon | undefined => (g.status === "on" ? g.pos : undefined);

/** "걸어서 12분" · 30분이 넘으면 "3.4km" */
export const howFar = (m: number) => (walkMin(m) <= 30 ? `걸어서 ${walkMin(m)}분` : distLabel(m));
