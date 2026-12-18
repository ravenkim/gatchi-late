// 테마 신청 — 대표 사장님이 근처 사장님들과 미리 합의한 뒤, 테마(필수)와 혜택(선택)을 한 줄씩 적어 대표로 신청한다 (2026-12-18).
//   테마 예: "맥주의 거리" · "야식 골목" / 혜택 예: "사이드 안주 서비스" · "모든 클럽 동시 입장"
// 약속(lib/match.ts)은 그대로 가게마다 하나이고, 같은 대표·테마로 묶인 약속이 한 '테마 골목'이다.
// 성립 조건도 그대로다 — 대표 포함 MIN_TEAMS곳. 모자라면 동네 사장님이 '함께하기'로 채운다.
// 손님 화면은 켜진 가게를 이 테마로 보여 주고, 서울시는 테마로 켜진 골목을 지원 지역 선정 후보로 본다(screens/SeoulPopup.tsx).
import { demo } from "../store";
import type { Group, Pledge, Result } from "./match";
import { meters, walkMin, type LatLon } from "./nearby";

/** 한 테마로 묶이는 가게는 대표 가게에서 이 거리(직선, m) 안이어야 한다 — 손님이 가게 사이를 걸어 다닐 수 있는 거리, 걸어서 약 5분 (가정, 2026-12-18 밤).
 *  대표가 넣는 '신청 가게 리스트'와 다른 사장님의 '함께하기' 둘 다에 쓴다. server/room.ts MATE_RADIUS_M과 같아야 한다 */
export const MATE_RADIUS_M = 260;
/** "260m(걸어서 약 5분)" */
export const MATE_RADIUS_TEXT = `${MATE_RADIUS_M}m(걸어서 약 ${walkMin(MATE_RADIUS_M)}분)`;
/** 대표 가게에서 너무 먼가 — 좌표를 모르는 가게(삼청동 밖 상권에서 상호만 적은 가게)는 따지지 못한다 */
export const tooFar = (lead?: LatLon, shop?: LatLon) => !!lead && !!shop && meters(lead, shop) > MATE_RADIUS_M;

/** 테마도 혜택도 한 줄은 이만큼까지 */
export const THEME_MAX = 24;
/** 예시 테마 — 방 모드(발표 화면에 다 같이 보임)는 이 가운데서만 고른다. server/room.ts THEMES와 같아야 한다 */
export const THEMES = ["맥주의 거리", "야식 골목", "하이볼 골목", "클럽 거리", "심야 해장 골목"] as const;
/** 예시 혜택 — 방 모드는 이 가운데서만 고른다(안 골라도 된다). server/room.ts PERKS와 같아야 한다 */
export const PERKS = ["사이드 안주 서비스", "하이볼 첫 잔 서비스", "모든 클럽 동시 입장"] as const;
export const cleanTheme = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, THEME_MAX);

// 예시 약속(시드)의 테마 — 마감 시각이 같은 시드끼리 한 묶음, 맨 앞 가게가 대표 (예시).
// 지금 시드는 24시 '맥주의 거리' 3곳(모집 중)뿐 — 23시 '야식 골목' 4곳은 2026-12-19에 뺐다(scripts/build-data.mjs)
const SEED_THEME: Record<number, string> = { 24: THEMES[0] };
// 예시 혜택 — 시드 묶음에는 없다(혜택은 선택)
const SEED_PERK: Record<number, string> = {};
const SEED = new Map<string, Group>();
for (const p of demo.pledges) {
  const lead = demo.pledges.find((x) => x.until === p.until)!.shop;
  SEED.set(p.shop, { lead, theme: SEED_THEME[p.until] ?? THEMES[THEMES.length - 1], ...(SEED_PERK[p.until] ? { perk: SEED_PERK[p.until] } : {}) });
}
/** 발표자가 대신 넣는 약속(bot)은 24시 예시 테마에 함께한다 */
const BOT = [...SEED.entries()].find(([shop]) => demo.pledges.find((p) => p.shop === shop)?.until === 24)?.[1];

