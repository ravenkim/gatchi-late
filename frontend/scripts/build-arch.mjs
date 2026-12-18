// 대문 '서비스 구성' 장의 아키텍처 구성도 두 장을 그림(PNG)으로 뽑는다 — 지금(해커톤) · 실증부터(공공 서비스)
//   CHROME_PATH=<chrome> npm run arch  →  public/arch/{now,next}.png (가로 1920×1080) · {now,next}-m.png (폰용 세로)
// 이미지 생성 모델을 쓰지 않고 HTML로 그려 찍는다 — 한글·기술 용어가 틀리지 않게. 글꼴은 사이트와 같은 Pretendard.
// 내용의 근거: docs/design.md §3 (지금) · docs/product-plan.md §13 (실증부터). 여기를 고치면 두 문서와 맞는지 본다.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "public/arch");
const font = readFileSync(resolve(root, "public/fonts/pretendard/variable/PretendardVariable.woff2")).toString("base64");

/**
 * 가로 그림은 격자(cols × rows)에 상자를 놓고, 선(edges)은 상자·틀 사이를 수평으로 잇는다.
 * frames = 틀(브라우저·클라우드), stacks = 틀 안에 세로로 쌓는 상자 묶음, boxes = 격자 칸에 놓는 상자.
 * mobile = 폰용 세로 그림의 순서 — 묶음과 그 사이 흐름(flow).
 */
const NOW = {
  title: "지금 구성 — 해커톤 시연용",
  sub: "정적 SPA + 서버리스 함수 3개 · 상태는 Redis 하나",
  foot: "인증 없음 · 영구 DB 없음 · 감사 로그 없음 · 실시간은 폴링",
  cols: "440px 250px 470px 250px 400px",
  rows: 5,
  frames: [
    { id: "client", label: "Client · 브라우저", col: [1, 1], row: [1, 5] },
    { id: "vercel", label: "Vercel · 서울 리전 (icn1)", col: [3, 3], row: [1, 4], dashed: true },
  ],
  heads: [{ label: "State · Data", col: 5 }],
  stacks: [
    {
      col: 1,
      row: [1, 5],
      boxes: [
        { t: "React SPA", d: "React 19 · TypeScript · Vite · Tailwind" },
        { t: "three.js WebGL", d: "3D 골목 지도 · 건물 · 지형 · 도로" },
        { t: "localStorage · IndexedDB", d: "가게 정보 · 약속 · 만든 지도는 기기에만" },
        { t: "Geolocation", d: "누른 뒤에만 · 서버로 보내지 않음" },
      ],
    },
  ],
  boxes: [
    { id: "cdn", col: 3, row: [1, 1], tag: "CDN", t: "정적 파일", d: "vite build → dist" },
    { id: "room", col: 3, row: [2, 2], tag: "Function", t: "/api/room", d: "약속 · 성립 (시연 방 상태)" },
    { id: "live", col: 3, row: [3, 3], tag: "Function", t: "/api/live", d: "실시간 인구 · 혼잡" },
    { id: "events", col: 3, row: [4, 4], tag: "Function", t: "/api/events", d: "오늘 행사" },
    { id: "bundle", col: 5, row: [1, 1], tag: "Build", t: "분기 데이터 JSON", d: "상권분석서비스 → Python 분석 → 번들" },
    { id: "redis", col: 5, row: [2, 2], tag: "State", t: "Upstash Redis · 도쿄", d: "REST · HSETNX로 동시 약속 충돌 방지 · TTL 72시간" },
    { id: "seoul", col: 5, row: [3, 4], tag: "External", t: "서울 열린데이터광장 OpenAPI", d: "실시간 도시데이터 · 문화행사" },
    { id: "osm", col: 5, row: [5, 5], tag: "External", t: "OpenStreetMap · AWS Terrain", d: "Overpass API · 지형 타일" },
  ],
  edges: [
    { a: "client", b: "cdn", label: "HTTPS · 정적 파일" },
    { a: "client", b: "room", label: "HTTPS 폴링 · 1.5초마다" },
    { a: "client", b: "live", label: "HTTPS" },
    { a: "client", b: "events", label: "HTTPS" },
    { a: "client", b: "osm", label: "HTTPS · 브라우저가 직접 호출 (서버를 거치지 않음)" },
    { a: "bundle", b: "cdn", label: "빌드할 때 · 분기마다" },
    { a: "room", b: "redis", label: "REST" },
    { a: "live", b: "seoul", label: "HTTPS · 5분 캐시" },
    { a: "events", b: "seoul", label: "HTTPS · 30분 캐시" },
  ],
  mobile: [
    { label: "Client · 브라우저", boxes: "stack0" },
    { flow: ["HTTPS · 정적 파일", "HTTPS 폴링 · 1.5초마다", "3D 지도 데이터는 브라우저가 직접 호출"] },
    { label: "Vercel · 서울 리전 (icn1)", dashed: true, boxes: ["cdn", "room", "live", "events"] },
    { flow: ["REST", "HTTPS · 5분 · 30분 캐시", "분기 데이터는 빌드할 때 번들"] },
    { label: "State · Data", boxes: ["redis", "seoul", "bundle", "osm"] },
  ],
};

