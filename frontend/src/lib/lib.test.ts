import { describe, expect, it } from "vitest";
import demo from "../data/demo.json";
import { groups, JOIN, MIN_TEAMS, openAtLeast, resolve, waiting, withPledge, type Pledge } from "./match";
import { AGGLO, conv, convAlone, extension, total, type Model } from "./model";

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

  it("행사 지역 동참(JOIN)은 혼자여도 바로 켜지고, 대기 중이던 상인끼리 약속도 함께 센다", () => {
    expect(resolve([P("a", 24, JOIN)]).get("a")).toBe(24);
    const r = resolve([P("a", 24, JOIN), P("b", 24, 3), P("c", 24, 3)]);
    expect(openAtLeast(r, 24)).toBe(3);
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

  it("전환 비율은 혼자 × 가게 수^0.5 (Koster 외 2019) 로 오르고 서울 중앙값에서 멈춘다", () => {
    expect(AGGLO.elasticity).toBe(0.5);
    expect(conv(m, 1)).toBeCloseTo(m.convAlone);
    expect(conv(m, 4, 0.1)).toBeCloseTo(0.2);
    expect(conv(m, 8, 0.1)).toBeCloseTo(0.1 * Math.sqrt(8));
    expect(conv(m, 400, 0.1)).toBeCloseTo(m.convTogether);
    expect(conv(m, 8, 1.3)).toBeCloseTo(1.3); // 이미 중앙값보다 높은 업종(주점)은 그대로
    expect(conv(m, 4)).toBeGreaterThan(conv(m, 3));
  });

  it("인건비는 시각과 상관없이 최저시급 (5인 미만 — 야간 가산 없음)", () => {
    const rows = extension(m, { eveHour: 100000, nightHour: 10000 }, 21, 24, 1, 1);
    expect(rows.map((r) => r.from)).toEqual([21, 22, 23]);
    expect(rows.map((r) => r.cost)).toEqual(rows.map(() => Math.round(m.wage + m.utilityPerHour)));
  });

  it("추가 인력이 5명이면 상시 5인 이상으로 보고 22시 뒤 인건비 1.5배, 새벽 3시(27)까지 계산", () => {
    const four = extension(m, { eveHour: 100000, nightHour: 10000 }, 21, 27, 1, 4);
    expect(four.map((r) => r.from)).toEqual([21, 22, 23, 24, 25, 26]);
    expect(four.every((r) => r.cost === Math.round(4 * m.wage + m.utilityPerHour))).toBe(true);
    const five = extension(m, { eveHour: 100000, nightHour: 10000 }, 21, 27, 1, 5);
    expect(five[0].cost).toBe(Math.round(5 * m.wage + m.utilityPerHour));
    expect(five.slice(1).every((r) => r.cost === Math.round(5 * m.wage * 1.5 + m.utilityPerHour))).toBe(true);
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
  it("날짜를 콕 집은 토막은 그날에만 — 지난 점등식·다른 날 공연은 오늘 저녁이 아니다", () => {
    const { latestHourOn, timeOn, eveningToday } = mod;
    const magok = "점등식 행사: 2026. 11. 27. 18:30~19:00 / 경관조성: 매일 17:00~22:00";
    expect(latestHourOn(magok, 5, { m: 12, d: 18 })).toBe(22);
    expect(timeOn(magok, 5, { m: 12, d: 18 })).toBe("경관조성: 매일 17:00~22:00");
    expect(timeOn(magok, 5, { m: 11, d: 27 })).toBe(magok);
    const ballet = "12.18.(금) 19:30 / 12.19.(토) 15:00";
    expect(latestHourOn(ballet, 5, { m: 12, d: 18 })).toBe(19.5);
    expect(latestHourOn(ballet, 6, { m: 12, d: 19 })).toBe(15);
    expect(latestHourOn("[워크숍] 17일, [라이브 스튜디오] 18-19일 19:00~21:00", 4, { m: 12, d: 17 })).toBeNull();
    expect(latestHourOn("[워크숍] 17일, [라이브 스튜디오] 18-19일 19:00~21:00", 5, { m: 12, d: 18 })).toBe(21);
    expect(latestHourOn("평일 19:30 / 24,25,26일 15:30,18:30 / 27일 21:00", 3, { m: 12, d: 25 })).toBe(19.5);
    expect(latestHourOn("평일 19:30 / 24,25,26일 15:30,18:30 / 27일 21:00", 0, { m: 12, d: 27 })).toBe(21);
    // 기간의 시작을 말하는 날짜("부터")는 그날만이 아니다
    expect(latestHourOn("화-일 10:00~18:00 ※ 월 휴관, 9.15.(화)부터 화,수,금,토,일 21:00까지", 3, { m: 12, d: 16 })).toBe(21);
    const ev = (time: string | undefined, festival = false) => ({ id: "x", title: "t", cat: "c", gu: "g", place: "p", start: "2026-12-01", end: "2026-12-31", free: true, festival, time });
    expect(eveningToday(ev("10:00~18:00", true), 5, { m: 12, d: 18 })).toBe(false);
    expect(eveningToday(ev("10:00~19:00"), 5, { m: 12, d: 18 })).toBe(false);
    expect(eveningToday(ev("19:30~20:50"), 5, { m: 12, d: 18 })).toBe(true);
    expect(eveningToday(ev("프로그램별 상이", true), 5, { m: 12, d: 18 })).toBe(true);
    expect(eveningToday(ev("프로그램별 상이"), 5, { m: 12, d: 18 })).toBe(false);
    expect(eveningToday(ev(magok, true), 5, { m: 12, d: 18 })).toBe(true);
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
  it("목적지별 막차 — 행선지가 목적지와 같거나 더 먼 열차만", async () => {
    const { routeTo, plusMin } = await import("./transit");
    const r = routeTo("연신내역", at("22:00"))!;
    expect(r.dest).toBe("연신내");
    const an = r.routes.find((x) => x.from.st.name === "안국")!;
    // 독립문행(00:56)은 연신내 전에 끝나므로 구파발행 00:40
    expect(an.train.dest).toBe("구파발");
    expect(an.train.t).toBe("24:40");
    expect(an.stops).toBe(7);
    // 5호선 역(광화문·종로3가)에서는 한 번 갈아타는 길 (연신내는 3·6호선)
    const l5 = r.routes.filter((x) => x.from.st.line === "5호선");
    expect(l5.length).toBeGreaterThan(0);
    expect(l5.every((x) => x.via && ["3호선", "6호선"].includes(x.via.line))).toBe(true);
    // 환승역은 같은 역의 다른 노선도 출발역 (종로3가 3호선)
    expect(r.routes.some((x) => x.from.st.name === "종로3가" && x.from.st.line === "3호선" && !x.via)).toBe(true);
    // 늦게 나서도 되는 길부터 (안국 00:40 − 걸어서 20분 > 경복궁 00:42 − 25분)
    expect(r.routes[0].from.st.name).toBe("안국");
    expect(r.routes.every((x, i, a) => !i || a[i - 1].leaveIn >= x.leaveIn)).toBe(true);
    // 5호선 갈래: 마천 지선(둔촌동)은 마천행만, 하남 쪽(길동)은 마천행으로 못 간다
    const direct = (d: string) => routeTo(d, at("22:00"))!.routes.find((x) => !x.via && x.from.st.line === "5호선")!;
    expect(direct("둔촌동").train.dest).toBe("마천");
    expect(direct("길동").train.dest).not.toBe("마천");
    // 다른 노선은 한 번 갈아타서 (안국 3호선 → 2호선)
    const gn = routeTo("강남", at("22:00"))!;
    expect(gn.lines).toContain("2호선");
    expect(gn.routes[0].via?.line).toBe("2호선");
    expect(gn.routes[0].stops).toBeGreaterThan(5);
    expect(routeTo("없는역이름", at("22:00"))).toBeNull();
    expect(plusMin("24:40", 25)).toBe("01:05");
  });
});

describe("transit — 서울 전체 역 · 순환선 · 기준점", async () => {
  const { routeTo, stationsNow, stationByName } = await import("./transit");
  const at = (hhmm: string, day = "2026-12-16") => Date.parse(`${day}T${hhmm}:00+09:00`);
  const hongdae = { lat: 37.5571, lon: 126.9245 };
  it("기준점 근처 역만, 가까운 순", () => {
    const near = stationsNow(at("22:00"), hongdae);
    expect(near[0].st.name).toBe("홍대입구");
    expect(near.every((x, i, a) => x.m <= 1700 && (!i || a[i - 1].m <= x.m))).toBe(true);
    expect(stationByName("강남", "2호선")?.line).toBe("2호선");
  });
  it("2호선 순환 — 홍대입구에서 강남까지 같은 노선으로", () => {
    const near = stationsNow(at("22:00"), hongdae);
    const r = routeTo("강남", at("22:00"), near)!;
    const d = r.routes.find((x) => x.from.st.name === "홍대입구" && !x.via)!;
    expect(d).toBeTruthy();
    // 상행(내선)·하행(외선) 중 더 늦은 열차, 한 바퀴보다 짧게
    expect(d.stops).toBeGreaterThan(0);
    expect(d.stops).toBeLessThan(43);
  });
});

describe("오늘 밤 흐름 — 지역·추천", async () => {
  const { areaOf, recommend, nearbyLate, litAlleysNear, SAMCHEONG, SAMCHEONG_CD, spots } = await import("./area");
  it("주소의 area → 지역 (my는 위치가 있어야)", () => {
    expect(areaOf("samcheong")).toBe(SAMCHEONG);
    expect(areaOf("my")).toBeNull();
    expect(areaOf("my", { lat: 37.55, lon: 126.92 })?.kind).toBe("my");
    expect(areaOf("POI066")?.code).toBe("POI066");
    expect(areaOf("POI999")).toBeNull();
  });
  it("상권 480곳 모두 서울 안 좌표 · 삼청동 상권이 있다", () => {
    expect(spots.length).toBe(demo.seoul.rows.length);
    expect(spots.every((s) => s.lat > 37.4 && s.lat < 37.72 && s.lon > 126.75 && s.lon < 127.2)).toBe(true);
    expect(SAMCHEONG_CD).not.toBeNull();
  });
  it("늦게까지 붐비는 상권 — 반경 안, 닫히는 골목은 뒤로, 밤 매출 많이 남는 점수대 순", () => {
    const late = nearbyLate(SAMCHEONG.center, undefined, "0123456789abcdef");
    expect(late.every((x) => x.m <= 1500)).toBe(true);
    const open = late.filter((x) => !x.item.closed);
    expect(late.slice(0, open.length).every((x) => !x.item.closed)).toBe(true);
    const band = (x: (typeof late)[number]) => Math.floor(x.item.salesRet * 10 + 1e-9);
    expect(open.every((x, i, a) => !i || band(a[i - 1]) >= band(x))).toBe(true);
    const rec = recommend(SAMCHEONG, []);
    expect(rec.events).toHaveLength(0);
    expect(rec.late.length).toBeLessThanOrEqual(12);
  });
  it("켜진 골목은 고른 지역 근처(1.5km)일 때만 — 북촌은 뜨고 강남역은 안 뜬다", () => {
    const bukchon = areaOf("POI066")!;
    const near = litAlleysNear(bukchon.center);
    expect(near.map((x) => x.item.key)).toEqual(["samcheong"]);
    expect(near[0].m).toBeLessThan(1500);
    expect(litAlleysNear({ lat: 37.4979, lon: 127.0276 })).toHaveLength(0);
  });
});

describe("집 — 이 기기에만", async () => {
  const { setHome, homeNow } = await import("./home");
  it("아는 역만 집으로 ('역'은 떼고)", () => {
    expect(setHome("없는역")).toBe(false);
    expect(setHome("연신내역")).toBe(true);
    expect(homeNow().home).toBe("연신내");
  });
});

describe("핫플 지역 3D — src/data/areas", async () => {
  const { areas3d, area3dAt, loadArea3D } = await import("../twin/areas");
  const { hotspots } = await import("./search");
  const { alleyCenter } = await import("./nearby");
  it("8곳, 핫플 코드가 실제 있고 상자는 약 900m", () => {
    expect(areas3d.map((a) => a.key)).toEqual(["hongdae", "yeonnam", "seongsu", "itaewon", "ikseon", "seochon", "gangnam", "kondae"]);
    for (const a of areas3d) {
      expect(hotspots.some((h) => h.code === a.code)).toBe(true);
      expect(Math.round((a.bbox.north - a.bbox.south) * 111_320)).toBeGreaterThan(880);
    }
  });
  it("지점이 든 지역을 찾는다 (강남역 상권 → 강남, 삼청동 골목 → 없음)", () => {
    expect(area3dAt({ lat: 37.4979, lon: 127.0276 })?.key).toBe("gangnam");
    expect(area3dAt(alleyCenter)).toBeUndefined();
  });
  it("지역 데이터는 고를 때 받는다 — 상자와 목록이 같다", async () => {
    const d = await loadArea3D("gangnam");
    expect(d.bbox).toEqual(areas3d.find((a) => a.key === "gangnam")!.bbox);
    expect(d.buildings.b.length).toBeGreaterThan(300);
    expect(d.terrain.h.length).toBe(d.terrain.nx * d.terrain.ny);
    await expect(loadArea3D("nope")).rejects.toThrow();
  });
});

describe("사장님 첫 방문 — 지역 → 상호·주소", async () => {
  const { setOwner, clearOwner, ownerNow, regions, inPilot, shopsNear } = await import("./owner");
  const { search } = await import("./search");
  const { alleyCenter } = await import("./nearby");
  it("동네 이름으로 지역을 찾고, 삼청동만 시범 운영 안", () => {
    const sam = search("삼청동", regions)[0];
    expect(sam.name).toBe("삼청동");
    expect(inPilot(sam)).toBe(true);
    const gn = search("강남역", regions)[0];
    expect(inPilot(gn)).toBe(false);
  });
  it("가까운 골목 가게 순, 상호가 비었거나 골목 밖 가게면 저장 안 함", () => {
    const near = shopsNear(alleyCenter);
    expect(near[0].m).toBeLessThanOrEqual(near[1].m);
    clearOwner();
    expect(setOwner("  ", near[0].s.id)).toBe(false);
    expect(setOwner("삼청 국숫집", "nope")).toBe(false);
    expect(setOwner(" 삼청 국숫집 ", near[0].s.id)).toBe(true);
    expect(ownerNow()).toEqual({ name: "삼청 국숫집", shop: near[0].s.id });
    clearOwner();
    expect(ownerNow()).toBeNull();
  });
  it("첫 화면에서 고른 방식은 남고, 가게를 정하면 묻는 화면이 닫힌다", async () => {
    const { setStart, startNow, askShop } = await import("./owner");
    setStart("join");
    expect(startNow()).toBe("join");
    setStart("lead");
    expect(startNow()).toBe("lead");
    // 가게를 지워도(가게 바꾸기) 고른 방식은 그대로 — 첫 화면을 다시 묻지 않는다
    clearOwner();
    expect(startNow()).toBe("lead");
    askShop();
    expect(setOwner("삼청 국숫집", shopsNear(alleyCenter)[0].s.id)).toBe(true);
    clearOwner();
  });
  it("삼청동 밖 상권은 고르는 순간 열린다 — 가장 가까운 상권, 상호·업종만으로 등록", async () => {
    const { nearestRow, setOwnerRegion, regionShopId } = await import("./owner");
    const { placeOf, regionShop, catsOf, PILOT } = await import("./place");
    const { extension, total } = await import("./model");
    const dong = search("문래동", regions)[0];
    expect(inPilot(dong)).toBe(false);
    const { row } = nearestRow(dong);
    expect(row.gu).toBe("영등포구");
    const place = placeOf(row.cd)!;
    expect(place.pilot).toBe(false);
    expect(catsOf(place).at(-1)).toBe("기타");
    // 손익 식은 같고 그 상권의 값만 넣는다
    expect(place.model.popRet).toBe(row.popRet);
    expect(place.model.wage).toBe(PILOT.model.wage);
    expect(Number.isFinite(total(extension(place.model, place.perStore["한식음식점"], 21, 24, 4, 0)))).toBe(true);
    expect(placeOf("0000000")).toBeNull();
    clearOwner();
    expect(setOwnerRegion("  ", row.cd, "한식음식점")).toBe(false);
    expect(setOwnerRegion("문래 국숫집", "0000000", "한식음식점")).toBe(false);
    expect(setOwnerRegion("문래 국숫집", row.cd, "한식음식점")).toBe(true);
    const me = regionShop(ownerNow()!, place);
    expect(me).toMatchObject({ id: regionShopId(row.cd), cat: "한식음식점", kind: "한식", addr: `${row.gu} ${row.dong}` });
    clearOwner();
  });
});

describe("경제 효과 — 산업연관표 계수 · 부가세", async () => {
  const { economy, IO } = await import("./model");
  it("1.1억 원(부가세 포함) 매출 → 공급가 1억, 매출세액 1천만, 의제매입 뺀 부가세, 계수대로 번진다", () => {
    const e = economy(110_000_000, 0.35);
    expect(e.supply).toBeCloseTo(1e8);
    expect(e.vatOut).toBeCloseTo(1e7);
    expect(e.vat).toBeCloseTo(1e7 - 0.35e8 * (8 / 108));
    expect(e.localVat).toBeCloseTo(e.vat * 0.253);
    expect(e.output).toBeCloseTo(1e8 * IO.output);
    expect(e.jobs).toBeCloseTo(0.1 * 18.4);
  });
  it("옮겨 온 몫을 빼고 순증만 — 논문 표3 대체 비율 63.5%, 영국 표준 '중간' 50%", async () => {
    const { DISPLACEMENT, netOf } = await import("./model");
    expect(DISPLACEMENT.evidence).toBeCloseTo(0.635, 6);
    expect(DISPLACEMENT.standard).toBe(0.5);
    expect(netOf(1000, DISPLACEMENT.evidence)).toBeCloseTo(365);
    // 순증이 상한보다 작고, 표준값 쪽이 그 사이
    const g = demo.seoul.missedYear;
    const lo = economy(netOf(g, DISPLACEMENT.evidence), 0.35).vat, mid = economy(netOf(g, DISPLACEMENT.standard), 0.35).vat, hi = economy(g, 0.35).vat;
    expect(lo).toBeLessThan(mid);
    expect(mid).toBeLessThan(hi);
  });
});

describe("같은 점수대는 기기마다 다른 순서", async () => {
  const { fairSort, bandOf } = await import("./fair");
  const items = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, score: [95, 91, 88, 84, 72][i % 5] }));
  const sortBy = (seed: string) => fairSort(items, (x) => x.score, (x) => x.id, 10, seed);
  it("점수대가 다르면 점수 순서를 지킨다", () => {
    const a = sortBy("aaaaaaaaaaaaaaaa");
    expect(a.every((x, i) => !i || bandOf(a[i - 1].score, 10) >= bandOf(x.score, 10))).toBe(true);
  });
  it("같은 기기(시드)는 늘 같은 순서, 다른 기기는 다른 순서", () => {
    const ids = (seed: string) => sortBy(seed).map((x) => x.id).join();
    expect(ids("aaaaaaaaaaaaaaaa")).toBe(ids("aaaaaaaaaaaaaaaa"));
    const seeds = ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb", "cccccccccccccccc", "dddddddddddddddd"];
    expect(new Set(seeds.map(ids)).size).toBeGreaterThan(1);
  });
  it("같은 점수대 맨 앞이 한 곳으로 몰리지 않는다", () => {
    const firsts = new Set(Array.from({ length: 30 }, (_, i) => sortBy(i.toString(16).padStart(16, "0"))[0].id));
    expect(firsts.size).toBeGreaterThan(3);
  });
});

describe("닫히는 골목 점수", () => {
  const rows = demo.seoul.rows;
  it("저녁 외식 상권 모두 0~100 점수, 식대로 계산된다", () => {
    expect(rows.every((r) => r.score >= 0 && r.score <= 100)).toBe(true);
    for (const r of rows.slice(0, 50)) {
      const { demand, supply, spend } = r.parts;
      expect(r.score).toBeCloseTo(100 * Math.sqrt(demand * (0.6 * supply + 0.4 * spend)), 0);
    }
  });
  it("점수가 높은 곳은 대부분 '닫히는 골목'이다", () => {
    const top = [...rows].sort((a, b) => b.score - a.score).slice(0, 50);
    expect(top.filter((r) => r.closed).length).toBeGreaterThan(40);
  });
});

describe("손님 기준 마지막 주문 추천", async () => {
  const { lastOrder, eatMin } = await import("./lastOrder");
  const { routeTo, stationsNow, serviceNow } = await import("./transit");
  // 2026-12-16(수) 21:00 KST
  const ms = Date.UTC(2026, 11, 16, 12, 0);
  const shops = demo.alley.shops;
  const yangsik = shops.find((s) => s.kind === "양식")!;
  it("집을 모르면 가게 마감 − 먹는 시간", () => {
    const lo = lastOrder(yangsik, 24, null, ms)!;
    expect(lo.by).toBe("close");
    expect(lo.at).toBe(24 * 60 - eatMin("양식"));
    expect(lo.clock).toBe("23:00");
    expect(lo.left).toBe(24 * 60 - 60 - serviceNow(ms).min);
  });
  it("집이 있으면 가게 좌표에서 막차에 맞춰 나설 시각과 마감 중 이른 쪽", () => {
    const lo = lastOrder(yangsik, 26, "연신내", ms)!;
    const r = routeTo("연신내", ms, stationsNow(ms, yangsik))!.routes[0];
    const leave = serviceNow(ms).min + r.leaveIn;
    expect(lo.by).toBe(leave < 26 * 60 ? "train" : "close");
    expect(lo.at).toBe(Math.min(leave, 26 * 60) - eatMin("양식"));
  });
  it("역에서 먼 가게일수록 더 일찍 주문해야 한다 (같은 업종·같은 마감)", () => {
    const han = shops.filter((s) => s.kind === "한식");
    const los = han.map((s) => ({ s, lo: lastOrder(s, 26, "연신내", ms)! })).filter((x) => x.lo.by === "train");
    expect(los.length).toBeGreaterThan(3);
    for (const a of los) for (const b of los) {
      if (a.lo.route!.from.st.id === b.lo.route!.from.st.id && a.lo.route!.train.t === b.lo.route!.train.t && a.lo.route!.from.walk < b.lo.route!.from.walk) {
        expect(a.lo.at).toBeGreaterThan(b.lo.at);
      }
    }
  });
  it("모르는 역을 집으로 주면 마감 기준으로 돌아간다", () => {
    expect(lastOrder(yangsik, 23, "없는역", ms)!.by).toBe("close");
  });
});

describe("막차를 놓치면 심야버스", async () => {
  const { nightBusFrom, nightRoutes, NIGHT_BUS_M } = await import("./nightBus");
  const { alleyCenter } = await import("./nearby");
  it("삼청동 골목 근처에 N버스 정류장이 있고, 노선 이름이 있다", () => {
    const nb = nightBusFrom(alleyCenter)!;
    expect(nb).not.toBeNull();
    expect(nb.m).toBeLessThanOrEqual(NIGHT_BUS_M);
    expect(nb.routes.length).toBeGreaterThan(0);
    for (const r of nb.routes) expect(nightRoutes[r]).toBeTruthy();
  });
  it("집 역 근처에도 서는 노선이 있으면 그 정류장을 먼저 고른다", () => {
    const gangnam = { lat: 37.4979, lon: 127.0276 };
    const nb = nightBusFrom(gangnam, "홍대입구")!;
    expect(nb.toHome).toBe(true);
    expect(nb.routes.every((r) => ["N26", "N51", "N62", "N72", "N73", "N75"].includes(r))).toBe(true);
  });
  it("걸어갈 거리에 정류장이 없으면 null", () => {
    expect(nightBusFrom({ lat: 37.3, lon: 127.3 })).toBeNull();
  });
});
