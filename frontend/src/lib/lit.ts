// 켜짐 = 성립 + 서울시 승인 (2026-12-18 밤, 요청 "기능도 승인하면 열리게").
//   성립: 대표 포함 MIN_TEAMS곳이 테마로 묶이면 사장님들끼리 정해진다(lib/match.ts resolve — 계산은 그대로).
//   승인: 성립한 테마 묶음은 서울시가 승인해야 손님 화면·관제·발표 화면에 켜진다. 반려·대기 중이면 켜지지 않는다.
//   왜: 실제 사업에서는 참여 업체 조건(업종·위생·영업 신고 등)이 생길 수 있어, 서울시가 확인한 뒤 공개한다.
// 예외: 테마 없이 서울시 행사 지역에 동참한 가게(minShops 1)는 행사가 이미 서울시 것이라 승인 없이 바로 켜진다.
// 예시: 성수·삼청동 예시 묶음(lib/seongsuDemo.ts)은 이미 승인된 것으로 본다(승인 대기 예시는 빼고).
//       처음부터 켜져 있던 23시 시드 묶음(야식 골목)은 2026-12-19에 뺐다 — 좌표가 없어 지도에 안 나오고 예시 표시도 없었다.
//       24시 예시 묶음(맥주의 거리)은 3곳이 모집 중이라, 한 곳이 더 함께하면 승인 대기로 올라온다.
import { useMemo } from "react";
import { demo } from "../store";
import { approvalKey, useApprovals, type Decision } from "./approvals";
import { resolve, type Pledge, type Result } from "./match";
import { kstDate } from "./events";
import { groupOf } from "./theme";
import { demoPledges, DEMO_CDS, DEMO_GROUPS } from "./seongsuDemo";

const A = demo.alley;
type Tagged = Pledge & { by?: "seed" | "guest" | "bot" };

/** 처음부터 승인된 예시 신청 */
export const PRE_APPROVED: ReadonlySet<string> = new Set([
  ...DEMO_GROUPS.filter((g) => !g.pending).map((g) => approvalKey(g.cd, g.group)),
]);

/** 이 신청의 처리 상태 — 처리 기록이 먼저, 없으면 예시는 승인, 나머지는 undefined(대기·모집 중) */
export const decisionOf = (key: string, approvals: Record<string, Decision>): Decision["state"] | undefined => approvals[key]?.state ?? (PRE_APPROVED.has(key) ? "ok" : undefined);

/** 이 약속이 켜져도 되나 — 테마 없이 연 가게(행사 지역 동참)는 그대로, 테마 묶음은 승인됐을 때만 */
export function approved(p: Tagged, approvals: Record<string, Decision>, cd: string = A.cd): boolean {
  const g = groupOf(p);
  return !g || decisionOf(approvalKey(cd, g), approvals) === "ok";
}

/** 켜진 가게 → 마감 시각. 성립(resolve)한 가게 가운데 승인된 묶음만 남긴다 */
export function litOf(pledges: readonly Tagged[], approvals: Record<string, Decision>, cd: string = A.cd): Result {
  const r = resolve([...pledges]);
  // 기간 첫날이 아직 안 왔으면 오늘 밤에는 켜지지 않는다(2026-12-18 밤 — 첫날 고르기)
  const today = kstDate(Date.now());
  for (const p of pledges) if (r.has(p.shop) && (!approved(p, approvals, cd) || (groupOf(p)?.from ?? "") > today)) r.delete(p.shop);
  return r;
}

/** 화면용 — 승인 기록이 바뀌면 다시 계산한다 */
export function useLit(pledges: readonly Tagged[], cd: string = A.cd): Result {
  const approvals = useApprovals();
  return useMemo(() => litOf(pledges, approvals, cd), [pledges, approvals, cd]);
}

/** 예시 상권(성수·삼청동)마다 켜진 가게 → 마감 시각 (lib/seongsuDemo.ts). 켜진 가게가 없는 상권은 넣지 않는다 */
export function demoLitOf(approvals: Record<string, Decision>): Map<string, Result> {
  const out = new Map<string, Result>();
  for (const cd of DEMO_CDS) {
    const r = litOf(demoPledges(cd), approvals, cd);
    if (r.size) out.set(cd, r);
  }
  return out;
}
