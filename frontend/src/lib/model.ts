// 연장 영업 손익 — 서울시 상권분석서비스 2026년 2분기 + 화면에 밝히는 가정
//
// 연장한 1시간의 예상 매출 = 저녁(17~21시) 점포당 시간당 매출 × 밤 인구 유지율 × 밤 전환 비율(n)
//   밤 인구 유지율: 삼청동 밤(21~24시) 시간당 유동인구 ÷ 저녁 시간당 유동인구 (분기)
//     — 실시간 도시데이터 인구 예보가 있으면 그 시각의 '오늘 밤' 값으로 바꾼다 (lib/live.ts)
//   밤 전환 비율(n): 혼자 열면 지금 삼청동 그 업종의 값(밤 매출 유지율 ÷ 밤 인구 유지율),
//   함께 여는 가게가 n곳이면 혼자 값 × n^0.5 (가정 — 집적 탄력성, AGGLO). 서울 저녁 외식 상권 중앙값에서 멈추고,
//   이미 그보다 높은 업종(주점 등)은 그대로
// 그래서 혼자 열 때의 예상치는 삼청동 그 업종의 실제 밤 점포당 매출과 같다 — 테스트로 확인
// 비용 = 추가 인력 × 최저시급 + 전기·가스, 이익 = 매출 × (1 − 원가율) − 비용
//   야간 가산(22시 이후 1.5배, 근로기준법 제56조)은 상시 5인 이상 사업장에만 적용된다(같은 법 시행령 제7조 별표 1).
//   골목 식당은 대부분 5인 미만이라 가산하지 않는다 (2026-12-18).
//   다만 연장 시간에 추가 인력을 5명 이상 쓰면 상시 5인 이상으로 보고 22시 이후 인건비를 1.5배로 계산한다 (NIGHT_PREMIUM, 2026-12-18 저녁)

/** 같이 열면 오르는 정도 — 가게 수 탄력성. Koster·Pasidis·van Ommeren (2019) "Shopping externalities and retail
 *  concentration", Journal of Urban Economics 114: 네덜란드 쇼핑거리(카페·식당 16%)에서 반경 200m 가게 수·유동인구에 대한
 *  임대수입 탄력성 '최소 0.25', 0.25~0.50(도구변수 추정은 조금 더 높음). 그 범위 위쪽 0.5를 쓴다(가정 — 낮 쇼핑거리·임대수입 기준을 밤 매출에 옮겨 씀) */
export const AGGLO = { elasticity: 0.5, range: "0.25~0.50", source: "Koster·Pasidis·van Ommeren (2019), Journal of Urban Economics 114" };

export type Model = {
  foodCostRate: number;
  wage: number;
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
  if (nOpen <= 1) return alone;
  // 상한: 서울 저녁 외식 상권 중앙값 (이미 그보다 높은 업종은 오르지 않음)
  return Math.min(Math.max(alone, m.convTogether), alone * nOpen ** AGGLO.elasticity);
}

export type HourRow = { from: number; sales: number; cost: number; profit: number };

/** 야간 가산 — 근로기준법 제56조③(22시~06시 통상임금의 50% 가산), 상시 5인 이상 사업장에만(시행령 제7조 별표 1) */
export const NIGHT_PREMIUM = { from: 22, rate: 1.5, minStaff: 5 };
/** h시에 추가 인력 한 명에게 주는 시급 — 추가 인력이 5명 이상이면 22시 이후 1.5배 */
export const wageAt = (m: Model, staff: number, h: number) => m.wage * (staff >= NIGHT_PREMIUM.minStaff && h >= NIGHT_PREMIUM.from ? NIGHT_PREMIUM.rate : 1);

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
    const cost = Math.round(staff * wageAt(m, staff, h) + m.utilityPerHour);
    rows.push({ from: h, sales, cost, profit: Math.round(sales * (1 - m.foodCostRate)) - cost });
  }
  return rows;
}

