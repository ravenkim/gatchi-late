import { describe, expect, it } from "vitest";
import { demo } from "../store";
import { seedPledges } from "../sync";
import { approvalKey } from "./approvals";
import { litOf, PRE_APPROVED } from "./lit";
import { resolve, type Pledge } from "./match";
import { groupOf, THEMES } from "./theme";

const A = demo.alley;
const seed24 = seedPledges.filter((p) => p.tiers[0].until === 24);
const g24 = groupOf(seed24[0])!;
const key24 = approvalKey(A.cd, g24);
// 24시 예시 묶음(3곳)에 한 곳이 더 함께해 성립한 상태
const extra = A.shops.find((s) => !seedPledges.some((p) => p.shop === s.id))!.id;
const formed = [...seedPledges, { shop: extra, tiers: [{ until: 24, minShops: 4 }], by: "guest" as const, group: { lead: g24.lead, theme: g24.theme } }];

describe("켜짐 = 성립 + 서울시 승인 (lib/lit.ts)", () => {
  it("시드는 24시 모집 중 묶음뿐이라 처음에는 켜진 가게가 없다 (23시 예시 묶음은 2026-12-19에 뺐다)", () => {
    expect(seedPledges.every((p) => p.tiers[0].until === 24)).toBe(true);
    expect(resolve(seedPledges).size).toBe(0);
    expect(litOf(seedPledges, {}).size).toBe(0);
  });

  it("성립했어도 승인 전·반려면 켜지지 않고, 승인하면 켜진다", () => {
    expect(resolve(formed).get(extra)).toBe(24);
    expect(litOf(formed, {}).has(extra)).toBe(false);
    expect(litOf(formed, { [key24]: { state: "no", at: 1 } }).has(extra)).toBe(false);
    const lit = litOf(formed, { [key24]: { state: "ok", at: 1 } });
    expect(seed24.every((p) => lit.get(p.shop) === 24) && lit.get(extra) === 24).toBe(true);
  });

  it("테마 없이 행사 지역에 동참한 가게는 승인 없이 바로 켜진다", () => {
    const join: Pledge[] = [{ shop: extra, tiers: [{ until: 23, minShops: 1 }] }];
    expect(litOf(join, {}).get(extra)).toBe(23);
  });

  it("다른 상권 예시 신청은 처음부터 승인된 것으로 본다", () => {
    expect([...PRE_APPROVED].some((k) => !k.startsWith(`${A.cd}|`))).toBe(true);
    expect(THEMES).toContain(g24.theme);
  });
});
