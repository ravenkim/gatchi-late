// 오늘 밤 켜진 상권 목록 — 사장님들이 테마로 묶어 신청하고 서울시가 승인해 켜진 곳 (2026-12-18 밤)
// 삼청동(실제 약속 + 예시 1묶음) · 이 기기 사장님이 연 삼청동 밖 상권 · 성수 예시 3묶음(성수역 2 · 성수동카페거리 1)(lib/seongsuDemo.ts).
// 쓰는 곳: 관제 맨 위 '지금 켜진 상권'(screens/TwinArea.tsx LitAreas, 요청 "맨 위쪽에 활성화된곳 리스트로 볼수 있게하고 클릭하면 넘어가게끔")
//         · 서울시 팝업 공고 '① 활성화된 상권 보기'(screens/SeoulPopup.tsx CityFlow)
import { useMemo } from "react";
import { demo } from "../store";
import { useSync } from "../sync";
import { useApprovals } from "./approvals";
import { kstDate } from "./events";
import { demoLitOf, litOf } from "./lit";
import type { Result } from "./match";
import { useOwner, useRegionPledges } from "./owner";
import { areaCode } from "./regionMap";
import { DEMO_GROUPS, demoPledges } from "./seongsuDemo";
import { dayLabel, periodDays, themeGroups, type ThemeGroup } from "./theme";

const demoGroupArea = (cd: string) => DEMO_GROUPS.find((g) => g.cd === cd)!.area;

const A = demo.alley;
const rowOf = (cd: string) => demo.seoul.rows.find((r) => r.cd === cd);
const short = (name: string) => name.replace(/\(.*\)$/, "");
/** 행정동 → 동 단위 이름: 성수2가3동 · 성수1가1동 → 성수동, 삼청동 → 삼청동 */
export const dongUnit = (dong: string) => dong.replace(/\d[\d·]*(가[\d·]*)?동$/, "동");

/** area: 관제 3D 지역 코드("samcheong" · S<상권> · 핫플 POI…) · spot: 그 3D에서 날아갈 상권 · demo: 지어낸 예시 */
export type LitArea = { cd: string; name: string; gu: string; /** 법정동 단위 이름 — 성수2가3동 → 성수동 (관제 목록을 동 단위로 묶을 때) */ dong: string; themes: string[]; shops: number; until: number; area: string; spot?: string; demo?: true };

export function useLitAreas(): LitArea[] {
  const sync = useSync();
  const owner = useOwner();
  const myCd = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myCd);
  const approvals = useApprovals();
  return useMemo(() => {
    const today = kstDate(Date.now());
    /** 테마 한 줄 — 기간을 정했으면 끝나는 날까지 */
    const themeText = (g: ThemeGroup) => (periodDays(g.to, today, g.from) > 1 ? `${g.theme} (${dayLabel(g.to!)}까지)` : g.theme);
    const themesOf = (pledges: Parameters<typeof themeGroups>[0], lit: Result) => themeGroups(pledges, lit).filter((g) => g.lit > 0).map(themeText);
    const out: LitArea[] = [];
    const lit = litOf(sync.pledges, approvals);
    const demos = demoLitOf(approvals);
    // 삼청동 — 실제 약속 + 예시 묶음(테마 뒤에 "· 예시")
    const samDemo = demos.get(A.cd) ?? new Map<string, number>();
    const samThemes = [...themesOf(sync.pledges, lit), ...themesOf(demoPledges(A.cd), samDemo).map((t) => `${t} · 예시`)];
    if (lit.size + samDemo.size > 0) out.push({ cd: A.cd, name: A.name, gu: A.gu, dong: "삼청동", themes: samThemes, shops: lit.size + samDemo.size, until: Math.max(...lit.values(), ...samDemo.values()), area: "samcheong" });
    const mine = myCd ? litOf(regionPledges, approvals, myCd) : new Map();
    const row = rowOf(myCd);
    if (mine.size > 0 && row) out.push({ cd: myCd, name: short(row.name), gu: row.gu, dong: dongUnit(row.dong), themes: themesOf(regionPledges, mine), shops: mine.size, until: Math.max(...mine.values()), area: areaCode(myCd) });
    for (const [cd, r] of demos) {
      const rw = rowOf(cd);
      if (!rw || cd === myCd || cd === A.cd) continue;
      out.push({ cd, name: short(rw.name), gu: rw.gu, dong: dongUnit(rw.dong), themes: themesOf(demoPledges(cd), r), shops: r.size, until: Math.max(...r.values()), area: demoGroupArea(cd), spot: cd, demo: true });
    }
    return out;
  }, [sync.pledges, approvals, myCd, regionPledges]);
}
