// 지금 켜진 상권 기준 예상 성장 — 서울시 상권 분석 탭 맨 위 (2026-12-19 요청 "지금 활성화된 곳 기준으로 계산해서 가장 위에 얼마나 예상되는지 성장")
// 켜진 가게(성립 + 서울시 승인, lib/lit.ts)마다 사장님 손익과 같은 식(lib/model.ts extension)으로 21시 → 그 가게 마감까지 더 파는 매출을 더한다.
//   · 같이 연 가게 수 = 그 상권에서 켜진 가게 수 (같이 열수록 밤 전환 비율이 오른다, AGGLO)
//   · 업종: 삼청동 실제 가게는 인허가 업종, 예시 가게는 종류·파는 것으로 고른 업종(없으면 그 상권 대표 업종)
//   · 그 동 상권 전체(그 동의 모든 상권 × 업종별 점포 수)의 평소 하루 매출(11~21시, lib/daySales.ts) 대비 몇 % 더
//     (2026-12-19 요청 "성수 전체를 놓고 봤을 때 하루치 기준으로" — 켜진 가게만 나누면 가게 수와 상관없이 커 보였다) · 1년 매일 이어가면 · 옮겨 온 몫(DISPLACEMENT.evidence)을 뺀 순증 · 세금·일자리(economy)
// 삼청동 · 이 기기 사장님이 연 상권 · 예시 묶음(성수·삼청동)을 모두 넣는다 — 화면에 "예시 포함"을 밝힌다.
import { useMemo } from "react";
import { shopById, demo } from "../store";
import { useSync } from "../sync";
import { useApprovals } from "./approvals";
import { usualDaySales } from "./daySales";
import { demoLitOf, litOf } from "./lit";
import type { Result } from "./match";
import { DISPLACEMENT, economy, extension, netOf, type Economy } from "./model";
import { useOwner, useRegionPledges } from "./owner";
import { PILOT, placeOf, topCat, type Place } from "./place";
import { demoShopById } from "./seongsuDemo";
import { dongUnit } from "./litAreas";

/** 연장영업을 시작하는 시각 — 사장님 화면 예시와 같다(평소 21시에 닫는 가게) */
const CLOSE = 21;
/** 예시 가게의 업종 — 상권분석서비스 업종 이름으로 */
const DEMO_CAT: Record<string, string> = { 한식: "한식음식점", 양식: "양식음식점", 일식: "일식음식점", 중식: "중식음식점", 카페: "커피-음료", 찻집: "커피-음료", "제과·디저트": "제과점" };

/** 숫자 묶음 — 전체 또는 한 동 */
export type GrowthNums = {
  shops: number;
  demo: boolean;
  night: number;
  /** 켜진 가게들의 평소 하루 매출 합 */
  usual: number;
  /** 그 동 상권 전체 음식점 점포 수 · 평소 하루 매출 합 — '+N%'의 분모 */
  areaStores: number;
  areaUsual: number;
  year: number;
  net: number;
  eco: Economy;
};
/** 켜진 동 하나 — 동 단위(성수동 · 삼청동). 상권 분석 맨 위 목록에서 누르면 이 값만 보인다(2026-12-19 요청 "해당 지역 눌렀을 때 효능") */
export type DongGrowth = GrowthNums & { dong: string; /** 그 동에서 가장 늦은 마감 */ until: number };
export type Growth = GrowthNums & { areas: number; /** 켜진 동 — 삼청동 먼저(발표 동네), 나머지는 켜진 순서 */ dongs: string[]; byDong: DongGrowth[] };

/** 하룻밤 매출 · 평소 하루 → 한 해 · 순증 · 세금·일자리 */
const numsOf = (shops: number, demo: boolean, night: number, usual: number, areaStores: number, areaUsual: number): GrowthNums => {
  const year = night * 365;
  const net = netOf(year, DISPLACEMENT.evidence);
  return { shops, demo, night, usual, areaStores, areaUsual, year, net, eco: economy(net, PILOT.model.foodCostRate) };
};