type Tagged = Pledge & { by?: "seed" | "guest" | "bot" };
/** 이 약속이 속한 테마 묶음 — 사장님이 적은 것이 먼저, 예시 약속은 예시 테마. 행사 지역 동참처럼 테마 없이 여는 가게는 undefined */
export const groupOf = (p: Tagged): Group | undefined => p.group ?? (p.by === "seed" ? SEED.get(p.shop) : p.by === "bot" ? BOT : undefined);

export const groupKey = (g: Group) => `${g.lead}|${g.theme}`;
/** 같은 묶음인가 — 대표·테마에 더해 혜택(perk)·기간(to)까지 같아야 '이미 신청한 그대로'다 */
export const sameGroup = (a?: Group, b?: Group) => (!a && !b) || (!!a && !!b && groupKey(a) === groupKey(b) && (a.perk ?? "") === (b.perk ?? "") && (a.from ?? "") === (b.from ?? "") && (a.to ?? "") === (b.to ?? ""));

/** 기간 — from(없거나 지났으면 오늘 밤)부터 to까지 매일 밤. to가 없거나 첫날 이전이면 첫날 하루 (첫날 고르기: 2026-12-18 밤 요청) */
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 기간은 오늘부터 이만큼까지 잡을 수 있다 (일) */
export const PERIOD_MAX_DAYS = 28;
const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
/** 기간 첫날 — from이 오늘 뒤면 그날, 아니면 오늘 */
export const startOf = (from: string | undefined, today: string) => (from && DATE_RE.test(from) && from > today ? from : today);
/** 첫날부터 to까지 며칠인가 (하루 = 1) */
export const periodDays = (to: string | undefined, today: string, from?: string) => {
  const start = startOf(from, today);
  return to && DATE_RE.test(to) && to > start ? Math.round((dayMs(to) - dayMs(start)) / 86400000) + 1 : 1;
};
/** "12월 24일" */
export const dayLabel = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
/** 기간 한 줄 — "오늘 하루" · "12월 24일까지 7일" · "12월 20일 하루" · "12월 20일~24일 5일" */
export const periodLabel = (to: string | undefined, today: string, from?: string) => {
  const start = startOf(from, today);
  const n = periodDays(to, today, from);
  if (start === today) return n > 1 ? `${dayLabel(to!)}까지 ${n}일` : "오늘 하루";
  return n > 1 ? `${dayLabel(start)}~${dayLabel(to!)} ${n}일` : `${dayLabel(start)} 하루`;
};

export type ThemeGroup = Group & { key: string; shops: string[]; lit: number; until: number };
/** 테마 묶음 목록 — 켜진 가게가 많은 순, 같으면 먼저 신청한 순 */
export function themeGroups(pledges: readonly Tagged[], result: Result): ThemeGroup[] {
  const by = new Map<string, ThemeGroup>();
  for (const p of pledges) {
    const g = groupOf(p);
    if (!g) continue;
    const key = groupKey(g);
    const t = by.get(key) ?? { ...g, key, shops: [], lit: 0, until: 0 };
    // 혜택·기간은 대표가 정한 것
    if (p.shop === g.lead) {
      t.from = g.from;
      t.to = g.to;
      t.perk = g.perk;
    }
    t.shops.push(p.shop);
    if (result.has(p.shop)) t.lit++;
    const u = Math.max(...p.tiers.map((x) => x.until));
    // 묶음의 마감은 대표가 정한 시각 (대표가 빠졌으면 가장 늦은 가게)
    t.until = p.shop === g.lead ? u : t.shops.includes(g.lead) ? t.until : Math.max(t.until, u);
    by.set(key, t);
  }
  return [...by.values()].sort((a, b) => b.lit - a.lit);
}
