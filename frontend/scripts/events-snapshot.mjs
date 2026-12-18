// 오늘 축제·문화행사 스냅샷 → src/data/events-snapshot.json (오프라인·서울 API 장애 대비)
//   npm run events:snapshot   (레포 루트 .env의 SEOUL_API_KEY)
// /api/events와 같은 핸들러로 오늘부터 7일치를 받아 합친다 — 리허설·본선 날짜가 달라도 그날 진행 중인 행사를
// useEvents()가 스냅샷에서 다시 거를 수 있게. 300KB를 넘으면 이미지 주소부터 뺀다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, loadEnv } from "vite";

const DAYS = 7;
const MAX_BYTES = 300 * 1024;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = loadEnv("production", path.join(root, ".."), "");
if (!env.SEOUL_API_KEY) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");

const vite = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { handleEvents } = await vite.ssrLoadModule("/server/events.ts");
  const { kstDate } = await vite.ssrLoadModule("/src/lib/events.ts");
  const today = kstDate(Date.now());
  const byId = new Map();
  let first;
  for (let i = 0; i <= DAYS; i++) {
    const date = kstDate(Date.now() + i * 86400000);
    const r = await handleEvents(new Request(`http://local/api/events?date=${date}`), env.SEOUL_API_KEY);
    const body = await r.json();
    if (r.status !== 200) throw new Error(`실패 ${r.status}: ${body.message}`);
    first ??= body;
    for (const e of body.events) if (!byId.has(e.id)) byId.set(e.id, e);
  }
  // 응답과 같은 순서: 축제 먼저, 자치구, 시작일, 제목
  const events = [...byId.values()].sort(
    (a, b) => Number(b.festival) - Number(a.festival) || a.gu.localeCompare(b.gu, "ko") || a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "ko"),
  );
  const out = { date: today, source: "snapshot", at: first.at, events };
  let text = JSON.stringify(out) + "\n";
  if (text.length > MAX_BYTES) {
    out.events = events.map(({ img, ...e }) => e);
    text = JSON.stringify(out) + "\n";
  }
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error(`스냅샷이 ${Math.round(Buffer.byteLength(text) / 1024)}KB — 300KB 넘음`);
  if (text.includes(env.SEOUL_API_KEY)) throw new Error("스냅샷에 키가 들어 있음");
  fs.writeFileSync(path.join(root, "src/data/events-snapshot.json"), text);
  const todayN = events.filter((e) => e.start <= today && today <= e.end).length;
  console.log(
    `events-snapshot.json: ${first.at} 기준, ${today}~+${DAYS}일 행사 ${events.length}건 (오늘 ${todayN}건, 축제 ${events.filter((e) => e.festival).length}건), ${Math.round(Buffer.byteLength(text) / 1024)}KB${out.events[0] && !("img" in out.events[0]) ? ", 이미지 주소 뺌" : ""}`,
  );
} finally {
  await vite.close();
}
