// 골목 근처 지하철역 막차 → src/data/last-train.json  (손님 3D·귀가 안내)
//   npm run lasttrain   (레포 루트 .env의 SEOUL_API_KEY)
//
// 원천 (서울 열린데이터광장, 공공누리 출처 표시)
//  - 서울교통공사 역별 막차 시각 `SearchLastTrainTimeByIDService` (역 코드·요일·상하행별 행선지와 출발 시각)
//    — 데이터셋 「서울교통공사_지하철 호선별 첫차와 막차 정보」(OA-15492) 계열
//  - 역 위치 `subwayStationMaster` (「서울시 역사마스터 정보」)
//  - 노선별 역 순서 `SearchSTNBySubwayLineInfo` (「서울시 지하철역 정보 검색(역명)」, 외부코드 FR_CODE 순)
//    → 목적지를 넣으면 '그 역까지 가는 마지막 열차'를 고른다 (행선지가 목적지와 같거나 더 먼 열차)
// 시간표는 자주 바뀌지 않아 빌드 때 받는다. 행선지마다 '그 행선지로 가는 마지막 열차'만 남긴다
// (예: 안국 상행 평일 — 대화행 23:52, 구파발행 00:40, 독립문행 00:56).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "src/data/last-train.json");
function readKey(file) {
  const line = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*SEOUL_API_KEY\s*=/.test(l)) : undefined;
  const v = line?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!v) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");
  return v;
}
const KEY = readKey(path.join(root, "..", ".env"));

// 삼청동 골목에서 걸어갈 만한 역 (역사마스터 BLDN_ID)
const STATIONS = [
  { id: "0318", name: "안국", line: "3호선" },
  { id: "0317", name: "경복궁", line: "3호선" },
  { id: "2534", name: "광화문", line: "5호선" },
];

async function call(svc, a, b, ...args) {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(KEY)}/json/${svc}/${a}/${b}/${args.map(encodeURIComponent).join("/")}`;
  for (let t = 0; t < 3; t++) {
    try {
      const j = await (await fetch(url, { signal: AbortSignal.timeout(20_000) })).json();
      const body = j[svc];
      if (body?.row) return body;
      if (j.RESULT?.CODE === "INFO-200" || body?.RESULT?.CODE === "INFO-200") return { row: [], list_total_count: 0 };
      throw new Error(`${svc} ${j.RESULT?.CODE ?? body?.RESULT?.CODE}`);
    } catch (e) {
      if (t === 2) throw new Error(String(e?.message ?? e).split(KEY).join("***"));
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

// 역 위치
const master = [];
for (let a = 1; ; a += 1000) {
  const body = await call("subwayStationMaster", a, a + 999);
  master.push(...body.row);
  if (master.length >= body.list_total_count || body.row.length === 0) break;
}

// 노선별 역 순서 — 근처 역의 노선만. 5호선은 강동에서 하남검단산 / 마천으로 갈라진다 (FR_CODE P5xx = 마천 지선)
const lineRows = (await call("SearchSTNBySubwayLineInfo", 1, 1000, " ", " ", " ")).row;
const byLine = (L) => lineRows.filter((r) => r.LINE_NUM === L).sort((x, y) => x.FR_CODE.localeCompare(y.FR_CODE, "en", { numeric: true }));
const names = (rows) => rows.map((r) => r.STATION_NM);
const l3 = byLine("03호선"), l5 = byLine("05호선");
const l5main = l5.filter((r) => !r.FR_CODE.startsWith("P"));
const l5branch = [...l5main.slice(0, l5main.findIndex((r) => r.STATION_NM === "강동") + 1), ...l5.filter((r) => r.FR_CODE.startsWith("P"))];
const lines = { "3호선": [names(l3)], "5호선": [names(l5main), names(l5branch)] };
for (const [L, seqs] of Object.entries(lines)) for (const q of seqs) console.log(`${L} ${q.length}역 ${q[0]} → ${q.at(-1)}`);
// 서울 지하철역 이름 → 노선들 (목적지 자동완성 · 다른 노선이면 '환승 필요' 안내)
const lineLabel = (L) => L.replace(/^0(\d)호선$/, "$1호선");
const allStations = {};
for (const r of lineRows) (allStations[r.STATION_NM] ??= []).includes(lineLabel(r.LINE_NUM)) || allStations[r.STATION_NM].push(lineLabel(r.LINE_NUM));

const hhmm = (s) => s.slice(0, 5); // "24:56:00" → "24:56" (자정 넘으면 24·25시로 적혀 온다)
const stations = [];
for (const st of STATIONS) {
  const m = master.find((x) => x.BLDN_ID === st.id);
  if (!m) throw new Error(`역사마스터에 ${st.id} 없음`);
  const last = {};
  for (const dow of ["1", "2", "3"]) {
    last[dow] = {};
    for (const io of ["1", "2"]) {
      const body = await call("SearchLastTrainTimeByIDService", 1, 200, st.id, dow, io);
      const best = new Map();
      for (const r of body.row) {
        const t = hhmm(r.LEFTTIME);
        if (!best.has(r.SUBWAYENAME) || best.get(r.SUBWAYENAME) < t) best.set(r.SUBWAYENAME, t);
      }
      last[dow][io] = [...best].map(([dest, t]) => ({ dest, t })).sort((x, y) => x.t.localeCompare(y.t));
    }
  }
  stations.push({ ...st, lat: +(+m.LAT).toFixed(6), lon: +(+m.LOT).toFixed(6), last });
  console.log(`${st.name}(${st.line}) 평일 상행 ${last["1"]["1"].map((x) => `${x.dest} ${x.t}`).join(", ")} / 하행 ${last["1"]["2"].map((x) => `${x.dest} ${x.t}`).join(", ")}`);
}

const out = {
  source: "서울교통공사 역별 막차 시각 · 서울시 역사마스터 정보 · 지하철역 정보 (서울 열린데이터광장)",
  fetched: new Date().toISOString().slice(0, 10),
  note: "last[요일][상하행] — 요일 1 평일·2 토요일·3 휴일, 상하행 1 상행(내선)·2 하행(외선). t는 24:00 이후면 24·25시로 적는다",
  stations,
  lines,
  allStations,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`→ ${path.relative(process.cwd(), OUT)}`);
