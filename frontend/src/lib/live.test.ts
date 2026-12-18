import { beforeEach, describe, expect, it } from "vitest";
import demo from "../data/demo.json";
import fixture from "../../server/fixtures/citydata-POI066.json";
import { _clearCache, AREAS, handleLive, slim } from "../../server/live";
import hotspots from "../data/hotspots.json";
import { nightHour, nightSummary, popRetAt, RATIO_MAX, RATIO_MIN, type Live } from "./live";
import { extension, type Model } from "./model";

const m = demo.model as Model;
const series = (pairs: [number, number][]) => ({ series: pairs.map(([h, ppl]) => ({ t: "", h, ppl })) });

describe("그날 밤 시각", () => {
  it("같은 날은 그대로, 다음 날 새벽은 24를 더한다", () => {
    expect(nightHour("2026-12-18 17:00", "2026-12-18 16:00")).toBe(17);
    expect(nightHour("2026-12-19 01:00", "2026-12-18 16:00")).toBe(25);
  });
  it("새벽 0~5시에 보면 전날 밤 기준", () => {
    expect(nightHour("2026-12-19 01:00", "2026-12-19 00:00")).toBe(25);
    expect(nightHour("2026-12-19 06:00", "2026-12-19 00:00")).toBe(null);
  });
  it("citydata 상권 시각 형식(20261215 1110)도 읽는다", () => {
    expect(nightHour("20261215 1110", "2026-12-15 11:00")).toBe(11);
  });
});

describe("오늘 밤 인구 유지율", () => {
  it("예보가 없으면 분기 평균", () => {
    expect(popRetAt(null, 0.62)(22)).toBe(0.62);
    expect(popRetAt(series([[21, 100]]), 0.62)(21)).toBe(0.62); // 저녁 값이 없음
  });
  it("저녁(17~20시) 평균 대비 비율, 예보 없는 시각은 분기 평균", () => {
    const f = popRetAt(series([[17, 100], [18, 120], [19, 100], [20, 80], [21, 70], [22, 50]]), 0.62);
    expect(f(21)).toBeCloseTo(0.7);
    expect(f(22)).toBeCloseTo(0.5);
    expect(f(23)).toBe(0.62);
  });
  it("[0.3, 1.5]로 자른다", () => {
    const f = popRetAt(series([[18, 100], [21, 5], [22, 900]]), 0.62);
    expect(f(21)).toBe(RATIO_MIN);
    expect(f(22)).toBe(RATIO_MAX);
  });
  it("요약: 연장 시간 중 예보로 계산한 시간 수", () => {
    const s = nightSummary(series([[18, 100], [21, 80], [22, 60]]), 0.62, 21, 24);
    expect(s.fromLive).toBe(2);
    expect(s.hours).toBe(3);
    expect(s.avg).toBeCloseTo((0.8 + 0.6 + 0.62) / 3);
  });
  it("예보가 분기 평균과 같으면 손익은 예선과 똑같다", () => {
    const st = demo.alley.perStore["양식음식점"];
    const flat = popRetAt(series([[18, 100], [21, m.popRet * 100], [22, m.popRet * 100], [23, m.popRet * 100]]), m.popRet);
    expect(extension(m, st, 21, 24, 5, 1, flat)).toEqual(extension(m, st, 21, 24, 5, 1));
  });
  it("오늘 밤 사람이 더 남으면 예상 매출이 비례해서 오른다", () => {
    const st = demo.alley.perStore["양식음식점"];
    const busy = popRetAt(series([[18, 100], [21, 93], [22, 93], [23, 93]]), m.popRet);
    const [a] = extension(m, st, 21, 22, 1, 1);
    const [b] = extension(m, st, 21, 22, 1, 1, busy);
    expect(b.sales / a.sales).toBeCloseTo(0.93 / m.popRet, 2);
  });
});

describe("실시간 도시데이터 장소 목록", () => {
  it("server/hotspots.gen.ts가 src/data/hotspots.json과 같다 (npm run hotspots)", () => {
    expect(Object.keys(AREAS)).toEqual(hotspots.map((h) => h.code));
    expect(hotspots.every((h) => AREAS[h.code] === h.name)).toBe(true);
    expect(hotspots.find((h) => h.code === "POI066")?.name).toBe("북촌한옥마을");
  });
});

