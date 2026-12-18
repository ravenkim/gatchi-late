// 영상 재료 준비 — 앱 개발 서버(기본 http://localhost:5173)가 떠 있어야 한다.
//   1) 화면 목록(frontend/src/screens/flows/data.ts)과 캡처 크기 → src/flows.json
//   2) 발표 슬라이드 26장(#/about?s=N)을 1920×1080 그림으로 → public/slides/NN.png
//   3) 앱의 캡처(frontend/public/shots) · 글꼴(Pretendard)을 public/으로 복사
// public/은 git에 넣지 않는다. 화면·슬라이드를 고치면 다시 돌린다: npm run prep
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const front = path.resolve(root, "../frontend");
const require = createRequire(path.join(front, "package.json"));
const { chromium } = require("playwright-core");
const BASE = process.argv[2] || "http://localhost:5173";
const SLIDES = 26;

const pub = path.join(root, "public");
fs.mkdirSync(path.join(pub, "slides"), { recursive: true });
fs.cpSync(path.join(front, "public/shots"), path.join(pub, "shots"), { recursive: true });
fs.cpSync(path.join(front, "public/fonts/pretendard/static"), path.join(pub, "fonts"), { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
// 움직임 줄이기 설정으로 연다 — 슬라이드 등장 효과가 걸리지 않아 덜 올라온 채 찍히지 않는다
const page = await browser.newPage({ viewport: { width: 1920, height: 1144 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
await page.goto(`${BASE}/#/flows`, { waitUntil: "networkidle" });
const data = await page.evaluate(async () => {
  const m = await import("/src/screens/flows/data.ts");
  return JSON.parse(JSON.stringify({ roles: m.ROLE_FLOWS, cross: m.CROSS }));
});
const shots = JSON.parse(fs.readFileSync(path.join(front, "src/screens/flows/shots.json"), "utf8"));
fs.writeFileSync(path.join(root, "src/flows.json"), JSON.stringify({ ...data, shots }, null, 1) + "\n");
console.log("flows.json", data.roles.length, "역할", data.cross.length, "점선", Object.keys(shots).length, "캡처");

// 주소의 ?s=N만 바꿔서는 장이 안 넘어가서, 첫 장을 새로 연 뒤 → 키로 넘기며 찍는다(scripts/export-deck.mjs와 같은 방식)
await page.goto("about:blank");
await page.goto(`${BASE}/#/about?s=1`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);
for (let n = 1; n <= SLIDES; n++) {
  const sec = page.locator('section[aria-roledescription="슬라이드"]').first();
  await sec.screenshot({ path: path.join(pub, "slides", `${String(n).padStart(2, "0")}.png`) });
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
}
console.log("slides", SLIDES);
await browser.close();
