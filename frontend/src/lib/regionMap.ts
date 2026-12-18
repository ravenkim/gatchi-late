// 삼청동 밖 상권의 3D 지도 — 첫 사장님이 신청하는 순간 그 기기의 브라우저가 만든다(2026-12-18, 요청 "첫 사장님이 신청하면 지도가 만들어지게").
// 서울시 관제 '골목 추가'와 같은 방식·같은 저장소다: 건물·도로는 OpenStreetMap, 지형은 AWS (twin/areaBuild.ts) → 이 기기 IndexedDB (twin/customAreas.ts).
// 우리 서버는 거치지 않는다. 만들지 못해도(지도 서버가 붐빌 때) 신청은 그대로 남는다.
// 2026-12-18 밤: 네모 상자 대신 신청한 가게 둘레의 둥근 받침대로 만든다(요청 "신청한 가게 반경으로, 원 모양으로").
// 삼청동 밖 가게는 좌표가 없어 대표 가게 자리 = 상권 가운데로 잡고, 한 테마로 묶이는 거리(MATE_RADIUS_M)에 둘레 여유를 더한 반지름이다.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { customAreas, saveCustom } from "../twin/customAreas";
import { useApprovals } from "./approvals";
import { litOf } from "./lit";
import { useOwner, useRegionPledges } from "./owner";
import { placeOf, type Place } from "./place";
import { MATE_RADIUS_M } from "./theme";

/** 상권의 3D 지역 코드 — 관제 주소 #/twin?area=S<상권 코드> */
export const areaCode = (cd: string) => `S${cd}`;
export type MapJob = "idle" | "building" | "failed";
/** 둥근 지도 반지름(m) — 묶음 거리 260m + 둘레 동네가 보이게 140m */
export const MAP_RADIUS_M = MATE_RADIUS_M + 140;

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
    const built = await buildArea({ key: `c-${areaCode(p.cd)}`, code: areaCode(p.cd), name: p.name, center: p.center, radius: MAP_RADIUS_M });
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

/** 이 기기 사장님의 삼청동 밖 상권이 서울시 승인으로 켜지면 그 상권 3D 지도를 만든다 — 어느 화면에 있든.
 *  왜: 예전에는 사장님 신청 화면이 열려 있을 때만 만들어서, 서울시 화면에서 승인하고 바로 관제로 가면 지도가 없었다
 *  (2026-12-18 밤 "관제에 성수동 3D 지도가 사라졌어"). 앱 틀(app/Shell.tsx)에서 한 번 부른다. 실패하면 사장님 화면 버튼으로 다시 만든다 */
export function useLitRegionMap(): void {
  const cd = useOwner()?.region?.cd ?? "";
  const pledges = useRegionPledges(cd);
  const approvals = useApprovals();
  const on = useMemo(() => !!cd && litOf(pledges, approvals, cd).size > 0, [cd, pledges, approvals]);
  const job = useMapJob(cd);
  useEffect(() => {
    if (!on || job !== "idle" || hasMap(cd)) return;
    const p = placeOf(cd);
    if (p) void ensureMap(p);
  }, [on, job, cd]);
}
