// 서울시 승인 — 사장님들이 테마로 묶어 올린 연장영업 신청을 서울시·자치구가 확인하고 승인한다 (2026-12-18 저녁).
// 켜지는 것(대표 포함 4곳)은 승인과 상관없이 사장님들끼리 정한다. 승인은 '세금 혜택 대상' 확인이다(제도 제안이 확정됐다고 본 화면).
// 다른 서울시 쪽 예시 상태(공고·추가 골목)처럼 이 기기 localStorage에만 둔다 — 방 모드에서도 기기끼리 맞추지 않는다.
import { useSyncExternalStore } from "react";
import type { Group } from "./match";

const KEY = "gatchi-late-approvals";
/** ok: 승인 · no: 반려 */
export type Decision = { state: "ok" | "no"; at: number };
/** 신청 하나 = 상권 + 대표 + 테마. 기간·마감을 고쳐도 같은 신청이다 */
export const approvalKey = (cd: string, g: Pick<Group, "lead" | "theme">) => `${cd}|${g.lead}|${g.theme}`;

const read = (): Record<string, Decision> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Decision>;
    return Object.fromEntries(Object.entries(v ?? {}).filter(([, d]) => (d?.state === "ok" || d?.state === "no") && typeof d.at === "number"));
  } catch {
    return {};
  }
};
let all: Record<string, Decision> = typeof localStorage === "undefined" ? {} : read();
const subs = new Set<() => void>();

/** 승인·반려한다. null이면 처리 전(대기)으로 되돌린다 */
export function decide(key: string, state: Decision["state"] | null, at = Date.now()) {
  const next = { ...all };
  if (state) next[key] = { state, at };
  else delete next[key];
  all = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* 이번 화면에서만 */
  }
  subs.forEach((f) => f());
}
export const approvalsNow = () => all;
export function useApprovals(): Record<string, Decision> {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => all,
    () => all,
  );
}