const NEXT = {
  title: "실증부터의 구성 — 공공 서비스",
  sub: "공공 클라우드 이중화 · 영구 DB · 실시간 푸시 · 자동 수집",
  foot: "개인정보 영향평가 뒤 운영 · 서버에는 가게와 마감 시각만 · 위치와 집은 기기 안에만",
  cols: "310px 170px 330px 170px 310px 220px 300px",
  rows: 5,
  frames: [
    { id: "client", label: "Client", col: [1, 1], row: [1, 5] },
    { id: "cloud", label: "공공 클라우드 · CSAP 보안인증 · 국내 리전", col: [3, 5], row: [1, 5], dashed: true },
  ],
  heads: [{ label: "External", col: 7 }],
  stacks: [
    {
      col: 1,
      row: [1, 5],
      boxes: [
        { t: "사장님 · 시민 웹", d: "React SPA · 모바일 우선" },
        { t: "기업 입찰 콘솔", d: "공고 · 입찰 · 효과 리포트" },
        { t: "자치구 관리자 콘솔", d: "골목 지정 · 빈 점포 · 배정 확정" },
        { t: "기기 저장소", d: "위치 · 집은 기기 안에만" },
      ],
    },
  ],
  boxes: [
    { id: "lb", col: 3, row: [1, 1], tag: "Edge", t: "Load Balancer · TLS", d: "두 서버로 나눠 보냄" },
    { id: "api", col: 3, row: [2, 2], tag: "App", t: "Web / API 서버 × 2", d: "이중화 — 한 대가 멈춰도 이어짐" },
    { id: "batch", col: 3, row: [3, 3], tag: "Worker", t: "수집 배치", d: "스케줄러 · 실패하면 알림" },
    { id: "rt", col: 3, row: [4, 4], tag: "Realtime", t: "SSE · WebSocket", d: "바뀐 것만 밀어 주기" },
    { id: "auth", col: 3, row: [5, 5], tag: "Auth", t: "인증 · 권한", d: "문자 인증 · 사업자 인증 · 관리자 권한" },
    { id: "pg", col: 5, row: [2, 3], tag: "DB", t: "PostgreSQL + PostGIS", d: "가게 · 약속 · 성립 · 입찰 · 배정 이력 · 매일 백업" },
    { id: "redis", col: 5, row: [4, 4], tag: "Cache", t: "Redis (국내)", d: "실시간 상태 · Pub/Sub" },
    { id: "audit", col: 5, row: [5, 5], tag: "Log", t: "감사 로그", d: "누가 무엇을 바꿨는지" },
    { id: "pos", col: 7, row: [2, 2], tag: "Partner", t: "POS · 지도 앱", d: "오늘 늦게 여는 가게 내보내기" },
    { id: "seoul", col: 7, row: [3, 3], tag: "Source", t: "서울 열린데이터광장", d: "OpenAPI — 상권 · 인구 · 행사" },
    { id: "card", col: 7, row: [4, 4], tag: "Partner", t: "카드사 매출 데이터", d: "실제로 연 가게 확인 (제휴)" },
    { id: "sms", col: 7, row: [5, 5], tag: "Gateway", t: "문자 · 결제", d: "SMS 게이트웨이 · PG" },
  ],
  edges: [
    { a: "client", b: "lb", label: "HTTPS" },
    { a: "rt", b: "client", label: "SSE · WebSocket 푸시" },
    { a: "lb", b: "api" },
    { a: "api", b: "pg", label: "SQL · 트랜잭션" },
    { a: "batch", b: "pg", label: "적재" },
    { a: "redis", b: "rt", label: "Pub/Sub" },
    { a: "auth", b: "audit", label: "접근 · 변경 기록" },
    { a: "cloud", b: "pos", label: "REST Open API" },
    { a: "seoul", b: "cloud", label: "배치 수집 · 매일 · 분기" },
    { a: "card", b: "cloud", label: "배치 대조" },
    { a: "cloud", b: "sms", label: "문자 인증 · 결제" },
  ],
  mobile: [
    { label: "Client", boxes: "stack0" },
    { flow: ["HTTPS", "SSE · WebSocket 푸시 ↑"] },
    { label: "공공 클라우드 · CSAP 보안인증 · 국내 리전 — App", dashed: true, boxes: ["lb", "api", "batch", "rt", "auth"] },
    { flow: ["SQL · 트랜잭션", "Pub/Sub", "접근 · 변경 기록"] },
    { label: "공공 클라우드 — Data", dashed: true, boxes: ["pg", "redis", "audit"] },
    { flow: ["배치 수집 · 매일 · 분기", "배치 대조", "REST Open API", "문자 인증 · 결제"] },
    { label: "External", boxes: ["seoul", "card", "pos", "sms"] },
  ],
};

