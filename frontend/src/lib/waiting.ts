// 서울시 '신청 승인' 탭 배지 — 승인 대기 중인 신청 수 (2026-12-19 요청 "신청 승인에 빨간 동그라미 추가, 삼청동 신청 볼 수 있게끔")
// 승인 대기 = 대표 포함 4곳이 모여 성립했는데(resolve) 아직 승인·반려 기록이 없는 테마 묶음. 셈은 screens/SeoulApprove.tsx '신청 내역'과 같다.
// 삼청동(실제 약속) · 이 기기 사장님이 연 상권 · 예시 묶음(lib/seongsuDemo.ts — 승인 대기 예시는 삼청동 '달빛 찻집 골목').
import { useMemo } from "react";
import { demo } from "../store";
import { useSync } from "../sync";
import { approvalKey, useApprovals } from "./approvals";
import { decisionOf } from "./lit";
import { resolve, type Pledge } from "./match";
import { useOwner, useRegionPledges } from "./owner";
import { DEMO_CDS, demoPledges } from "./seongsuDemo";
import { themeGroups } from "./theme";

export function useWaitingCount(): number {
  const sync = useSync();
  const owner = useOwner();
  const myCd = owner?.region ? (owner.region.cd ?? "") : "";
  const regionPledges = useRegionPledges(myCd);
  const approvals = useApprovals();
  return useMemo(() => {
    let n = 0;
    const count = (pledges: readonly Pledge[], cd: string) => {
      for (const g of themeGroups(pledges, resolve([...pledges]))) if (g.lit > 0 && !decisionOf(approvalKey(cd, g), approvals)) n++;
    };
    count(sync.pledges, demo.alley.cd);
    if (myCd) count(regionPledges, myCd);
    for (const cd of DEMO_CDS) if (cd !== myCd) count(demoPledges(cd), cd);
    return n;
  }, [sync.pledges, regionPledges, myCd, approvals]);
}
