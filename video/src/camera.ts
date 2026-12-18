// 카메라 — 장면 계획(scenes.ts)과 카드 자리(layout.ts)에서 시각마다 카메라 자리를 계산한다.
// 카메라 = 화면 가운데(자막 띠 위 영역의 가운데)에 오는 지도 좌표(cx, cy)와 배율 z.
import { getLength, getPointAtLength } from "@remotion/paths";
import { Easing } from "remotion";
import { HEIGHT, SCENES, SUBTITLE, WIDTH, timeline, type Timed } from "../scenes";
import { BOUNDS, HEAD, cards, crosses, frames, type Card } from "./layout";

export type Cam = { cx: number; cy: number; z: number };
export const VIEW_H = HEIGHT - SUBTITLE.band;

const Z_PC = 3.9;
const Z_PHONE = 1.95;
/** 카드 위에 남기는 자리 (화면 px) — 왼쪽 위 이름표가 카드 머리를 가리지 않게 */
const TOP = 84;
const Z_PHONE_CLOSE = 3;
const Z_PAN = 2.5;

const fitBox = (x: number, y: number, w: number, h: number, pad = 0.94): Cam => ({ cx: x + w / 2, cy: y + h / 2, z: Math.min((WIDTH * pad) / w, (VIEW_H * pad) / h) });
const BOARD = fitBox(BOUNDS.x, BOUNDS.y, BOUNDS.w, BOUNDS.h);

const card = (id?: string): Card => {
  const c = id ? cards.get(id) : undefined;
  if (!c) throw new Error(`화면 번호가 없다: ${id}`);
  return c;
};

/** 카드 한 장 — 캡처가 다 들어오면 가운데, 길면 위쪽에 맞춘다 */
function cardCam(c: Card, z = c.phone ? Z_PHONE : Z_PC): Cam {
  const vh = VIEW_H / z;
  return { cx: c.x + c.w / 2, cy: c.y - TOP / z + vh / 2, z };
}

function target(s: Timed): { a: Cam; b: Cam } {
  if (s.shot === "board") return { a: BOARD, b: { ...BOARD, z: BOARD.z * 1.03 } };
  const c = card(s.card);
  if (s.shot === "scroll" && s.scroll) {
    const z = c.phone ? Z_PHONE_CLOSE : Z_PC;
    const vh = VIEW_H / z;
    const top = c.y + HEAD;
    const from = s.scroll[0] === 0 ? c.y - TOP / z + vh / 2 : top + s.scroll[0] * c.imgFull + vh / 2 - 10;
    const to = Math.max(from, top + Math.min(c.imgH, s.scroll[1] * c.imgFull) - vh / 2 + 10);
    return { a: { cx: c.x + c.w / 2, cy: from, z }, b: { cx: c.x + c.w / 2, cy: to, z } };
  }
  if (s.shot === "pan") {
    const e = card(s.to);
    const vh = VIEW_H / Z_PAN;
    return { a: { cx: c.x + c.w / 2 + 60, cy: c.y - TOP / Z_PAN + vh / 2, z: Z_PAN }, b: { cx: e.x + e.w / 2 - 60, cy: e.y - TOP / Z_PAN + vh / 2, z: Z_PAN } };
  }
  const a = cardCam(c);
  return { a, b: { ...a, z: a.z * 1.035 } };
}

type Seg = { s: Timed; world: boolean; from: Cam; a: Cam; b: Cam; path?: string; len?: number };

const segs: Seg[] = [];
{
  let prev: Cam = BOARD;
  let prevSlide = true;
  for (const s of timeline(SCENES)) {
    if (s.shot === "slide") {
      segs.push({ s, world: false, from: prev, a: prev, b: prev });
      prevSlide = true;
      continue;
    }
    const { a, b } = target(s);
    let from = prev;
    if (prevSlide) {
      // 슬라이드에서 지도로 들어올 때는 그 역할 틀의 위쪽을 넓게 본 데서 시작한다
      if (s.shot === "board") from = { ...BOARD, z: BOARD.z * 0.9 };
      else {
        const start = card(s.shot === "cross" ? s.from : s.card);
        const f = frames.find((x) => x.key === start.role)!;
        const z = Math.min(1.1, (WIDTH * 0.92) / f.w);
        from = { cx: f.x + f.w / 2, cy: f.y - 40 + VIEW_H / z / 2, z };
      }
    }
    const x = s.shot === "cross" ? crosses.find((k) => k.from === s.from && k.to === s.card) : undefined;
    segs.push({ s, world: true, from, a, b, path: x?.d, len: x ? getLength(x.d) : undefined });
    prev = b;
    prevSlide = false;
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const zlerp = (a: number, b: number, t: number) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const smooth = (a: number, b: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const ease = Easing.inOut(Easing.cubic);
const soft = Easing.inOut(Easing.quad);

export function segAt(sec: number): Seg {
  return segs.find((g) => sec < g.s.end) ?? segs[segs.length - 1];
}

/** 시각(초)의 카메라 */
export function cameraAt(sec: number): Cam {
  const g = segAt(sec);
  const local = sec - g.s.start;
  const move = g.world ? g.s.move : 0;
  if (local < move) {
    const e = ease(local / move);
    const bell = Math.sin(Math.PI * e);
    let cx = lerp(g.from.cx, g.a.cx, e);
    let cy = lerp(g.from.cy, g.a.cy, e);
    const zg = zlerp(g.from.z, g.a.z, e);
    let wide = zg;
    if (g.path && g.len) {
      // 점선 타기 — 점선 위의 점을 따라가다가 끝에서 도착 카드로 당겨 들어간다
      const p = getPointAtLength(g.path, g.len * e) ?? { x: cx, y: cy };
      const w0 = 1 - smooth(0, 0.22, e);
      const w1 = smooth(0.72, 1, e);
      cx = lerp(lerp(p.x, g.from.cx, w0), g.a.cx, w1);
      cy = lerp(lerp(p.y, g.from.cy, w0), g.a.cy, w1);
      wide = Math.min(zg, 0.62);
    } else {
      // 멀리 갈수록 가운데에서 조금 물러났다가 다시 당긴다
      const far = (Math.hypot(g.a.cx - g.from.cx, g.a.cy - g.from.cy) * Math.min(g.from.z, g.a.z)) / WIDTH;
      if (far > 0.9) wide = Math.min(zg, Math.min(g.from.z, g.a.z) / Math.min(3.2, Math.max(1, far * 0.5)));
    }
    return { cx, cy, z: lerp(zg, wide, bell) };
  }
  const hold = g.s.sec - move;
  const u = hold > 0 ? (local - move) / hold : 1;
  const t = g.s.shot === "scroll" || g.s.shot === "pan" ? soft(u) : u;
  return { cx: lerp(g.a.cx, g.b.cx, t), cy: lerp(g.a.cy, g.b.cy, t), z: zlerp(g.a.z, g.b.z, t) };
}
