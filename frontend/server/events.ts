// 오늘 축제·문화행사 — GET /api/events?date=YYYY-MM-DD (기본: 오늘 KST, 오늘 ±7일만). soon = 앞으로 7일 안에 시작할 행사.
// 원천: 서울시 문화행사 정보 culturalEventInfo. 이 API의 DATE 인자는 '그날 시작하는 행사'만 걸러서
// 진행 중인 전시·축제가 빠진다(docs/design.md §2) → 앞 페이지들을 받아 STRTDATE ≤ date ≤ END_DATE를 직접 거른다.
// 목록은 STRTDATE 내림차순이라 앞 5000줄에 지금 진행 중인 행사가 거의 다 있다(2026-12-15: 전체 19,867줄 중
// 오늘 진행 158건, 앞 4000줄에 152건·5000줄에 154건). 받은 행사 풀은 30분 캐시하고 날짜별로 거른다.
import { daysBetween, isDate, kstDate, kstTime, type CityEvent, type EventsResponse } from "../src/lib/events.js";

const TTL_MS = 30 * 60 * 1000;
const PARTIAL_TTL_MS = 5 * 60 * 1000; // 일부 페이지가 실패했으면 빨리 다시 받는다
const PAGE = 1000; // 한 번에 받을 수 있는 최대 줄 수
const PAGES = 5;
const RANGE_DAYS = 7;
const MAX_EVENTS = 300;
const MAX_SOON = 100;

type Pool = { at: number; ttl: number; rows: CityEvent[] };
let pool: Pool | null = null;
let inflight: Promise<Pool> | null = null;

const json = (status: number, body: unknown, cacheable = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheable ? "public, s-maxage=1800, stale-while-revalidate=3600" : "no-store",
    },
  });

type Deps = { fetchFn?: typeof fetch; now?: () => number };

export async function handleEvents(req: Request, key: string | undefined, deps: Deps = {}): Promise<Response> {
  const now = deps.now ?? Date.now;
  const today = kstDate(now());
  const date = new URL(req.url).searchParams.get("date") || today;
  if (!isDate(date)) return json(400, { error: "date", message: "날짜 형식은 YYYY-MM-DD예요" });
  if (Math.abs(daysBetween(today, date)) > RANGE_DAYS) return json(400, { error: "date", message: `오늘 앞뒤 ${RANGE_DAYS}일만 볼 수 있어요` });

  const hit = pool;
  if (hit && now() - hit.at < hit.ttl) return json(200, respond(hit, date), true);
  if (!key) return json(502, { error: "key", message: "서울 열린데이터 키가 설정되지 않았어요" });
  try {
    inflight ??= load(key, deps.fetchFn ?? fetch, now).finally(() => (inflight = null));
    const p = await inflight;
    pool = p;
    return json(200, respond(p, date), true);
  } catch (e) {
    console.error("events", e instanceof Error ? e.message.split(key).join("***") : e);
    if (hit) return json(200, respond(hit, date)); // 오래된 값이라도 있으면 그것
    return json(502, { error: "upstream", message: "문화행사 정보를 받지 못했어요" });
  }
}

function respond(p: Pool, date: string): EventsResponse {
  const events = p.rows
    .filter((e) => e.start <= date && date <= e.end)
    .sort((a, b) => Number(b.festival) - Number(a.festival) || a.gu.localeCompare(b.gu, "ko") || a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "ko"))
    .slice(0, MAX_EVENTS);
  // 아직 시작 안 한, 7일 안에 시작하는 행사 — '앞으로 할 예정'
  const until = shift(date, RANGE_DAYS);
  const soon = p.rows
    .filter((e) => date < e.start && e.start <= until)
    .sort((a, b) => a.start.localeCompare(b.start) || Number(b.festival) - Number(a.festival) || a.title.localeCompare(b.title, "ko"))
    .slice(0, MAX_SOON);
  return { date, source: "live", at: kstTime(p.at), events, soon };
}

