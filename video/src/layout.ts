// 흐름도 자리 — 앱의 #/flows와 같은 화면 목록(flows.json ← frontend/src/screens/flows/data.ts)을 영상용으로 다시 놓는다.
// 앱은 역할 틀을 위아래로 쌓지만, 영상은 16:9라서 역할 틀 넷을 왼쪽에서 오른쪽으로 나란히 놓는다(사장님 → 일반 사용자 → 서울시 → 기업).
// 틀 안의 나무 놓는 법은 앱(graph.ts)과 같다: 첫 자식은 같은 높이 오른쪽, 나머지 자식은 그 아래.
// 아주 긴 캡처는 카드 높이를 `cap`에서 끊는다 — 영상에서 내려 보는 곳까지만 남긴다.
import flows from "./flows.json";
import { SCENES } from "../scenes";

type Screen = { id: string; img: string; title: string; note: string; via: string; tab?: string; next?: Screen[] };
type Role = { key: string; who: string; note: string; roots: Screen[] };
type ShotSize = { w: number; h: number; phone: boolean; cut?: boolean };

export type Card = {
  id: string; role: string; img: string; title: string; note: string; via: string; tag?: string; dashed: boolean; phone: boolean;
  x: number; y: number; w: number; h: number;
  /** 캡처 전체 높이 · 카드에 보이는 높이 */
  imgFull: number; imgH: number;
  out: { to: string; text: string }[];
};
export type Frame = { key: string; name: string; x: number; y: number; w: number; h: number; count: number };
export type Line = { id: string; d: string; dashed: boolean };
export type CrossLine = { id: string; from: string; to: string; d: string };

export const PC_W = 300;
export const PH_W = 190;
export const HEAD = 30;
export const BODY = 96;
const GAP_X = 70;
const GAP_Y = 60;
const PAD = 36;
const SEC_GAP = 260;
const CAP = 420;

const SHOTS = flows.shots as Record<string, ShotSize>;
const ROLES = flows.roles as Role[];

/** 영상에서 내려 보는 곳까지는 카드에 남긴다 */
const need = new Map<string, number>();
for (const s of SCENES) if (s.shot === "scroll" && s.card && s.scroll) need.set(s.card, Math.max(need.get(s.card) ?? 0, s.scroll[1]));

export const cards = new Map<string, Card>();
export const frames: Frame[] = [];
export const lines: Line[] = [];
export const crosses: CrossLine[] = [];

let left = 0;
for (const role of ROLES) {
  let right = 0;
  let count = 0;
  const place = (s: Screen, x: number, top: number, parent?: Card): number => {
    const shot = SHOTS[s.img];
    const w = shot.phone ? PH_W : PC_W;
    const imgFull = Math.round((w * shot.h) / shot.w);
    const imgH = Math.min(imgFull, Math.max(CAP, Math.round((need.get(s.id) ?? 0) * imgFull) + 30));
    const c: Card = {
      id: s.id, role: role.key, img: s.img, title: s.title, note: s.note, via: s.via, tag: s.tab === "hidden" ? "숨은 탭" : s.tab ? "탭" : undefined,
      dashed: s.tab === "hidden", phone: shot.phone, x, y: top, w, h: HEAD + imgH + BODY, imgFull, imgH, out: [],
    };
    cards.set(s.id, c);
    count++;
    right = Math.max(right, x + w);
    if (parent) {
      const sx = parent.x + parent.w;
      const sy = parent.y + HEAD / 2;
      const ty = top + HEAD / 2;
      const mx = sx + GAP_X / 2;
      const r = 12;
      const d = Math.abs(ty - sy) < 1 ? `M ${sx} ${sy} L ${x} ${ty}` : `M ${sx} ${sy} L ${mx - r} ${sy} Q ${mx} ${sy} ${mx} ${sy + r} L ${mx} ${ty - r} Q ${mx} ${ty} ${mx + r} ${ty} L ${x} ${ty}`;
      lines.push({ id: `${parent.id}-${s.id}`, d, dashed: c.dashed });
    }
    let cy = top;
    for (const n of s.next ?? []) cy += place(n, x + w + GAP_X, cy, c) + GAP_Y;
    return Math.max(c.h, cy - top - GAP_Y);
  };
  let cy = PAD;
  for (const r of role.roots) cy += place(r, left + PAD, cy) + GAP_Y;
  frames.push({ key: role.key, name: role.who, x: left, y: 0, w: right + PAD - left, h: cy - GAP_Y + PAD, count });
  left = right + PAD + SEC_GAP;
}

// 역할을 건너가는 굵은 점선 — 도착 카드가 아래에 있으면 아래로, 아니면 틀 위로 넘어가는 활 모양
for (const x of flows.cross as { from: string; to: string; via: string }[]) {
  const a = cards.get(x.from);
  const b = cards.get(x.to);
  if (!a || !b) continue;
  a.out.push({ to: b.id, text: `${x.via} → ${b.title}` });
  const tx = b.x + b.w / 2;
  let d: string;
  if (b.y > a.y + a.h + 40) {
    const sx = a.x + a.w / 2;
    const sy = a.y + a.h;
    const k = Math.max(80, (b.y - sy) * 0.5);
    d = `M ${sx} ${sy} C ${sx} ${sy + k} ${tx} ${b.y - k} ${tx} ${b.y}`;
  } else {
    const sx = a.x + a.w / 2;
    const k = Math.min(560, Math.max(240, Math.abs(tx - sx) * 0.22));
    d = `M ${sx} ${a.y} C ${sx} ${a.y - k} ${tx} ${b.y - k} ${tx} ${b.y}`;
  }
  crosses.push({ id: `${x.from}-${x.to}`, from: x.from, to: x.to, d });
}

const maxH = Math.max(...frames.map((f) => f.h));
/** 지도 전체 — 위로 넘어가는 점선과 역할 이름 자리까지 */
export const BOUNDS = { x: -80, y: -620, w: left - SEC_GAP + 160, h: maxH + 620 + 60 };
