// 데모 상태 — 약속 목록을 브라우저(localStorage)에만 저장한다. 서버 없음.
import { useEffect, useState } from "react";
import demo from "./data/demo.json";
import type { Pledge } from "./lib/match";

const KEY = "gatchi-late-demo-v1";
export const seedPledges: Pledge[] = demo.pledges.map((p) => ({ shop: p.shop, tiers: [{ until: p.until, minShops: p.minShops }] }));

function load(): Pledge[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Pledge[];
  } catch {
    /* 저장소를 못 읽으면 시드 */
  }
  return seedPledges;
}

const listeners = new Set<(p: Pledge[]) => void>();
let state = typeof localStorage === "undefined" ? seedPledges : load();

export function setPledges(next: Pledge[]) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 저장 못 해도 화면은 동작 */
  }
  listeners.forEach((l) => l(next));
}
export const resetDemo = () => setPledges(seedPledges);

export function usePledges(): [Pledge[], (p: Pledge[]) => void] {
  const [p, set] = useState(state);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return [p, setPledges];
}

export type Shop = (typeof demo.alley.shops)[number];
export const shopById = new Map<string, Shop>(demo.alley.shops.map((s) => [s.id, s]));
export const me = shopById.get(demo.me)!;
export { demo };
