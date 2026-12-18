// 신청 가게 리스트 — 대표 사장님이 함께 신청하는 가게마다 적은 가게명·주소·파는 것 (2026-12-18 저녁).
// 약속(lib/match.ts)은 가게 ID만 갖고, 적은 내용은 그 ID로 이 기기 localStorage에만 둔다(서버로 보내지 않는다).
import { useSyncExternalStore } from "react";

const KEY = "gatchi-late-mates";
export type MateInfo = { name: string; addr: string; kind: string };
/** 파는 것 보기 — 이 밖은 '직접 입력' */
export const KINDS = ["한식", "양식", "일식", "중식", "주점", "카페"] as const;
export const KIND_MAX = 12;

const clean = (v: Partial<MateInfo> | undefined): MateInfo => ({
  name: typeof v?.name === "string" ? v.name.trim().slice(0, 30) : "",
  addr: typeof v?.addr === "string" ? v.addr.trim().slice(0, 60) : "",
  kind: typeof v?.kind === "string" ? v.kind.trim().slice(0, KIND_MAX) : "",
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
