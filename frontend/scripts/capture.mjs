// 화면 캡처 → 레포 루트 build/screens/  (npm run build && npm run preview 를 먼저 띄운다)
//   CHROME_PATH=<chrome> node scripts/capture.mjs [http://localhost:4173]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE = process.argv[2] || "http://localhost:4173";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../build/screens");
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
async function shot(name, hash, { width = 1440, height = 900, scale = 2, before } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto(`${BASE}/${hash}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  if (before) await before(page);
  // 캡처에서는 상단 바가 제목을 덮지 않게 고정을 풀고, 맨 위로 돌린 뒤 main 둘레 여백까지 잘라 낸다
  await page.addStyleTag({ content: ".bar{position:static!important}" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const box = await page.locator("main").boundingBox();
  const m = width < 500 ? 0 : 32;
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true, clip: { x: box.x - m, y: box.y, width: box.width + m * 2, height: box.height - 32 } });
  await page.close();
  console.log(name);
}
const pledge = async (page) => {
  await page.goto(`${BASE}/#/owner`);
  await page.getByRole("button", { name: "24시까지 약속" }).click();
};

await shot("1-merchant-before", "#/owner");
await shot("2-merchant-after", "#/owner", { before: pledge });
await shot("3-tonight-after", "#/tonight", { before: async (p) => (await pledge(p), await p.goto(`${BASE}/#/tonight`)) });
await shot("4-seoul", "#/seoul");
await shot("5-merchant-phone", "#/owner", { width: 390, height: 844, scale: 3 });
await shot("6-tonight-phone", "#/tonight", { width: 390, height: 844, scale: 3, before: async (p) => (await pledge(p), await p.goto(`${BASE}/#/tonight`)) });
await browser.close();
