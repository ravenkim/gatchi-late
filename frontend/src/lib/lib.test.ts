import { describe, expect, it } from "vitest";
import demo from "../data/demo.json";
import { groups, MIN_TEAMS, openAtLeast, resolve, waiting, withPledge, type Pledge } from "./match";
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
    expect(waiting(pledges, before, 24).length).toBe(3);
    expect(pledges.every((p) => p.tiers.every((t) => t.minShops === MIN_TEAMS))).toBe(true);
    const after = withPledge(pledges, P(demo.me, 24, MIN_TEAMS));
    expect(openAtLeast(after, 24)).toBe(4);
    expect(openAtLeast(after, 23)).toBe(8);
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

describe("nearby — 골목 근처 오늘 밤", async () => {
  const mod = await import("./nearby");
  const { latestHour, lateSpot, nearbyEvents, nearbySpots, nightSpots, alleyCenter, meters, walkMin } = mod;
  it("시간 문구에서 가장 늦은 시각을 읽는다", () => {
    expect(latestHour("10:00~18:00")).toBe(18);
    expect(latestHour("월-금 12:00~18:00, 토 11:00~17:00 (일휴무)")).toBe(18);
    expect(latestHour("오후 7:30")).toBe(19.5);
    expect(latestHour("금요일 21시까지 야간개관")).toBe(21);
    expect(latestHour("12.25.(금) 16:00~17:20")).toBeCloseTo(17.33, 1);
    expect(latestHour("프로그램별 상이")).toBeNull();
  });
  it("요일이 붙은 시각은 그 요일에만 — 수요일(3)에 '금요일 21:00 야간개관'은 18시", () => {
    const { latestHourOn } = mod;
    expect(latestHourOn("화 - 일 10:00~18:00 ※월요일 휴관, 금요일 21:00 까지 야간개관", 3)).toBe(18);
    expect(latestHourOn("화 - 일 10:00~18:00 ※월요일 휴관, 금요일 21:00 까지 야간개관", 5)).toBe(21);
    expect(latestHourOn("화-일 10:00~18:00 ※ 월 휴관, 9.15.(화)부터 화,수,금,토,일 21:00까지", 3)).toBe(21);
    expect(latestHourOn("화-일 10:00~18:00 ※ 월 휴관, 9.15.(화)부터 화,수,금,토,일 21:00까지", 4)).toBe(18);
    expect(latestHourOn("매주 수요일 18:30 ~ 20:35 (18:30 식사 / 19:30 공연)", 3)).toBeCloseTo(20.58, 1);
    expect(latestHourOn("매주 수요일 18:30 ~ 20:35", 4)).toBeNull();
    expect(latestHourOn("평일 19:30 / 24,25,26일 15:30,18:30 / 27일 15:30 / 월요일 공연없음", 3)).toBe(19.5);
    expect(latestHourOn("평일 19:30 / 토·일 15:00", 6)).toBe(15);
    expect(latestHourOn("10:00~18:00", 0)).toBe(18);
  });
  it("야경명소 51곳 — 밤에도 열린 곳은 상시·점등·21시 이후", () => {
    expect(nightSpots.length).toBeGreaterThanOrEqual(50);
    expect(nightSpots.every((s) => s.lat > 37.4 && s.lat < 37.75 && s.lon > 126.7 && s.lon < 127.2)).toBe(true);
    const byName = (n: string) => nightSpots.find((s) => s.name.startsWith(n))!;
    expect(lateSpot(byName("청계천"))).toBe(true);
    expect(lateSpot(byName("성수대교"))).toBe(true);
    expect(lateSpot(byName("창덕궁"))).toBe(false);
  });
  it("골목에서 가까운 순, 행사는 저녁까지 하는 것 먼저", () => {
    const near = nearbySpots();
    expect(near[0].m).toBeLessThanOrEqual(near[1].m);
    expect(near[0].item.name).toBe("창덕궁");
    const at = (km: number) => ({ lat: alleyCenter.lat + km / 111.32, lon: alleyCenter.lon });
    const ev = (id: string, km: number, time: string) => ({ id, title: id, cat: "전시/미술", gu: "종로구", place: "", start: "2026-12-16", end: "2026-12-16", free: true, time, festival: false, ...at(km) });
    const got = nearbyEvents([ev("낮", 0.2, "10:00~17:00"), ev("밤", 1.0, "19:00~21:00"), ev("멀리", 3, "19:00")], alleyCenter, 1500, 3);
    expect(got.map((x) => x.item.id)).toEqual(["밤", "낮"]);
    expect(Math.round(meters(alleyCenter, at(1)))).toBe(1000);
    expect(walkMin(1000)).toBe(19);
  });
});

describe("transit — 근처 역 막차", async () => {
  const { serviceNow, stationNow, stations, clock, leftLabel } = await import("./transit");
  // 2026-12-16(수) KST
  const at = (hhmm: string, day = "2026-12-16") => Date.parse(`${day}T${hhmm}:00+09:00`);
  it("새벽 4시 전은 전날 시간표의 24시 넘은 시각으로 본다", () => {
    expect(serviceNow(at("23:00"))).toEqual({ dow: "1", min: 23 * 60 });
    expect(serviceNow(at("00:30", "2026-12-17"))).toEqual({ dow: "1", min: 24 * 60 + 30 });
    expect(serviceNow(at("01:00", "2026-12-20")).dow).toBe("2"); // 일요일 새벽 = 토요일 밤
    expect(serviceNow(at("22:00", "2026-12-20")).dow).toBe("3");
  });
  it("안국역 평일 — 행선지마다 마지막 열차, 남은 분", () => {
    const an = stations.find((s) => s.name === "안국")!;
    const n = stationNow(an, at("23:30"));
    expect(n.dirs).toHaveLength(2);
    expect(n.latest).not.toBeNull();
    expect(n.latest!.left).toBe(+n.latest!.t.slice(0, 2) * 60 + +n.latest!.t.slice(3) - (23 * 60 + 30));
    expect(n.dirs.every((d) => d.trains.every((t, i, a) => !i || a[i - 1].t <= t.t))).toBe(true);
    expect(stationNow(an, at("03:30", "2026-12-17")).latest).toBeNull();
    expect(clock("24:56")).toBe("00:56");
    expect(leftLabel(72)).toBe("1시간 12분");
    expect(leftLabel(-1)).toBe("지났어요");
  });
});
