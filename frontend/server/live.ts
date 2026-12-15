// 실시간 도시데이터 프록시 — GET /api/live?area=POI066. 키를 숨기고, 필요한 것만 축약해 5분 캐시.
// 설계: docs/design.md §5.3
import { nightHour, type Live } from "../src/lib/live.js";

export const AREAS: Record<string, string> = { POI066: "북촌한옥마을" };
const TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; body: Live }>();

const json = (status: number, body: unknown, cacheable = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheable ? "public, s-maxage=300, stale-while-revalidate=900" : "no-store",
    },
  });

type Deps = { fetchFn?: typeof fetch; now?: () => number };

export async function handleLive(req: Request, key: string | undefined, deps: Deps = {}): Promise<Response> {
  const now = deps.now ?? Date.now;
  const code = new URL(req.url).searchParams.get("area") ?? "POI066";
  const name = AREAS[code];
  if (!name) return json(400, { error: "area", message: "지원하지 않는 장소예요" });
  const hit = cache.get(code);
  if (hit && now() - hit.at < TTL_MS) return json(200, hit.body, true);
  if (!key) return json(502, { error: "key", message: "서울 열린데이터 키가 설정되지 않았어요" });
  try {
    const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/citydata/1/5/${encodeURIComponent(name)}`;
    const res = await (deps.fetchFn ?? fetch)(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const body = slim(await res.json(), code, now());
    cache.set(code, { at: now(), body });
    return json(200, body, true);
  } catch (e) {
    console.error("live", e instanceof Error ? e.message.replace(key, "***") : e);
    if (hit) return json(200, hit.body); // 오래된 값이라도 있으면 그것
    return json(502, { error: "upstream", message: "실시간 도시데이터를 받지 못했어요" });
  }
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const first = <T>(v: T | T[] | undefined | null): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));

/** 서울 citydata 응답 → Live. 형식이 틀리면 던진다 */
export function slim(raw: unknown, code: string, nowMs: number): Live {
  const r = raw as Record<string, any>;
  const code0 = r?.RESULT?.["RESULT.CODE"] ?? r?.["RESULT.CODE"];
  if (code0 !== "INFO-000" || !r.CITYDATA) throw new Error(`citydata ${code0 ?? "형식 오류"}`);
  const c = r.CITYDATA;
  const p = first(c.LIVE_PPLTN_STTS) as Record<string, any> | undefined;
  if (!p?.PPLTN_TIME) throw new Error("citydata 인구 없음");
  const at: string = p.PPLTN_TIME;
  const mid = (a: unknown, b: unknown) => {
    const x = num(a), y = num(b);
    return x !== null && y !== null ? Math.round((x + y) / 2) : null;
  };
  const pts: { t: string; ppl: number | null }[] = [
    { t: at, ppl: mid(p.AREA_PPLTN_MIN, p.AREA_PPLTN_MAX) },
    ...((p.FCST_PPLTN ?? []) as Record<string, any>[]).map((f) => ({ t: String(f.FCST_TIME), ppl: mid(f.FCST_PPLTN_MIN, f.FCST_PPLTN_MAX) })),
  ];
  const series = pts
    .map((x) => ({ t: x.t, h: nightHour(x.t, at), ppl: x.ppl }))
    .filter((x): x is { t: string; h: number; ppl: number } => x.h !== null && x.ppl !== null && x.ppl > 0)
    .sort((a, b) => a.h - b.h);

  const cm = first(c.LIVE_CMRCL_STTS) as Record<string, any> | undefined;
  const w = first(c.WEATHER_STTS) as Record<string, any> | undefined;
  const today = new Date(nowMs + 9 * 3600000).toISOString().slice(0, 10); // KST 날짜
  const events = ((c.EVENT_STTS ?? []) as Record<string, any>[])
    .filter((e) => {
      const [s, t] = String(e.EVENT_PERIOD ?? "").split("~").map((x) => x.trim());
      return s && t ? s <= today && today <= t : true;
    })
    .slice(0, 5)
    .map((e) => ({ name: String(e.EVENT_NM ?? "").trim(), place: String(e.EVENT_PLACE ?? "").trim(), period: String(e.EVENT_PERIOD ?? ""), url: String(e.URL ?? "") }));

  return {
    area: { code, name: String(c.AREA_NM ?? AREAS[code]) },
    at,
    congest: String(p.AREA_CONGEST_LVL ?? ""),
    series,
    cmrcl: cm?.AREA_CMRCL_LVL ? { level: String(cm.AREA_CMRCL_LVL), at: String(cm.CMRCL_TIME ?? "") } : null,
    events,
    weather: w && num(w.TEMP) !== null ? { temp: num(w.TEMP)!, pcp: String(w.PCP_MSG ?? "") } : null,
    source: "live",
  };
}

/** 테스트용 */
export const _clearCache = () => cache.clear();