const css = `
@font-face { font-family: "Pretendard Variable"; font-weight: 45 920; src: url(data:font/woff2;base64,${font}) format("woff2-variations"); }
* { box-sizing: border-box; margin: 0; }
html, body { background: #0e0d0c; color: #f5f2ee; font-family: "Pretendard Variable", "NanumSquare", sans-serif; -webkit-font-smoothing: antialiased; word-break: keep-all; }
.muted { color: #aaa49d; }
.box { position: relative; z-index: 2; display: flex; flex-direction: column; justify-content: center; border: 1.5px solid #3a3733; border-radius: 16px; background: #181716; padding: 12px 18px; min-height: 0; }
.box .t { font-weight: 700; font-size: 22px; line-height: 1.25; letter-spacing: -0.01em; }
.box .d { margin-top: 3px; font-size: 16px; line-height: 1.35; color: #b9b3ac; }
.tag { align-self: flex-start; margin-bottom: 5px; border: 1px solid #55504a; border-radius: 6px; padding: 1px 7px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #cfc9c2; }
.frame { z-index: 1; border: 1.5px solid #4a4641; border-radius: 26px; background: #131211; }
.frame.dashed { border: 2px dashed #6b655e; }
.lab { font-size: 17px; font-weight: 700; color: #d8d2cb; }

/* 가로 */
.wide { width: 1920px; height: 1080px; padding: 46px 55px 38px; display: flex; flex-direction: column; }
.wide h1 { font-size: 44px; font-weight: 800; letter-spacing: -0.03em; }
.wide .sub { margin-top: 6px; font-size: 21px; color: #aaa49d; }
.wide .stage { position: relative; flex: 1; min-height: 0; margin-top: 26px; display: grid; column-gap: 0; row-gap: 16px; }
.wide .stage .lab { align-self: end; padding-bottom: 2px; z-index: 2; }
.wide .stage .frame { margin: -10px -16px -16px; }
.wide .stack { z-index: 2; display: flex; flex-direction: column; gap: 16px; }
.wide .stack .box { flex: 1; }
.wide .foot { margin-top: 30px; font-size: 18px; color: #aaa49d; }
svg.wires { position: absolute; inset: 0; z-index: 3; pointer-events: none; overflow: visible; }
.elab { position: absolute; z-index: 4; transform: translate(-50%, -50%); max-width: 210px; border-radius: 8px; background: #0e0d0c; padding: 2px 8px; text-align: center; font-size: 15px; font-weight: 600; line-height: 1.3; color: #e4dfd8; }
.elab.long { max-width: none; white-space: nowrap; }

/* 폰용 세로 */
.tall { width: 600px; padding: 34px 26px 30px; }
.tall h1 { font-size: 36px; font-weight: 800; line-height: 1.2; letter-spacing: -0.03em; }
.tall .sub { margin-top: 8px; font-size: 20px; line-height: 1.4; color: #aaa49d; }
.tall .sec { margin-top: 0; padding: 16px 16px 18px; }
.tall .sec .lab { margin-bottom: 12px; font-size: 20px; }
.tall .sec .box + .box { margin-top: 10px; }
.tall .box { padding: 14px 18px; }
.tall .box .t { font-size: 26px; }
.tall .box .d { font-size: 20px; }
.tall .tag { font-size: 14px; }
.tall .flow { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 0; font-size: 19px; font-weight: 600; color: #e4dfd8; }
.tall .flow .arrow { font-size: 26px; line-height: 1; color: #aaa49d; }
.tall .foot { margin-top: 22px; font-size: 18px; line-height: 1.45; color: #aaa49d; }
`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const box = (b) => `<div class="box"${b.id ? ` id="${b.id}"` : ""}${b.style ? ` style="${b.style}"` : ""}>${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ""}<span class="t">${esc(b.t)}</span><span class="d">${esc(b.d)}</span></div>`;
const cell = (col, row) => `grid-column:${col};grid-row:${row[0] + 1}/${row[1] + 2}`;

