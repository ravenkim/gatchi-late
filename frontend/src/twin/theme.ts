// 3D 장면에 넘길 테마(CSS 변수 → RGBA)와 WebGL 확인 — 관제(Twin.tsx)·손님 3D(ui/Alley3D.tsx)가 같이 쓴다.
// three를 import하지 않는다(타입만) → 이 파일은 다른 화면 번들에 들어가도 가볍다.
import type { RGBA, Theme } from "./scene";

// ── 테마: CSS 변수(어떤 색 문법이든) → RGBA ────────────────────────────
let probe: CanvasRenderingContext2D | null = null;
function toRGBA(css: string, fallback: string): RGBA {
  probe ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!probe) return [128, 128, 128, 255];
  const paint = (v: string) => {
    probe!.clearRect(0, 0, 1, 1);
    probe!.fillStyle = "#000";
    probe!.fillStyle = v; // 못 읽는 값이면 이전 값(#000)이 남는다
    probe!.fillRect(0, 0, 1, 1);
    return Array.from(probe!.getImageData(0, 0, 1, 1).data) as RGBA;
  };
  const v = css.trim();
  if (v && CSS.supports("color", v)) return paint(v);
  return paint(fallback);
}
export function readTheme(): Theme {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string, fb: string) => toRGBA(cs.getPropertyValue(name), fb);
  const background = v("--background", "#0e0d0c");
  const lumBg = (0.2126 * background[0] + 0.7152 * background[1] + 0.0722 * background[2]) / 255;
  return {
    lit: v("--lit", "#f2b33d"),
    background,
    foreground: v("--foreground", "#fafaf9"),
    muted: v("--muted-foreground", "#b4aea8"),
    border: v("--border", "#2e2b28"),
    dot: v("--dot", "#5c5853"),
    street: v("--street", "#4a4641"),
    light: root.dataset.theme === "day" || lumBg > 0.6,
  };
}

export function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
