// 공공 사업 전환 — 단계별 예산과 수입 (팀 추정). 근거·출처: docs/data-sources.md §2.6 · 설명 docs/product-plan.md §13
//
// 인건비 = SW사업 대가산정 가이드(KOSA, 2025년 개정판) 투입공수 방식
//   직접인건비 = Σ 직무별 투입공수(M/M) × 직무별 월평균임금 (KOSA 「2026년 적용 SW기술자 평균임금 공표」 2025-12-19)
//   제경비 = 직접인건비 × 144~154%  → 상한 154% (보수적으로)
//   기술료 = (직접인건비 + 제경비) × 20~40% → 상한 40% (보수적으로)
//   직접경비 = 클라우드·문자·영향평가 등 (가이드 표1-4 비용 구성의 ④)
// 원문에서 확인한 값: 직무별 월평균임금, 제경비·기술료 범위. 팀이 정한 값(가정): 상한 선택(비용은 크게, 수입은 작게 — 2026-12-18 요청 "보수적으로"), 직무·인원·개월, 직접경비 금액
// 신규 개발은 원래 기능점수 방식이 기본이다 — 실제 발주 땐 기능점수로 다시 산정한다.

/** KOSA 2026년 적용 SW기술자 평균임금 — 월평균임금(M/M), 원. 일 임금 = 월 ÷ 20.5일 */
export const ROLES = {
  pm: { name: "IT PM", month: 10_086_804 },
  dev: { name: "응용SW개발자", month: 7_754_124 },
  ux: { name: "UI/UX디자이너", month: 5_159_246 },
  ops: { name: "정보시스템운용자", month: 10_649_117 },
  sec: { name: "정보보안전문가", month: 10_411_680 },
  data: { name: "데이터분석가", month: 8_499_309 },
} as const;
export type Role = keyof typeof ROLES;

export const OVERHEAD = 1.54;
export const TECH_FEE = 0.4;
/** 직접인건비 1원이 대가로 몇 원이 되나 = (1 + 제경비) × (1 + 기술료) */
export const LOAD = (1 + OVERHEAD) * (1 + TECH_FEE);

/** 문자 단가 — 민간 공개 단가(LMS 45원) */
export const LMS = 45;

export type Staff = { role: Role; n: number; months: number };
export type Item = { k: string; won: number; basis: "출처" | "가정" };
export type Stage = { step: string; when: string; scope: string; staff: Staff[]; items: Item[] };

export const mm = (s: Staff) => s.n * s.months;
export const direct = (st: Stage) => st.staff.reduce((a, s) => a + mm(s) * ROLES[s.role].month, 0);
/** 인건비 = 직접인건비 + 제경비 + 기술료 */
export const labor = (st: Stage) => Math.round(direct(st) * LOAD);
export const totalMM = (st: Stage) => st.staff.reduce((a, s) => a + mm(s), 0);

export const BUDGET: Stage[] = [
  {
    step: "실증",
    when: "2027 1~6월",
    scope: "우수 후보 8곳 2주",
    staff: [
      { role: "pm", n: 1, months: 4 },
      { role: "dev", n: 2, months: 4 },
      { role: "ux", n: 1, months: 1 },
      { role: "ops", n: 1, months: 2 },
      { role: "sec", n: 1, months: 1 },
    ],
    items: [
      { k: "공공 클라우드 월 150만 × 6", won: 1_500_000 * 6, basis: "가정" },
      { k: "QR 안내판·문자", won: 5_000_000, basis: "가정" },
    ],
  },
  {
    step: "확산",
    when: "2027 하반기부터 1년",
    scope: "유동인구 대비 매출이 적은 상권 20곳",
    staff: [
      { role: "pm", n: 1, months: 12 },
      { role: "dev", n: 2, months: 12 },
      { role: "ux", n: 1, months: 3 },
      { role: "ops", n: 1, months: 12 },
      { role: "sec", n: 1, months: 2 },
      { role: "data", n: 1, months: 3 },
    ],
    items: [
      { k: "공공 클라우드 월 300만 × 12", won: 3_000_000 * 12, basis: "가정" },
      { k: "개인정보 영향평가", won: 30_000_000, basis: "가정" },
      // 20곳 × 가게 20곳(가정) × 금·토 104밤 × LMS 1통
      { k: "알림 문자", won: 20 * 20 * 104 * LMS, basis: "출처" },
    ],
  },
  {
    step: "플랫폼",
    when: "2028년부터 해마다",
    scope: "유동인구 대비 매출이 적은 상권 153곳 전체",
    staff: [
      { role: "pm", n: 1, months: 6 },
      { role: "dev", n: 1, months: 12 },
      { role: "ops", n: 1, months: 12 },
      { role: "sec", n: 1, months: 1 },
      { role: "data", n: 1, months: 2 },
    ],
    items: [
      { k: "공공 클라우드 월 600만 × 12", won: 6_000_000 * 12, basis: "가정" },
      // 외식 점포 16,674곳 중 20% 참여(가정) × 104밤 × LMS 1통
      { k: "알림 문자", won: Math.round(16_674 * 0.2) * 104 * LMS, basis: "출처" },
    ],
  },
];

export const sum = (st: Stage) => labor(st) + st.items.reduce((a, i) => a + i.won, 0);

// 수입 — 기업 팝업 자리 플랫폼 수수료 (가정, 보수적으로). 낙찰가 30만 원 = 입찰 예시(lib/popup.ts SAMPLE)에서 떨어진 쪽 입찰가, 성립률 30%
export const POPUP = { alleys: 153, nights: 104, brandSeats: 2, bid: 300_000, fee: 0.1, litRate: 0.3 };
/** 기업 팝업 수수료, 해마다 — 성립한 밤만 */
export const popupRevenue = (p = POPUP) => Math.round(p.alleys * p.litRate * p.nights * p.brandSeats * p.bid * p.fee);

// 비교 — 서울 달빛야장 조성사업: 최대 20억 원 규모 사업비 지원, 2028년 25곳 (내 손안에 서울)
export const MOONLIGHT = 2_000_000_000;
