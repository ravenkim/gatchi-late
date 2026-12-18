// 상권별 업종 점포당 시간당 매출 → src/data/regions.json  (사장님 화면 — 삼청동 밖 상권에서도 같은 손익 계산을 쓰려고)
//   npm run regions   (../data/raw/selng_20262.json · stor_20262.json 이 있어야 한다 — data/scripts/fetch.sh)
//
// 대상: demo.json의 서울 저녁 외식 상권(demo.seoul.rows) 전부.
// 계산은 data/scripts/analyze.py per_store_night 와 같다 — 업종 점포 3곳 이상만, 분기 매출 ÷ 점포 ÷ 91일 ÷ 시간(저녁 4 · 밤 3).
// '기타'(업종을 모르는 가게)는 build-data.mjs 와 같이 점포 가중 평균.
// 출력 꼴: { 상권코드: { 업종: [점포 수, 저녁 시간당 매출(원), 밤 시간당 매출(원)] } } — 삼청동 값은 demo.alley.perStore 와 같아야 한다(아래에서 확인).
//
// 같이 만드는 것 → src/data/region-flow.json  (사장님 첫 페이지 '이 동네의 밤' — 언제·누가 오는 동네인지, 2026-12-18)
//   입력: flpop_20262.json(길단위 유동인구) · selng_20262.json(외식 10업종 추정매출 합계). 새로 받은 데이터 없음.
//   꼴: { 상권코드: { t, ts, d, ds, a, as } }
//     t · ts  시간대별 시간당 유동인구 · 외식 매출, 저녁(17~21시)=100 — [06~11, 11~14, 14~17, 17~21, 21~24]
//             (00~06시는 6시간 묶음이라 새벽 귀가·출근 전 인구가 섞여 뺀다 — analyze.py 머리말과 같은 이유)
//     d · ds  요일별 유동인구 · 외식 매출 비중(‰, 월~일) — 하루 전체 기준
//     a · as  연령대별 유동인구 · 외식 매출 비중(‰, 10대~60대 이상) — 하루 전체 기준
//   t[4] · ts[4] 는 demo.seoul.rows 의 popRet · salesRet 과 같아야 한다(아래에서 확인).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.resolve(HERE, "../../data/raw");
const DEMO = path.resolve(HERE, "../src/data/demo.json");
const OUT = path.resolve(HERE, "../src/data/regions.json");
const OUT_FLOW = path.resolve(HERE, "../src/data/region-flow.json");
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

// ── 언제·누가 오는 동네인지 (region-flow.json) ─────────────────────────────
const BANDS = [["06_11", 5], ["11_14", 3], ["14_17", 3], ["17_21", 4], ["21_24", 3]];
const DAYS = ["MON", "TUES", "WED", "THUR", "FRI", "SAT", "SUN"];
const AGES = ["10", "20", "30", "40", "50", "60_ABOVE"];
const share = (xs) => {
  const sum = xs.reduce((s, v) => s + v, 0);
  return xs.map((v) => (sum > 0 ? Math.round((v / sum) * 1000) : 0));
};
const sales = new Map(); // 상권 → 외식 10업종 합계
for (const m of byInd.values()) {
  for (const r of m.values()) {
    if (!sales.has(r.TRDAR_CD)) sales.set(r.TRDAR_CD, {});
    const acc = sales.get(r.TRDAR_CD);
    for (const [k, v] of Object.entries(r)) if (k.endsWith("_SELNG_AMT")) acc[k] = (acc[k] ?? 0) + (v || 0);
  }
}
const flow = {};
for (const f of read(path.join(RAW, `flpop_${Q}.json`))) {
  const cd = f.TRDAR_CD;
  const s = sales.get(cd);
  if (!want.has(cd) || !s) continue;
  const popH = BANDS.map(([k, h]) => f[`TMZON_${k}_FLPOP_CO`] / h);
  const selH = BANDS.map(([k, h]) => s[`TMZON_${k}_SELNG_AMT`] / h);
  if (!(popH[3] > 0) || !(selH[3] > 0)) continue;
  flow[cd] = {
    t: popH.map((v) => Math.round((v / popH[3]) * 100)),
    ts: selH.map((v) => Math.round((v / selH[3]) * 100)),
    d: share(DAYS.map((k) => f[`${k}_FLPOP_CO`])),
    ds: share(DAYS.map((k) => s[`${k}_SELNG_AMT`])),
    a: share(AGES.map((k) => f[`AGRDE_${k}_FLPOP_CO`])),
    as: share(AGES.map((k) => s[`AGRDE_${k}_SELNG_AMT`])),
  };
}
// 밤(21~24시) 값은 화면의 다른 숫자(demo.seoul.rows)와 같아야 한다
for (const r of demo.seoul.rows) {
  const g = flow[r.cd];
  if (!g) continue;
  if (Math.abs(g.t[4] - r.popRet * 100) > 0.51 || Math.abs(g.ts[4] - r.salesRet * 100) > 0.51) throw new Error(`${r.name} 밤 유지율이 demo.json과 다릅니다: ${g.t[4]}/${g.ts[4]} vs ${r.popRet}/${r.salesRet}`);
}
fs.writeFileSync(OUT_FLOW, JSON.stringify(flow));
console.log(`${Object.keys(flow).length}/${want.size}개 상권 → ${path.relative(process.cwd(), OUT_FLOW)} (${(fs.statSync(OUT_FLOW).size / 1024).toFixed(0)} KB)`);
