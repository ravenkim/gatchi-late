import { describe, expect, it } from "vitest";
import { findIn, hotspots, normalize, search, searchHotspots } from "./search";

const names = (q: string, n = 5) => searchHotspots(q, n).map((h) => h.name);

describe("핫플 검색", () => {
  it("목록: 121장소 안팎, 코드·이름·분류", () => {
    expect(hotspots.length).toBeGreaterThan(100);
    expect(new Set(hotspots.map((h) => h.code)).size).toBe(hotspots.length);
    const cats = new Set(hotspots.map((h) => h.cat));
    for (const c of cats) expect(["관광특구", "고궁·문화유산", "인구밀집지역", "발달상권", "공원", ""]).toContain(c);
  });

  it("정규화: 공백·대소문자·가운뎃점·괄호 무시", () => {
    expect(normalize(" 강남 MICE  관광특구 ")).toBe("강남mice관광특구");
    expect(normalize("광화문·덕수궁")).toBe("광화문덕수궁");
    expect(names("강남mice")).toEqual(["강남 MICE 관광특구"]);
    expect(names("광화문 덕수궁")).toContain("광화문·덕수궁");
    expect(names("dmc")).toEqual(["DMC(디지털미디어시티)"]);
  });

  it("정확히 같으면 먼저, 그다음 앞머리·단어 첫머리·가운데 순", () => {
    expect(names("강남역")[0]).toBe("강남역");
    expect(names("잠실")[0]).toBe("잠실역");
    expect(names("잠실", 20)).toEqual(expect.arrayContaining(["잠실 관광특구", "잠실한강공원", "잠실새내역"]));
    const r = names("관광특구", 10);
    expect(r).toHaveLength(7);
  });

  it("초성: ㄱㄴ → 강남, ㅂㅊㅎㅇㅁㅇ → 북촌한옥마을, 섞어 써도", () => {
    expect(names("ㄱㄴ")).toContain("강남역");
    expect(names("ㅂㅊㅎㅇㅁㅇ")).toEqual(["북촌한옥마을"]);
    expect(names("북ㅊ")).toEqual(expect.arrayContaining(["북촌한옥마을", "북창동 먹자골목"]));
    expect(names("ㅎㄷㅇㄱ")[0]).toBe("홍대입구역(2호선)");
  });

  it("치는 중인 마지막 글자: '강나' → 강남, '북초' → 북촌", () => {
    expect(names("강나")).toContain("강남역");
    expect(names("북초")).toEqual(["북촌한옥마을"]);
    expect(findIn("강남", "가")).toBe(0);
    expect(findIn("강남", "거")).toBe(-1); // 중성이 다르면 아님
    expect(findIn("강남역", "가남")).toBe(-1); // 받침 생략은 마지막 글자만
  });

  it("분류로도 찾는다, 빈 검색어면 그대로", () => {
    const parks = searchHotspots("공원", 200);
    expect(parks.length).toBeGreaterThanOrEqual(hotspots.filter((h) => h.cat === "공원").length);
    expect(searchHotspots("고궁").map((h) => h.name)).toEqual(expect.arrayContaining(["경복궁", "창덕궁·종묘"]));
    expect(searchHotspots("  ")).toHaveLength(hotspots.length);
    expect(names("없는장소이름")).toEqual([]);
  });

  it("일반 목록에도 쓴다", () => {
    expect(search("ㅅㅇㅇ", [{ name: "서울역" }, { name: "부산역" }]).map((x) => x.name)).toEqual(["서울역"]);
  });
});
