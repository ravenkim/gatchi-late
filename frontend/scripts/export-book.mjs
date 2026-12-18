// 발표자료 PDF(읽는 사람용) — 표지 + 슬라이드와 그 장의 대본 + 전체 화면 구성 → 레포 루트 build/presentation/같이늦게-발표자료.pdf
//   node scripts/export-book.mjs          (먼저 `npm run deck:pdf`로 build/presentation/slide-NN.jpg를 찍어 둔다)
// 무엇을 넣나 (2026-12-19 요청 "대본을 근거로 pdf도 · 화면 구성 전체 · 첫 장엔 3D 지도 위에 마스코트가 있는 표지"):
//   1쪽      표지 — 3D 관제 화면(public/screens/twin.webp)의 지도 부분 위에 서비스 이름 · 한 줄 가치 제안 · 반디. 제출 썸네일이라 작은 글씨는 두지 않는다
//   2~26쪽   슬라이드 2~26장을 조금 줄여 놓고, 그 아래에 그 장에서 하는 말(docs/presentation-script.md)
//   그 뒤    전체 화면 구성 — 전체 화면 흐름(#/flows)의 화면 35개를 역할마다. 캡처는 public/shots/*.jpg
// 긴 화면은 위쪽만 싣는다: 목록 아래쪽은 캡처할 때 사진이 안 뜬 칸이 길게 이어져서 줄였다(요청). 줄인 화면은 이름 옆에 "아래 줄임"이라고 적는다.
// 화면 목록(이름 · 설명 · 누르는 동작)은 video/src/flows.json에서 읽는다 — `video`에서 `npm run prep`이 screens/flows/data.ts를 그대로 옮겨 적은 파일이다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const front = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(front, "..");
const OUT = path.join(root, "build/presentation");
const url = (p) => pathToFileURL(p).href;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// ── 재료
const flows = JSON.parse(fs.readFileSync(path.join(root, "video/src/flows.json"), "utf8"));
const SCREENS = new Map();
const walk = (s) => (SCREENS.set(s.id, s), (s.next ?? []).forEach(walk));
flows.roles.forEach((r) => r.roots.forEach(walk));
const ROLE = new Map(flows.roles.map((r) => [r.key, r]));

