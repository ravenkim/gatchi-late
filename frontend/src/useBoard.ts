// 팝업 공고판 (lib/notices.ts) + 오늘 밤 켜진 가게 — '오늘 밤 가게 앞' 공고는 그 가게가 지금 켜져(성립·동참) 있을 때만 보인다
import { useMemo } from "react";
import { resolve } from "./lib/match";
import { useBoard, type Board } from "./lib/notices";
import { shopById } from "./store";
import { useSync } from "./sync";

export function useLiveBoard(): Board & { lit: Map<string, number> } {
  const sync = useSync();
  const lit = useMemo(() => resolve(sync.pledges), [sync.pledges]);
  // 예시 '오늘 밤' 공고를 낼 가게 — 켜진 가게 중 '우리 가게'가 아닌 첫째(주소 순)
  const front = useMemo(() => {
    const id = [...lit.keys()].filter((x) => x !== sync.you).sort()[0];
    const s = id ? shopById.get(id) : undefined;
    return s ? { id: s.id, addr: s.addr } : undefined;
  }, [lit, sync.you]);
  const b = useBoard(front);
  const notices = useMemo(() => b.notices.filter((n) => n.kind !== "night" || (n.shop && lit.has(n.shop))), [b.notices, lit]);
  return { ...b, notices, lit };
}
