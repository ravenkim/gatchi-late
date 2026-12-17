// 서울 지하철 2~9호선 역 막차 — src/data/last-train.json (scripts/build-last-train.mjs)
// 지역 3D 표지판과 '집에 가는 막차'가 같이 쓴다. 공휴일은 따로 알지 못해 토요일·일요일만 휴일 시간표로 본다.
import data from "../data/last-train.json";
import { alleyCenter, meters, walkMin, type LatLon } from "./nearby";

type Train = { dest: string; t: string };
export type Station = {
  id: string;
  name: string;
  line: string;
  lat: number;
  lon: number;
  /** last[요일 1 평일·2 토·3 휴일][1 상행·2 하행] — 행선지별 마지막 열차, 시각순 */
  last: Record<string, Record<string, Train[]>>;
};
export const stations = data.stations as Station[];
export const transitSource = data.source;

/** 서울 지하철 노선 색 */
export const LINE_COLOR: Record<string, string> = { "1호선": "#0052a4", "2호선": "#00a84d", "3호선": "#ef7c1c", "4호선": "#00a5de", "5호선": "#996cac", "6호선": "#cd7c2f", "7호선": "#747f00", "8호선": "#e6186c", "9호선": "#bdb092" };

const KST = 9 * 3600_000;
/**
 * 운행일 기준 지금 — 새벽 4시 전이면 전날 시간표의 24·25시로 본다.
 * dow: 요일 태그(1 평일·2 토·3 일), min: 그 운행일 0시부터 분
 */
export function serviceNow(ms = Date.now()): { dow: "1" | "2" | "3"; min: number } {
  const d = new Date(ms + KST);
  let day = d.getUTCDay();
  let min = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (min < 4 * 60) {
    day = (day + 6) % 7;
    min += 24 * 60;
  }
  return { dow: day === 6 ? "2" : day === 0 ? "3" : "1", min };
}
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
/** "24:56" → "00:56" */
export const clock = (t: string) => `${String(+t.slice(0, 2) % 24).padStart(2, "0")}:${t.slice(3, 5)}`;

export type Direction = {
  /** "1" 상행·내선 · "2" 하행·외선 */
  io: "1" | "2";
  /** "대화 방면" — 그 방향 종점(가장 먼저 끊기는 행선지) */
  name: string;
  trains: (Train & { left: number })[];
};
export type StationNow = {
  st: Station;
  /** 골목 가운데에서 직선거리(m)·걸어서 몇 분 */
  m: number;
  walk: number;
  dirs: Direction[];
  /** 아직 남은 가장 늦은 열차 (없으면 null = 막차 끝) */
  latest: (Train & { left: number }) | null;
};

/** 역 하나의 오늘 막차 — left는 지금부터 남은 분(지났으면 음수), m·walk는 center에서 */
export function stationNow(st: Station, ms = Date.now(), center: LatLon = alleyCenter): StationNow {
  const { dow, min } = serviceNow(ms);
  const m = meters(center, st);
  const dirs = (["1", "2"] as const)
    .map((io) => {
      const trains = (st.last[dow]?.[io] ?? []).map((x) => ({ ...x, left: toMin(x.t) - min }));
      return { io, name: trains[0] ? `${trains[0].dest} 방면` : "", trains };
    })
    .filter((d) => d.trains.length);
  const all = dirs.flatMap((d) => d.trains).sort((a, b) => b.left - a.left);
  return { st, m, walk: walkMin(m), dirs, latest: all[0] && all[0].left >= 0 ? all[0] : null };
}

/** 걸어갈 만한 역으로 보는 거리(m) — 걸어서 약 30분 */
export const NEAR_STATION_M = 1700;
/** center에서 radius 안의 역, 가까운 것부터 max곳 (환승역은 노선마다 한 줄) */
export const stationsNow = (ms = Date.now(), center: LatLon = alleyCenter, radius = NEAR_STATION_M, max = 6) =>
  stations
    .map((s) => ({ s, m: meters(center, s) }))
    .filter((x) => x.m <= radius)
    .sort((a, b) => a.m - b.m)
    .slice(0, max)
    .map((x) => stationNow(x.s, ms, center));
