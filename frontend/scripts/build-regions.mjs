// 상권별 업종 점포당 시간당 매출 → src/data/regions.json  (사장님 화면 — 삼청동 밖 상권에서도 같은 손익 계산을 쓰려고)
//   npm run regions   (../data/raw/selng_20262.json · stor_20262.json 이 있어야 한다 — data/scripts/fetch.sh)
//
// 대상: demo.json의 서울 저녁 외식 상권(demo.seoul.rows) 전부.
// 계산은 data/scripts/analyze.py per_store_night 와 같다 — 업종 점포 3곳 이상만, 분기 매출 ÷ 점포 ÷ 91일 ÷ 시간(저녁 4 · 밤 3).
// '기타'(업종을 모르는 가게)는 build-data.mjs 와 같이 점포 가중 평균.
// 출력 꼴: { 상권코드: { 업종: [점포 수, 저녁 시간당 매출(원), 밤 시간당 매출(원)] } } — 삼청동 값은 demo.alley.perStore 와 같아야 한다(아래에서 확인).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.resolve(HERE, "../../data/raw");
const DEMO = path.resolve(HERE, "../src/data/demo.json");
const OUT = path.resolve(HERE, "../src/data/regions.json");
const Q = "20262";
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const FOOD = new Set(Array.from({ length: 10 }, (_, i) => `CS1000${String(i + 1).padStart(2, "0")}`));

const demo = read(DEMO);
const want = new Set(demo.seoul.rows.map((r) => r.cd));

const storesInd = new Map();
for (const r of read(path.join(RAW, `stor_${Q}.json`))) {
  if (!FOOD.has(r.SVC_INDUTY_CD) || !want.has(r.TRDAR_CD)) continue;
  storesInd.set(`${r.TRDAR_CD}|${r.SVC_INDUTY_CD}`, r.SIMILR_INDUTY_STOR_CO || r.STOR_CO || 0);
}
const byInd = new Map();
for (const r of read(path.join(RAW, `selng_${Q}.json`))) {
  if (!FOOD.has(r.SVC_INDUTY_CD) || !want.has(r.TRDAR_CD)) continue;
  if (!byInd.has(r.TRDAR_CD)) byInd.set(r.TRDAR_CD, new Map());
  byInd.get(r.TRDAR_CD).set(r.SVC_INDUTY_CD_NM, r);
}

const out = {};
for (const cd of want) {
  const per = {};
  for (const [nm, r] of byInd.get(cd) ?? []) {
    const n = storesInd.get(`${cd}|${r.SVC_INDUTY_CD}`) ?? 0;
    if (n >= 3) per[nm] = [n, Math.round(r.TMZON_17_21_SELNG_AMT / n / 91 / 4), Math.round(r.TMZON_21_24_SELNG_AMT / n / 91 / 3)];
  }
  const all = Object.values(per);
  const n = all.reduce((s, v) => s + v[0], 0);
  if (!n) continue;
  per["기타"] = [0, Math.round(all.reduce((s, v) => s + v[1] * v[0], 0) / n), Math.round(all.reduce((s, v) => s + v[2] * v[0], 0) / n)];
  out[cd] = per;
}

// 삼청동은 demo.alley.perStore 와 같아야 한다
const a = out[demo.alley.cd];
for (const [k, v] of Object.entries(demo.alley.perStore)) {
  const g = a?.[k];
  if (!g || g[0] !== v.stores || g[1] !== v.eveHour || g[2] !== v.nightHour) throw new Error(`삼청동 ${k} 값이 demo.json과 다릅니다: ${JSON.stringify(g)} vs ${JSON.stringify(v)}`);
}

fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`${Object.keys(out).length}/${want.size}개 상권 → ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
