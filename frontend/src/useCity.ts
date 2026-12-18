// 손님 화면용 서울 실시간 데이터 — 핫플(실시간 도시데이터 121장소)·오늘 축제(문화행사 정보)
//   useArea(code)  → /api/live?area=code, 5분마다 갱신. POI066(북촌)은 실패하면 번들 스냅샷
//   useEvents(date) → /api/events?date=…, 30분마다 갱신. 실패하면 번들 스냅샷(source: "snapshot")
//   searchHotspots(q) → 이름·분류 검색 (초성 포함, lib/search.ts)
import { useEffect, useState } from "react";
import type { Live } from "./lib/live";
import { kstDate, type CityEvent, type EventsResponse } from "./lib/events";
import liveSnapshot from "./data/live-snapshot.json";

export { hotspots, searchHotspots, type Hotspot } from "./lib/search";
export type { CityEvent, EventsResponse, Live };
/** 요청하신 이름 — DOM의 Event와 겹치니 가능하면 CityEvent를 쓰세요 */
export type { CityEvent as Event };

const AREA_REFRESH_MS = 5 * 60 * 1000;
const EVENTS_REFRESH_MS = 30 * 60 * 1000;

export type Fetched<T> = { data: T | null; loading: boolean; error: string | null };

async function getJson<T>(url: string, signal: AbortSignal, check: (j: any) => boolean): Promise<T> {
  const r = await fetch(url, { signal });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message ?? `서버 오류 ${r.status}`);
  if (!check(j)) throw new Error("응답 형식이 달라요");
  return j as T;
}

/**
 * url이 바뀌면 이전 요청을 끊고 새로 받는다. refreshMs마다 다시 받고(실패해도 마지막 값 유지),
 * 처음부터 실패하면 fallback()이 있으면 그것을 data로 (error도 같이 알려 준다).
 */
function useFetched<T>(url: string | null, refreshMs: number, check: (j: any) => boolean, fallback?: () => T | null | Promise<T | null>): Fetched<T> {
  const [state, setState] = useState<Fetched<T> & { url: string | null }>({ data: null, loading: !!url, error: null, url });
  // url이 바뀐 첫 렌더에서 이전 장소 값이 보이지 않게
  const cur: Fetched<T> = state.url === url ? state : { data: null, loading: !!url, error: null };

  useEffect(() => {
    if (!url) {
      setState({ data: null, loading: false, error: null, url });
      return;
    }
    let ctl = new AbortController();
    let alive = true;
    const run = (first: boolean) => {
      ctl.abort();
      ctl = new AbortController();
      if (first) setState({ data: null, loading: true, error: null, url });
      getJson<T>(url, ctl.signal, check).then(
        (data) => alive && setState({ data, loading: false, error: null, url }),
        (e: unknown) => {
          if (!alive || (e instanceof DOMException && e.name === "AbortError")) return;
          const error = e instanceof Error ? e.message : String(e);
          // 대체 스냅샷은 실패했을 때만 받는다 (첫 화면 번들에서 빼기)
          void Promise.resolve(fallback?.() ?? null).then((fb) => {
            if (alive) setState((s) => ({ data: s.url === url && s.data ? s.data : fb, loading: false, error, url }));
          });
        },
      );
    };
    run(true);
    const t = setInterval(() => run(false), refreshMs);
    return () => {
      alive = false;
      ctl.abort();
      clearInterval(t);
    };
  }, [url, refreshMs]); // check·fallback은 url마다 같은 동작이라 의존성에서 뺀다
  return cur;
}

const isLive = (j: any) => Array.isArray(j?.series) && typeof j?.area?.code === "string";
const isEvents = (j: any) => Array.isArray(j?.events) && typeof j?.date === "string";

/** 핫플 하나의 실시간 도시데이터. code가 null이면 아무것도 받지 않는다 */
export function useArea(code: string | null): Fetched<Live> {
  const url = code ? `/api/live?area=${encodeURIComponent(code)}` : null;
  return useFetched<Live>(url, AREA_REFRESH_MS, isLive, code === "POI066" ? () => ({ ...(liveSnapshot as Live), source: "snapshot" }) : undefined);
}

/** 그날(기본 오늘, KST) 진행 중인 축제·문화행사 — 축제 먼저 */
export function useEvents(date?: string): Fetched<EventsResponse> {
  const d = date ?? kstDate(Date.now());
  return useFetched<EventsResponse>(`/api/events?date=${d}`, EVENTS_REFRESH_MS, isEvents, () => eventsFallback(d));
}

/** 스냅샷은 받은 날부터 7일 안에 진행되는 행사를 모아 둔 것 → 요청한 날 진행 중인 것만 다시 거른다 */
async function eventsFallback(date: string): Promise<EventsResponse> {
  const s = (await import("./data/events-snapshot.json")).default as EventsResponse;
  const until = new Date(Date.parse(`${date}T00:00:00Z`) + 7 * 86400000).toISOString().slice(0, 10);
  return {
    ...s,
    date,
    source: "snapshot",
    events: s.events.filter((e) => e.start <= date && date <= e.end),
    soon: s.events.filter((e) => date < e.start && e.start <= until).sort((a, b) => a.start.localeCompare(b.start)),
  };
}
