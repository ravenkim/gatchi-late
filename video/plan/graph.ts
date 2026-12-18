// 화면 흐름(flows.ts) · 장면 데이터(scenes.ts) → React Flow 노드·연결선과 자리.
// 카드 높이는 캡처 비율대로 늘린다 — 화면을 자르지 않고 처음부터 끝까지 보이게(2026-12-19 요청).
import type { Edge, Node } from "@xyflow/react";
import { ACTS, FPS, HEIGHT, SCENES, SPARES, TOTAL_SEC, WIDTH, clock, timeline } from "../scenes";
import shots from "../shots.json";
import { CROSS, ROLE_FLOWS, type Screen } from "../flows";

type Shot = { w: number; h: number; phone: boolean; cut?: boolean };
const SHOTS = shots as Record<string, Shot>;

export type Card = {
  kind: "screen" | "scene" | "spare";
  section: string;
  color: string;
  /** O3 · S05 · 예비 */
  code: string;
  /** 탭 · 숨은 탭 */
  tag?: string;
  title: string;
  /** 카드 아래 한 줄 — 자막 · 쓸 때 · 탭 설명 */
  text: string;
  textLabel: string;
  via?: string;
  motion?: string;
  time?: string;
  sec?: number;
  frames?: [number, number];
  img?: string;
  /** 캡처 원본 크기 */
  src?: [number, number];
  phone: boolean;
  cut?: boolean;
  big?: string;
  mascot?: string;
  route?: string;
  dashed?: boolean;
  /** 같은 캡처를 쓰는 영상 장면 */
  usedIn?: string;
  w: number;
  h: number;
  imgH: number;
};
export type Frame = { section: string; color: string; label: string; meta: string; note: string };
export type Root = { title: string; lines: string[]; img?: string; imgH?: number };

/** box: 그 구간 틀의 자리 — 구간으로 갈 때 위쪽부터 읽을 만한 크기로 맞춘다 */
export type Section = { key: string; group: "flows" | "video"; name: string; color: string; meta: string; ids: string[]; box: { x: number; y: number; width: number; height: number } };

const PC_W = 300;
const PH_W = 190;
export const HEAD = 30;
export const BODY = 122;
const GAP_X = 64;
const GAP_Y = 56;
const SUB_GAP = 80;
const ROW_GAP = 110;
const PAD = 28;
const LABEL = 58;
const ROOT_W = 300;
const ROW_X = ROOT_W + 170;

function sized(c: Omit<Card, "w" | "h" | "imgH" | "phone" | "src" | "cut">): Card {
  const s = c.img ? SHOTS[c.img] : undefined;
  const phone = !!s?.phone;
  const w = phone ? PH_W : PC_W;
  const imgH = s ? Math.round((w * s.h) / s.w) : Math.round((w * 9) / 16);
  return { ...c, phone, src: s ? [s.w, s.h] : undefined, cut: s?.cut, w, imgH, h: HEAD + imgH + BODY };
}

