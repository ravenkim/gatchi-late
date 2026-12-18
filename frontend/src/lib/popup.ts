// 앵커 팝업 — 연장영업 가게가 켜진 밤의 빈 점포·가게 앞 자리 배정 (2026-12-18 결정, docs/product-plan.md §12)
//
// 자리는 그 골목에 가게가 켜진 밤(상인끼리 성립 또는 행사 지역 동참)에만 열린다. 배정 순서:
//   ① 그 골목 가게 — 무조건 먼저, 자리료 없음
//   ② 동네 마켓 셀러 — 이미 가게가 있는 사람이 아니라, 가게 없이 마켓(장터)처럼 판매대를 열어 장사해 보려는 주민(2026-12-18 사용자 정의).
//      같은 자치구 신청자만, 추첨. 자리료 일부(상한 subsidyCap)를 기업 낙찰금으로 보조
//   ③ 기업 — 남은 자리, 시장가(높은 입찰 순, 낸 값 그대로)
// ①을 채우고 남은 자리를 ②와 ③이 나눈다(localShare, 가정 — 2026-12-18부터 남은 자리의 3분의 1이 동네, 올림).
// 예시 6자리는 골목 가게 3 · 동네 1 · 기업 2 — 골목 가게 3곳에 동네 마켓 셀러 1팀 꼴이다.
// 한쪽 신청이 모자라 비는 자리는 다른 쪽이 가져간다.
// 추첨은 시드로 정해진다(같은 시드 = 같은 결과). 화면은 이 기기 시드 + 회차를 쓴다.
import { hash32 } from "./fair";

export type Tier = "alley" | "local" | "brand";
export type Applicant = { id: string; tier: Tier; label: string; gu?: string; bid?: number };
export type Seat = { n: number; who: Applicant; fee: number; subsidy: number; pays: number };
export type Rules = {
  /** 그 밤에 열 자리 수 (빈 점포 + 가게 앞) */
  slots: number;
  /** 골목이 속한 자치구 — 동네 신청은 이 구만 */
  gu: string;
  /** 골목 가게가 쓰고 남은 자리 중 동네 몫 (가정) */
  localShare: number;
  /** 동네 자리료 기준가, 원/밤 (가정) */
  localFee: number;
  /** 기업 낙찰금 중 동네 보조로 돌리는 비율 (가정) */
  subsidyRate: number;
  /** 동네 자리 하나에 줄 수 있는 보조 상한 — 자리료의 몇 % (가정). '일부' 보조라 1보다 작다 */
  subsidyCap: number;
  seed: string;
};
export type Allocation = {
  seats: Seat[];
  /** 추첨에서 떨어진 동네 신청자 — 대기 순번 순 */
  waiting: Applicant[];
  /** 다른 자치구라 신청 대상이 아닌 곳 */
  outside: Applicant[];
  /** 입찰에서 밀린 기업 */
  outbid: Applicant[];
  /** 기업 낙찰금 합 */
  brandTotal: number;
  /** 보조 재원 = 기업 낙찰금 × subsidyRate */
  pool: number;
  /** 동네 보조로 쓰고 남은 재원 → 상인회 공동 기금 */
  fund: number;
};

/** 시드로 섞은 추첨 순서 */
export const draw = (xs: readonly Applicant[], seed: string) =>
  [...xs].sort((a, b) => hash32(`${seed}:${a.id}`) - hash32(`${seed}:${b.id}`) || (a.id < b.id ? -1 : 1));

