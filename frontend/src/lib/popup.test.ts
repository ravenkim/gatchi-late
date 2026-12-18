import { describe, expect, it } from "vitest";
import { allocate, sampleNight, type Applicant, type Rules } from "./popup";

const R: Rules = { slots: 6, gu: "종로구", localShare: 0.5, localFee: 100_000, subsidyRate: 0.3, subsidyCap: 0.5, seed: "s" };
const A = (id: string): Applicant => ({ id, tier: "alley", label: id });
const L = (id: string, gu = "종로구"): Applicant => ({ id, tier: "local", label: id, gu });
const B = (id: string, bid: number): Applicant => ({ id, tier: "brand", label: id, bid });
const tiers = (r: ReturnType<typeof allocate>) => r.seats.map((s) => s.who.tier);

describe("앵커 팝업 자리 배정", () => {
  it("골목 가게가 무조건 먼저, 자리료 없음", () => {
    const r = allocate({ ...R, slots: 2 }, [B("b1", 900_000), L("l1"), A("a1"), A("a2"), A("a3")]);
    expect(r.seats.map((s) => s.who.id)).toEqual(["a1", "a2"]);
    expect(r.seats.every((s) => s.pays === 0)).toBe(true);
  });

  it("남은 자리를 동네와 기업이 나누고, 홀수면 동네가 하나 더", () => {
    const r = allocate({ ...R, slots: 4 }, [A("a1"), L("l1"), L("l2"), L("l3"), B("b1", 300_000), B("b2", 400_000)]);
    expect(tiers(r)).toEqual(["alley", "local", "local", "brand"]);
    expect(r.waiting).toHaveLength(1);
    expect(r.seats[3].who.id).toBe("b2"); // 시장가 — 높은 입찰
    expect(r.outbid.map((b) => b.id)).toEqual(["b1"]);
  });

  it("동네 신청은 같은 자치구만", () => {
    const r = allocate(R, [L("l1"), L("l2", "마포구")]);
    expect(r.outside.map((a) => a.id)).toEqual(["l2"]);
    expect(r.seats.map((s) => s.who.id)).toEqual(["l1"]);
  });

  it("한쪽이 모자라면 빈 자리를 다른 쪽이 가져간다", () => {
    const r = allocate(R, [L("l1"), B("b1", 1), B("b2", 2), B("b3", 3), B("b4", 4), B("b5", 5), B("b6", 6)]);
    expect(tiers(r)).toEqual(["local", "brand", "brand", "brand", "brand", "brand"]);
    const r2 = allocate(R, [L("l1"), L("l2"), L("l3"), L("l4"), L("l5"), B("b1", 1)]);
    expect(tiers(r2).filter((t) => t === "local")).toHaveLength(5);
  });

  it("기업 낙찰금 일부로 동네 자리료를 보조하고, 남으면 상인회 기금", () => {
    const r = allocate({ ...R, slots: 3 }, [L("l1"), L("l2"), B("b1", 400_000)]);
    expect(r.brandTotal).toBe(400_000);
    expect(r.pool).toBe(120_000);
    const local = r.seats.filter((s) => s.who.tier === "local");
    expect(local.map((s) => s.subsidy)).toEqual([50_000, 50_000]); // 자리료의 절반까지만
    expect(local[0].pays).toBe(50_000);
    expect(r.fund).toBe(20_000);
    // 재원이 모자라면 나눠 준다
    const thin = allocate({ ...R, slots: 3 }, [L("l1"), L("l2"), B("b1", 200_000)]);
    expect(thin.seats.filter((s) => s.who.tier === "local").map((s) => s.subsidy)).toEqual([30_000, 30_000]);
    expect(thin.fund).toBe(0);
  });

  it("추첨은 시드로 정해진다", () => {
    const ls = ["l1", "l2", "l3", "l4", "l5", "l6"].map((id) => L(id));
    const pick = (seed: string) => allocate({ ...R, slots: 2, seed }, ls).seats.map((s) => s.who.id);
    expect(pick("x")).toEqual(pick("x"));
    const seen = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => pick(s).join()));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("입찰 예시 — 삼청동 금요일 밤", () => {
  it("골목 가게 2 무료 · 종로구 추첨 2 · 기업 상위 입찰 2, 낙찰금 77만 원이 넷으로 나뉜다", () => {
    const s = sampleNight();
    expect(s.seats.map((x) => [x.who.tier, x.pays])).toEqual([
      ["alley", 0], ["alley", 0], ["local", 50_000], ["local", 50_000], ["brand", 420_000], ["brand", 350_000],
    ]);
    expect(s.outside.map((x) => x.gu)).toEqual(["마포구"]);
    expect(s.outbid.map((x) => x.bid)).toEqual([300_000, 260_000]);
    expect([s.brandTotal, s.host, s.subsidy, s.fund, s.platform]).toEqual([770_000, 462_000, 100_000, 131_000, 77_000]);
    expect(s.host + s.subsidy + s.fund + s.platform).toBe(s.brandTotal);
  });
});
