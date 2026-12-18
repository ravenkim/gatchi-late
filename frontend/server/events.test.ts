import { beforeEach, describe, expect, it } from "vitest";
import fixture from "./fixtures/culturalEventInfo.json";
import { _clearCache, handleEvents, slimEvent } from "./events";
import { isDate, type EventsResponse } from "../src/lib/events";

const NOW = Date.UTC(2026, 11, 15, 3, 0); // KST 2026-12-15 12:00
const rows = fixture.culturalEventInfo.row as Record<string, unknown>[];
const empty = { RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } };

/** 첫 페이지 = fixture, 나머지 페이지 = 데이터 없음 */
function upstream(opts: { fail?: (start: number) => boolean } = {}) {
  const calls: string[] = [];
  const fetchFn = (async (url: string) => {
    calls.push(url);
    const start = Number(/culturalEventInfo\/(\d+)\//.exec(url)?.[1]);
    if (opts.fail?.(start)) return new Response(JSON.stringify({ RESULT: { CODE: "ERROR-500" } }));
    return new Response(JSON.stringify(start === 1 ? fixture : empty));
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}
const get = (q: string, key: string | undefined, deps: Parameters<typeof handleEvents>[2]) => handleEvents(new Request(`http://t/api/events${q}`), key, deps);

describe("/api/events", () => {
  beforeEach(() => _clearCache());

  it("그날 진행 중인 행사만, 축제 먼저 그다음 자치구 순", async () => {
    const { fetchFn, calls } = upstream();
    const r = await get("", "SECRETKEY", { fetchFn, now: () => NOW });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("public, s-maxage=1800, stale-while-revalidate=3600");
    const text = await r.text();
    expect(text).not.toContain("SECRETKEY");
    const b = JSON.parse(text) as EventsResponse;
    expect(b.date).toBe("2026-12-15");
    expect(b.source).toBe("live");
    expect(b.at).toBe("2026-12-15 12:00");
    expect(b.events.every((e) => e.start <= "2026-12-15" && "2026-12-15" <= e.end)).toBe(true);
    expect(b.events).toHaveLength(9);
    const f = b.events.filter((e) => e.festival);
    expect(f.map((e) => e.gu)).toEqual(["강서구", "종로구", "중구"]);
    expect(b.events.slice(0, 3).every((e) => e.festival)).toBe(true);
    const rest = b.events.slice(3).map((e) => e.gu);
    expect(rest).toEqual([...rest].sort((a, c) => a.localeCompare(c, "ko")));
    // 시작 전(12-18 스케이트장)·이미 끝난(12-14) 행사는 없다
    expect(b.events.some((e) => e.title.includes("스케이트장"))).toBe(false);
    expect(b.events.some((e) => e.end < "2026-12-15")).toBe(false);
    // DATE 인자로 거르지 않고(그날 시작하는 행사만 나옴) 1000줄씩 5페이지
    expect(calls).toHaveLength(5);
    expect(calls[0]).toMatch(/\/culturalEventInfo\/1\/1000\/$/);
    expect(calls[4]).toMatch(/\/culturalEventInfo\/4001\/5000\/$/);
  });

  it("soon: 아직 시작 안 했고 7일 안에 시작하는 행사, 시작일 순", async () => {
    const { fetchFn } = upstream();
    const b = (await (await get("", "K", { fetchFn, now: () => NOW })).json()) as EventsResponse;
    expect(Array.isArray(b.soon)).toBe(true);
    expect(b.soon!.every((e) => "2026-12-15" < e.start && e.start <= "2026-12-22")).toBe(true);
    expect(b.soon!.map((e) => e.start)).toEqual([...b.soon!.map((e) => e.start)].sort());
    expect(b.soon).toHaveLength(3);
    expect(b.soon!.some((e) => b.events.some((x) => x.id === e.id))).toBe(false);
  });

  it("다른 날짜는 같은 풀에서 거른다 (다시 부르지 않음), 12-18엔 스케이트장이 나온다", async () => {
    const { fetchFn, calls } = upstream();
    await get("", "k", { fetchFn, now: () => NOW });
    const b = (await (await get("?date=2026-12-18", "k", { fetchFn, now: () => NOW + 60_000 })).json()) as EventsResponse;
    expect(b.date).toBe("2026-12-18");
    expect(b.events.some((e) => e.title.includes("스케이트장") && e.festival)).toBe(true);
    expect(calls).toHaveLength(5);
  });

  it("날짜 검증: 형식·실재·오늘 ±7일", async () => {
    const { fetchFn } = upstream();
    for (const q of ["2026-12-32", "2026-02-30", "20261215", "2026-12-1", "2026-12-23", "2026-12-07", "x"])
      expect((await get(`?date=${q}`, "k", { fetchFn, now: () => NOW })).status, q).toBe(400);
    for (const q of ["2026-12-22", "2026-12-08"]) expect((await get(`?date=${q}`, "k", { fetchFn, now: () => NOW })).status, q).toBe(200);
    expect(isDate("2028-02-29")).toBe(true);
    expect(isDate("2027-02-29")).toBe(false);
  });

  it("30분 캐시, 키가 없으면 502, 실패하면 오래된 값이라도", async () => {
    const ok = upstream();
    expect((await get("", undefined, { fetchFn: ok.fetchFn, now: () => NOW })).status).toBe(502);
    let t = NOW;
    await get("", "k", { fetchFn: ok.fetchFn, now: () => t });
    t += 29 * 60_000;
    await get("", "k", { fetchFn: ok.fetchFn, now: () => t });
    expect(ok.calls).toHaveLength(5);
    t += 2 * 60_000;
    const bad = upstream({ fail: () => true });
    const stale = await get("", "k", { fetchFn: bad.fetchFn, now: () => t });
    expect(stale.status).toBe(200);
    expect(stale.headers.get("Cache-Control")).toBe("no-store");
    expect(((await stale.json()) as EventsResponse).events).toHaveLength(9);
    _clearCache();
    const r = await get("", "k", { fetchFn: bad.fetchFn, now: () => t });
    expect(r.status).toBe(502);
    expect(((await r.json()) as { error: string }).error).toBe("upstream");
  });

  it("뒤 페이지만 실패하면 받은 것으로 답하고 5분 뒤 다시 받는다", async () => {
    let t = NOW;
    const part = upstream({ fail: (s) => s > 1 });
    const r = await get("", "k", { fetchFn: part.fetchFn, now: () => t });
    expect(r.status).toBe(200);
    t += 6 * 60_000;
    await get("", "k", { fetchFn: part.fetchFn, now: () => t });
    expect(part.calls).toHaveLength(10);
  });

  it("행사 한 줄 정리: 좌표 범위·뒤바뀜, http(s)만, 문화포털 cultcode", () => {
    const base = rows.find((r) => String(r.TITLE).includes("광화문"))!;
    const e = slimEvent(base)!;
    expect(e.id).toMatch(/^\d+$/);
    expect(e.url).toMatch(/^https:\/\/culture\.seoul\.go\.kr\//);
    expect(e.img).toMatch(/^https:\/\//);
    expect(e.lat).toBeGreaterThan(37.4);
    expect(e.lon).toBeGreaterThan(126.7);
    expect(e.festival).toBe(true);
    const swapped = slimEvent({ ...base, LAT: base.LOT, LOT: base.LAT })!;
    expect([swapped.lat, swapped.lon]).toEqual([e.lat, e.lon]);
    const bad = slimEvent({ ...base, LAT: "37.57~2", HMPG_ADDR: "javascript:alert(1)", ORG_LINK: "-", MAIN_IMG: "data:image/png;base64,x", TITLE: "  a\n\tb  " })!;
    expect(bad.lat).toBeUndefined();
    expect(bad.lon).toBeUndefined();
    expect(bad.url).toBeUndefined();
    expect(bad.img).toBeUndefined();
    expect(bad.title).toBe("a b");
    expect(slimEvent({ ...base, STRTDATE: "" })).toBeNull();
    // 원자료에 종료일이 시작일보다 앞인 줄이 있다 → 시작일 하루로
    const inv = rows.find((r) => String(r.END_DATE) < String(r.STRTDATE));
    if (inv) expect(slimEvent(inv)!.end).toBe(slimEvent(inv)!.start);
  });
});
