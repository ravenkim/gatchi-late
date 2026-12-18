// 서울시 승인 — 사장님들이 테마로 묶어 올린 연장영업 신청을 서울시·자치구가 확인하고 승인한다 (2026-12-18 저녁).
// 2026-12-18 밤부터: 성립(대표 포함 4곳)한 신청은 서울시가 승인해야 켜진다(lib/lit.ts). 승인한 가게는 세금 혜택 대상이기도 하다.
//   왜: 실제 사업에서는 참여 업체 조건(업종·위생·영업 신고 등)이 생길 수 있어 서울시가 확인한 뒤 공개한다.
// 로컬 모드는 이 기기 localStorage에 둔다. 방 모드의 삼청동 신청은 서버가 기기끼리 맞춘다(sync.ts approveRoom) — 발표장 폰에도 같이 켜진다.
import { useMemo, useSyncExternalStore } from "react";
import { demo } from "../store";
import { approveRoom, useSync } from "../sync";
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

const ROOM_PREFIX = `${demo.alley.cd}|`;
/** 승인·반려한다. null이면 처리 전(대기)으로 되돌린다. 방 모드의 삼청동 신청은 서버에 남긴다 */
export function decide(key: string, state: Decision["state"] | null, at = Date.now(), room: string | null = null) {
  if (room && key.startsWith(ROOM_PREFIX)) return void approveRoom(key.slice(ROOM_PREFIX.length), state);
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
/** 이 기기의 승인 + (방 모드면) 서버의 삼청동 승인. 방 모드에서 삼청동 신청은 서버 값만 쓴다 */
export function useApprovals(): Record<string, Decision> {
  const local = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => all,
    () => all,
  );
  const sync = useSync();
  return useMemo(() => {
    if (!sync.room) return local;
    const out = Object.fromEntries(Object.entries(local).filter(([k]) => !k.startsWith(ROOM_PREFIX)));
    for (const [k, st] of Object.entries(sync.approvals)) out[ROOM_PREFIX + k] = { state: st, at: 0 };
    return out;
  }, [local, sync.room, sync.approvals]);
}
