// 실시간 도시데이터 → 오늘 밤 시간대별 인구 유지율. 설계: docs/design.md §5.2
//
// series = 지금 인구 + 12시간 예보. 시각은 '그날 밤' 기준 정수(오늘 23시 → 23, 다음 날 01시 → 25).
// ratio(h) = series[h] / (series의 17~20시 평균). 값이 없으면 분기 평균(삼청동 0.62)으로.
// 북촌 POI 영역 인구와 상권 길단위 인구는 단위가 달라 절대값이 아니라 저녁 대비 비율만 빌린다.

export type LivePoint = { t: string; h: number; ppl: number };
export type Live = {
  /** cat: 실시간 도시데이터 분류 (관광특구·고궁·문화유산·인구밀집지역·발달상권·공원) */
  area: { code: string; name: string; cat?: string };
  at: string;
  /** 여유·보통·약간 붐빔·붐빔 */
  congest: string;
  /** 혼잡도 안내 문장 (AREA_CONGEST_MSG) */
  congestMsg?: string;
  /** 지금 장소 영역 인구 범위 (AREA_PPLTN_MIN~MAX) */
  ppl?: { min: number; max: number };
  series: LivePoint[];
  cmrcl: { level: string; at: string } | null;
  events: { name: string; place: string; period: string; url: string }[];
  weather: { temp: number; pcp: string } | null;
  source: "live" | "snapshot";
};

export const EVE_HOURS = [17, 18, 19, 20];
export const RATIO_MIN = 0.3;
export const RATIO_MAX = 1.5;

const DAY = 86400000;
/** "2026-12-15 18:00" → UTC 자정 기준 일수와 시 (시간대 계산 없이 글자 그대로) */
function parse(t: string): { day: number; hour: number } | null {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})[ T]?(\d{2}):?(\d{2})/.exec(t.trim());
  if (!m) return null;
  return { day: Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY, hour: +m[4] };
}

/**
 * 그날 밤 기준 시각 정수. base는 '지금' 시각 문자열 — 새벽 0~5시면 전날 밤으로 본다.
 * 6시 이전으로 내려가거나 다음 날 6시를 넘으면 null.
 */
export function nightHour(t: string, base: string): number | null {
  const p = parse(t), b = parse(base);
  if (!p || !b) return null;
  const evening = b.hour < 6 ? b.day - 1 : b.day;
  const h = (p.day - evening) * 24 + p.hour;
  return h >= 6 && h < 30 ? h : null;
}

/** 시각 → 오늘 밤 인구 유지율 함수. live가 없거나 저녁 값이 없으면 항상 quarterly */
export function popRetAt(live: Pick<Live, "series"> | null | undefined, quarterly: number): (h: number) => number {
  if (!live?.series.length) return () => quarterly;
  const at = new Map(live.series.map((p) => [p.h, p.ppl]));
  const eve = EVE_HOURS.map((h) => at.get(h)).filter((v): v is number => v !== undefined && v > 0);
  if (!eve.length) return () => quarterly;
  const base = eve.reduce((a, b) => a + b, 0) / eve.length;
  return (h) => {
    const v = at.get(h);
    if (v === undefined) return quarterly;
    return Math.min(RATIO_MAX, Math.max(RATIO_MIN, v / base));
  };
}

/** 화면용 요약: 연장 시간대(from..until-1)의 평균 유지율, 그중 예보로 계산한 시간 수 */
export function nightSummary(live: Pick<Live, "series"> | null | undefined, quarterly: number, from: number, until: number) {
  const f = popRetAt(live, quarterly);
  const at = new Set(live?.series.map((p) => p.h) ?? []);
  const hasEve = EVE_HOURS.some((h) => at.has(h));
  const hours = Array.from({ length: Math.max(0, until - from) }, (_, i) => from + i);
  const fromLive = hasEve ? hours.filter((h) => at.has(h)).length : 0;
  const avg = hours.length ? hours.reduce((s, h) => s + f(h), 0) / hours.length : quarterly;
  return { avg, fromLive, hours: hours.length };
}

/**
 * 실시간 도시데이터 '상권 결제 수준'(AREA_CMRCL_LVL) → 화면 말.
 * 원문은 "한산한·보통·분주한·바쁜"처럼 꾸밈말 꼴이라 그대로 쓰면 "결제 한산한"이 된다.
 */
export function payLevel(level: string | undefined | null): string {
  const v = (level ?? "").trim();
  return ({ 한산한: "한산해요", 보통: "평소만큼", 분주한: "활발해요", 바쁜: "아주 활발해요" } as Record<string, string>)[v] ?? (v || "—");
}
