// 평소 하루 매출 (가게당, 추정) — 연장영업으로 더 파는 매출을 '평소 매출의 몇 %'로 보여 줄 때의 기준 (2026-12-18 밤).
// 평소 영업 시간은 11~21시로 본다(가정). 저녁(17~21시) 시간당 매출에 그 상권의 시간대별 외식 매출 비율(저녁 = 100,
// data/region-flow.json — 상권분석서비스)과 시간 수를 곱해 더한다. 시간대 자료가 없으면 낮도 저녁만큼 판다고 본다.
import regionFlow from "../data/region-flow.json";
import type { Store } from "./model";

const FLOW = regionFlow as Record<string, { ts: number[] }>;
/** region-flow 시간대(6~11 · 11~14 · 14~17 · 17~21 · 21~24시) 가운데 평소 영업 시간 묶음과 시간 수 */
const DAY_BANDS = [[1, 3], [2, 3], [3, 4]] as const;

export function usualDaySales(store: Store, cd: string): number {
  const ts = FLOW[cd]?.ts;
  return DAY_BANDS.reduce((a, [i, h]) => a + (store.eveHour * (ts ? ts[i] : 100) * h) / 100, 0);
}
