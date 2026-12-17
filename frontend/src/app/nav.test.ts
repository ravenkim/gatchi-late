import { describe, expect, it } from "vitest";
import { href, parseHash } from "../sync";
import { ROLES, roleOf, tabOf } from "./nav";

describe("메뉴 지도와 주소", () => {
  it("기능 탭을 주소에 담고 다시 읽는다", () => {
    expect(href("/tonight", null, "train")).toBe("#/tonight?tab=train");
    expect(href("/owner", "K7QX", "near")).toBe("#/owner?tab=near&room=K7QX");
    expect(href("/seoul", null)).toBe("#/seoul");
    expect(parseHash("#/tonight?tab=fest&room=k7qx")).toEqual({ path: "/tonight", room: "K7QX", tab: "fest" });
    expect(parseHash("#/owner?tab=<x>").tab).toBeNull();
  });
  it("모르는 탭은 기본 탭, 예전 '늦게까지'는 핫플로", () => {
    expect(tabOf("/tonight", "late")).toBe("hot");
    expect(tabOf("/tonight", "nope")).toBeNull();
    expect(tabOf("/owner", "why")).toBe("why");
    expect(tabOf("/owner", "train")).toBeNull();
    expect(tabOf("/owner", "shop")).toBe("shop");
  });
  it("3D 관제는 서울시 아래, 역할은 셋", () => {
    expect(ROLES.map((r) => r.label)).toEqual(["사장님", "손님", "서울시"]);
    expect(roleOf("/twin")?.label).toBe("서울시");
    expect(roleOf("/about")).toBeUndefined();
  });
});
