// 연장영업 약속 — 여는 방식 두 가지 (2026-12-18)
//   상인끼리는 '테마 신청'으로 한다: 대표 사장님이 합의한 가게를 묶어 대표로 신청하고(group), 다른 사장님은 그 테마에 함께한다. 성립 조건은 아래 그대로
//   상인끼리(기본): 조건부 공동 약속 — 나 포함 MIN_TEAMS곳이 같은 시각까지 약속하면 성립. 성립한 테마 묶음은 서울시가 승인해야 켜진다(lib/lit.ts, 2026-12-18 밤)
//   행사 지역: 서울시·자치구 행사가 오늘 근처에 있으면 조건 없이 '나도 동참'(minShops = JOIN = 1) — 누르면 바로 켜진다
//
// 조건부 공동 약속 매칭
//
// 약속 하나 = "이 골목에서 나를 포함해 minShops곳 이상이 until시 이후까지 열면, 나도 until시까지 연다".
// 한 가게가 여러 단계를 걸 수도 있다 (예: 4곳이면 23시, 7곳이면 24시) — tiers.
//
// 풀이: 모든 가게를 가장 높은 단계에서 시작해, 조건이 안 맞는 가게를 한 단계씩 내린다.
// 조건은 단조롭다(다른 가게가 늦게까지 열수록 내 조건은 쉬워진다)라서 이렇게 내려가면
// 가장 많은 가게가 가장 늦게까지 여는 조합(최대 고정점)에서 멈춘다. 가게 수 n, 단계 수 t에서 O(n²t).

/** 상인끼리 여는 최소 팀 수 — 나 포함 4곳(다른 가게 3곳 + 나). 사장님이 고르지 않는다 (2026-12-16 결정) */
export const MIN_TEAMS = 4;
/** 행사 지역 동참 = 조건 없음. 나 하나만 열어도 바로 '연장영업 중'으로 켜진다 */
export const JOIN = 1;

export type Tier = { until: number; minShops: number };
/** 테마 신청(2026-12-18) — 대표 가게(lead)가 근처 사장님들과 합의해 테마·혜택(theme)으로 묶어 신청한다. 성립 계산에는 쓰지 않는다(lib/theme.ts) */
/** to: 이 테마로 여는 마지막 날(KST, YYYY-MM-DD). 없으면 오늘 하루 (2026-12-18 저녁) */
/** theme은 필수, perk(손님에게 드리는 혜택 한 줄)은 선택 — 2026-12-18 밤에 한 칸이던 것을 둘로 나눴다 */
export type Group = { lead: string; theme: string; perk?: string; /** 기간 첫날(없으면 오늘) */ from?: string; to?: string };
export type Pledge = { shop: string; tiers: Tier[]; group?: Group };
export type Result = Map<string, number>; // 성립한 가게 → 마감 시각 (성립 못 한 가게는 없음)

/** 마감 시각 h 이후까지 여는 가게 수 */
export function openAtLeast(result: Result, h: number): number {
  let n = 0;
  for (const until of result.values()) if (until >= h) n++;
  return n;
}

export function resolve(pledges: Pledge[]): Result {
  // 각 가게의 단계를 늦은 마감 순으로 정렬해 두고, 지금 몇 번째 단계에 있는지 index로 들고 간다
  const sorted = pledges.map((p) => ({ shop: p.shop, tiers: [...p.tiers].sort((a, b) => b.until - a.until || a.minShops - b.minShops) }));
  const level = new Map(sorted.map((p) => [p.shop, 0]));
  const current = (): Result => {
    const r: Result = new Map();
    for (const p of sorted) {
      const i = level.get(p.shop)!;
      if (i < p.tiers.length) r.set(p.shop, p.tiers[i].until);
    }
    return r;
  };
  for (let changed = true; changed; ) {
    changed = false;
    const r = current();
    for (const p of sorted) {
      const i = level.get(p.shop)!;
      if (i >= p.tiers.length) continue;
      const t = p.tiers[i];
      if (openAtLeast(r, t.until) < t.minShops) {
        level.set(p.shop, i + 1);
        changed = true;
      }
    }
  }
  return current();
}

/** 한 약속을 더하거나 바꿨을 때의 결과 */
export function withPledge(pledges: Pledge[], p: Pledge): Result {
  return resolve([...pledges.filter((x) => x.shop !== p.shop), p]);
}

/** 마감 시각별 성립 가게 수 — 시각 내림차순 */
export function groups(result: Result): { until: number; shops: string[] }[] {
  const by = new Map<number, string[]>();
  for (const [shop, until] of result) by.set(until, [...(by.get(until) ?? []), shop]);
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([until, shops]) => ({ until, shops }));
}

/** 이 마감 시각에 약속은 했지만 아직 성립하지 못한 가게 */
export function waiting(pledges: Pledge[], result: Result, until: number): string[] {
  return pledges.filter((p) => p.tiers.some((t) => t.until === until) && (result.get(p.shop) ?? -1) < until).map((p) => p.shop);
}
