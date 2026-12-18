import { describe, expect, it } from "vitest";
import { addDays, BASE, bidError, board, demoNotices, fromYmd, nextMonday, nightClose, offerTonight, placeBid, postTerm, removeNotice, standing, termClose, tonightOffer, withdrawTonight, ymd, type Bid, type Notice } from "./notices";

const FRI = new Date(2026, 11, 18, 17, 0); // 2026-12-18 금요일 오후 5시
const b = (id: string, amount: number, at = 0, mine?: true): Bid => ({ id, brand: id, amount, at, ...(mine ? { mine } : {}) });

describe("팝업 공고 날짜", () => {
  it("다음 월요일, 기간 공고 마감은 첫 밤 이틀 전 18시", () => {
    expect(nextMonday(FRI)).toBe("2026-12-21");
    expect(nextMonday(new Date(2026, 11, 21))).toBe("2026-12-28");
    expect(new Date(termClose("2026-12-21"))).toEqual(new Date(2026, 11, 19, 18));
    expect(addDays("2026-12-21", 29)).toBe("2027-01-19");
  });
  it("오늘 밤 공고 마감은 오후 7시, 늦게 내면 1시간 뒤", () => {
    expect(new Date(nightClose("2026-12-18", FRI.getTime()))).toEqual(new Date(2026, 11, 18, 19));
    const late = new Date(2026, 11, 18, 21, 30).getTime();
    expect(nightClose("2026-12-18", late)).toBe(late + 3600_000);
  });
});

describe("서울시 기간 공고", () => {
  it("1달이면 30밤, 최소 입찰가 = 밤 기준가 × 밤 수, 기업 자리는 빈 점포 수까지", () => {
    const n = postTerm({ area: "S3120005", areaName: "삼청동", gu: "종로구", spots: [{ addr: "삼청로 1" }, { addr: "  " }], brandSlots: 5, term: "month", from: "2026-12-21", perNight: 200_000 }, FRI.getTime());
    expect(n.spots).toHaveLength(1);
    expect(n.brandSlots).toBe(1);
    expect([n.nights, n.to, n.minBid]).toEqual([30, "2027-01-19", 6_000_000]);
    expect(board(FRI).notices.some((x) => x.id === n.id)).toBe(true);
    removeNotice(n.id);
    expect(board(FRI).notices.some((x) => x.id === n.id)).toBe(false);
  });
  it("빈 점포가 없으면 올리지 않는다", () => {
    expect(() => postTerm({ area: "samcheong", areaName: "삼청동", gu: "종로구", spots: [{ addr: "" }], brandSlots: 1, term: "week", from: "2026-12-21", perNight: 1 })).toThrow();
  });
});

describe("사장님 오늘 밤 가게 앞 자리", () => {
  it("가게·날짜마다 하나, 내리면 사라지고 지난 밤 공고는 안 보인다", () => {
    const shop = { id: "x1", addr: "삼청로 9" };
    offerTonight(shop, FRI);
    offerTonight(shop, FRI);
    expect(board(FRI).notices.filter((n) => n.shop === "x1")).toHaveLength(1);
    expect(tonightOffer("x1", FRI)?.minBid).toBe(BASE.front);
    expect(board(new Date(2026, 11, 19)).notices.some((n) => n.shop === "x1")).toBe(false);
    withdrawTonight("x1", FRI);
    expect(tonightOffer("x1", FRI)).toBeUndefined();
  });
});

describe("기업 입찰", () => {
  const n = { ...demoNotices(FRI).notices[0], brandSlots: 2 } as Notice;
  it("마감·최소가·만 원 단위를 지킨다", () => {
    expect(bidError(n, "브랜드", n.minBid, n.closes)).toMatch("마감");
    expect(bidError(n, "", n.minBid, 0)).toMatch("브랜드");
    expect(bidError(n, "브랜드", n.minBid - 10_000, 0)).toMatch("최소");
    expect(bidError(n, "브랜드", n.minBid + 5_000, 0)).toMatch("만 원");
    expect(bidError(n, "브랜드", n.minBid, 0)).toBeNull();
  });
  it("높은 입찰 순, 같으면 먼저 낸 쪽 — 위에서 기업 자리 수만큼 낙찰", () => {
    const s = standing(n, [b("a", 7_000_000, 1), b("m", 8_000_000, 3, true), b("c", 8_000_000, 2), b("d", 6_000_000)]);
    expect(s.sorted.map((x) => x.id)).toEqual(["c", "m", "a", "d"]);
    expect(s.mine).toMatchObject({ rank: 2, win: true });
    expect(s.toWin).toBe(8_010_000);
    expect(standing(n, [b("a", 7_000_000)]).toWin).toBe(n.minBid);
  });
  it("같은 공고에 다시 내면 내 입찰을 바꾼다", () => {
    const at = fromYmd(ymd(FRI)).getTime();
    expect(placeBid(n, "우리 브랜드", 9_500_000, at)).toBeNull();
    expect(placeBid(n, "우리 브랜드", 9_600_000, at)).toBeNull();
    const mine = board(FRI).bids[n.id].filter((x) => x.mine);
    expect(mine.map((x) => x.amount)).toEqual([9_600_000]);
    expect(board(FRI).brand).toBe("우리 브랜드");
  });
});

describe("예시 공고", () => {
  it("삼청동 1달 · 성수역 인근 1주 · 닫히는 골목 1주, 가게가 켜져 있으면 오늘 밤 가게 앞 하나", () => {
    const d = demoNotices(FRI, { id: "s", addr: "삼청로 1" });
    expect(d.notices.map((n) => [n.kind, n.nights])).toEqual([["term", 30], ["term", 7], ["term", 7], ["night", 1]]);
    expect(d.notices.every((n) => n.demo && n.closes > FRI.getTime())).toBe(true);
    expect(demoNotices(FRI).notices.some((n) => n.kind === "night")).toBe(false);
  });
});

describe("내 입찰 상태", () => {
  it("예시 이력 — 이번 주 낙찰 한 건, 지난 팝업 완료 한 건(영수증)", async () => {
    const { demoHistory, bidState, isSettled } = await import("./notices");
    const h = demoHistory(FRI);
    const [won, done] = h.notices;
    expect(bidState(won, h.bids[won.id], FRI.getTime())).toBe("won");
    expect(isSettled(won, h.bids[won.id], FRI.getTime())).toBe(false);
    expect(bidState(done, h.bids[done.id], FRI.getTime())).toBe("done");
    expect(isSettled(done, h.bids[done.id], FRI.getTime())).toBe(true);
    // 마감 전이면 진행 중, 마감 뒤 낙찰 못 하면 완료(영수증 없음)
    const open = demoNotices(FRI).notices[0];
    expect(bidState(open, [], FRI.getTime())).toBe("open");
    const lost = [{ id: "a", brand: "다른 곳", amount: 2_000_000, at: 1 }, { id: "m", brand: "우리", amount: 1_500_000, at: 2, mine: true as const }];
    expect(bidState(won, lost, FRI.getTime())).toBe("done");
    expect(isSettled(won, lost, FRI.getTime())).toBe(false);
  });
});