function wide(s) {
  const frames = s.frames.map((f) => `<div class="frame${f.dashed ? " dashed" : ""}" id="${f.id}" style="grid-column:${f.col[0]}/${f.col[1] + 1};grid-row:1/${f.row[1] + 2}"></div><div class="lab" style="grid-column:${f.col[0]}/${f.col[1] + 1};grid-row:1">${esc(f.label)}</div>`).join("");
  const heads = (s.heads ?? []).map((h) => `<div class="lab" style="grid-column:${h.col};grid-row:1">${esc(h.label)}</div>`).join("");
  const stacks = s.stacks.map((k) => `<div class="stack" style="${cell(k.col, k.row)}">${k.boxes.map(box).join("")}</div>`).join("");
  const boxes = s.boxes.map((b) => box({ ...b, style: cell(b.col, b.row) })).join("");
  return `<div class="wide"><h1>${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p>
<div class="stage" style="grid-template-columns:${s.cols};grid-template-rows:30px repeat(${s.rows},minmax(0,1fr))">${frames}${heads}${stacks}${boxes}<svg class="wires"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#e4dfd8"/></marker></defs></svg></div>
<p class="foot">${esc(s.foot)}</p></div>
<script>
const edges = ${JSON.stringify(s.edges)};
const stage = document.querySelector(".stage"), svg = stage.querySelector("svg"), o = stage.getBoundingClientRect();
const rect = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, frame: document.getElementById(id).classList.contains("frame") }; };
const NS = "http://www.w3.org/2000/svg";
for (const e of edges) {
  const A = rect(e.a), B = rect(e.b);
  let x1, y1, x2, y2;
  if (!A.frame && !B.frame && A.l < B.r && B.l < A.r) {
    // 같은 열 — 위에서 아래로
    x1 = x2 = (Math.max(A.l, B.l) + Math.min(A.r, B.r)) / 2;
    [y1, y2] = A.t < B.t ? [A.b, B.t] : [A.t, B.b];
  } else {
    // 옆 열 — 수평. 높이는 틀이 아닌 쪽(둘 다 상자면 낮은 상자)의 가운데
    const h = (r) => r.b - r.t;
    const ref = A.frame ? B : B.frame ? A : h(A) <= h(B) ? A : B;
    y1 = y2 = (ref.t + ref.b) / 2;
    [x1, x2] = A.l < B.l ? [A.r, B.l] : [A.l, B.r];
  }
  const line = document.createElementNS(NS, "line");
  for (const [k, v] of Object.entries({ x1, y1, x2, y2: y2 + (y1 === y2 ? 0 : -3), stroke: "#e4dfd8", "stroke-width": 2, "marker-end": "url(#ah)" })) line.setAttribute(k, v);
  if (y1 === y2) line.setAttribute("x2", x2 + (x2 > x1 ? -3 : 3));
  svg.append(line);
  if (e.label) {
    const d = document.createElement("div");
    d.className = "elab" + (Math.abs(x2 - x1) > 400 ? " long" : "");
    d.textContent = e.label;
    d.style.left = (x1 + x2) / 2 + "px";
    d.style.top = (y1 + y2) / 2 + "px";
    d.style.maxWidth = Math.abs(x2 - x1) > 400 ? "" : Math.abs(x2 - x1) - 34 + "px";
    stage.append(d);
  }
}
</script>`;
}

function tall(s) {
  const byId = new Map(s.boxes.map((b) => [b.id, b]));
  const parts = s.mobile.map((m) =>
    m.flow
      ? `<div class="flow"><span class="arrow">↓</span>${m.flow.map((f) => `<span>${esc(f)}</span>`).join("")}</div>`
      : `<div class="frame sec${m.dashed ? " dashed" : ""}"><p class="lab">${esc(m.label)}</p>${(m.boxes === "stack0" ? s.stacks[0].boxes : m.boxes.map((id) => byId.get(id))).map((b) => box({ ...b, id: undefined })).join("")}</div>`,
  );
  return `<div class="tall"><h1>${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p><div style="margin-top:22px">${parts.join("")}</div><p class="foot">${esc(s.foot)}</p></div>`;
}

const page = (body) => `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${css}</style><body>${body}</body></html>`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const sizes = {};
for (const [name, spec] of [["now", NOW], ["next", NEXT]]) {
  const w = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await w.setContent(page(wide(spec)));
  await w.evaluate(() => document.fonts.ready);
  await w.screenshot({ path: resolve(out, `${name}.png`) });
  // 글자가 상자 밖으로 넘치면 멈춘다
  const over = await w.evaluate(() => [...document.querySelectorAll(".box")].filter((b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.slice(0, 20)));
  if (over.length) throw new Error(`${name}: 상자 밖으로 넘친 글자 — ${over.join(", ")}`);
  await w.close();
  const m = await browser.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 2 });
  await m.setContent(page(tall(spec)));
  await m.evaluate(() => document.fonts.ready);
  const h = await m.evaluate(() => Math.ceil(document.querySelector(".tall").getBoundingClientRect().height));
  await m.screenshot({ path: resolve(out, `${name}-m.png`), clip: { x: 0, y: 0, width: 600, height: h } });
  await m.close();
  sizes[name] = { wide: [1920, 1080], tall: [1200, h * 2] };
}
await browser.close();
console.log(JSON.stringify(sizes));
