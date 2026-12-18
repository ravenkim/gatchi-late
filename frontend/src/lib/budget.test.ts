import { describe, expect, it } from "vitest";
import { BUDGET, LOAD, labor, popupRevenue, sum, totalMM } from "./budget";

describe("공공 사업 예산 · 수입 (SW사업 대가산정 가이드 투입공수 방식, 보수적으로)", () => {
  it("직접인건비 1원 → 제경비 154%·기술료 40%(범위 상한)를 더하면 3.556원", () => {
    expect(LOAD).toBeCloseTo(3.556, 6);
  });
  it("단계별 투입공수(M/M)", () => {
    expect(BUDGET.map(totalMM)).toEqual([16, 56, 33]);
  });
  it("인건비 = Σ M/M × KOSA 직무별 월평균임금 × 3.556", () => {
    expect(BUDGET.map(labor)).toEqual([495_170_753, 1_766_368_512, 1_097_986_170]);
  });
  it("단계 합계 = 인건비 + 직접경비", () => {
    expect(BUDGET.map(sum)).toEqual([509_170_753, 1_834_240_512, 1_185_593_970]);
  });
  it("기업 팝업 수수료(하한) — 153곳 × 성립 30% × 104밤 × 2자리 × 30만 × 10%", () => {
    expect(popupRevenue()).toBe(286_416_000);
  });
});
