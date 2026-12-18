// 기능 탭 이름·설명·주소 — 앱의 메뉴 한 곳(`frontend/src/app/nav.ts`)에서 읽는다.
// 화면 흐름(`flows.ts`)의 탭 화면이 이 값을 쓴다. 앱에서 탭 이름을 바꾸면 계획판도 같이 바뀐다.
import { ROLES } from "../frontend/src/app/nav";

export type NavTab = { label: string; hint: string; route: string; hidden: boolean };

/** 역할(owner · guest · city · biz)의 탭 하나 — id가 없는 기본 탭은 경로(`/seoul`)로 찾는다 */
export function navTab(role: string, idOrPath: string): NavTab {
  const t = ROLES.find((r) => r.key === role)?.tabs.find((x) => (x.id ?? x.path) === idOrPath);
  if (!t) throw new Error(`nav.ts에 없는 탭: ${role} ${idOrPath}`);
  return { label: t.label, hint: t.hint, route: `#${t.path}${t.id ? `?tab=${t.id}` : ""}`, hidden: !!t.hidden };
}
