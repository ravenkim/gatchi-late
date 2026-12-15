// 색상 셋 6개의 글자 대비를 WCAG 2.2 기준으로 잰다 — node scripts/check-contrast.mjs
// 본문 글자 4.5:1 이상, 큰 숫자·아이콘(lit 강조)도 4.5:1을 목표로 한다. 하나라도 모자라면 종료 코드 1.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const themes = {};
for (const m of css.matchAll(/\[data-theme="(\w+)"\]\s*\{([^}]*)\}/g)) {
  const vars = Object.fromEntries([...m[2].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((v) => [v[1], v[2]]));
  if (vars.background) themes[m[1]] = vars;
}

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [글자, 바탕] — 화면에서 실제로 겹치는 짝
const PAIRS = [
  ["foreground", "background"], ["foreground", "card"],
  ["muted-foreground", "background"], ["muted-foreground", "card"],
  ["lit", "background"], ["lit", "card"], ["lit-foreground", "lit"],
  ["primary-foreground", "primary"],
  ["positive", "card"], ["negative", "card"],
];

let fail = 0;
for (const [name, t] of Object.entries(themes)) {
  const row = PAIRS.map(([f, b]) => {
    const r = ratio(t[f], t[b]);
    if (r < 4.5) fail++;
    return `${f}/${b} ${r.toFixed(1)}${r < 4.5 ? " ✗" : ""}`;
  });
  console.log(`${name.padEnd(9)} ${row.join(" · ")}`);
}
console.log(fail ? `\n${fail}개 짝이 4.5:1 미만` : "\n모든 짝 4.5:1 이상");
process.exit(fail ? 1 : 0);
