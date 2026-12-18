import { describe, expect, it } from "vitest";
import { boxAround, flatTerrain, fromOsm, overpassQuery, type OsmEl } from "./areaBuild";
import { placeByCode, places, searchPlaces } from "./places";
import { AREA_RE, parseHash } from "../sync";

describe("관제 지역 추가 — 고를 곳·자동완성", () => {
  it("구 25곳·동·핫플·상권이 다 있고 코드가 주소 규칙에 맞는다", () => {
    const all = places();
    expect(all.filter((p) => p.kind === "gu")).toHaveLength(25);
    expect(all.filter((p) => p.kind === "dong").length).toBeGreaterThan(200);
    for (const p of all) if (p.code) expect(AREA_RE.test(p.code)).toBe(true);
    expect(new Set(all.filter((p) => p.code).map((p) => p.code)).size).toBe(all.filter((p) => p.code).length);
  });
  it("빈 검색어는 구 목록, '마포'는 마포구가 맨 앞, 구 이름으로 그 구의 동이 나온다", () => {
    expect(searchPlaces("").every((p) => p.kind === "gu")).toBe(true);
    expect(searchPlaces("마포")[0]).toMatchObject({ name: "마포구", kind: "gu" });
    const dongs = searchPlaces("마포구", 200).filter((p) => p.kind === "dong");
    expect(dongs.length).toBeGreaterThan(3);
    expect(dongs.every((d) => d.cat === "마포구")).toBe(true);
  });
  it("초성·치다 만 글자로도 찾는다", () => {
    expect(searchPlaces("ㅈㄹㄱ").some((p) => p.name === "종로구")).toBe(true);
    expect(searchPlaces("강나").some((p) => p.name === "강남구")).toBe(true);
  });
  it("동 가운데는 서울 안, 코드로 다시 찾는다", () => {
    const d = places().find((p) => p.kind === "dong")!;
    expect(d.center.lat).toBeGreaterThan(37.4);
    expect(d.center.lat).toBeLessThan(37.72);
    expect(placeByCode(d.code!)).toBe(d);
    expect(parseHash(`#/twin?area=${d.code}`).area).toBe(d.code);
  });
});

describe("관제 지역 추가 — OSM → 3D 데이터", () => {
  const c = { lat: 37.55, lon: 126.92 };
  const bbox = boxAround(c);
  it("상자는 한 변 약 900m", () => {
    const mLon = 111_320 * Math.cos((c.lat * Math.PI) / 180);
    expect((bbox.east - bbox.west) * mLon).toBeCloseTo(900, -1);
    expect((bbox.north - bbox.south) * 111_320).toBeCloseTo(900, -1);
    expect(overpassQuery(bbox)).toContain('way["building"]');
  });
  it("건물(높이 있음·추정)·도로(계단 빼고)·랜드마크를 나눈다", () => {
    const sq = (lat: number, lon: number, d = 0.0002) => [
      { lat, lon },
      { lat, lon: lon + d },
      { lat: lat + d, lon: lon + d },
      { lat: lat + d, lon },
      { lat, lon },
    ];
    const els: OsmEl[] = [
      { type: "way", tags: { building: "yes", "building:levels": "5" }, geometry: sq(37.55, 126.92) },
      { type: "way", tags: { building: "yes" }, geometry: sq(37.551, 126.921) },
      { type: "way", tags: { building: "yes" }, geometry: sq(37.552, 126.922, 0.00001) }, // 너무 작음
      { type: "way", tags: { highway: "primary", name: "큰길" }, geometry: [{ lat: 37.55, lon: 126.918 }, { lat: 37.551, lon: 126.919 }] },
      { type: "way", tags: { highway: "steps" }, geometry: [{ lat: 37.55, lon: 126.918 }, { lat: 37.551, lon: 126.919 }] },
      { type: "node", lat: 37.5505, lon: 126.9205, tags: { name: "어느 미술관", tourism: "gallery" } },
      { type: "node", lat: 37.5505, lon: 126.9205, tags: { name: "Only English", tourism: "gallery" } },
    ];
    const r = fromOsm(els, bbox);
    expect(r.buildings).toHaveLength(2);
    expect(r.buildings.find((b) => b[2] === 0)?.[0]).toBe(16);
    expect(r.buildings.some((b) => b[2] === 2)).toBe(true);
    expect(r.streets).toEqual([expect.objectContaining({ name: "큰길", major: true })]);
    expect(r.landmarks.map((l) => l.name)).toEqual(["어느 미술관"]);
  });
  it("지형을 못 받으면 평지", () => {
    const t = flatTerrain(bbox);
    expect(t.h).toEqual([0, 0, 0, 0]);
    expect(t.west).toBeLessThan(bbox.west);
  });
});
