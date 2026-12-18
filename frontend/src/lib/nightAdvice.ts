// 사장님 첫 페이지 '이 동네의 밤' — 야간 영업을 추천하는지, 몇 시까지 추천하는지.
// 추천 여부: 밤(21~24시)에 남는 사람이나 외식 매출 가운데 하나라도 저녁의 절반(RECOMMEND_RET, 가정) 이상이면 추천.
//   둘 다 절반에 못 미치면 추천하지 않는다 — 사람도 빠지고 남은 사람도 쓰지 않는 곳은 같이 열어도 손님이 없다.
//   (사람은 절반 아래여도 매출이 남는 곳 — 종각역처럼 — 은 밤 손님이 실제로 쓰는 곳이라 추천한다.)
// 추천 마감: 가장 가까운 지하철역의 평일 막차에 손님이 맞춰 일어나야 하는 시각(막차 − 걷는 시간 − 여유)을 넘지 않는 가장 늦은 정시.
//   · 22시보다 이르게는 추천하지 않는다(신청 화면의 마감이 22시부터).
//   · 자정을 넘겨 추천하지 않는다 — 00~06시는 6시간 묶음이라 사람이 얼마나 남는지 알 수 없다(data/scripts/analyze.py 머리말).
//   · 걸어갈 만한 역이 없으면 사람이 남는 시간대(자정)까지만 본다.
// 화면 정의: docs/screens.md §4.0
import { meters, walkMin, type LatLon } from "./nearby";
import { clockMin, NEAR_STATION_M, SPARE_MIN, stations } from "./transit";

/** 밤에 남는 사람이나 매출이 저녁 대비 이만큼은 돼야 야간 영업을 추천한다 (가정) */
export const RECOMMEND_RET = 0.5;
export const UNTIL_MIN = 22;
export const UNTIL_MAX = 24;

const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
/** 시간표에서 자정 뒤는 24·25시로 적는다 — 새벽 4시 전 값("00:00")은 그 방향으로 떠나는 열차가 없다는 자리표시(종점) */
const real = (m: number) => m >= 4 * 60;
/** 그 요일에 양쪽 방향 막차가 모두 남아 있는 마지막 시각(분) — 방향마다 가장 늦은 열차 가운데 이른 쪽 */
function lastBoth(last: Record<string, { t: string }[]> | undefined): number | null {
  const ends = Object.values(last ?? {})
    .map((ts) => Math.max(...ts.map((x) => toMin(x.t)).filter(real)))
    .filter((v) => Number.isFinite(v));
  return ends.length ? Math.min(...ends) : null;
}

export type NightAdvice = {
  /** 야간 영업을 추천하는가 */
  ok: boolean;
  /** 추천 마감(시) — 22 · 23 · 24 */
  until: number;
  /** 가장 가까운 역의 막차 — 걸어갈 만한 역이 없으면 null */
  station: { name: string; line: string; walk: number; /** 평일 막차 "23:52" */ last: string; /** 손님이 일어나야 하는 시각 */ leave: string; /** 토요일 막차(평일과 다를 때만) */ sat: string | null; /** 토요일 추천 마감(시) */ satUntil: number } | null;
  /** 막차는 더 늦지만 자정에서 끊었다 */
  capped: boolean;
};

export function nightAdvice(center: LatLon, popRet: number, salesRet: number): NightAdvice {
  const near = stations
    .map((st) => ({ st, m: meters(center, st), last: lastBoth(st.last["1"]) }))
    .filter((x) => x.m <= NEAR_STATION_M && x.last !== null)
    .sort((a, b) => a.m - b.m)[0];
  const ok = popRet >= RECOMMEND_RET || salesRet >= RECOMMEND_RET;
  if (!near) return { ok, until: UNTIL_MAX, station: null, capped: false };
  const walk = walkMin(near.m);
  const leave = near.last! - walk - SPARE_MIN;
  const hour = Math.floor(leave / 60);
  const clamp = (h: number) => Math.max(UNTIL_MIN, Math.min(UNTIL_MAX, h));
  const sat = lastBoth(near.st.last["2"]);
  return {
    ok,
    until: clamp(hour),
    station: { name: near.st.name, line: near.st.line, walk, last: clockMin(near.last!), leave: clockMin(leave), sat: sat !== null && sat !== near.last ? clockMin(sat) : null, satUntil: clamp(Math.floor(((sat ?? near.last!) - walk - SPARE_MIN) / 60)) },
    capped: hour > UNTIL_MAX || (hour === UNTIL_MAX && leave > UNTIL_MAX * 60),
  };
}
