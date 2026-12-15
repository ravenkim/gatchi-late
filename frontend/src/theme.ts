// 색상 셋 — 사용자가 고르고 이 브라우저에 저장된다. CSS 값은 src/index.css [data-theme="…"]
// JS가 색을 직접 써야 하는 곳(오로라 배경·스포트라이트·3D)은 여기 hex를 쓴다. index.html 첫 페인트 스크립트와 id·키가 같아야 한다.
import { useSyncExternalStore } from "react";

export type ThemeId = "night" | "neon" | "blossom" | "forest" | "day" | "contrast";
export type Theme = { id: ThemeId; name: string; bg: string; lit: string; aurora: [string, string, string]; light?: boolean };

export const THEMES: Theme[] = [
  { id: "night", name: "앰버 밤", bg: "#0e0d0c", lit: "#f2b33d", aurora: ["#3a2d12", "#f2b33d", "#7a4a12"] },
  { id: "neon", name: "네온", bg: "#080c12", lit: "#3ee6d0", aurora: ["#0d3330", "#3ee6d0", "#1d5c8f"] },
  { id: "blossom", name: "벚꽃", bg: "#120b0e", lit: "#ff8fb4", aurora: ["#3d1a28", "#ff8fb4", "#a3485f"] },
  { id: "forest", name: "숲", bg: "#0a0f0b", lit: "#c4e85c", aurora: ["#2a3512", "#c4e85c", "#2f7a4a"] },
  { id: "day", name: "낮", bg: "#f7f4ef", lit: "#ad4c06", aurora: ["#fbe6cf", "#f2b33d", "#f7f4ef"], light: true },
  { id: "contrast", name: "고대비", bg: "#000000", lit: "#ffe600", aurora: ["#000000", "#3d3700", "#000000"] },
];

const KEY = "gatchi-late-theme";
const listeners = new Set<() => void>();

function read(): ThemeId {
  const v = document.documentElement.dataset.theme as ThemeId | undefined;
  return THEMES.some((t) => t.id === v) ? v! : "night";
}

export function setTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeOf(id).bg);
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* 저장 못 해도 이번 화면엔 적용 */
  }
  listeners.forEach((l) => l());
}

export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0];

export function useTheme(): Theme {
  const id = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    read,
    () => "night" as ThemeId,
  );
  return themeOf(id);
}

/** 움직임 줄이기 설정 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (l) => {
      const m = matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", l);
      return () => m.removeEventListener("change", l);
    },
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
