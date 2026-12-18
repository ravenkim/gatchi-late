// 손님 기준 '마지막 주문' 추천 — 이 가게에서 먹고 집 가는 막차를 타려면 몇 시까지 주문하면 되나
//   나설 시각 = 집 방향 막차 − 가게에서 역까지 걷는 시간 − 여유 5분
//     (lib/transit.ts routeTo — 가게 좌표 둘레 역에서 직행·한 번 갈아타기 중 가장 늦게 나서도 되는 길)
//   끝 시각   = min(나설 시각, 가게가 약속한 마감)
//   마지막 주문 = 끝 시각 − 주문해서 다 먹기까지 걸리는 시간(업종별, 가정)
//     사장님이 신청할 때 가게의 조리시간을 적었으면 그만큼 맞춘다 — 업종 평균에 든 조리시간(COOK_ASSUMED, 가정)과의 차이를 더한다 (2026-12-18 밤)
// 집을 모르면 가게 마감만으로 계산한다. 위치·집은 이 기기 안에서만 쓴다.
import { meters, type LatLon } from "./nearby";
import { clockMin, routeTo, serviceNow, stationsNow, type Route } from "./transit";

/** 주문해서 다 먹고 나오기까지(분) — 업종별 가정. 화면에 "(가정)"으로 밝힌다 */
export const EAT_MIN: Record<string, number> = { 한식: 50, 양식: 60, 카페: 30, 분식: 25, "기타 외식": 50 };
export const EAT_DEFAULT = 50;
/** 업종 평균(EAT_MIN)에 이미 들어 있다고 보는 조리시간(분, 가정) */
export const COOK_ASSUMED = 15;
/** cook: 사장님이 적은 그 가게의 조리시간(분). 없으면 업종 평균 그대로 */
export const eatMin = (kind: string, cook?: number) => (EAT_MIN[kind] ?? EAT_DEFAULT) + (cook ? cook - COOK_ASSUMED : 0);

export type LastOrder = {
  /** 마지막 주문 — 운행일 0시부터 분 (24시 넘으면 다음 날 새벽) */
  at: number;
  /** "23:10" */
  clock: string;
  /** 지금부터 남은 분 (음수면 이미 지남) */
  left: number;
  /** 무엇이 먼저 끝나나 — 막차(train) · 가게 마감(close) */
  by: "train" | "close";
  /** 가게에서 나설 시각 (막차 기준일 때) */
  leave?: string;
  route?: Route;
  eat: number;
};

/**
 * shop: 가게 좌표·업종 · until: 약속한 마감 시각(시, 22~26) · home: 집 근처 역 이름(없으면 null) · cook: 사장님이 적은 조리시간(분)
 * 막차가 이미 끊겼고 마감도 모르면 null
 */
export function lastOrder(shop: LatLon & { kind: string }, until: number | null, home: string | null, ms = Date.now(), cook?: number): LastOrder | null {
  const { min } = serviceNow(ms);
  const eat = eatMin(shop.kind, cook);
  const close = until != null ? until * 60 : null;
  let route: Route | undefined;
  let leaveAt: number | null = null;
  if (home) {
    const r = routeTo(home, ms, stationsNow(ms, shop))?.routes[0];
    if (r && r.train.left >= 0) {
      route = r;
      leaveAt = min + r.leaveIn;
    }
  }
  const end = leaveAt != null && (close == null || leaveAt < close) ? leaveAt : close;
  if (end == null) return null;
  const by = end === leaveAt ? "train" : "close";
  const at = end - eat;
  return { at, clock: clockMin(at), left: at - min, by, leave: leaveAt != null ? clockMin(leaveAt) : undefined, route, eat };
}

/** 가게에서 역까지 걷는 거리(m) — 화면 설명용 */
export const toStation = (shop: LatLon, r?: Route) => (r ? Math.round(meters(shop, r.from.st)) : null);