export function allocate(r: Rules, applicants: readonly Applicant[]): Allocation {
  const slots = Math.max(0, Math.floor(r.slots));
  const alley = applicants.filter((a) => a.tier === "alley").slice(0, slots);
  const rest = slots - alley.length;

  const locals = applicants.filter((a) => a.tier === "local");
  const outside = locals.filter((a) => a.gu !== r.gu);
  const eligible = draw(locals.filter((a) => a.gu === r.gu), r.seed);
  const brands = applicants.filter((a) => a.tier === "brand").sort((a, b) => (b.bid ?? 0) - (a.bid ?? 0) || (a.id < b.id ? -1 : 1));

  const localCap = Math.ceil(rest * r.localShare);
  let nLocal = Math.min(eligible.length, localCap);
  let nBrand = Math.min(brands.length, rest - localCap);
  // 한쪽이 모자라 빈 자리는 다른 쪽으로
  let spare = rest - nLocal - nBrand;
  const moreLocal = Math.min(eligible.length - nLocal, spare);
  nLocal += moreLocal;
  spare -= moreLocal;
  nBrand += Math.min(brands.length - nBrand, spare);

  const wonBrands = brands.slice(0, nBrand);
  const brandTotal = wonBrands.reduce((s, b) => s + (b.bid ?? 0), 0);
  const pool = Math.round(brandTotal * r.subsidyRate);
  const each = nLocal > 0 ? Math.min(Math.floor(r.localFee * r.subsidyCap), Math.floor(pool / nLocal)) : 0;

  const seats: Seat[] = [];
  const add = (who: Applicant, fee: number, subsidy: number) => seats.push({ n: seats.length + 1, who, fee, subsidy, pays: fee - subsidy });
  alley.forEach((a) => add(a, 0, 0));
  eligible.slice(0, nLocal).forEach((a) => add(a, r.localFee, each));
  wonBrands.forEach((a) => add(a, a.bid ?? 0, 0));

  return { seats, waiting: eligible.slice(nLocal), outside, outbid: brands.slice(nBrand), brandTotal, pool, fund: pool - each * nLocal };
}

// ── 입찰 예시 — 삼청동, 가게가 켜진 금요일 밤 6자리 (대문 사업 설명·product-plan §12). 신청자·입찰가는 예시, 비율은 가정
/** 기업 낙찰금 중 플랫폼 수수료 (가정) — 보조 재원(subsidyRate)과 이것을 뺀 나머지는 빈 점포 사용료·운영비(전기·청소·안전) */
export const PLATFORM_FEE = 0.1;
/** 골목 가게가 쓰고 남은 자리 중 동네 몫 (가정) — 3분의 1 */
export const LOCAL_SHARE = 1 / 3;
export const SAMPLE_RULES: Rules = { slots: 6, gu: "종로구", localShare: LOCAL_SHARE, localFee: 100_000, subsidyRate: 0.3, subsidyCap: 0.5, seed: "sample" };
export const SAMPLE_APPLICANTS: Applicant[] = [
  { id: "a1", tier: "alley", label: "골목 한식집 · 가게 앞 평상" },
  { id: "a2", tier: "alley", label: "골목 찻집 · 야간 다과" },
  { id: "a3", tier: "alley", label: "골목 분식집 · 야식 포장" },
  { id: "l1", tier: "local", label: "수제 디저트 · 주민 셀러", gu: "종로구" },
  { id: "l2", tier: "local", label: "도자기 소품 · 공예 작가", gu: "종로구" },
  { id: "l3", tier: "local", label: "독립출판 책 · 주민 셀러", gu: "종로구" },
  { id: "l4", tier: "local", label: "전통주 안주 · 먹거리 판매대", gu: "종로구" },
  { id: "l5", tier: "local", label: "꽃다발 · 주민 셀러", gu: "마포구" },
  { id: "b1", tier: "brand", label: "음료 브랜드 체험관", bid: 420_000 },
  { id: "b2", tier: "brand", label: "주류 브랜드 시음", bid: 350_000 },
  { id: "b3", tier: "brand", label: "카드사 야간 라운지", bid: 300_000 },
  { id: "b4", tier: "brand", label: "뷰티 브랜드 팝업", bid: 260_000 },
];

/** 대문 입찰 예시는 빈 점포 공고의 가장 짧은 기간인 1주(7밤)로 보여 준다 — 한 밤 예시 금액 × 7 (2026-12-18 밤 요청). 배정·비율 계산은 한 밤 기준 그대로 */
export const WEEK_NIGHTS = 7;

/** 예시 한 밤의 배정과 기업 낙찰금이 나뉘는 곳 */
export function sampleNight(r: Rules = SAMPLE_RULES, applicants: readonly Applicant[] = SAMPLE_APPLICANTS) {
  const a = allocate(r, applicants);
  const platform = Math.round(a.brandTotal * PLATFORM_FEE);
  const subsidy = a.pool - a.fund;
  return { ...a, subsidy, platform, host: a.brandTotal - a.pool - platform };
}