describe("/api/live", () => {
  beforeEach(() => _clearCache());
  const NOW = Date.UTC(2026, 11, 15, 2, 0); // KST 11:00
  const ok = (async () => new Response(JSON.stringify(fixture))) as unknown as typeof fetch;

  it("실제 응답(2026-12-15 11:00, 북촌)을 축약한다", () => {
    const l = slim(fixture, "POI066", NOW);
    expect(l.area).toEqual({ code: "POI066", name: "북촌한옥마을", cat: "발달상권" });
    expect(l.ppl).toEqual({ min: 14000, max: 16000 });
    expect(l.congestMsg).toBeTruthy();
    expect(l.series[0]).toMatchObject({ h: 11, ppl: 15000 });
    expect(l.series.length).toBe(13);
    expect(l.series.map((p) => p.h)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    expect(l.cmrcl?.level).toBe("보통");
    expect(l.events.every((e) => e.name)).toBe(true);
    expect(l.weather?.temp).toBeCloseTo(4.8);
  });

  it("허용 목록 밖은 400, 키가 없으면 502", async () => {
    for (const a of ["POI999", "POI0661", "북촌한옥마을", "toString", "__proto__", ""])
      expect((await handleLive(new Request(`http://t/api/live?area=${encodeURIComponent(a)}`), "k", { fetchFn: ok })).status, a).toBe(400);
    expect((await handleLive(new Request("http://t/api/live?area=POI066"), undefined, { fetchFn: ok })).status).toBe(502);
  });

  it("실시간 도시데이터 121장소면 POI066이 아니어도 받는다 (장소 코드로 호출, 장소별 캐시)", async () => {
    expect(Object.keys(AREAS).length).toBeGreaterThan(100);
    expect(AREAS.POI001).toBe("강남 MICE 관광특구");
    const urls: string[] = [];
    const as = (code: string, name: string) =>
      (async (url: string) => {
        urls.push(url);
        return new Response(JSON.stringify({ ...fixture, CITYDATA: { ...fixture.CITYDATA, AREA_CD: code, AREA_NM: name } }));
      }) as unknown as typeof fetch;
    const r = await handleLive(new Request("http://t/api/live?area=POI001"), "k", { fetchFn: as("POI001", "강남 MICE 관광특구"), now: () => NOW });
    expect(r.status).toBe(200);
    const l = (await r.json()) as Live;
    expect(l.area).toEqual({ code: "POI001", name: "강남 MICE 관광특구", cat: "관광특구" });
    expect(urls[0]).toMatch(/\/citydata\/1\/5\/POI001$/);
    // 다른 장소는 캐시를 같이 쓰지 않는다
    await handleLive(new Request("http://t/api/live?area=POI066"), "k", { fetchFn: as("POI066", "북촌한옥마을"), now: () => NOW });
    expect(urls).toHaveLength(2);
  });

  it("5분 캐시, 응답에 키가 없다", async () => {
    let calls = 0;
    const counting = (async (url: string) => {
      calls++;
      expect(url).toContain("/citydata/1/5/");
      return new Response(JSON.stringify(fixture));
    }) as unknown as typeof fetch;
    let t = NOW;
    const deps = { fetchFn: counting, now: () => t };
    const r1 = await handleLive(new Request("http://t/api/live"), "SECRETKEY", deps);
    const body = await r1.text();
    expect(r1.status).toBe(200);
    expect(r1.headers.get("Cache-Control")).toContain("s-maxage=300");
    expect(body).not.toContain("SECRETKEY");
    t += 60_000;
    await handleLive(new Request("http://t/api/live"), "SECRETKEY", deps);
    expect(calls).toBe(1);
    t += 5 * 60_000;
    await handleLive(new Request("http://t/api/live"), "SECRETKEY", deps);
    expect(calls).toBe(2);
  });

  it("서울 API 오류면 502, 캐시가 있으면 오래된 값이라도 준다", async () => {
    const err = (async () => new Response(JSON.stringify({ "RESULT.CODE": "ERROR-500" }))) as unknown as typeof fetch;
    expect((await handleLive(new Request("http://t/api/live"), "k", { fetchFn: err, now: () => NOW })).status).toBe(502);
    await handleLive(new Request("http://t/api/live"), "k", { fetchFn: ok, now: () => NOW });
    const stale = await handleLive(new Request("http://t/api/live"), "k", { fetchFn: err, now: () => NOW + 10 * 60_000 });
    expect(stale.status).toBe(200);
    expect(((await stale.json()) as Live).source).toBe("live");
  });
});