/** 이름으로 역 찾기 — 노선을 주면 그 노선 역 */
export const stationByName = (name: string, line?: string) => stations.find((s) => s.name === name && (!line || s.line === line));

/** "1시간 12분" · "8분" · "지났어요" */
export function leftLabel(left: number) {
  if (left < 0) return "지났어요";
  const h = Math.floor(left / 60), mm = left % 60;
  return h ? `${h}시간${mm ? ` ${mm}분` : ""}` : `${mm}분`;
}

// ── 목적지별 막차 — "어디로 가세요?" ─────────────────────────────────────────
/** 노선별 역 순서 (5호선은 하남검단산·마천 두 갈래, 2호선은 순환 본선 + 성수·신정 지선) */
export const lineSeqs = data.lines as Record<string, string[][]>;
/** 순환선: 노선 → 순환하는 순서의 번호. 상행(1, 내선)이 순서가 커지는 쪽 */
const rings = (data as { rings?: Record<string, number> }).rings ?? {};
/** 서울 지하철역 이름 → 노선들 (자동완성·다른 노선 안내) */
export const allStations = data.allStations as Record<string, string[]>;
export const stationNames = Object.keys(allStations).sort((a, b) => a.localeCompare(b, "ko"));

/** 역 사이 평균 이동(분) — 추정값이라 화면엔 "약"을 붙인다 */
export const MIN_PER_STOP = 2;
/** 가게에서 역까지 걷는 시간에 더하는 여유(분) */
export const SPARE_MIN = 5;

/** 갈아타는 데 잡는 시간(분) */
export const TRANSFER_MIN = 4;

export type Route = {
  from: StationNow;
  /** 처음 역에서 탈 열차. est면 '환승역 막차에 맞추려면 늦어도 이 시각' 추정 */
  train: Train & { left: number; est?: boolean };
  /** 몇 정거장 · 약 몇 분 (환승이면 합) */
  stops: number;
  ride: number;
  /** 지금부터 몇 분 안에 가게에서 나서야 하나 (음수면 이미 늦음) */
  leaveIn: number;
  /** 한 번 갈아타면 — 환승역, 그 노선, 거기서 목적지 쪽 막차 */
  via?: { name: string; line: string; train: Train; stops: number };
};
export type RouteResult = { dest: string; lines: string[]; routes: Route[] };

export const cleanStation = (q: string) => q.trim().replace(/역$/, "");

/** 운행일 분 → "24:40" (시간표와 같은 꼴) */
const hhmm24 = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;

type Leg = { train: Train & { left: number }; stops: number };
/** 역 s에서 같은 노선으로 dest까지 가는 마지막 열차 — 행선지가 dest와 같거나 그보다 먼 열차만 */
function lastLeg(s: StationNow, dest: string): Leg | null {
  let best: Leg | null = null;
  const seqs = lineSeqs[s.st.line] ?? [];
  seqs.forEach((seq, si) => {
    const i = seq.indexOf(s.st.name), j = seq.indexOf(dest);
    if (i < 0 || j < 0 || i === j) return;
    const ring = rings[s.st.line] === si;
    for (const d of s.dirs) {
      for (const t of d.trains) {
        const k = seq.indexOf(t.dest);
        if (k < 0) continue;
        let stops: number;
        if (ring) {
          // 순환선: 상행은 순서가 커지는 쪽. 행선지가 출발역이면 한 바퀴
          const n = seq.length, fwd = d.io === "1";
          const step = (x: number) => (fwd ? (x - i + n) % n : (i - x + n) % n) || n;
          if (step(k) < step(j)) continue;
          stops = step(j);
        } else {
          if (!(j > i ? k >= j : k <= j)) continue;
          stops = Math.abs(j - i);
        }
        if (best && best.train.left >= t.left) continue;
        best = { train: t, stops };
      }
    }
  });
  return best;
}

