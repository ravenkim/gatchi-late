import { describe, expect, it } from "vitest";
import { href, parseHash } from "../sync";
import { ROLES, roleOf, shown, tabOf } from "./nav";

describe("메뉴 지도와 주소", () => {
  it("기능 탭을 주소에 담고 다시 읽는다", () => {
    expect(href("/tonight", null, "train")).toBe("#/tonight?tab=train");
    expect(href("/owner", "K7QX", "near")).toBe("#/owner?tab=near&room=K7QX");
    expect(href("/seoul", null)).toBe("#/seoul");
    expect(parseHash("#/tonight?tab=fest&room=k7qx")).toEqual({ path: "/tonight", room: "K7QX", tab: "fest", area: null, spot: null, notice: null, ev: null });
    expect(parseHash("#/owner?tab=<x>").tab).toBeNull();
  });
  it("오늘 밤 흐름의 지역·상권을 주소에 담는다", () => {
    expect(href("/tonight", null, null, { area: "POI066", spot: "3110055" })).toBe("#/tonight?area=POI066&spot=3110055");
    const r = parseHash("#/tonight?area=POI066&spot=3110055");
    expect([r.area, r.spot]).toEqual(["POI066", "3110055"]);
    // 행사로 들어오면 그 행사장을 지도에 크게 띄운다 (&ev=)
    expect(href("/tonight", null, null, { area: "POI009", ev: "160011" })).toBe("#/tonight?area=POI009&ev=160011");
    expect(parseHash("#/tonight?area=POI009&ev=160011").ev).toBe("160011");
    expect(parseHash("#/tonight?area=POI009&ev=<x>").ev).toBeNull();
    expect(parseHash("#/tonight?area=my").area).toBe("my");
    expect(parseHash("#/tonight?area=samcheong").area).toBe("samcheong");
    expect(parseHash("#/tonight?area=../x&spot=abc").area).toBeNull();
    expect(parseHash("#/tonight?area=../x&spot=abc").spot).toBeNull();
  });
  it("모르는 탭은 기본 탭, 예전 '늦게까지'는 핫플로", () => {
    expect(tabOf("/tonight", "late")).toBe("hot");
    expect(tabOf("/tonight", "nope")).toBeNull();
    expect(tabOf("/owner", "why")).toBe("why");
    expect(tabOf("/owner", "train")).toBeNull();
    expect(tabOf("/owner", "shop")).toBe("shop");
    expect(tabOf("/twin", "add")).toBe("add");
    expect(tabOf("/seoul", "add")).toBeNull();
    expect(tabOf("/seoul", "popup")).toBe("popup");
    expect(href("/seoul", null, "popup")).toBe("#/seoul?tab=popup");
    // 골목 추가는 탭 줄에 없지만(팝업 공고·3D [＋]에서 들어간다) 주소로는 열린다
    expect(shown(ROLES[2]).map((t) => t.label)).toEqual(["3D 관제", "닫히는 골목", "신청 승인", "팝업 공고"]);
    expect(parseHash("#/twin?tab=add&spot=3120005").spot).toBe("3120005");
  });
  it("3D 관제는 서울시 아래, 역할은 넷이고 대문 카드도 넷(기업 포함)", () => {
    expect(ROLES.map((r) => r.label)).toEqual(["사장님", "일반 사용자", "서울시", "기업"]);
    expect(roleOf("/biz")?.label).toBe("기업");
    expect(tabOf("/biz", "mine")).toBe("mine");
    expect(roleOf("/twin")?.label).toBe("서울시");
    expect(roleOf("/about")).toBeUndefined();
  });
});
