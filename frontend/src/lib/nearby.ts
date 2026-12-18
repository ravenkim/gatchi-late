// 골목 근처의 오늘 밤 — 문화행사(/api/events)와 야경명소(night-spots.json)를 거리·시간으로 고른다.
// 사장님 화면 "늦게 열 이유"와 손님 화면 "야경" 탭이 같이 쓴다.
import demo from "../data/demo.json";
import night from "../data/night-spots.json";
import type { CityEvent } from "./events";

export type NightSpot = {
  /** NV + 원본 번호 — 사진 코드와 같다 */
  id: string;
  cat: string;
  name: string;
  addr: string;
  lat: number;
  lon: number;
  /** 운영시간 문구 그대로 */
  hours: string;
  free: boolean;
  fee: string;
  subway: string;
  url: string;
  desc: string;
};
export const nightSpots = night.spots as NightSpot[];
export const nightSource = night.source;

export type LatLon = { lat: number; lon: number };
const b = demo.alley.bbox;
/** 같이 늦게 골목(삼청동) 가운데 */
export const alleyCenter: LatLon = { lat: (b.south + b.north) / 2, lon: (b.west + b.east) / 2 };

/** 두 점 사이 직선거리(m) — 서울 안에서는 평면 근사로 충분하다 */
export function meters(a: LatLon, c: LatLon): number {
  const k = Math.cos((((a.lat + c.lat) / 2) * Math.PI) / 180);
  return Math.hypot((a.lat - c.lat) * 111_320, (a.lon - c.lon) * 111_320 * k);
}
/** 걸어서 몇 분 — 골목길이라 직선의 1.3배, 분속 67m */
export const walkMin = (m: number) => Math.max(1, Math.round((m * 1.3) / 67));
/** "850m" · "1.2km" */
export const distLabel = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`);

/** 시간 문구에서 가장 늦은 시각(시) — "10:00~18:00" → 18, "오후 7:30" → 19.5, "21시까지" → 21. 없으면 null */
export function latestHour(text?: string): number | null {
  if (!text) return null;
  let best: number | null = null;
  const re = /(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{2})|시)/g;
  for (const m of text.matchAll(re)) {
    let h = +m[2] + (m[3] ? +m[3] / 60 : 0);
    if (m[1] === "오후" && h < 12) h += 12;
    if (h > 24) continue;
    if (best === null || h > best) best = h;
  }
  return best;
}
const DAYS = "월화수목금토일"; // 순서는 월요일부터, 값은 Date.getDay() (일=0)
const dayNum = (c: string) => (DAYS.indexOf(c) + 1) % 7;
/** 문구 한 토막이 말하는 요일들 — 요일 말이 없으면 null(매일로 본다). "화-일", "화,수,금", "매주 수요일", "평일", "주말" */
function daysOf(seg: string): Set<number> | null {
  const out = new Set<number>();
  if (/평일/.test(seg)) [1, 2, 3, 4, 5].forEach((d) => out.add(d));
  if (/주말/.test(seg)) [6, 0].forEach((d) => out.add(d));
  const s = seg.replace(/평일|주말|공휴일|휴일|매일/g, " ");
  for (const m of s.matchAll(/(?<![\d가-힣])([월화수목금토일])\s*(?:요일)?\s*[-~]\s*([월화수목금토일])(?![가-힣\d])/g)) {
    for (let i = DAYS.indexOf(m[1]); ; i = (i + 1) % 7) {
      out.add(dayNum(DAYS[i]));
      if (DAYS[i] === m[2]) break;
    }
  }
  for (const m of s.matchAll(/(?<![\d가-힣])([월화수목금토일])(?=요일|[\s,·/)~\-]|$)/g)) out.add(dayNum(m[1]));
  return out.size ? out : null;
}
/** 날짜(월·일) — 월을 모르면 m 없음 */
export type MonthDay = { m?: number; d: number };
/** 오늘(KST) 월·일 */
export const kstMonthDay = (ms = Date.now()): MonthDay => {
  const t = new Date(ms + 9 * 3600000);
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
/**
 * 문구 한 토막이 콕 집은 날짜들 — "2026. 11. 27." "12.18.(금)" "17일" "18-19일" "24,25,26일".
 * 없으면 null(날짜 제한 없음). "9.15.(화)부터"처럼 기간의 시작·끝을 말하는 날짜는 세지 않는다
 */
function datesOf(seg: string): { m?: number; from: number; to: number }[] | null {
  const out: { m?: number; from: number; to: number }[] = [];
  const rest = (i: number) => seg.slice(i).replace(/^\s*(\([월화수목금토일]\))?\s*/, "");
  const span = /^(부터|까지|이후|이전|~|-)/;
  for (const x of seg.matchAll(/(?<![\d.])(?:\d{4}\s*\.\s*)?(\d{1,2})\s*[./]\s*(\d{1,2})\s*\.?/g)) {
    const m = +x[1], d = +x[2];
    if (m < 1 || m > 12 || d < 1 || d > 31 || span.test(rest(x.index! + x[0].length))) continue;
    out.push({ m, from: d, to: d });
  }
  for (const x of seg.matchAll(/(?<![\d.])((?:\d{1,2}\s*,\s*)*\d{1,2})(?:\s*[-~]\s*(\d{1,2}))?\s*일(?![요간])/g)) {
    if (span.test(rest(x.index! + x[0].length))) continue;
    const list = x[1].split(",").map((v) => +v.trim());
    if (x[2]) out.push({ from: list[list.length - 1], to: +x[2] });
    for (const d of x[2] ? list.slice(0, -1) : list) out.push({ from: d, to: d });
  }
  return out.length ? out : null;
}
const onDate = (seg: string, md?: MonthDay) => {
  if (!md) return true;
  const ds = datesOf(seg);
  return !ds || ds.some((x) => (x.m == null || md.m == null || x.m === md.m) && x.from <= md.d && md.d <= x.to);
};
/** 시간 문구 중 그날(요일·날짜)에 해당하는 토막만 — "점등식: 11. 27. 18:30 / 경관: 매일 17~22시" → 경관만. 없으면 null */
export function timeOn(text: string | undefined, dow: number, md?: MonthDay): string | null {
  if (!text) return null;
  const segs = text.split(/\s*\/\s*/).filter((seg) => {
    const d = daysOf(seg);
    return (!d || d.has(dow)) && onDate(seg, md);
  });
  return segs.length ? segs.join(" / ").trim() : null;
}

/** 그 요일(0=일)에 해당하는 토막만 보고 가장 늦은 시각 — "※ 금요일 21:00까지 야간개관"은 금요일에만 21시 */
export function latestHourOn(text: string | undefined, dow: number, md?: MonthDay): number | null {
  if (!text) return null;
  let best: number | null = null;
  for (const seg of text.split(/[/※;*]|,(?=\s*[^월화수목금토일\s\d])/)) {
    const d = daysOf(seg);
    if (d && !d.has(dow)) continue;
    if (!onDate(seg, md)) continue;
    const h = latestHour(seg);
    if (h !== null && (best === null || h > best)) best = h;
  }
  return best;
}
/** 오늘(KST) 요일 */
export const kstDow = (ms = Date.now()) => new Date(ms + 9 * 3600000).getUTCDay();
/** 그날 저녁(19시 이후)까지 하는 행사 — 18시에 닫는 전시는 '낮 행사'로 본다 */
export const isEvening = (e: CityEvent, dow = kstDow(), md: MonthDay | undefined = kstMonthDay()) => (latestHourOn(e.time, dow, md) ?? 0) >= 19;
/**
 * 오늘 저녁에 갈 수 있는 행사 — 시간을 알면 19시를 넘겨서까지 하는 것(19시에 닫는 전시는 뺀다), 모르면("프로그램별 상이") 축제만.
 * 다른 날짜에만 하는 토막("점등식 11. 27.")은 빼고 본다
 */
export function eveningToday(e: CityEvent, dow = kstDow(), md: MonthDay | undefined = kstMonthDay()): boolean {
  const h = latestHourOn(e.time, dow, md);
  return h != null ? h > 19 : e.festival;
}
/** 밤에 가도 되는 야경명소 — 상시 개방이거나 21시 이후까지 */
export function lateSpot(s: NightSpot): boolean {
  if (/24시간|상시|제한 없음|연중무휴|일몰|점등/.test(s.hours)) return true;
  return (latestHour(s.hours) ?? 0) >= 21;
}

export type Near<T> = { item: T; m: number };

/** 골목에서 radius 안의 오늘 행사 — 저녁까지 하는 것, 축제, 가까운 순 */
export function nearbyEvents(events: CityEvent[], center: LatLon = alleyCenter, radius = 1500, dow = kstDow()): Near<CityEvent>[] {
  return events
    .filter((e) => typeof e.lat === "number" && typeof e.lon === "number")
    .map((e) => ({ item: e, m: meters(center, { lat: e.lat!, lon: e.lon! }) }))
    .filter((x) => x.m <= radius)
    .sort((a, c) => Number(isEvening(c.item, dow)) - Number(isEvening(a.item, dow)) || Number(c.item.festival) - Number(a.item.festival) || a.m - c.m);
}

/** 골목에서 가까운 야경명소 */
export function nearbySpots(center: LatLon = alleyCenter, radius = Infinity): Near<NightSpot>[] {
  return nightSpots
    .map((s) => ({ item: s, m: meters(center, s) }))
    .filter((x) => x.m <= radius)
    .sort((a, c) => a.m - c.m);
}
