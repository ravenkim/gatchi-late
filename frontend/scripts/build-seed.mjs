// 방 서버용 시드 — src/data/demo.json에서 서버가 쓰는 것만 뽑아 server/seed.gen.ts로 쓴다.
//   node scripts/build-seed.mjs   (npm run data 끝에 자동 실행)
// 서버 함수가 큰 JSON을 import하지 않게(그리고 ESM JSON import 없이) 작은 TS 상수로 둔다.
// 손으로 고치지 말 것 — 테스트가 demo.json과 같은지 확인한다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const demo = JSON.parse(fs.readFileSync(path.join(root, "src/data/demo.json"), "utf8"));
const byId = new Map(demo.alley.shops.map((s) => [s.id, s]));

const seed = demo.pledges.map((p) => ({ shop: p.shop, tiers: [{ until: p.until, minShops: p.minShops }] }));
const seeded = new Set([...seed.map((p) => p.shop), demo.me]);
const pts = seed.map((p) => byId.get(p.shop));
const lat0 = pts.reduce((a, s) => a + s.lat, 0) / pts.length;
const lon0 = pts.reduce((a, s) => a + s.lon, 0) / pts.length;
const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
const dist = (s) => Math.hypot((s.lon - lon0) * kx, (s.lat - lat0) * 111320);
// 배정 순서: ① '혼자면 손해, 5곳 함께면 이익'이 성립하는 업종 먼저 (사장님 혼자 연장 기준 — server.test.ts가 모델로 확인)
//            ② 시드 무게중심에서 가까운 순 — 심사위원 가게가 시드 가게 옆에 모이게
// 카페·분식은 함께 열어도 밤 매출이 인건비·전기료를 못 넘는다(모델상). 그 가게도 지도엔 그대로 있고, 배정만 뒤로.
export const STORY_CATS = ["양식음식점", "한식음식점", "기타"];
const fit = (s) => (STORY_CATS.includes(s.cat) ? 0 : 1);
// 한 건물에 인허가가 여럿이면 한 곳만, 시드·데모 가게와 같은 주소도 뺀다 (같은 주소 두 곳이 따로 약속하는 것처럼 보이지 않게)
const usedAddr = new Set([...seeded].map((id) => byId.get(id).addr));
const candidates = demo.alley.shops
  .filter((s) => !seeded.has(s.id) && !usedAddr.has(s.addr))
  .sort((a, b) => fit(a) - fit(b) || dist(a) - dist(b) || a.id.localeCompare(b.id))
  .filter((s, i, all) => all.findIndex((o) => o.addr === s.addr) === i)
  .map((s) => s.id);

// 방에 나오는 가게(시드 + 배정 후보)의 좌표 — 서버가 '대표 가게에서 걸어갈 수 있는 거리'를 확인한다 (소수 6자리 ≈ 0.1m)
const coords = Object.fromEntries([...seed.map((p) => p.shop), ...candidates].map((id) => [id, [+byId.get(id).lat.toFixed(6), +byId.get(id).lon.toFixed(6)]]));

const out = `// 자동 생성 — node scripts/build-seed.mjs (src/data/demo.json에서). 손으로 고치지 말 것.
export const ALLEY = ${JSON.stringify(demo.alley.cd)};
export const DEMO_ME = ${JSON.stringify(demo.me)};
/** 먼저 배정하는 업종 — '혼자면 손해, 함께면 이익'이 모델상 성립 */
export const STORY_CATS: string[] = ${JSON.stringify(STORY_CATS)};
export const SEED_PLEDGES: { shop: string; tiers: { until: number; minShops: number }[] }[] = ${JSON.stringify(seed)};
/** 심사위원에게 배정할 가게 — 시드 약속 무게중심에서 가까운 순 */
export const CANDIDATES: string[] = ${JSON.stringify(candidates)};
/** 가게 좌표 [위도, 경도] — 테마 묶음의 거리 제한(대표 가게에서 걸어갈 수 있는 거리)에 쓴다 */
export const COORDS: Record<string, [number, number]> = ${JSON.stringify(coords)};
`;
fs.writeFileSync(path.join(root, "server/seed.gen.ts"), out);
console.log(`server/seed.gen.ts: 시드 약속 ${seed.length}건, 배정 후보 ${candidates.length}곳`);