const script = new Map();
for (const part of fs.readFileSync(path.join(root, "docs/presentation-script.md"), "utf8").split(/^## /m).slice(1)) {
  const [head, ...rest] = part.split("\n");
  script.set(Number(head.match(/\d+/)[0]), rest.join("\n").trim().split(/\n\s*\n/).map((t) => t.trim()).join(" "));
}
const slides = fs.readdirSync(OUT).filter((f) => /^slide-\d+\.jpg$/.test(f)).sort();
if (slides.length !== script.size) throw new Error(`슬라이드 ${slides.length}장과 대본 ${script.size}쪽의 수가 다르다 — npm run deck:pdf를 먼저 돌린다`);

// ── 전체 화면 구성: 한 쪽에 놓을 화면과 가로 크기(px). n은 긴 화면을 위에서부터 나눠 옆으로 이어 붙이는 칸 수
// PC 화면(가로 1600px 캡처)은 좌우 빈 여백을 빼고 본문 1280px만 싣는다(슬라이드의 ShotPage와 같은 자리). 화면을 가득 쓰는 3D 관제만 full로 통째로 싣는다.
const BODY = 800; // 화면 그림 한 칸의 최대 높이
const PAGES = [
  { role: "owner", items: [{ id: "O1", w: 820 }, { id: "O3", w: 820 }] },
  { role: "owner", items: [{ id: "O2", w: 540, n: 3, cuts: [0, 1500, 3396] }] },
  { role: "owner", items: [{ id: "O11", w: 540, n: 2 }, { id: "O10", w: 540 }] },
  { role: "owner", items: [{ id: "O4", w: 820 }, { id: "O5", w: 640 }] },
  { role: "owner", items: [{ id: "O6", w: 780 }, { id: "O7", w: 780 }] },
  { role: "owner", items: [{ id: "O8", w: 820 }, { id: "O9", w: 260 }] },
  { role: "guest", items: [{ id: "G1", w: 370 }, { id: "G2", w: 370 }, { id: "G3", w: 370 }, { id: "G4", w: 370 }] },
  { role: "guest", items: [{ id: "G5", w: 370, n: 4 }] },
  { role: "guest", items: [{ id: "G6", w: 370, n: 3 }, { id: "G9", w: 370 }] },
  { role: "guest", items: [{ id: "G7", w: 370, n: 2 }, { id: "G8", w: 370, n: 2 }] },
  { role: "guest", items: [{ id: "G10", w: 370, n: 2 }, { id: "G11", w: 370, n: 2 }] },
  { role: "guest", items: [{ id: "G12", w: 370, n: 2 }, { id: "G13", w: 370, n: 2 }] },
  { role: "city", items: [{ id: "C1", w: 820, full: true }, { id: "C7", w: 820, full: true }] },
  { role: "city", items: [{ id: "C2", w: 820, n: 2 }] },
  { role: "city", items: [{ id: "C3", w: 820, n: 2 }] },
  { role: "city", items: [{ id: "C4", w: 620 }, { id: "C6", w: 500, n: 2 }] },
  { role: "city", items: [{ id: "C5", w: 820, n: 2 }] },
  { role: "city", items: [{ id: "C8", w: 820, n: 2 }] },
  { role: "biz", items: [{ id: "B1", w: 820 }, { id: "B3", w: 820 }] },
  { role: "biz", items: [{ id: "B2", w: 780, n: 2 }] },
];
const placed = PAGES.flatMap((p) => p.items.map((i) => i.id));
const missing = [...SCREENS.keys()].filter((id) => !placed.includes(id));
if (missing.length || placed.length !== SCREENS.size) throw new Error(`화면 구성에 빠지거나 겹친 화면: ${missing.join(" ") || "겹침"}`);

const GAP = 12;
function item({ id, w, n = 1, full = false, cuts }) {
  const s = SCREENS.get(id);
  const shot = flows.shots[s.img];
  const x = shot.phone || full ? 0 : 160; // 좌우 여백
  const k = w / (shot.w - 2 * x);
  const per = BODY / k; // 한 칸에 들어가는 캡처 높이
  const segs = [];
  for (let i = 0; i < n; i++) {
    const y = cuts ? cuts[i] : i * per; // cuts: 칸마다 시작하는 자리(캡처 px) — 그림 한가운데가 잘리지 않게 손으로 잡은 값
    const h = Math.min(per, (cuts?.[i + 1] ?? shot.h) - y);
    if (h > 40) segs.push(`<div class="seg" style="width:${w}px;height:${Math.round(h * k)}px"><img src="${url(path.join(front, "public/shots", `${s.img}.jpg`))}" style="width:${Math.round(shot.w * k)}px;margin:${-Math.round(y * k)}px 0 0 ${-Math.round(x * k)}px"></div>`);
  }
  const cut = shot.h - n * per > 80;
  const wide = segs.length * w + (segs.length - 1) * GAP;
  return `<div class="it" style="width:${wide}px">
<div class="cap"><p class="nm"><span class="id">${id}</span>${esc(s.title)}${cut ? '<span class="cut">아래 줄임</span>' : ""}</p><p class="nt">${esc(s.note)}</p>${wide >= 500 ? `<p class="via">${esc(s.via)}</p>` : ""}</div>
<div class="segs">${segs.join("")}</div></div>`;
}

// ── 쪽
const pages = [];
pages.push(`<section class="pg cover"><div class="bg"></div><div class="shade"></div><div class="glow"></div>
<h1>같이 늦게</h1><p class="tag"><span>혼자 열면 손해지만,</span><br><b>같이 열면</b> 우리 골목이 켜져요.</p>
<img class="bandi" src="${url(path.join(front, "public/mascot/bandi-wave.webp"))}" alt=""></section>`);
slides.slice(1).forEach((f, i) => {
  pages.push(`<section class="pg"><img class="sl" src="${url(path.join(OUT, f))}"><p class="say">${esc(script.get(i + 2))}</p></section>`);
});
const count = (key) => PAGES.filter((p) => p.role === key).reduce((a, p) => a + p.items.length, 0);
pages.push(`<section class="pg mid"><h2>전체 화면 구성</h2>
<p class="lead">화면 ${SCREENS.size}개 — ${flows.roles.map((r) => `${r.who} ${count(r.key)}`).join(" · ")}</p>
<p class="sub">실서버(gatchi-late.vercel.app)를 그대로 찍은 화면입니다. 긴 화면은 위쪽만 실었습니다.</p><p class="no">${pages.length + 1}</p></section>`);
for (const p of PAGES) {
  const r = ROLE.get(p.role);
  pages.push(`<section class="pg scr"><p class="hd"><b>${esc(r.who)}</b><span>${esc(r.note)}</span></p><div class="row">${p.items.map(item).join("")}</div><p class="no">${pages.length + 1}</p></section>`);
}

const font = (w, f) => `@font-face{font-family:Pretendard;font-weight:${w};src:url("${url(path.join(front, "public/fonts/pretendard/static", `Pretendard-${f}.subset.woff2`))}") format("woff2")}`;
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>같이 늦게 — 발표자료</title><style>
${font(400, "Regular")}${font(600, "SemiBold")}${font(700, "Bold")}${font(800, "ExtraBold")}
@page{size:1920px 1080px;margin:0}
html,body{margin:0;background:#0e0d0c}
*{box-sizing:border-box}
p,h1,h2{margin:0}
.pg{position:relative;width:1920px;height:1080px;overflow:hidden;break-after:page;background:#0e0d0c;color:#fafaf9;font-family:Pretendard,sans-serif;word-break:keep-all}
.no{position:absolute;right:120px;bottom:28px;font-size:20px;color:#8f8982;font-variant-numeric:tabular-nums}
/* 표지 */
.cover .bg{position:absolute;inset:0;background:url("${url(path.join(front, "public/screens/twin.webp"))}") -270px -190px / 3162px auto no-repeat;filter:brightness(1.55) saturate(1.25)}
.cover .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,13,12,1) 0%,rgba(14,13,12,1) 30%,rgba(14,13,12,.95) 42%,rgba(14,13,12,.62) 52%,rgba(14,13,12,.12) 66%,rgba(14,13,12,.12) 100%),linear-gradient(180deg,rgba(14,13,12,.5) 0%,rgba(14,13,12,0) 18%,rgba(14,13,12,0) 80%,rgba(14,13,12,.7) 100%)}
.cover .glow{position:absolute;left:1270px;top:440px;width:660px;height:660px;background:radial-gradient(rgba(58,45,18,.9) 0%,rgba(14,13,12,.5) 46%,rgba(14,13,12,0) 70%)}
.cover h1{position:absolute;left:140px;top:292px;font-size:232px;line-height:1;font-weight:800;letter-spacing:-11px;white-space:nowrap}
.cover .tag{position:absolute;left:144px;top:600px;font-size:70px;line-height:1.32;font-weight:600;letter-spacing:-2px;white-space:nowrap}
.cover .tag span{color:#b4aea8}
.cover .tag b{font-weight:600;color:#f2b33d}
.cover .bandi{position:absolute;left:1370px;top:540px;width:460px;height:460px;filter:drop-shadow(0 0 22px rgba(242,179,61,.5))}
/* 슬라이드 + 대본 */
.sl{position:absolute;left:208px;top:34px;width:1504px;height:846px;border:1px solid #2e2b28;border-radius:14px}
.say{position:absolute;left:208px;top:908px;width:1504px;font-size:28px;line-height:1.5;color:#dcd7d2;padding-left:22px;border-left:3px solid #55504b}
/* 전체 화면 구성 */
.mid h2{position:absolute;left:140px;top:360px;font-size:150px;line-height:1;font-weight:800;letter-spacing:-6px}
.mid .lead{position:absolute;left:146px;top:560px;font-size:44px;font-weight:600;letter-spacing:-1px}
.mid .sub{position:absolute;left:146px;top:640px;font-size:30px;color:#b4aea8}
.scr .hd{position:absolute;left:120px;top:34px;width:1680px;display:flex;align-items:baseline;gap:22px;white-space:nowrap}
.scr .hd b{font-size:38px;font-weight:800;letter-spacing:-1px}
.scr .hd span{font-size:20px;color:#b4aea8;overflow:hidden;text-overflow:ellipsis}
.row{position:absolute;left:120px;top:100px;display:flex;gap:40px;align-items:flex-start}
.cap{height:118px;overflow:hidden}
.nm{font-size:24px;line-height:32px;font-weight:700;letter-spacing:-.5px;white-space:nowrap}
.id{display:inline-block;margin-right:10px;font-size:17px;font-weight:600;color:#b4aea8;font-variant-numeric:tabular-nums}
.cut{margin-left:10px;font-size:15px;font-weight:600;color:#8f8982}
.nt{margin-top:2px;font-size:17px;line-height:24px;color:#cfc9c3;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.via{font-size:16px;line-height:24px;color:#8f8982;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.it:has(.via) .nt{-webkit-line-clamp:2}
.segs{display:flex;gap:${GAP}px;align-items:flex-start}
.seg{overflow:hidden;border:1px solid #2e2b28;border-radius:10px;background:#0e0d0c}
.seg img{display:block;height:auto;max-width:none}
</style>${pages.join("\n")}</html>`;

const file = path.join(OUT, "book.html");
fs.writeFileSync(file, html);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(url(file), { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
// 긴 캡처가 다 풀릴 때까지 기다린다
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
const pdf = path.join(OUT, "같이늦게-발표자료.pdf");
await page.pdf({ path: pdf, width: "1920px", height: "1080px", printBackground: true });
// 확인용 그림 — 인자로 `check`를 주면 쪽마다 줄인 그림을 build/presentation/book/에 남긴다
if (process.argv.includes("check")) {
  const dir = path.join(OUT, "book");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const all = page.locator("section.pg");
  for (let i = 0; i < pages.length; i++) await all.nth(i).screenshot({ path: path.join(dir, `${String(i + 1).padStart(2, "0")}.jpg`), type: "jpeg", quality: 80 });
}
await browser.close();
console.log(`${pages.length}쪽 (표지 1 · 슬라이드와 대본 ${slides.length - 1} · 화면 구성 ${PAGES.length + 1}) → ${pdf}`);
