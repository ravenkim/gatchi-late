// 신청 가게 리스트 — 대표 사장님이 함께 신청하는 가게마다 적은 가게명·주소·파는 것 (2026-12-18 저녁) · 조리시간(같은 날 밤, 내 가게 것도 여기에 둔다).
// 약속(lib/match.ts)은 가게 ID만 갖고, 적은 내용은 그 ID로 이 기기 localStorage에만 둔다(서버로 보내지 않는다).
import { useSyncExternalStore } from "react";

const KEY = "gatchi-late-mates";
export type MateInfo = {
  name: string;
  addr: string;
  /** 상세주소(층·호수 등, 선택) */ detail?: string;
  kind: string;
  /** 조리시간(분) — 주문받아 음식이 나가기까지. 안 적었으면 없음 */ cook?: number;
  /** 가게 종류 — 팝업·식당·술집 (2026-12-18 밤, 가게 추가 모달 맨 위) */ type?: ShopType;
  /** 그 가게가 손님에게 드리는 혜택 한 줄 (선택, 2026-12-18 밤 — 테마 공통 한 칸이던 것을 가게마다) */ perk?: string;
};
/** 가게 종류 보기 */
export const SHOP_TYPES = [
  ["popup", "팝업"],
  ["food", "식당"],
  ["bar", "술집"],
] as const;
export type ShopType = (typeof SHOP_TYPES)[number][0];
/** "술집" — 안 골랐으면 빈 글자 */
export const typeLabel = (t?: ShopType) => SHOP_TYPES.find(([k]) => k === t)?.[1] ?? "";
export const PERK_MAX = 24;
/** "혜택 음료 1잔" — 안 적었으면 빈 글자 */
export const perkLabel = (p?: string) => (p ? `혜택 ${p}` : "");
export const DETAIL_MAX = 30;
/** 조리시간 보기(분) */
export const COOK_OPTS = [5, 10, 15, 20, 30] as const;
/** "조리 15분" — 안 적었으면 빈 글자 */
export const cookLabel = (c?: number) => (c ? `조리 ${c}분` : "");
/** 파는 것 보기 — 이 밖은 '직접 입력' */
export const KINDS = ["한식", "양식", "일식", "중식", "주점", "카페"] as const;
export const KIND_MAX = 12;

const clean = (v: Partial<MateInfo> | undefined): MateInfo => ({
  name: typeof v?.name === "string" ? v.name.trim().slice(0, 30) : "",
  addr: typeof v?.addr === "string" ? v.addr.trim().slice(0, 60) : "",
  kind: typeof v?.kind === "string" ? v.kind.trim().slice(0, KIND_MAX) : "",
  ...(typeof v?.detail === "string" && v.detail.trim() ? { detail: v.detail.trim().slice(0, DETAIL_MAX) } : {}),
  ...((COOK_OPTS as readonly number[]).includes(v?.cook as number) ? { cook: v!.cook } : {}),
  ...(SHOP_TYPES.some(([k]) => k === v?.type) ? { type: v!.type } : {}),
  ...(typeof v?.perk === "string" && v.perk.trim() ? { perk: v.perk.trim().slice(0, PERK_MAX) } : {}),
});
const read = (): Record<string, MateInfo> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, Partial<MateInfo>>).map(([k, x]) => [k, clean(x)])) : {};
  } catch {
    return {};
  }
};
let info: Record<string, MateInfo> = typeof localStorage === "undefined" ? {} : read();
const subs = new Set<() => void>();

/** 가게 ID마다 적은 내용을 덮어쓴다 */
export function saveMates(entries: [string, Partial<MateInfo>][]) {
  if (!entries.length) return;
  info = { ...info, ...Object.fromEntries(entries.map(([k, v]) => [k, clean(v)])) };
  try {
    localStorage.setItem(KEY, JSON.stringify(info));
  } catch {
    /* 이번 화면에서만 */
  }
  subs.forEach((f) => f());
}
export const mateInfoNow = () => info;
export function useMateInfo(): Record<string, MateInfo> {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => info,
    () => info,
  );
}
