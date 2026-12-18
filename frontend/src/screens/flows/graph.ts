// 화면 흐름 데이터(data.ts) → React Flow 노드·연결선과 자리.
// 카드 높이는 캡처 비율대로 늘린다 — 화면을 자르지 않고 처음부터 끝까지 보이게(2026-12-19 요청).
import type { Edge, Node } from "@xyflow/react";
import { CROSS, ROLE_FLOWS, type Screen } from "./data";
import shots from "./shots.json";

type Shot = { w: number; h: number; phone: boolean; cut?: boolean };
const SHOTS = shots as Record<string, Shot>;

export type Link = { id: string; title: string; via: string };
export type Card = {
  section: string;
  /** O3 · G5 */
  code: string;
  /** 탭 · 숨은 탭 */
  tag?: string;
  title: string;
  note: string;
  via: string;
  img: string;
  /** 캡처 원본 크기 */
  src: [number, number];
  phone: boolean;
  /** 목록이 아주 길어 위쪽만 넣은 캡처 */
  cut: boolean;
  route?: string;
  dashed: boolean;
  /** 이 화면에서 한 일이 나타나는 다른 화면 · 이 화면에 나타나는 다른 화면의 일 */
  out: Link[];
  from: Link[];
  w: number;
  h: number;
  imgH: number;
};
export type Frame = { section: string; label: string; meta: string; note: string };
export type Box = { x: number; y: number; width: number; height: number };
export type Section = { key: string; name: string; meta: string; box: Box };

const PC_W = 300;
const PH_W = 190;
export const HEAD = 30;
export const BODY = 150;
const GAP_X = 70;
const GAP_Y = 60;
const ROW_GAP = 110;
const PAD = 28;
const LABEL = 62;

export function build() {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const sections: Section[] = [];
  const cards = new Map<string, Card>();
  const at = new Map<string, { y: number; h: number }>();
  let y = 0;

  for (const flow of ROLE_FLOWS) {
    const key = flow.key;
    let right = 0;
    let count = 0;
    let tabs = 0;
    /** 화면 하나와 그 아래 가지를 놓고, 차지한 높이를 돌려준다 — 첫 자식은 같은 높이 오른쪽, 나머지는 그 아래 */
    const place = (s: Screen, x: number, top: number, parent?: string): number => {
      const shot = SHOTS[s.img];
      const w = shot.phone ? PH_W : PC_W;
      const imgH = Math.round((w * shot.h) / shot.w);
      const c: Card = {
        section: key, code: s.id, tag: s.tab === "hidden" ? "숨은 탭" : s.tab ? "탭" : undefined, title: s.title, note: s.note, via: s.via, img: s.img,
        src: [shot.w, shot.h], phone: shot.phone, cut: !!shot.cut, route: s.route, dashed: s.tab === "hidden", out: [], from: [], w, imgH, h: HEAD + imgH + BODY,
      };
      cards.set(s.id, c);
      at.set(s.id, { y: top, h: c.h });
      count++;
      if (s.tab) tabs++;
      right = Math.max(right, x + w);
      nodes.push({ id: s.id, type: "shot", position: { x, y: top }, data: c, style: { width: w, height: c.h }, ariaLabel: `${s.title} 화면` });
      if (parent)
        edges.push({
          id: `e-${parent}-${s.id}`, source: parent, target: s.id, sourceHandle: "r", targetHandle: "l", type: "smoothstep", focusable: false,
          style: { stroke: "var(--muted-foreground)", strokeWidth: 1.5, ...(c.dashed ? { strokeDasharray: "6 6" } : {}) },
        });
      let cy = top;
      for (const n of s.next ?? []) cy += place(n, x + w + GAP_X, cy, s.id) + GAP_Y;
      return Math.max(c.h, cy - top - GAP_Y);
    };
    let cy = y + LABEL;
    for (const r of flow.roots) cy += place(r, PAD, cy) + GAP_Y;
    const h = cy - GAP_Y - y + PAD;
    const meta = `화면 ${count}개${tabs ? ` · 탭 ${tabs}개` : ""}`;
    const box = { x: 0, y, width: right + PAD, height: h };
    nodes.push({
      id: `F-${key}`, type: "frame", position: { x: 0, y }, data: { section: key, label: flow.who, meta, note: flow.note } satisfies Frame,
      style: { width: box.width, height: h }, draggable: false, selectable: false, focusable: false, zIndex: -1,
    });
    sections.push({ key, name: flow.who, meta, box });
    y += h + ROW_GAP;
  }

  // 역할을 건너가는 흐름 — 굵은 점선(카드 뒤로 지나감). 설명은 출발 카드 바로 아래 딱지로 적는다
  const slots = new Map<string, number>();
  for (const x of CROSS) {
    const a = at.get(x.from);
    const b = at.get(x.to);
    const ca = cards.get(x.from);
    const cb = cards.get(x.to);
    if (!a || !b || !ca || !cb) continue;
    ca.out.push({ id: x.to, title: cb.title, via: x.via });
    cb.from.push({ id: x.from, title: ca.title, via: x.via });
    const slot = slots.get(x.from) ?? 0;
    slots.set(x.from, slot + 1);
    edges.push({
      id: `x-${x.from}-${x.to}`, type: "cross", source: x.from, target: x.to, sourceHandle: "b", targetHandle: b.y > a.y + a.h ? "t" : "l", animated: true, focusable: false,
      style: { stroke: "var(--foreground)", strokeWidth: 2, strokeDasharray: "8 6", opacity: 0.7 },
      data: { label: `${x.via} → ${cb.title}`, slot },
    });
  }

  return { nodes, edges, sections, count: cards.size };
}
