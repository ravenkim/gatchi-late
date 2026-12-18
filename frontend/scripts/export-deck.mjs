// 발표 PDF — 소개 슬라이드(#/about)를 1920×1080으로 한 장씩 찍어 PDF 하나로 묶는다 → 레포 루트 build/presentation/
//   CHROME_PATH=<chrome> node scripts/export-deck.mjs [사이트 주소] [로컬 서버] [색상 셋]
//   예) node scripts/export-deck.mjs                                         실서버 그대로
//       node scripts/export-deck.mjs https://gatchi-late.vercel.app http://127.0.0.1:5199   배포 전 미리보기
// 마지막 장의 주소·QR은 페이지 주소(location.origin)에서 나온다. 로컬 서버를 주면 사이트 주소로 열되
// 요청만 로컬로 돌려, 배포 전에도 QR이 실서버 주소로 찍힌다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const SITE = (process.argv[2] || "https://gatchi-late.vercel.app").replace(/\/$/, "");
const FROM = process.argv[3]?.replace(/\/$/, "");
const THEME = process.argv[4] || "night";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../build/presentation");
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
// 움직임 줄이기 설정으로 연다 — 슬라이드 등장 효과(index.css deck-*)가 걸리지 않아, 찍는 순간 글자가 덜 올라온 채 찍히지 않는다
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1144 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
await ctx.addInitScript((t) => localStorage.setItem("gatchi-late-theme", t), THEME);
if (FROM) await ctx.route(`${SITE}/**`, async (r) => r.fulfill({ response: await r.fetch({ url: FROM + r.request().url().slice(SITE.length) }) }));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${SITE}/#/about`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);

const slides = page.locator("section[aria-roledescription=슬라이드]");
const n = await slides.count();
const shots = [];
for (let k = 0; k < n; k++) {
  await page.waitForTimeout(800); // 넘김 효과 0.5초
  const stage = await slides.nth(k).boundingBox();
  const file = path.join(OUT, `slide-${String(k + 1).padStart(2, "0")}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 92, clip: { x: stage.x, y: stage.y, width: 1920, height: 1080 } });
  shots.push(file);
  await page.keyboard.press("ArrowRight");
}

// 찍은 장을 한 쪽에 하나씩 놓고 1920×1080 쪽 크기로 인쇄
const pdf = await ctx.newPage();
const imgs = shots.map((f) => `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString("base64")}">`).join("");
await pdf.setContent(`<style>@page{size:1920px 1080px;margin:0}html,body{margin:0}img{display:block;width:1920px;height:1080px;break-after:page}</style>${imgs}`);
const file = path.join(OUT, "같이늦게-발표.pdf");
await pdf.pdf({ path: file, width: "1920px", height: "1080px", printBackground: true });
await browser.close();
console.log(`${n}장 → ${file}${errors.length ? `\n페이지 오류: ${errors.join(" | ")}` : ""}`);