export function build() {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const sections: Section[] = [];
  const line = (id: string, source: string, target: string, color: string, extra: Partial<Edge> = {}) =>
    edges.push({ id, source, target, sourceHandle: "r", targetHandle: "l", style: { stroke: color, strokeWidth: 2 }, ...extra });

  /** 한 줄(구간) — 본 장면은 왼쪽에서 오른쪽으로, 예비 컷은 그 아래 줄에 */
  function row(f: Frame, y0: number, rootId: string, mains: [string, Card][], subs: [string, Card, number][], rootLabel?: string) {
    const xs: number[] = [];
    let x = ROW_X + PAD;
    for (const [, c] of mains) {
      xs.push(x);
      x += c.w + GAP_X;
    }
    const mainH = Math.max(...mains.map(([, c]) => c.h));
    mains.forEach(([id, c], i) => {
      nodes.push({ id, type: "shot", position: { x: xs[i], y: y0 + LABEL }, data: c, style: { width: c.w, height: c.h } });
      if (i > 0) line(`e-${mains[i - 1][0]}-${id}`, mains[i - 1][0], id, f.color, c.dashed ? { style: { stroke: f.color, strokeWidth: 2, strokeDasharray: "6 6" } } : {});
    });
    let right = x - GAP_X;
    let subH = 0;
    let last = -Infinity;
    for (const [id, c, after] of subs) {
      const sx = Math.max(xs[after], last + 40);
      last = sx + c.w;
      subH = Math.max(subH, c.h);
      nodes.push({ id, type: "shot", position: { x: sx, y: y0 + LABEL + mainH + SUB_GAP }, data: c, style: { width: c.w, height: c.h } });
      edges.push({ id: `e-${mains[after][0]}-${id}`, source: mains[after][0], target: id, sourceHandle: "b", targetHandle: "t", type: "smoothstep", style: { stroke: f.color, strokeWidth: 1.5, strokeDasharray: "6 6", opacity: 0.8 } });
    }
    right = Math.max(right, last) + PAD;
    const h = LABEL + mainH + (subs.length ? SUB_GAP + subH : 0) + PAD;
    nodes.push({ id: `F-${f.section}`, type: "frame", position: { x: ROW_X, y: y0 }, data: f, style: { width: right - ROW_X, height: h }, draggable: false, selectable: false, zIndex: -1 });
    line(`e-${rootId}-${mains[0][0]}`, rootId, mains[0][0], f.color, { type: "smoothstep", label: rootLabel, labelStyle: { fill: "#fafaf9", fontSize: 12, fontWeight: 600 }, labelBgStyle: { fill: "#0b0a09" }, labelBgPadding: [6, 3], labelBgBorderRadius: 6 });
    return { h, box: { x: ROW_X, y: y0, width: right - ROW_X, height: h } };
  }

  // ── 전체 화면 흐름 (대문 제외) — 역할마다 한 나무 ──
  const timed = timeline();
  const usedIn = new Map<string, string>();
  for (const s of timed) if (s.img) usedIn.set(s.img, s.id);
  const at = new Map<string, { x: number; y: number; w: number; h: number }>();
  let y = 0;
  for (const flow of ROLE_FLOWS) {
    const key = `flow-${flow.key}`;
    const ids: string[] = [];
    let right = 0;
    let tabs = 0;
    /** 화면 하나와 그 아래 가지를 놓고, 차지한 높이를 돌려준다 — 첫 자식은 같은 높이 오른쪽, 나머지는 그 아래 */
    const place = (s: Screen, x: number, top: number, parent?: string): number => {
      const c = sized({
        kind: "screen", section: key, color: flow.color, code: s.id, title: s.title, text: s.note, textLabel: "화면 설명", via: s.via, img: s.img, route: s.route,
        tag: s.tab === "hidden" ? "숨은 탭" : s.tab ? "탭" : undefined, dashed: s.tab === "hidden", usedIn: usedIn.get(s.img),
      });
      if (s.tab) tabs++;
      ids.push(s.id);
      at.set(s.id, { x, y: top, w: c.w, h: c.h });
      right = Math.max(right, x + c.w);
      nodes.push({ id: s.id, type: "shot", position: { x, y: top }, data: c, style: { width: c.w, height: c.h } });
      if (parent) line(`e-${parent}-${s.id}`, parent, s.id, flow.color, { type: "smoothstep", ...(c.dashed ? { style: { stroke: flow.color, strokeWidth: 2, strokeDasharray: "6 6" } } : {}) });
      let cy = top;
      for (const n of s.next ?? []) cy += place(n, x + c.w + GAP_X, cy, s.id) + GAP_Y;
      return Math.max(c.h, cy - top - GAP_Y);
    };
    let cy = y + LABEL;
    for (const r of flow.roots) cy += place(r, PAD, cy) + GAP_Y;
    const h = cy - GAP_Y - y + PAD;
    const meta = `화면 ${ids.length}개${tabs ? ` · 탭 ${tabs}개` : ""}`;
    const box = { x: 0, y, width: right + PAD, height: h };
    nodes.push({ id: `F-${key}`, type: "frame", position: { x: 0, y }, data: { section: key, color: flow.color, label: flow.who, meta, note: flow.note } satisfies Frame, style: { width: box.width, height: h }, draggable: false, selectable: false, zIndex: -1 });
    sections.push({ key, group: "flows", name: flow.who, color: flow.color, meta, ids: [`F-${key}`, ...ids], box });
    y += h + ROW_GAP;
  }
  // 역할을 건너가는 흐름 — 흰 점선(카드 뒤로 지나감). 설명은 출발 카드 바로 아래 딱지로 적고, 딱지를 누르면 도착 화면으로 간다
  const slots = new Map<string, number>();
  for (const x of CROSS) {
    const a = at.get(x.from);
    const b = at.get(x.to);
    if (!a || !b) continue;
    const slot = slots.get(x.from) ?? 0;
    slots.set(x.from, slot + 1);
    const to = nodes.find((n) => n.id === x.to)?.data as Card;
    edges.push({
      id: `x-${x.from}-${x.to}`, type: "cross", source: x.from, target: x.to, sourceHandle: "b", targetHandle: b.y > a.y + a.h ? "t" : "l", animated: true,
      style: { stroke: "#fafaf9", strokeWidth: 2, strokeDasharray: "8 6", opacity: 0.75 },
      data: { label: `${x.via} → ${x.to} ${to.title}`, slot },
    });
  }

  // ── 영상 장면 ──
  y += 300;
  nodes.push({
    id: "R-video", type: "root", position: { x: 0, y: y + LABEL },
    data: { title: "같이 늦게 · 데모 영상", lines: [`${clock(TOTAL_SEC)} · 장면 ${SCENES.length} · 예비 ${SPARES.length}`, `${WIDTH}×${HEIGHT} · ${FPS}fps · ${TOTAL_SEC * FPS}프레임`, "내레이션 없이 자막", "상인 → 승인 → 시민 → 서울시 → 기업"] } satisfies Root,
    style: { width: ROOT_W },
  });
  for (const act of ACTS) {
    const list = timed.filter((s) => s.act === act.key);
    if (!list.length) continue;
    const mains: [string, Card][] = list.map((s) => {
      return [s.id, sized({
        kind: "scene", section: act.key, color: act.color, code: s.id, title: s.title, text: s.caption, textLabel: "자막", via: s.via, motion: s.motion,
        time: `${clock(s.start)}–${clock(s.end)}`, sec: s.sec, frames: [s.from, s.from + s.frames], img: s.img, big: s.big, mascot: s.mascot, route: s.route,
      })];
    });
    const subs: [string, Card, number][] = SPARES.flatMap((x) => {
      const after = list.findIndex((s) => s.id === x.after);
      if (after < 0) return [];
      return [[x.id, sized({ kind: "spare", section: act.key, color: act.color, code: "예비", title: x.title, text: x.note, textLabel: "쓸 때", via: x.via, img: x.img, dashed: true }), after] as [string, Card, number]];
    });
    const sec = list.reduce((a, s) => a + s.sec, 0);
    const meta = `${clock(list[0].start)}–${clock(list[list.length - 1].end)} · ${list.length}장면 · ${sec}초`;
    const r = row({ section: act.key, color: act.color, label: act.name, meta, note: act.note }, y, "R-video", mains, subs, clock(list[0].start));
    sections.push({ key: act.key, group: "video", name: act.name, color: act.color, meta, ids: [`F-${act.key}`, ...mains.map((m) => m[0]), ...subs.map((m) => m[0])], box: r.box });
    y += r.h + ROW_GAP;
  }

  return { nodes, edges, sections, timed };
}