async function load(key: string, fetchFn: typeof fetch, now: () => number): Promise<Pool> {
  const t0 = now();
  const today = kstDate(t0);
  // 자정을 넘겨도 캐시가 ±7일을 덮도록 하루씩 여유
  const lo = shift(today, -(RANGE_DAYS + 1)), hi = shift(today, RANGE_DAYS + 1);
  const pages = await Promise.allSettled(
    Array.from({ length: PAGES }, (_, i) => fetchPage(fetchFn, key, i * PAGE + 1, (i + 1) * PAGE)),
  );
  const first = pages[0];
  if (first.status === "rejected") throw first.reason;
  const failed = pages.filter((p) => p.status === "rejected");
  for (const f of failed) console.error("events page", String((f as PromiseRejectedResult).reason?.message ?? f).split(key).join("***"));
  const seen = new Set<string>();
  const rows: CityEvent[] = [];
  for (const p of pages) {
    if (p.status !== "fulfilled") continue;
    for (const raw of p.value) {
      const e = slimEvent(raw);
      if (!e || e.end < lo || e.start > hi || seen.has(e.id)) continue;
      seen.add(e.id);
      rows.push(e);
    }
  }
  return { at: t0, ttl: failed.length ? PARTIAL_TTL_MS : TTL_MS, rows };
}

async function fetchPage(fetchFn: typeof fetch, key: string, start: number, end: number): Promise<Record<string, unknown>[]> {
  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/culturalEventInfo/${start}/${end}/`;
  const res = await fetchFn(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`http ${res.status}`);
  const j = (await res.json()) as Record<string, any>;
  const body = j?.culturalEventInfo;
  const code = body?.RESULT?.CODE ?? j?.RESULT?.CODE ?? j?.["RESULT.CODE"];
  if (code === "INFO-200") return []; // 해당 데이터 없음 (총 줄 수를 넘는 페이지)
  if (code !== "INFO-000" || !Array.isArray(body?.row)) throw new Error(`culturalEventInfo ${code ?? "형식 오류"}`);
  return body.row;
}

const shift = (d: string, days: number) => kstDate(Date.parse(`${d}T00:00:00Z`) + days * 86400000 - 9 * 3600000);

const str = (v: unknown, max = 200) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
const httpUrl = (v: unknown) => {
  const s = str(v, 500);
  if (!/^https?:\/\//i.test(s)) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
};
const coord = (v: unknown) => {
  const s = String(v ?? "").trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
};
const inLat = (v: number | null) => v !== null && v > 37.4 && v < 37.75;
const inLon = (v: number | null) => v !== null && v > 126.7 && v < 127.25;

/** culturalEventInfo 한 줄 → CityEvent. 날짜가 없으면 null */
export function slimEvent(raw: Record<string, unknown>): CityEvent | null {
  const start = str(raw.STRTDATE, 10), end = str(raw.END_DATE, 10);
  const title = str(raw.TITLE);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || !title) return null;
  const cat = str(raw.CODENAME, 40);
  // 원자료에 LAT·LOT이 뒤바뀐 줄이 있을 수 있어 서울 범위로 판별 (2026-12 확인분엔 없음)
  const a = coord(raw.LAT), o = coord(raw.LOT);
  const ll = inLat(a) && inLon(o) ? { lat: a!, lon: o! } : inLat(o) && inLon(a) ? { lat: o!, lon: a! } : null;
  const detail = httpUrl(raw.HMPG_ADDR);
  const id = (detail && /[?&]cultcode=(\d+)/.exec(detail)?.[1]) || `${start}-${title}`.slice(0, 80);
  const fee = str(raw.USE_FEE, 120), time = str(raw.PRO_TIME, 120);
  const url = detail ?? httpUrl(raw.ORG_LINK), img = httpUrl(raw.MAIN_IMG);
  return {
    id,
    title,
    cat,
    gu: str(raw.GUNAME, 20),
    place: str(raw.PLACE, 120),
    start,
    end: end < start ? start : end,
    ...(ll ?? {}),
    free: str(raw.IS_FREE) === "무료",
    ...(fee ? { fee } : {}),
    ...(time ? { time } : {}),
    ...(url ? { url } : {}),
    ...(img ? { img } : {}),
    festival: cat.startsWith("축제"),
  };
}

/** 테스트용 */
export const _clearCache = () => ((pool = null), (inflight = null));
