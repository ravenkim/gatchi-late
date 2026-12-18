// 지역 3D 표지판 — 일반 사용자 '오늘 밤' 지역 3D와 서울시 관제 지역 3D가 같이 쓴다.
import type { CityEvent } from "../lib/events";
import { meters, nearbyEvents, nearbySpots, type LatLon } from "../lib/nearby";
import { clock, leftLabel, LINE_COLOR, type RouteResult, type StationNow } from "../lib/transit";
import type { SpotEvents } from "../lib/spotEvents";
import { untilLabel } from "../lib/tonightDemo";
import type { POI, Zone } from "./scene";

/**
 * 지역 3D 표지판 — 근처 역(막차를 켰을 때, 집 방향 시각) · 오늘 행사 · 야경.
 * `show`로 근처 행사·야경을 끌 수 있다 — 일반 사용자 지도는 둘 다 꺼 두고 누른 행사(venue)만 보인다(토글로 켠다). 관제는 그대로 다 보인다.
 * 지어낸 예시 가게·팝업 표지판(성수역 근처)은 2026-12-18 밤에 뺐다 — 오늘 밤 여는 가게는 지도 아래 '오늘 밤 이벤트'(lib/spotEvents.ts)에서 본다.
 */
export function spotPOIs(spot: LatLon, events: CityEvent[], st: StationNow[], route: RouteResult | null, venue?: CityEvent | null, show: { events?: boolean; night?: boolean; me?: LatLon } = {}): POI[] {
  const out: POI[] = [];
  // 내 위치 — 사용자가 지도에서 켰을 때만(lib/geo.ts, 저장·전송 없음). 3D 상자 밖이면 가장자리에 방향·거리로
  if (show.me) out.push({ id: "me", kind: "me", lat: show.me.lat, lon: show.me.lon, title: "내 위치", dist: meters(spot, show.me), lines: [] });
  // 행사로 들어왔으면 그 행사장을 맨 먼저, 크게
  if (venue && typeof venue.lat === "number")
    out.push({ id: `ev-${venue.id}`, kind: "event", lat: venue.lat, lon: venue.lon!, title: venue.title.replace(/^\[[^\]]*\]\s*/, ""), tag: "행사장", lines: [venue.place], big: true });
  const names = new Set<string>();
  for (const s of st) {
    if (names.has(s.st.name) || names.size >= 4) continue; // 가까운 역 4곳까지 — 좁은 화면에서 표지판이 겹치지 않게
    names.add(s.st.name);
    out.push({ id: `st-${s.st.id}`, kind: "subway", lat: s.st.lat, lon: s.st.lon, title: `${s.st.name}역`, tag: s.st.line, color: LINE_COLOR[s.st.line], dist: s.m, lines: [stationLabel(s, route)] });
  }
  for (const { item: e, m } of show.events === false ? [] : nearbyEvents(events, spot, 1200).filter((x) => x.item.id !== venue?.id).slice(0, venue ? 2 : 3))
    out.push({ id: `ev-${e.id}`, kind: "event", lat: e.lat!, lon: e.lon!, title: e.title.replace(/^\[[^\]]*\]\s*/, ""), tag: e.festival ? "축제" : e.cat.split(/[-/]/)[0], dist: m, lines: [e.place] });
  for (const { item: n, m } of show.night === false ? [] : nearbySpots(spot, 1500).slice(0, 2))
    out.push({ id: `nv-${n.id}`, kind: "night", lat: n.lat, lon: n.lon, title: n.name, tag: "야경", dist: m, lines: [n.hours.slice(0, 18)] });
  return out;
}
/** 역 이름표 한 줄 — 집이 있으면 집 방향 막차 */
export function stationLabel(s: StationNow, route: RouteResult | null) {
  const r = route?.routes.find((x) => x.from.st.name === s.st.name);
  if (r) return r.train.left >= 0 ? `집 ${clock(r.train.t)}${r.via ? ` · ${r.via.name} 환승` : ""}` : "집 가는 막차 끝";
  return s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 120 ? ` · ${leftLabel(s.latest.left)} 남음` : ` ${s.latest.dest}행`}` : "오늘 막차 끝";
}

/** 이벤트 구역 색 — 묶음마다 하나씩 돌려 쓴다. 불빛 색(--lit, 켜진 가게 기둥)과 겹치지 않는 색만 (2026-12-18 밤) */
export const ZONE_COLORS = ["#ff6b6b", "#20c997", "#9775fa", "#4dabf7", "#f783ac"] as const;
/** 승인 대기(신청만 된) 묶음 구역 색 */
export const PENDING_COLOR = "#9aa0a6";

/**
 * 오늘 밤 켜진 이벤트(lib/spotEvents.ts) → 3D 이벤트 구역 + 가게 불빛 기둥. 좌표를 아는 가게(성수 예시)만 그린다.
 * 같은 묶음은 같은 색 — 구역 테두리·이름표, 가게 이름표 딱지가 같은 색이라 어느 이벤트 가게인지 바로 보인다.
 * colors는 패널 목록의 색 점에 쓴다(묶음 key → 색).
 */
/** hour를 주면 그 시각에 닫은 가게(마감 < hour)는 기둥·이름표를 끄고, 구역도 아직 연 가게로만 그린다 — 다 닫은 묶음은 구역째 뺀다
 *  (삼청로 관제 시간 막대, 2026-12-19 요청 "시간에 따라서 닫는 라벨들 꺼져야지"). 색은 시각과 상관없이 묶음마다 그대로다 */
export function eventLayer(events: ReadonlyMap<string, SpotEvents>, hour?: number): { pois: POI[]; zones: Zone[]; colors: Map<string, string> } {
  const pois: POI[] = [], zones: Zone[] = [], colors = new Map<string, string>();
  const open = (until: number) => hour === undefined || until >= hour;
  const all = [...events.values()].flatMap((e) => e.list).filter((e) => e.shops.some((x) => typeof x.lat === "number"));
  let i = 0;
  for (const e of all) {
    // 승인 대기 묶음은 회색 원만 — 불빛 기둥은 켜진 가게에만 (2026-12-19 요청 "해당 묶음은 회색으로 원 그려줘")
    const color = e.pending ? PENDING_COLOR : ZONE_COLORS[i++ % ZONE_COLORS.length];
    colors.set(e.key, color);
    // 승인 대기 묶음은 켜진 적이 없으니 묶음 마감까지만 회색 원을 둔다
    const pts = e.shops.filter((x): x is typeof x & LatLon => typeof x.lat === "number" && typeof x.lon === "number" && (e.pending ? open(e.until) : open(x.until)));
    if (!pts.length) continue;
    zones.push({ id: e.key, title: e.title, sub: `${e.pending ? "승인 대기 · " : ""}${e.pending ? e.shops.length : pts.length}곳${e.demo ? " · 예시" : ""}`, color, pts });
    if (e.pending) continue;
    for (const x of pts)
      pois.push({ id: `open-${x.id}`, kind: x.type === "popup" ? "popup" : "shop", lat: x.lat, lon: x.lon, title: x.name, tag: x.type === "popup" ? (x.badge ? "팝업" : (x.tag ?? "팝업")) : (x.what?.split(" · ").pop() ?? ""), ...(x.badge ? { badge: x.badge } : {}), color, lines: [`${untilLabel(x.until)}까지${e.demo ? " · 예시" : ""}`] });
  }
  return { pois, zones, colors };
}
