// 골목 근처 지하철역 막차 — src/data/last-train.json (scripts/build-last-train.mjs)
// 손님 3D 표지판과 '집에 가는 길' 줄이 같이 쓴다. 공휴일은 따로 알지 못해 토요일·일요일만 휴일 시간표로 본다.
import data from "../data/last-train.json";
import { alleyCenter, meters, walkMin } from "./nearby";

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

/** 역 하나의 오늘 막차 — left는 지금부터 남은 분(지났으면 음수) */
export function stationNow(st: Station, ms = Date.now()): StationNow {
  const { dow, min } = serviceNow(ms);
  const m = meters(alleyCenter, st);
  const dirs = (["1", "2"] as const)
    .map((io) => {
      const trains = (st.last[dow]?.[io] ?? []).map((x) => ({ ...x, left: toMin(x.t) - min }));
      return { name: trains[0] ? `${trains[0].dest} 방면` : "", trains };
    })
    .filter((d) => d.trains.length);
  const all = dirs.flatMap((d) => d.trains).sort((a, b) => b.left - a.left);
  return { st, m, walk: walkMin(m), dirs, latest: all[0] && all[0].left >= 0 ? all[0] : null };
}

/** 가까운 역부터 */
export const stationsNow = (ms = Date.now()) => stations.map((s) => stationNow(s, ms)).sort((a, b) => a.m - b.m);

/** "1시간 12분" · "8분" · "지났어요" */
export function leftLabel(left: number) {
  if (left < 0) return "지났어요";
  const h = Math.floor(left / 60), mm = left % 60;
  return h ? `${h}시간${mm ? ` ${mm}분` : ""}` : `${mm}분`;
}

// ── 목적지별 막차 — "어디로 가세요?" ─────────────────────────────────────────
/** 근처 역 노선의 역 순서 (5호선은 하남검단산·마천 두 갈래) */
export const lineSeqs = data.lines as Record<string, string[][]>;
/** 서울 지하철역 이름 → 노선들 (자동완성·다른 노선 안내) */
export const allStations = data.allStations as Record<string, string[]>;
export const stationNames = Object.keys(allStations).sort((a, b) => a.localeCompare(b, "ko"));

/** 역 사이 평균 이동(분) — 추정값이라 화면엔 "약"을 붙인다 */
export const MIN_PER_STOP = 2;
/** 가게에서 역까지 걷는 시간에 더하는 여유(분) */
export const SPARE_MIN = 5;

export type Route = {
  from: StationNow;
  train: Train & { left: number };
  /** 몇 정거장 · 약 몇 분 */
  stops: number;
  ride: number;
  /** 지금부터 몇 분 안에 가게에서 나서야 하나 (음수면 이미 늦음) */
  leaveIn: number;
};
export type RouteResult = { dest: string; lines: string[]; routes: Route[] };

export const cleanStation = (q: string) => q.trim().replace(/역$/, "");

/**
 * 목적지까지 갈 수 있는 근처 역의 마지막 열차 — 같은 노선만 (환승은 아직 안 찾는다).
 * 열차의 행선지가 목적지와 같거나 그보다 먼 쪽이면 탈 수 있다 (예: 안국→연신내 = 구파발행 OK, 독립문행은 연신내 전에 끝나 제외).
 * 모르는 역이면 null. routes는 가게에서 가장 늦게 나서도 되는 것부터.
 */
export function routeTo(q: string, ms = Date.now(), near: StationNow[] = stationsNow(ms)): RouteResult | null {
  const dest = cleanStation(q);
  if (!allStations[dest]) return null;
  const routes: Route[] = [];
  for (const s of near) {
    let best: Route | null = null;
    for (const seq of lineSeqs[s.st.line] ?? []) {
      const i = seq.indexOf(s.st.name), j = seq.indexOf(dest);
      if (i < 0 || j < 0 || i === j) continue;
      for (const t of s.dirs.flatMap((d) => d.trains)) {
        const k = seq.indexOf(t.dest);
        if (k < 0 || !(j > i ? k >= j : k <= j)) continue;
        if (best && best.train.left >= t.left) continue;
        const stops = Math.abs(j - i);
        best = { from: s, train: t, stops, ride: stops * MIN_PER_STOP, leaveIn: t.left - s.walk - SPARE_MIN };
      }
    }
    if (best) routes.push(best);
  }
  // 손님에게 중요한 건 '가게에서 언제까지 있어도 되나' — 늦게 나서도 되는 길부터 (걷는 시간까지 넣어서)
  routes.sort((a, b) => b.leaveIn - a.leaveIn || b.train.left - a.train.left);
  return { dest, lines: allStations[dest], routes };
}

/** 운행일 분 → "00:40" (24시 넘으면 다음 날 시각) */
export const clockMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
/** 열차 시각 + 몇 분 → "01:02" */
export const plusMin = (t: string, add: number) => clockMin(toMin(t) + add);
