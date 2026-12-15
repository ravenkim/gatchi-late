// 실시간 도시데이터 스냅샷 → src/data/live-snapshot.json (오프라인·서울 API 장애 대비, docs/design.md §5.3)
//   npm run live:snapshot   (레포 루트 .env의 SEOUL_API_KEY)
// 리허설 날 저녁(17시 이후)에 다시 받아 커밋한다 — 그래야 저녁·밤 예보가 들어 있다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, loadEnv } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = loadEnv("production", path.join(root, ".."), "");
if (!env.SEOUL_API_KEY) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");

const vite = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { handleLive } = await vite.ssrLoadModule("/server/live.ts");
  const r = await handleLive(new Request("http://local/api/live?area=POI066"), env.SEOUL_API_KEY);
  const body = await r.json();
  if (r.status !== 200) throw new Error(`실패 ${r.status}: ${body.message}`);
  const out = { ...body, source: "snapshot" };
  fs.writeFileSync(path.join(root, "src/data/live-snapshot.json"), JSON.stringify(out, null, 1) + "\n");
  const hs = out.series.map((p) => p.h);
  console.log(`live-snapshot.json: ${out.area.name} ${out.at} 기준, 예보 ${Math.min(...hs)}~${Math.max(...hs)}시, 행사 ${out.events.length}건`);
} finally {
  await vite.close();
}
