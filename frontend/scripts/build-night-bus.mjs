// 서울 심야버스(N버스) 정류장 → src/data/night-bus.json  ('집에 가는 막차'가 끝났을 때 다음 수단)
//   npm run nightbus   (레포 루트 .env의 SEOUL_API_KEY)
//
// 원천 (서울 열린데이터광장, 공공누리 출처 표시)
//  - 노선별 정류장별 시간대별 승하차 `CardBusTimeNew` (「서울시 버스노선별 정류장별 시간대별 승하차 인원 정보」)
//    — 한 달 동안 손님이 탄 N노선 정류장을 모은다. 순서·시간표는 없다(정류장이 어느 N노선에 서는지만).
//  - 정류장 좌표 `busStopLocationXyInfo` (「서울시 버스정류소 위치정보」)
//  - 지하철역 좌표 `subwayStationMaster` (「서울시 역사마스터 정보」) — 역 이름 → 그 역 근처에 서는 N노선
// 배차 간격·첫차 시각은 이 키로 받을 수 없어(서울시 버스 API는 공공데이터포털 키) 화면에서는 길찾기로 넘긴다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "src/data/night-bus.json");
function readKey(file) {
  const line = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*SEOUL_API_KEY\s*=/.test(l)) : undefined;
  const v = line?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!v) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");
  return v;
}
const KEY = readKey(path.join(root, "..", ".env"));
/** 승하차 집계 달 — 보통 다음 달 초에 올라온다. 인자로 바꿀 수 있다: npm run nightbus -- 202611 */
const MONTH = process.argv[2] ?? "202611";
/** 역에서 이 거리 안에 서면 '그 역 근처에 서는 N노선' */
const HOME_M = 700;

async function call(svc, a, b, ...args) {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(KEY)}/json/${svc}/${a}/${b}/${args.map(encodeURIComponent).join("/")}`;
  for (let t = 0; t < 3; t++) {
    try {
      const j = await (await fetch(url, { signal: AbortSignal.timeout(30_000) })).json();
      const body = j[svc];
      if (body?.row) return body;
      throw new Error(`${svc} ${j.RESULT?.CODE ?? body?.RESULT?.CODE}`);
    } catch (e) {
      if (t === 2) throw new Error(String(e?.message ?? e).split(KEY).join("***"));
    }
  }
}
async function all(svc, ...args) {
  const rows = [];
  for (let a = 1; ; a += 1000) {
    const body = await call(svc, a, a + 999, ...args);
    rows.push(...body.row);
    if (rows.length >= body.list_total_count || body.row.length === 0) return rows;
  }
}
const meters = (a, c) => {
  const k = Math.cos((((a.lat + c.lat) / 2) * Math.PI) / 180);
  return Math.hypot((a.lat - c.lat) * 111_320, (a.lon - c.lon) * 111_320 * k);
};

const ride = (await all("CardBusTimeNew", MONTH)).filter((r) => /^N\d/.test(r.RTE_NO));
console.log(`${MONTH} N노선 정류장 행 ${ride.length}`);
if (!ride.length) throw new Error(`${MONTH} 승하차 자료가 없습니다 — 달을 바꿔 보세요`);
const xy = new Map((await all("busStopLocationXyInfo")).map((r) => [r.STOPS_NO, r]));

// 노선 이름: "N26번(중랑공영차고지~강서공영차고지)" → "중랑↔강서" (양방향 중 하나)
const short = (s) => s.replace(/(공영)?차고지|환승센터|성원아파트|도선사입구|입구$/g, "").trim();
const routes = {};
const stops = new Map();
let miss = 0;
for (const r of ride) {
  const no = r.RTE_NO.replace(/번$/, "");
  const m = r.RTE_NM.match(/\(([^~]+)~([^)]+)\)/);
  if (m && !routes[no]) routes[no] = `${short(m[1])}↔${short(m[2])}`;
  const p = xy.get(r.STOPS_ID);
  if (!p) {
    miss++;
    continue;
  }
  const s = stops.get(r.STOPS_ID) ?? { name: r.SBWY_STNS_NM.replace(/\(\d+\)$/, ""), lat: +(+p.YCRD).toFixed(5), lon: +(+p.XCRD).toFixed(5), routes: new Set() };
  s.routes.add(no);
  stops.set(r.STOPS_ID, s);
}
const list = [...stops.values()].map((s) => ({ ...s, routes: [...s.routes].sort((a, b) => a.localeCompare(b, "en", { numeric: true })) }));
console.log(`N노선 ${Object.keys(routes).length}개 · 정류장 ${list.length}곳 (좌표 없음 ${miss}행)`);

// 지하철역 이름 → 역 반경 HOME_M 안에 서는 N노선
const master = await all("subwayStationMaster");
const nearStation = {};
for (const m of master) {
  const at = { lat: +m.LAT, lon: +m.LOT };
  if (!at.lat || !m.BLDN_NM) continue;
  const name = m.BLDN_NM.replace(/역$/, "").replace(/\(.*\)$/, "");
  const set = new Set(nearStation[name] ?? []);
  for (const s of list) if (meters(at, s) <= HOME_M) s.routes.forEach((x) => set.add(x));
  if (set.size) nearStation[name] = [...set].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}
console.log(`N노선이 근처에 서는 역 ${Object.keys(nearStation).length}곳 · 연신내 ${nearStation["연신내"]?.join(",")} · 강남 ${nearStation["강남"]?.join(",")}`);

const out = {
  source: "서울시 버스노선별 정류장별 시간대별 승하차 인원 · 서울시 버스정류소 위치정보 · 서울시 역사마스터 정보 (서울 열린데이터광장)",
  month: MONTH,
  fetched: new Date().toISOString().slice(0, 10),
  note: `stops = 그 달 손님이 탄 N노선 정류장(순서·시간표 없음). nearStation = 역 ${HOME_M}m 안에 서는 N노선`,
  routes,
  stops: list.map((s) => [s.name, s.lat, s.lon, s.routes.join(" ")]),
  nearStation,
};
fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
console.log(`→ ${path.relative(root, OUT)} ${(fs.statSync(OUT).size / 1024).toFixed(0)}KB`);
