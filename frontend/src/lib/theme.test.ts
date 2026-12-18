import { describe, expect, it } from "vitest";
import demo from "../data/demo.json";
import { MIN_TEAMS, resolve, type Pledge } from "./match";
import { cleanTheme, groupOf, periodDays, periodLabel, sameGroup, THEME_MAX, THEMES, themeGroups } from "./theme";

const seed = demo.pledges.map((p) => ({ shop: p.shop, tiers: [{ until: p.until, minShops: p.minShops }], by: "seed" as const }));

describe("테마 신청", () => {
  it("기간 — 오늘 밤부터 끝나는 날까지, 없거나 지났으면 오늘 하루", () => {
    const today = "2026-12-18";
    expect(periodDays(undefined, today)).toBe(1);
    expect(periodDays("2026-12-17", today)).toBe(1);
    expect(periodDays("2026-12-24", today)).toBe(7);
    expect(periodDays("2027-01-02", today)).toBe(16);
    expect(periodDays("12월 24일", today)).toBe(1);
    expect(periodLabel(undefined, today)).toBe("오늘 하루");
    expect(periodLabel("2026-12-24", today)).toBe("12월 24일까지 7일");
    // 기간이 다르면 '이미 신청한 그대로'가 아니다
    expect(sameGroup({ lead: "a", theme: "t" }, { lead: "a", theme: "t", to: "2026-12-24" })).toBe(false);
    expect(sameGroup({ lead: "a", theme: "t", to: "2026-12-24" }, { lead: "a", theme: "t", to: "2026-12-24" })).toBe(true);
    // 묶음의 기간은 대표가 정한 것
    const g = { lead: "a", theme: "t", to: "2026-12-24" };
    const ps: Pledge[] = ["b", "a", "c", "d"].map((shop) => ({ shop, tiers: [{ until: 24, minShops: MIN_TEAMS }], group: shop === "a" ? g : { lead: "a", theme: "t" } }));
    expect(themeGroups(ps, resolve(ps))[0]).toMatchObject({ to: "2026-12-24", lit: 4 });
  });

  it("테마 한 줄은 공백을 줄이고 길이를 자른다", () => {
    expect(cleanTheme("  맥주의   거리 ")).toBe("맥주의 거리");
    expect(cleanTheme("가".repeat(60))).toHaveLength(THEME_MAX);
    expect(cleanTheme("   ")).toBe("");
  });

  it("예시 약속은 마감 시각이 같은 가게끼리 한 테마로 묶인다", () => {
    const gs = themeGroups(seed, resolve(seed));
    expect(gs).toHaveLength(new Set(demo.pledges.map((p) => p.until)).size);
    expect(gs.reduce((n, g) => n + g.shops.length, 0)).toBe(seed.length);
    for (const g of gs) {
      expect(THEMES).toContain(g.theme);
      expect(g.shops).toContain(g.lead);
    }
    // 켜진 묶음이 먼저
    expect(gs[0].lit).toBeGreaterThanOrEqual(gs[gs.length - 1].lit);
  });

  it("대표가 합의한 가게를 묶어 신청하면 대표 포함 4곳에서 바로 켜진다", () => {
    const group = { lead: "a", theme: "맥주의 거리" };
    const tiers = [{ until: 24, minShops: MIN_TEAMS }];
    const three: Pledge[] = ["a", "b", "c"].map((shop) => ({ shop, tiers, group }));
    expect(resolve(three).size).toBe(0);
    const four = [...three, { shop: "d", tiers, group }];
    const r = resolve(four);
    expect(r.size).toBe(4);
    const [g] = themeGroups(four, r);
    expect(g).toMatchObject({ lead: "a", theme: "맥주의 거리", lit: 4, until: 24 });
  });

  it("사장님이 적은 테마가 예시 테마보다 먼저이고, 테마 없이 동참한 가게는 묶음이 없다", () => {
    const s = seed[0];
    expect(groupOf({ ...s, group: { lead: s.shop, theme: "우리 테마" } })?.theme).toBe("우리 테마");
    expect(groupOf({ shop: "x", tiers: [{ until: 23, minShops: 1 }], by: "guest" })).toBeUndefined();
    expect(sameGroup(undefined, undefined)).toBe(true);
    expect(sameGroup({ lead: "a", theme: "t" }, { lead: "a", theme: "u" })).toBe(false);
  });
});
