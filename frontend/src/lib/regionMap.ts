// 삼청동 밖 상권의 3D 지도 — 첫 사장님이 신청하는 순간 그 기기의 브라우저가 만든다(2026-12-18, 요청 "첫 사장님이 신청하면 지도가 만들어지게").
// 서울시 관제 '골목 추가'와 같은 방식·같은 저장소다: 건물·도로는 OpenStreetMap, 지형은 AWS (twin/areaBuild.ts) → 이 기기 IndexedDB (twin/customAreas.ts).
// 우리 서버는 거치지 않는다. 만들지 못해도(지도 서버가 붐빌 때) 신청은 그대로 남는다.
import { useSyncExternalStore } from "react";
import { customAreas, saveCustom } from "../twin/customAreas";
import type { Place } from "./place";

/** 상권의 3D 지역 코드 — 관제 주소 #/twin?area=S<상권 코드> */
export const areaCode = (cd: string) => `S${cd}`;
export type MapJob = "idle" | "building" | "failed";

const jobs = new Map<string, MapJob>();
const subs = new Set<() => void>();
const set = (cd: string, j: MapJob) => {
  jobs.set(cd, j);
  subs.forEach((f) => f());
};

export const hasMap = (cd: string) => customAreas().some((a) => a.code === areaCode(cd));

/** 이 상권 지도가 없으면 만든다. 이미 있거나 만드는 중이면 아무것도 하지 않는다 */
export async function ensureMap(p: Place): Promise<void> {
  if (p.pilot || hasMap(p.cd) || jobs.get(p.cd) === "building") return;
  set(p.cd, "building");
  try {
    const { buildArea } = await import("../twin/areaBuild");
    const built = await buildArea({ key: `c-${areaCode(p.cd)}`, code: areaCode(p.cd), name: p.name, center: p.center });
    await saveCustom(built, "owner");
    set(p.cd, "idle");
  } catch {
    set(p.cd, "failed");
  }
}

export function useMapJob(cd: string): MapJob {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => jobs.get(cd) ?? "idle",
    () => "idle" as MapJob,
  );
}
