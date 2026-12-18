// 서울 지하철 2~9호선 전체 역 막차 → src/data/last-train.json  (일반 사용자 지역 3D·집 가는 막차)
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

// 서울교통공사 막차 API가 답하는 노선 (1호선·코레일·민자선은 INFO-200 = 자료 없음, 2026-12-17 확인)
const LINES = ["02호선", "03호선", "04호선", "05호선", "06호선", "07호선", "08호선", "09호선"];
const POOL = 6;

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

// 노선별 역 순서 (외부코드 FR_CODE 순)
//  - 2호선: 본선 201~243은 순환선(rings) — 상행(1, 내선)이 코드가 커지는 쪽. 성수지선 211-n은 성수 뒤, 신정지선 234-n은 신도림 뒤에 잇는다.
//  - 5호선: 강동에서 하남검단산 / 마천(P5xx)으로 갈라진다.
const lineRows = (await call("SearchSTNBySubwayLineInfo", 1, 1000, " ", " ", " ")).row;
const lineLabel = (L) => L.replace(/^0(\d)호선$/, "$1호선");
const byLine = (L) => lineRows.filter((r) => r.LINE_NUM === L).sort((x, y) => x.FR_CODE.localeCompare(y.FR_CODE, "en", { numeric: true }));
const names = (rows) => rows.map((r) => r.STATION_NM);
const lines = {};
const rings = {};
for (const L of LINES) {
  const rows = byLine(L);
  if (L === "02호선") {
    const main = rows.filter((r) => /^\d+$/.test(r.FR_CODE));
    const branch = (at) => [main.find((r) => r.FR_CODE === at), ...rows.filter((r) => r.FR_CODE.startsWith(`${at}-`))];
    lines["2호선"] = [names(main), names(branch("211")), names(branch("234"))];
    rings["2호선"] = 0;
  } else if (L === "05호선") {
    const main = rows.filter((r) => !r.FR_CODE.startsWith("P"));
    lines["5호선"] = [names(main), names([...main.slice(0, main.findIndex((r) => r.STATION_NM === "강동") + 1), ...rows.filter((r) => r.FR_CODE.startsWith("P"))])];
  } else lines[lineLabel(L)] = [names(rows)];
}
for (const [L, seqs] of Object.entries(lines)) for (const q of seqs) console.log(`${L} ${q.length}역 ${q[0]} → ${q.at(-1)}`);
// 서울 지하철역 이름 → 노선들 (목적지·집 자동완성 · 다른 노선이면 '환승 필요' 안내)
const allStations = {};
for (const r of lineRows) (allStations[r.STATION_NM] ??= []).includes(lineLabel(r.LINE_NUM)) || allStations[r.STATION_NM].push(lineLabel(r.LINE_NUM));

const hhmm = (s) => s.slice(0, 5); // "24:56:00" → "24:56" (자정 넘으면 24·25시로 적혀 온다)
const masterById = new Map(master.map((m) => [m.BLDN_ID, m]));
const todo = LINES.flatMap((L) => byLine(L).map((r) => ({ id: r.STATION_CD, name: r.STATION_NM, line: lineLabel(L) })));
const stations = [];
let done = 0;
async function one(st) {
  const m = masterById.get(st.id);
  if (!m) return console.warn(`  역사마스터에 ${st.id} ${st.name} 없음 — 건너뜀`);
  const last = {};
  let any = 0;
  for (const dow of ["1", "2", "3"]) {
    last[dow] = {};
    for (const io of ["1", "2"]) {
      const body = await call("SearchLastTrainTimeByIDService", 1, 1000, st.id, dow, io);
      const best = new Map();
      for (const r of body.row) {
        const t = hhmm(r.LEFTTIME);
        if (!best.has(r.SUBWAYENAME) || best.get(r.SUBWAYENAME) < t) best.set(r.SUBWAYENAME, t);
      }
      last[dow][io] = [...best].map(([dest, t]) => ({ dest, t })).sort((x, y) => x.t.localeCompare(y.t));
      any += last[dow][io].length;
    }
  }
  if (any) stations.push({ ...st, lat: +(+m.LAT).toFixed(5), lon: +(+m.LOT).toFixed(5), last });
  if (++done % 40 === 0) console.log(`  ${done}/${todo.length}`);
}
for (let i = 0; i < todo.length; i += POOL) await Promise.all(todo.slice(i, i + POOL).map(one));
stations.sort((a, b) => a.id.localeCompare(b.id));
const an = stations.find((s) => s.name === "안국");
console.log(`역 ${stations.length}곳 · 안국 평일 상행 ${an?.last["1"]["1"].map((x) => `${x.dest} ${x.t}`).join(", ")}`);
const gn = stations.find((s) => s.name === "강남" && s.line === "2호선");
console.log(`강남(2) 평일 1: ${gn?.last["1"]["1"].map((x) => x.dest).join(",")} / 2: ${gn?.last["1"]["2"].map((x) => x.dest).join(",")}`);

const out = {
  source: "서울교통공사 역별 막차 시각 · 서울시 역사마스터 정보 · 지하철역 정보 (서울 열린데이터광장)",
  fetched: new Date().toISOString().slice(0, 10),
  note: "last[요일][상하행] — 요일 1 평일·2 토요일·3 휴일, 상하행 1 상행(내선)·2 하행(외선). t는 24:00 이후면 24·25시로 적는다",
  stations,
  lines,
  rings,
  allStations,
};
fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
console.log(`→ ${path.relative(process.cwd(), OUT)}`);