/**
 * 목적지까지 갈 수 있는 근처 역의 마지막 열차 — 같은 노선이 없으면 한 번 갈아타는 길까지 찾는다.
 * 열차의 행선지가 목적지와 같거나 그보다 먼 쪽이면 탈 수 있다 (예: 안국→연신내 = 구파발행 OK, 독립문행은 연신내 전에 끝나 제외).
 * 환승: 환승역에서 목적지 쪽 막차에 (이동 약 2분/역 + 갈아타기 4분) 맞출 수 있는 가장 늦은 출발.
 *   처음 역 막차가 그보다 늦으면 '늦어도 이 시각 열차'로 추정한다(est).
 * 모르는 역이면 null. routes는 가게에서 가장 늦게 나서도 되는 것부터.
 */
export function routeTo(q: string, ms = Date.now(), near: StationNow[] = stationsNow(ms)): RouteResult | null {
  const dest = cleanStation(q);
  if (!allStations[dest]) return null;
  const { min } = serviceNow(ms);
  const routes: Route[] = [];
  // 환승역이면 같은 역의 다른 노선도 출발역으로 (걷는 거리는 같게 본다) — 예: 종로3가 5호선 → 3호선
  const seen = new Set(near.map((x) => x.st.id));
  const extra = near.flatMap((x) =>
    (allStations[x.st.name] ?? [])
      .map((L) => stationByName(x.st.name, L))
      .filter((o): o is Station => !!o && !seen.has(o.id) && (seen.add(o.id), true))
      .map((o) => ({ ...stationNow(o, ms), m: x.m, walk: x.walk })),
  );
  for (const s of [...near, ...extra]) {
    if (s.st.name === dest) continue;
    const direct = lastLeg(s, dest);
    if (direct) {
      routes.push({ from: s, train: direct.train, stops: direct.stops, ride: direct.stops * MIN_PER_STOP, leaveIn: direct.train.left - s.walk - SPARE_MIN });
      continue;
    }
    // 한 번 갈아타기: 이 노선에 있고 목적지 노선과 만나는 역
    let best: Route | null = null;
    const names = new Set((lineSeqs[s.st.line] ?? []).flat());
    for (const T of names) {
      if (T === s.st.name || T === dest) continue;
      for (const L2 of allStations[T] ?? []) {
        if (L2 === s.st.line || !(lineSeqs[L2] ?? []).some((q2) => q2.includes(dest))) continue;
        const st2 = stationByName(T, L2);
        if (!st2) continue;
        const a = lastLeg(s, T), b = lastLeg(stationNow(st2, ms), dest);
        if (!a || !b) continue;
        const ride1 = a.stops * MIN_PER_STOP;
        const latestDep = b.train.left - TRANSFER_MIN - ride1; // 지금부터 분
        if (latestDep < -180) continue;
        const est = a.train.left > latestDep;
        const dep = est ? latestDep : a.train.left;
        const train = est ? { dest: a.train.dest, t: hhmm24(min + dep), left: dep, est: true } : a.train;
        const r: Route = { from: s, train, stops: a.stops + b.stops, ride: (a.stops + b.stops) * MIN_PER_STOP + TRANSFER_MIN, leaveIn: dep - s.walk - SPARE_MIN, via: { name: T, line: L2, train: b.train, stops: b.stops } };
        if (!best || r.leaveIn > best.leaveIn || (r.leaveIn === best.leaveIn && r.stops < best.stops)) best = r;
      }
    }
    if (best) routes.push(best);
  }
  // 중요한 건 '언제까지 있어도 되나' — 늦게 나서도 되는 길부터 (걷는 시간까지 넣어서)
  routes.sort((a, b) => b.leaveIn - a.leaveIn || b.train.left - a.train.left);
  // 환승역은 노선마다 길이 나오므로 역 이름마다 가장 좋은 길 하나만
  const named = new Set<string>();
  return { dest, lines: allStations[dest], routes: routes.filter((r) => !named.has(r.from.st.name) && (named.add(r.from.st.name), true)) };
}

/** 운행일 분 → "00:40" (24시 넘으면 다음 날 시각) */
export const clockMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
/** 열차 시각 + 몇 분 → "01:02" */
export const plusMin = (t: string, add: number) => clockMin(toMin(t) + add);
