// 연장 영업 손익 — 서울시 상권분석서비스 2026년 2분기 + 화면에 밝히는 가정
//
// 연장한 1시간의 예상 매출 = 저녁(17~21시) 점포당 시간당 매출 × 밤 인구 유지율 × 밤 전환 비율(n)
//   밤 인구 유지율: 삼청동 밤(21~24시) 시간당 유동인구 ÷ 저녁 시간당 유동인구 (분기)
//     — 실시간 도시데이터 인구 예보가 있으면 그 시각의 '오늘 밤' 값으로 바꾼다 (lib/live.ts)
//   밤 전환 비율(n): 혼자 열면 지금 삼청동 그 업종의 값(밤 매출 유지율 ÷ 밤 인구 유지율),
//   함께 여는 가게가 늘수록 서울 저녁 외식 상권 중앙값까지 오른다(가정, 선형). 이미 그보다 높은 업종(주점 등)은 그대로
// 그래서 혼자 열 때의 예상치는 삼청동 그 업종의 실제 밤 점포당 매출과 같다 — 테스트로 확인
// 비용 = 추가 인력 × 최저시급 (22시 이후 1.5배) + 전기·가스, 이익 = 매출 × (1 − 원가율) − 비용

export type Model = {
  foodCostRate: number;
  wage: number;
  nightPremiumFrom: number;
  utilityPerHour: number;
  convAlone: number;
  convTogether: number;
  togetherAt: number;
  popRet: number;
};
export type PerStore = Record<string, { stores: number; eveHour: number; nightHour: number }>;

export type Store = { eveHour: number; nightHour: number };

/** 그 업종이 혼자 열 때(지금) 삼청동의 밤 전환 비율 */
export const convAlone = (m: Model, s: Store) => (s.eveHour > 0 ? s.nightHour / s.eveHour / m.popRet : m.convAlone);

export function conv(m: Model, nOpen: number, alone = m.convAlone): number {
  const top = Math.max(alone, m.convTogether);
  if (nOpen <= 1) return alone;
  const t = Math.min(1, (nOpen - 1) / (m.togetherAt - 1));
  return alone + (top - alone) * t;
}

export type HourRow = { from: number; sales: number; cost: number; profit: number };

/**
 * close시에 닫던 가게가 until시까지 열 때 시간대별 손익 (원, 정수)
 * popRetAt: 오늘 밤 시간대별 인구 유지율 (실시간 도시데이터 예보, lib/live.ts). 없으면 분기 평균 m.popRet.
 * 전환 비율의 기준(convAlone)은 분기 값 그대로 — 같이 바꾸면 예보가 손익에서 상쇄된다.
 */
export function extension(m: Model, s: Store, close: number, until: number, nOpen: number, staff: number, popRetAt: (h: number) => number = () => m.popRet): HourRow[] {
  const rows: HourRow[] = [];
  const c = conv(m, nOpen, convAlone(m, s));
  for (let h = close; h < until; h++) {
    const sales = Math.round(s.eveHour * popRetAt(h) * c);
    const cost = Math.round(staff * m.wage * (h >= m.nightPremiumFrom ? 1.5 : 1) + m.utilityPerHour);
    rows.push({ from: h, sales, cost, profit: Math.round(sales * (1 - m.foodCostRate)) - cost });
  }
  return rows;
}

export const total = (rows: HourRow[]) => rows.reduce((s, r) => s + r.profit, 0);

/** 21 → "21시", 24 → "24시", 25 → "새벽 1시" */
export const hourLabel = (h: number) => (h > 24 ? `새벽 ${h - 24}시` : `${h}시`);

export const won = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v).toLocaleString("ko-KR")}원`;
export const manwon = (v: number, sign = true) => {
  const s = (Math.abs(v) / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return `${sign ? (v < 0 ? "−" : v > 0 ? "+" : "") : v < 0 ? "−" : ""}${s}만\u00a0원`;
};
export const pct = (v: number) => `${Math.round(v * 100)}%`;