export const total = (rows: HourRow[]) => rows.reduce((s, r) => s + r.profit, 0);
/** 사장님 시급 — 연장한 시간 동안 남는 돈 ÷ 시간, 100원 단위 */
export const perHour = (sum: number, hours: number) => Math.round(sum / hours / 100) * 100;
export const wonH = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v).toLocaleString("ko-KR")}원`;

/** 21 → "21시", 24 → "24시", 25 → "새벽 1시" */
export const hourLabel = (h: number) => (h > 24 ? `새벽 ${h - 24}시` : `${h}시`);

export const won = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v).toLocaleString("ko-KR")}원`;
export const manwon = (v: number, sign = true) => {
  const s = (Math.abs(v) / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return `${sign ? (v < 0 ? "−" : v > 0 ? "+" : "") : v < 0 ? "−" : ""}${s}만\u00a0원`;
};
export const pct = (v: number) => `${Math.round(v * 100)}%`;

// ── 경제 효과 — 늘어난 밤 매출이 세금·생산·일자리로 얼마나 번지나 (산업연관분석) ──
// 계수: 한국은행 「2020년 기준년 산업연관표」(2024-04) 품목별 생산·부가가치유발계수, 「2020년 고용표」(2024-06) 취업유발계수
//   — 33부문 '음식점및숙박서비스' (음식점만 따로 나온 계수는 없어 숙박 포함 값을 쓴다)
// 세금: 부가가치세법 제30조(세율 10%) · 제42조(음식점 의제매입세액 108분의 8) · 제72조 / 지방세법 제69조(지방소비세 1천분의 253)
// 늘어난 매출 가운데 다른 시간·가게·지역에서 옮겨 온 몫(대체 효과)은 DISPLACEMENT로 먼저 빼서 '순증'만 계산한다.
// 재료 외 과세 매입은 빼지 않았다 (부가세는 조금 크게 나온다)
export const IO = { source: "한국은행 2020년 기준년 산업연관표·고용표", sector: "음식점및숙박서비스", output: 2.2161, valueAdded: 0.8225, jobsPerBillion: 18.4 };
export const TAX = { vat: 0.1, deemed: 8 / 108, localShare: 0.253 };

/**
 * 대체 효과 — 새로 생긴 매출 중 다른 곳에서 옮겨 온 비율. 둘 다 원문에서 확인한 값 (docs/data-sources.md §2.5)
 * evidence: Gonzalez-Navarro·이재철·이수진, "Restricting Large Firms to Protect Small Businesses" 워킹페이퍼 Table 3
 *   — 2019 수도권 카드 거래, 대형마트 의무휴업일에 사라진 매출의 17.5%(독립 소매점)+20.4%(다른 업태)+24.6%(같은 마트 다른 날)+1.0%(다른 구 마트)
 *   = 63.5%가 다른 곳·다른 날로 옮겨 갔다. 업종이 달라(생필품 소매) 우리 계산에는 '유사 업종 근거, 가정'으로 쓴다.
 * standard: 영국 HCA 「Additionality Guide」 4판(2014) Table 4.8 — 지역 정보가 없을 때의 표준값 '중간' 50%
 */
export const DISPLACEMENT = { evidence: 0.175 + 0.204 + 0.246 + 0.01, standard: 0.5 };
/** 옮겨 온 몫을 뺀 순증 매출 */
export const netOf = (gross: number, displacement: number) => gross * (1 - displacement);

export type Economy = { sales: number; supply: number; vatOut: number; deemed: number; vat: number; localVat: number; output: number; valueAdded: number; jobs: number };
/** 늘어난 매출(부가세 포함 카드 매출, 원) → 세금·생산·부가가치·일자리 */
export function economy(sales: number, foodCostRate: number): Economy {
  const supply = sales / (1 + TAX.vat); // 공급가액
  const vatOut = supply * TAX.vat; // 매출세액
  const deemed = supply * foodCostRate * TAX.deemed; // 재료(면세 농·수산물)를 사며 낸 셈 치는 세액 — 재료비 전부로 가정
  const vat = vatOut - deemed; // 낼 부가세
  return { sales, supply, vatOut, deemed, vat, localVat: vat * TAX.localShare, output: supply * IO.output, valueAdded: supply * IO.valueAdded, jobs: (supply / 1e9) * IO.jobsPerBillion };
}
