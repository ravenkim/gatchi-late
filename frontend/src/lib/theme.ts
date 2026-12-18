// 테마 신청 — 대표 사장님이 근처 사장님들과 미리 합의한 뒤, 테마나 혜택 한 줄을 적어 대표로 신청한다 (2026-12-18).
//   예: "맥주의 거리" · "사이드 안주 서비스" · "모든 클럽 동시 입장"
// 약속(lib/match.ts)은 그대로 가게마다 하나이고, 같은 대표·테마로 묶인 약속이 한 '테마 골목'이다.
// 성립 조건도 그대로다 — 대표 포함 MIN_TEAMS곳. 모자라면 동네 사장님이 '함께하기'로 채운다.
// 손님 화면은 켜진 가게를 이 테마로 보여 주고, 서울시는 테마로 켜진 골목을 지원 지역 선정 후보로 본다(screens/SeoulPopup.tsx).
import { demo } from "../store";
import type { Group, Pledge, Result } from "./match";

/** 테마·혜택 한 줄은 이만큼까지 */
export const THEME_MAX = 24;
/** 예시 테마 — 방 모드(발표 화면에 다 같이 보임)는 이 가운데서만 고른다. server/room.ts THEMES와 같아야 한다 */
export const THEMES = ["맥주의 거리", "사이드 안주 서비스", "모든 클럽 동시 입장", "하이볼 첫 잔 서비스", "심야 해장 골목"] as const;
export const cleanTheme = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, THEME_MAX);

// 예시 약속(시드)의 테마 — 마감 시각이 같은 시드끼리 한 묶음, 맨 앞 가게가 대표 (예시)
const SEED_THEME: Record<number, string> = { 23: THEMES[1], 24: THEMES[0] };
const SEED = new Map<string, Group>();
for (const p of demo.pledges) {
  const lead = demo.pledges.find((x) => x.until === p.until)!.shop;
  SEED.set(p.shop, { lead, theme: SEED_THEME[p.until] ?? THEMES[THEMES.length - 1] });
}
/** 발표자가 대신 넣는 약속(bot)은 24시 예시 테마에 함께한다 */
const BOT = [...SEED.entries()].find(([shop]) => demo.pledges.find((p) => p.shop === shop)?.until === 24)?.[1];

type Tagged = Pledge & { by?: "seed" | "guest" | "bot" };
/** 이 약속이 속한 테마 묶음 — 사장님이 적은 것이 먼저, 예시 약속은 예시 테마. 행사 지역 동참처럼 테마 없이 여는 가게는 undefined */
export const groupOf = (p: Tagged): Group | undefined => p.group ?? (p.by === "seed" ? SEED.get(p.shop) : p.by === "bot" ? BOT : undefined);

export const groupKey = (g: Group) => `${g.lead}|${g.theme}`;
export const sameGroup = (a?: Group, b?: Group) => (!a && !b) || (!!a && !!b && groupKey(a) === groupKey(b));

export type ThemeGroup = Group & { key: string; shops: string[]; lit: number; until: number };
/** 테마 묶음 목록 — 켜진 가게가 많은 순, 같으면 먼저 신청한 순 */
export function themeGroups(pledges: readonly Tagged[], result: Result): ThemeGroup[] {
  const by = new Map<string, ThemeGroup>();
  for (const p of pledges) {
    const g = groupOf(p);
    if (!g) continue;
    const key = groupKey(g);
    const t = by.get(key) ?? { ...g, key, shops: [], lit: 0, until: 0 };
    t.shops.push(p.shop);
    if (result.has(p.shop)) t.lit++;
    const u = Math.max(...p.tiers.map((x) => x.until));
    // 묶음의 마감은 대표가 정한 시각 (대표가 빠졌으면 가장 늦은 가게)
    t.until = p.shop === g.lead ? u : t.shops.includes(g.lead) ? t.until : Math.max(t.until, u);
    by.set(key, t);
  }
  return [...by.values()].sort((a, b) => b.lit - a.lit);
}