/** 그 동 상권 전체 — 동 단위가 같은 모든 상권의 업종별 점포 수 × 점포당 평소 하루 매출 */
function areaOf(dong: string, dongOf: (cd: string) => string): { stores: number; usual: number } {
  let stores = 0;
  let usual = 0;
  const cds = new Set([demo.alley.cd, ...demo.seoul.rows.map((r) => r.cd)]);
  for (const cd of cds) {
    if (dongOf(cd) !== dong) continue;
    const place: Place | null = cd === demo.alley.cd ? PILOT : placeOf(cd);
    if (!place) continue;
    for (const s of Object.values(place.perStore)) {
      stores += s.stores;
      usual += s.stores * usualDaySales(s, cd);
    }
  }
  return { stores, usual };
}

export function useLitGrowth(): Growth {
  const sync = useSync();
  const approvals = useApprovals();
  const owner = useOwner();
  const myCd = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myCd);
  return useMemo(() => growthOf(sync.pledges, approvals, myCd, regionPledges), [sync.pledges, approvals, myCd, regionPledges]);
}

/** 계산만 — 훅 밖에서도 쓴다 */
export function growthOf(pledges: Parameters<typeof litOf>[0], approvals: Parameters<typeof litOf>[1], myCd: string, regionPledges: Parameters<typeof litOf>[0]): Growth {
  {
    // 상권 → 켜진 가게(마감 시각)
    const byCd = new Map<string, Result>();
    const add = (cd: string, r: Result) => {
      const m = byCd.get(cd) ?? new Map<string, number>();
      for (const [k, v] of r) m.set(k, v);
      if (m.size) byCd.set(cd, m);
    };
    add(demo.alley.cd, litOf(pledges, approvals));
    if (myCd) add(myCd, litOf(regionPledges, approvals, myCd));
    const demos = demoLitOf(approvals);
    for (const [cd, r] of demos) add(cd, r);

    const dongOf = (cd: string) => (cd === demo.alley.cd ? "삼청동" : dongUnit(demo.seoul.rows.find((r) => r.cd === cd)?.dong ?? ""));
    const per = new Map<string, { shops: number; demo: boolean; night: number; usual: number; until: number }>();
    for (const [cd, lit] of byCd) {
      const place: Place | null = cd === demo.alley.cd ? PILOT : placeOf(cd);
      const dong = dongOf(cd);
      if (!place || !dong) continue;
      const acc = per.get(dong) ?? { shops: 0, demo: false, night: 0, usual: 0, until: 0 };
      for (const [id, until] of lit) {
        const d = demoShopById.get(id);
        const cat = d ? (d.type === "bar" ? "호프-간이주점" : DEMO_CAT[d.kind] ?? topCat(place)) : (shopById.get(id)?.cat ?? topCat(place));
        const store = place.perStore[cat] ?? place.perStore[topCat(place)];
        if (!store) continue;
        acc.shops++;
        acc.night += extension(place.model, store, CLOSE, until, lit.size, 0).reduce((a, r) => a + r.sales, 0);
        acc.usual += usualDaySales(store, cd);
        acc.until = Math.max(acc.until, until);
        if (d) acc.demo = true;
      }
      if (acc.shops) per.set(dong, acc);
    }
    const byDong: DongGrowth[] = [...per]
      .sort(([a], [b]) => (a === "삼청동" ? -1 : b === "삼청동" ? 1 : 0))
      .map(([dong, a]) => {
        const area = areaOf(dong, dongOf);
        return { dong, until: a.until, ...numsOf(a.shops, a.demo, a.night, a.usual, area.stores, area.usual) };
      });
    const sum = (k: "shops" | "night" | "usual" | "areaStores" | "areaUsual") => byDong.reduce((t, d) => t + d[k], 0);
    return { areas: byCd.size, dongs: byDong.map((d) => d.dong), byDong, ...numsOf(sum("shops"), byDong.some((d) => d.demo), sum("night"), sum("usual"), sum("areaStores"), sum("areaUsual")) };
  }
}
