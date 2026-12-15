import { describe, expect, it } from "vitest";
import demo from "../data/demo.json";
import { groups, openAtLeast, resolve, waiting, withPledge, type Pledge } from "./match";
import { conv, convAlone, extension, total, type Model } from "./model";

const P = (shop: string, until: number, minShops: number): Pledge => ({ shop, tiers: [{ until, minShops }] });

describe("조건부 약속 매칭", () => {
  it("조건을 채운 약속만 성립한다", () => {
    const r = resolve([P("a", 24, 3), P("b", 24, 3), P("c", 24, 3)]);
    expect(openAtLeast(r, 24)).toBe(3);
  });

  it("한 곳이 빠지면 연쇄로 무너진다", () => {
    // c는 4곳을 원한다 → c가 빠지면 a·b(3곳 조건)도 2곳뿐이라 무너진다
    const r = resolve([P("a", 24, 3), P("b", 24, 3), P("c", 24, 4)]);
    expect(r.size).toBe(0);
  });

  it("더 늦게 여는 가게는 이른 마감 조건의 머릿수에 들어간다", () => {
    const r = resolve([P("a", 24, 2), P("b", 24, 2), P("c", 23, 3)]);
    expect(r.get("c")).toBe(23);
    expect(openAtLeast(r, 23)).toBe(3);
  });

  it("여러 단계를 건 가게는 성립하는 가장 늦은 단계로 간다", () => {
    const tiered: Pledge = { shop: "t", tiers: [{ until: 24, minShops: 5 }, { until: 23, minShops: 3 }] };
    const r = resolve([tiered, P("a", 23, 3), P("b", 23, 3)]);
    expect(r.get("t")).toBe(23);
  });

  it("한 곳의 약속이 대기 중이던 골목을 성립시킨다 (데모 이야기)", () => {
    const pledges: Pledge[] = demo.pledges.map((p) => P(p.shop, p.until, p.minShops));
    const before = resolve(pledges);
    expect(openAtLeast(before, 24)).toBe(0);
    expect(openAtLeast(before, 23)).toBe(4);
    expect(waiting(pledges, before, 24).length).toBe(4);
    const after = withPledge(pledges, P(demo.me, 24, 5));
    expect(openAtLeast(after, 24)).toBe(5);
    expect(openAtLeast(after, 23)).toBe(9);
    expect(groups(after).map((g) => g.until)).toEqual([24, 23]);
  });
});

describe("연장 손익", () => {
  const m = demo.model as Model;
  const ps = demo.alley.perStore as Record<string, { eveHour: number; nightHour: number }>;

  it("혼자 열 때의 예상은 삼청동 그 업종의 실제 밤 점포당 매출과 같다", () => {
    for (const s of Object.values(ps)) {
      const [row] = extension(m, s, 21, 22, 1, 0);
      expect(Math.abs(row.sales - s.nightHour)).toBeLessThanOrEqual(1);
    }
  });

  it("전환 비율은 함께 여는 가게 수에 따라 오르고 상한에서 멈춘다", () => {
    expect(conv(m, 1)).toBeCloseTo(m.convAlone);
    expect(conv(m, m.togetherAt)).toBeCloseTo(m.convTogether);
    expect(conv(m, 30)).toBeCloseTo(m.convTogether);
    expect(conv(m, 4)).toBeGreaterThan(conv(m, 3));
  });

  it("22시 이후 인건비는 1.5배", () => {
    const rows = extension(m, { eveHour: 100000, nightHour: 10000 }, 21, 24, 1, 1);
    expect(rows.map((r) => r.from)).toEqual([21, 22, 23]);
    expect(rows[1].cost - rows[0].cost).toBe(Math.round(m.wage * 0.5));
  });

  it("데모 가게(양식): 혼자면 손해, 다섯 곳 함께면 이익", () => {
    const s = ps["양식음식점"];
    expect(total(extension(m, s, 21, 24, 1, 1))).toBeLessThan(0);
    expect(total(extension(m, s, 21, 24, 5, 1))).toBeGreaterThan(0);
  });

  it("이미 밤 장사가 되는 업종(주점)은 함께 열어도 전환 비율이 내려가지 않는다", () => {
    const s = ps["호프-간이주점"];
    expect(conv(m, 8, convAlone(m, s))).toBeGreaterThanOrEqual(convAlone(m, s));
  });
});
