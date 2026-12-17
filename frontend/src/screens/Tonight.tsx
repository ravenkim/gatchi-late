// 손님 — "오늘 밤 어디 가지?"  다섯 기능 탭(주소 ?tab=): 오늘 밤 골목 · 막차 · 핫플(+늦게까지 상권) · 축제 · 야경
// 탭 줄은 Shell이 그린다 (src/app/nav.ts)
// 기획: docs/product-plan.md §5.3 · 화면: docs/design-system.md §8.4
import { Box, CalendarDays, ChevronRight, Clock, Flame, LocateFixed, Map as MapIcon, MapPin, MoonStar, PartyPopper, Search, Sparkles, Thermometer, TrainFront, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { Dot, Empty, NaverLink, OutLink, Page, Panel } from "@/app/bits";
import { PhotoCredit, PlacePhoto } from "@/app/PlacePhoto";
import { cn } from "@/lib/utils";
import { groups, openAtLeast, resolve, waiting } from "../lib/match";
import { forget, howFar, locate, myCenter, useGeo, type Geo } from "../lib/geo";
import { payLevel } from "../lib/live";
import { hourLabel, pct } from "../lib/model";
import { alleyCenter, distLabel, isEvening, latestHour, latestHourOn, lateSpot, meters, nearbyEvents, nearbySpots, nightSource, walkMin, type LatLon, type NightSpot } from "../lib/nearby";
import { allStations, clock, leftLabel, LINE_COLOR, plusMin, routeTo, SPARE_MIN, stationNames, stationsNow, transitSource, type RouteResult, type StationNow } from "../lib/transit";
import { search } from "../lib/search";
import type { POI, ShopView } from "../twin/scene";
import { Alley3D } from "../ui/Alley3D";
import { demo, shopById } from "../store";
import { href, useSync } from "../sync";
import { hotspots, searchHotspots, useArea, useEvents, type CityEvent, type Hotspot, type Live } from "../useCity";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

type TabId = "alley" | "train" | "hot" | "fest" | "night";

export function Tonight({ tab }: { tab: string | null }) {
  const sync = useSync();
  const go = (t: TabId) => {
    location.hash = href("/tonight", sync.room, t === "alley" ? null : t);
  };
  // 탭 사이에서 이어지는 것: 지금 시각·가까운 역, 고른 목적지, 3D에 켤 것
  const nowMs = useMinute();
  const st = useMemo(() => stationsNow(nowMs), [nowMs]);
  const [dest, setDest] = useState<string>(() => recentDest()[0] ?? "");
  const route = useMemo(() => (dest ? routeTo(dest, nowMs, st) : null), [dest, nowMs, st]);
  const [show, setShow] = useState<Record<ShowKey, boolean>>({ shops: true, subway: true, event: true, night: true });
  const [stOn, setStOn] = useState<Set<string>>(() => new Set(stationsNow().slice(0, 2).map((x) => x.st.id)));
  const pickDest = (d: string) => {
    setDest(d);
    if (!d) return;
    saveDest(d);
    // 갈 수 있는 역 표지판을 3D에 켠다
    const ids = routeTo(d, nowMs, st)?.routes.map((r) => r.from.st.id) ?? [];
    if (ids.length) setStOn((cur) => new Set([...cur, ...ids]));
  };
  const toggleSt = (id: string) =>
    setStOn((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  /** 막차 탭 → 그 역 표지판을 켜고 3D로 */
  const seeIn3D = (id: string) => {
    setStOn((cur) => new Set([...cur, id]));
    setShow((cur) => ({ ...cur, subway: true }));
    go("alley");
  };
  const trip: Trip = { nowMs, st, dest, route, show, setShow, stOn, toggleSt };

  return (
    <Page>
      <h1 className="sr-only">손님 — {tab === "train" ? "막차" : tab === "hot" ? "핫플" : tab === "fest" ? "축제" : tab === "night" ? "야경" : "오늘 밤"}</h1>
      {tab === "train" ? (
        <TrainTab trip={trip} onDest={pickDest} seeIn3D={seeIn3D} />
      ) : tab === "hot" ? (
        <>
          <HotTab />
          <LateTab go={() => go("alley")} />
        </>
      ) : tab === "fest" ? (
        <FestTab />
      ) : tab === "night" ? (
        <NightTab go={() => go("alley")} />
      ) : (
        <AlleyTab go={go} trip={trip} />
      )}
    </Page>
  );
}

type Trip = {
  nowMs: number;
  st: StationNow[];
  dest: string;
  route: RouteResult | null;
  show: Record<ShowKey, boolean>;
  setShow: React.Dispatch<React.SetStateAction<Record<ShowKey, boolean>>>;
  stOn: Set<string>;
  toggleSt: (id: string) => void;
};

// ── 탭 1. 오늘 밤 골목 ────────────────────────────────────────────────────
function AlleyTab({ go, trip }: { go: (t: TabId) => void; trip: Trip }) {
  const geo = useGeo();
  const { nowMs, st, route, show, setShow, stOn } = trip;
  const sync = useSync();
  const live = useLive();
  const pledges = sync.pledges;
  const now = resolve(pledges);
  const gs = groups(now);
  const [selected, setSelected] = useState<string | null>(null);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(720);
  const pendingHours = [...new Set(pledges.flatMap((p) => p.tiers.map((t) => t.until)))].filter((h) => waiting(pledges, now, h).length > 0);
  const [view, setView] = useState<"3d" | "map">("3d");
  const { data: evData } = useEvents();
  const goal = route?.routes[0];
  const pois = useMemo(
    () => tonightPOIs(st.filter((x) => stOn.has(x.st.id)), evData?.events ?? [], nowMs, route).filter((p) => show[p.kind]),
    [st, stOn, evData, nowMs, show, route],
  );
  const views = useMemo(() => {
    const pledged = new Set(pledges.map((p) => p.shop));
    const m = new Map<string, ShopView>();
    for (const s of demo.alley.shops) {
      const u = now.get(s.id);
      m.set(s.id, u !== undefined ? { status: "lit", until: u } : { status: pledged.has(s.id) ? "waiting" : "none" });
    }
    return m;
  }, [now, pledges]);
  const map2d = (
    <div ref={mapRef} className="rounded-3xl border border-border bg-card p-2">
      <AlleyMap result={now} width={mapW - 16} height={mapW < 500 ? Math.round(mapW * 1.05) : 460} focus={pledges.map((p) => p.shop)} selected={selected} />
    </div>
  );

  const best = lastBest(st);
  // 내 근처 보기: 위치를 묻고(누른 뒤에만) 내 근처 판으로 내려간다
  const seeNear = () => {
    if (geo.status === "off") locate();
    const el = document.getElementById("h-nearme");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
      <div className="order-1 min-w-0 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight md:text-[28px]" aria-live="polite">
              삼청동 <span className="text-lit tabular-nums">{now.size}곳</span> 켜짐
            </p>
            <button
              type="button"
              onClick={() => go("train")}
              className="press mt-1 flex min-h-8 items-center gap-1.5 text-left text-sm text-muted-foreground hover:text-foreground"
            >
              <TrainFront className="size-4 shrink-0" aria-hidden />
              {goal && goal.train.left >= 0 ? (
                <span>
                  {route!.dest}까지 막차 <b className="text-foreground tabular-nums">{clock(goal.train.t)}</b> {goal.from.st.name}역
                  {" · "}{goal.leaveIn >= 0 ? `${plusMin(goal.train.t, -(goal.from.walk + SPARE_MIN))}엔 나서기` : "지금 나서기"}
                </span>
              ) : best ? (
                <span>
                  막차 <b className="text-foreground tabular-nums">{clock(best.latest!.t)}</b> {best.st.name}역
                  {best.latest!.left <= 300 && <> · {leftLabel(best.latest!.left)} 남음</>}
                </span>
              ) : (
                <span>오늘 막차 끝 — 심야버스·택시</span>
              )}
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </button>
          </div>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {sync.room && !sync.locked ? "오후 5시 확정 전" : "확정"}
            <span className="flex rounded-full border border-border p-0.5" role="group" aria-label="보기">
              <button type="button" aria-pressed={view === "3d"} onClick={() => setView("3d")} className={cn("flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold", view === "3d" ? "bg-foreground text-background" : "text-muted-foreground")}>
                <Box className="size-3.5" aria-hidden /> 3D
              </button>
              <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")} className={cn("flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold", view === "map" ? "bg-foreground text-background" : "text-muted-foreground")}>
                <MapIcon className="size-3.5" aria-hidden /> 지도
              </button>
            </span>
          </span>
        </div>
        {/* 첫 화면의 두 갈래 — 내 근처 / 핫플 */}
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={seeNear} className="press flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border border-border bg-card px-3 text-left hover:bg-accent md:px-4">
            <LocateFixed className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0">
              <span className="block font-semibold">내 근처 보기</span>
              <span className="block text-xs text-muted-foreground break-keep">가까운 행사·야경</span>
            </span>
          </button>
          <button type="button" onClick={() => go("hot")} className="press flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border border-border bg-card px-3 text-left hover:bg-accent md:px-4">
            <Flame className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0">
              <span className="block font-semibold">핫플 확인하기</span>
              <span className="block text-xs text-muted-foreground break-keep">지금 붐비는 곳</span>
            </span>
          </button>
        </div>
        {view === "3d" ? (
          <Alley3D views={views} pois={pois} shops={show.shops} selected={selected} onPick={setSelected} className="h-[440px] md:h-[520px]" fallback={map2d} />
        ) : (
          map2d
        )}
        {view === "3d" ? (
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="3D에 보일 것">
            {SHOW.map(({ key, label, dot }) => (
              <Toggle
                key={key}
                pressed={show[key]}
                onPressedChange={(on) => setShow((cur) => ({ ...cur, [key]: on }))}
                className="h-9 gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground data-[state=on]:border-foreground/40 data-[state=on]:bg-secondary data-[state=on]:text-foreground"
              >
                <Dot className={cn(dot, !show[key] && "opacity-30")} />
                {label}
              </Toggle>
            ))}
          </div>
        ) : (
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Dot className="bg-lit" />같이 늦게</span>
            <span className="flex items-center gap-1.5"><Dot className="bg-dot" />그 밖의 음식점</span>
          </p>
        )}
      </div>

      {/* 모바일 순서: 3D → 켜진 가게 → 내 근처 → 북촌 지금 / PC: 오른쪽 단 */}
      <div className="contents lg:order-2 lg:col-span-4 lg:grid lg:grid-cols-[minmax(0,1fr)] lg:gap-4">
        <div className="order-2 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        {gs.length === 0 && <Empty title="아직 켜진 골목이 없어요">사장님들이 약속하면 오후 5시에 정해져요</Empty>}
        {gs.map((g) => (
          <Panel key={g.until} title={<span><span className="text-lit">{hourLabel(g.until)}</span>까지</span>} meta={`${openAtLeast(now, g.until)}곳`}>
            <ul className="divide-y divide-border">
              {g.shops.map((id) => {
                const s = shopById.get(id)!;
                return (
                  <li key={id} className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={selected === id}
                      onClick={() => setSelected(selected === id ? null : id)}
                      className={cn("press flex min-h-12 flex-1 items-center gap-3 rounded-xl px-2 text-left hover:bg-accent", selected === id && "bg-accent")}
                    >
                      <Dot className="bg-lit" />
                      <span className="min-w-0">
                        <span className="block line-clamp-3 wrap-text font-medium">{s.addr}</span>
                        <span className="block text-xs text-muted-foreground">{s.kind}</span>
                      </span>
                    </button>
                    <NaverLink query={`삼청동 ${s.addr} ${s.kind}`} label="" className="size-11 justify-center" />
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
        {pendingHours.map((h) => (
          <p key={h} className="rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
            {hourLabel(h)} 대기 {waiting(pledges, now, h).length}곳 — 조건 미달이면 평소대로
          </p>
        ))}
        <NearMe go={go} events={evData?.events ?? []} />
        </div>
        {live && <div className="order-4 min-w-0"><LiveStrip live={live} /></div>}
      </div>

    </div>
  );
}

/** 지금 탈 수 있는 막차 중 가장 늦은 것 */
const lastBest = (st: StationNow[]) => st.filter((s) => s.latest).sort((a, b) => b.latest!.left - a.latest!.left)[0];

const hhmm = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

/** 1분마다 바뀌는 지금 시각 (막차까지 남은 시간) */
function useMinute() {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return t;
}

/** 3D에 띄울 것: 가까운 지하철역 막차 · 오늘 저녁 행사 · 밤에도 열린 야경명소 */
function tonightPOIs(st: StationNow[], events: CityEvent[], ms: number, route?: RouteResult | null): POI[] {
  const out: POI[] = [];
  // 3D 카드는 한 줄씩만 — 자세한 시간표는 아래 '집에 가는 길'
  for (const s of st) {
    out.push({
      id: `st-${s.st.id}`,
      kind: "subway",
      lat: s.st.lat,
      lon: s.st.lon,
      title: `${s.st.name}역`,
      tag: s.st.line,
      color: LINE_COLOR[s.st.line],
      dist: s.m,
      lines: [stationLine(s, route)],
    });
  }
  const dow = new Date(ms + 9 * 3600_000).getUTCDay();
  const ev = nearbyEvents(events, undefined, 1500, dow);
  const pick = ev.filter((x) => isEvening(x.item, dow) || x.item.festival).slice(0, 2);
  for (const { item: e, m } of pick.length ? pick : ev.slice(0, 1)) {
    const end = latestHourOn(e.time, dow);
    out.push({ id: `ev-${e.id}`, kind: "event", lat: e.lat!, lon: e.lon!, title: e.title.replace(/^\[[^\]]*\]\s*/, ""), tag: e.festival ? "축제" : e.cat.split(/[-/]/)[0], dist: m, lines: [end ? `${e.place.split(/\s/)[0]} · ~${hhmm(end)}` : e.place] });
  }
  for (const { item: n, m } of nearbySpots(undefined, 2000).filter((x) => lateSpot(x.item)).slice(0, 1)) {
    const end = latestHour(n.hours);
    out.push({ id: `nv-${n.id}`, kind: "night", lat: n.lat, lon: n.lon, title: n.name, tag: "야경", dist: m, lines: [end ? `~${hhmm(end)}` : n.hours.slice(0, 14)] });
  }
  return out;
}

/** 3D 역 표지판 한 줄 — 목적지를 골랐으면 "연신내까지 00:40" */
function stationLine(s: StationNow, route?: RouteResult | null) {
  const r = route?.routes.find((x) => x.from.st.id === s.st.id);
  if (r) return r.train.left >= 0 ? `${route!.dest}까지 ${clock(r.train.t)}${r.train.left <= 300 ? ` · ${leftLabel(r.train.left)} 남음` : ""}` : `${route!.dest}까지 막차 끝`;
  return s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 300 ? ` · ${leftLabel(s.latest.left)} 남음` : ` ${s.latest.dest}행`}` : "오늘 막차 끝";
}

const DEST_KEY = "gatchi-late-recent-dest";
function recentDest(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DEST_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && allStations[x]) : [];
  } catch {
    return [];
  }
}
function saveDest(d: string) {
  try {
    localStorage.setItem(DEST_KEY, JSON.stringify([d, ...recentDest().filter((x) => x !== d)].slice(0, 3)));
  } catch {
    /* 저장 못 해도 됨 */
  }
}
const STN_ITEMS = stationNames.map((name) => ({ name, cat: allStations[name].join("·") }));

/** 목적지 입력 — 역 이름(초성도 됨) 자동완성 + 최근 3곳 */
function DestPicker({ value, onPick }: { value: string; onPick: (d: string) => void }) {
  const [q, setQ] = useState(value);
  const [open, setOpen] = useState(false);
  useEffect(() => setQ(value), [value]);
  const hits = q.trim() && q !== value ? search(q.replace(/역$/, ""), STN_ITEMS, 6) : [];
  const recents = recentDest().filter((d) => d !== value);
  const choose = (d: string) => {
    setQ(d);
    setOpen(false);
    onPick(d);
  };
  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hits[0]) choose(hits[0].name);
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="어디로 가세요? 역 이름 — 예: 연신내, 여의도"
          aria-label="목적지 역 (초성도 돼요)"
          autoComplete="off"
          className="h-12 rounded-full bg-secondary pr-12 pl-12 text-base"
        />
        {q && (
          <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-0.5 -translate-y-1/2" onClick={() => choose("")} aria-label="목적지 지우기">
            <X className="size-4" aria-hidden />
          </Button>
        )}
      </form>
      {open && hits.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-2xl border border-border bg-popover p-1 shadow-xl" role="listbox" aria-label="역 고르기">
          {hits.map((h) => (
            <li key={h.name}>
              <button type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h.name)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left hover:bg-accent">
                <span className="font-medium">{h.name}역</span>
                <span className="ml-auto flex gap-1">
                  {allStations[h.name].slice(0, 3).map((l) => (
                    <span key={l} className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[l] ?? "#777" }}>{l}</span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!q && recents.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          최근
          {recents.map((d) => (
            <button key={d} type="button" onClick={() => choose(d)} className="press min-h-8 rounded-full border border-border px-3 font-medium text-foreground">{d}</button>
          ))}
        </p>
      )}
    </div>
  );
}

/** 목적지까지 — 가장 늦게 탈 수 있는 역·열차, 나서야 할 시각 */
function RouteBox({ route }: { route: RouteResult }) {
  const [best, ...rest] = route.routes;
  if (!best)
    return (
      <div className="mt-3 rounded-2xl bg-secondary p-4 text-sm">
        <p>
          <b>{route.dest}역</b>은 {route.lines.join("·")}이라 근처 역(3·5호선)에서 갈아타야 해요.
        </p>
        <p className="mt-1 text-muted-foreground">아래 시간표를 보고 길찾기로 확인해 주세요.</p>
        <NaverLink query={`${route.dest}역`} label="네이버 지도" className="mt-1" />
      </div>
    );
  if (best.train.left < 0)
    return (
      <div className="mt-3 rounded-2xl bg-secondary p-4 text-sm">
        <p><b>오늘 {route.dest}까지 가는 막차는 끝났어요</b> — 심야버스·택시를 이용하세요.</p>
        <NaverLink query={`${route.dest}역`} label="네이버 지도" className="mt-1" />
      </div>
    );
  const leave = plusMin(best.train.t, -(best.from.walk + SPARE_MIN));
  return (
    <div className="mt-3 rounded-2xl border border-lit/50 bg-lit-soft/40 p-4" aria-live="polite">
      <p className="text-xs font-semibold text-lit">{route.dest}까지 — 가게에서 가장 늦게 나서도 되는 길</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-lg font-bold">
        <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[best.from.st.line] }}>{best.from.st.line}</span>
        {best.from.st.name}역 <span className="text-lit tabular-nums">{clock(best.train.t)}</span> {best.train.dest}행
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
        {best.stops}정거장 · 약 {best.ride}분 · 도착 약 {plusMin(best.train.t, best.ride)}
      </p>
      <p className="mt-2 text-[15px]">
        {best.leaveIn >= 0 ? (
          <>가게에서 <b className="tabular-nums">{leave}</b>엔 나서세요 <span className="text-muted-foreground">· 걸어서 {best.from.walk}분 + 여유 {SPARE_MIN}분{best.leaveIn <= 120 && ` · ${leftLabel(best.leaveIn)} 남음`}</span></>
        ) : (
          <><b>지금 바로 나서야 해요</b> <span className="text-muted-foreground">· 걸어서 {best.from.walk}분</span></>
        )}
      </p>
      {rest.length > 0 && (
        <ul className="mt-2 grid gap-0.5 text-sm text-muted-foreground">
          {rest.map((r) => (
            <li key={r.from.st.id} className={cn("tabular-nums", r.train.left < 0 && "line-through")}>
              또는 {r.from.st.name}역 {clock(r.train.t)} {r.train.dest}행 · 걸어서 {r.from.walk}분
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type ShowKey = POI["kind"] | "shops";
const SHOW: { key: ShowKey; label: string; dot: string }[] = [
  { key: "shops", label: "같이 늦게 가게", dot: "bg-lit" },
  { key: "subway", label: "지하철 막차", dot: "bg-[#ef7c1c]" },
  { key: "event", label: "오늘 행사", dot: "bg-[#ff5fa2]" },
  { key: "night", label: "야경", dot: "bg-[#8fd3ff]" },
];

// ── 탭 2. 막차 — 목적지까지 막차와 나설 시각, 가까운 역 시간표 ─────────────────────
function TrainTab({ trip, onDest, seeIn3D }: { trip: Trip; onDest: (d: string) => void; seeIn3D: (id: string) => void }) {
  return (
<HomeWay st={trip.st} on={trip.stOn} see={seeIn3D} dest={trip.dest} route={trip.route} onDest={onDest} />
  );
}

/** 집에 가는 길 — 가까운 역의 방향별 막차 (행선지마다 마지막 열차). see: 그 역 표지판을 켜고 3D로 */
function HomeWay({ st, on, see, dest, route, onDest }: { st: StationNow[]; on: Set<string>; see: (id: string) => void; dest: string; route: RouteResult | null; onDest: (d: string) => void }) {
  const best = lastBest(st);
  return (
    <section aria-labelledby="h-home" className="scroll-mt-36 rounded-3xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="h-home" className="flex items-center gap-2 text-xl font-bold tracking-tight md:text-2xl"><TrainFront className="size-5 text-lit" aria-hidden /> 집에 가는 막차</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">목적지를 넣으면 어느 역에서 몇 시에 나서면 되는지 알려 드려요.</p>
        </div>
        <span className="text-xs text-muted-foreground">{transitSource.split(" · ")[0]}</span>
      </div>
      <DestPicker value={dest} onPick={onDest} />
      {route && <RouteBox route={route} />}
      <p className="mt-4 mb-2 text-xs font-semibold text-muted-foreground">역별 시간표</p>
      {!route && best ? (
        <p className="mb-3 text-[15px]">
          가장 늦게 타는 막차 <b className="text-lit tabular-nums">{clock(best.latest!.t)}</b> — {best.st.name}역 {best.latest!.dest}행
          {best.latest!.left <= 300 && <span className="text-muted-foreground"> · {leftLabel(best.latest!.left)} 남음</span>}
        </p>
      ) : !best ? (
        <p className="mb-3 text-[15px]">오늘 막차가 모두 끝났어요 — 심야버스·택시를 이용하세요</p>
      ) : null}
      <ul className="grid gap-3 md:grid-cols-3">
        {st.map((s) => (
          <li key={s.st.id} className="rounded-2xl bg-secondary p-3">
            <p className="flex items-center gap-2 font-semibold">
              <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[s.st.line] }}>{s.st.line}</span>
              {s.st.name}역
              <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">걸어서 {s.walk}분</span>
            </p>
            <button
              type="button"
              onClick={() => see(s.st.id)}
              className="press mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            >
              <Box className="size-3.5" aria-hidden /> 3D 골목에서 보기{on.has(s.st.id) && <span className="sr-only"> (표시 중)</span>}
            </button>
            {s.dirs.map((d) => (
              <p key={d.name} className="mt-1.5 text-sm leading-snug">
                <span className="text-muted-foreground">{d.name}</span>{" "}
                {d.trains.map((t, i) => (
                  <span key={t.dest} className={cn("tabular-nums", t.left < 0 && "text-muted-foreground line-through")}>
                    {i > 0 && " · "}{t.dest} {clock(t.t)}
                  </span>
                ))}
              </p>
            ))}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">행선지마다 마지막 열차 · 평일·토·휴일 시간표 (공휴일은 반영 안 됨) · 이동 시간은 역당 약 2분으로 어림, 갈아타는 길은 아직 안 찾아요</p>
    </section>
  );
}

function LiveStrip({ live }: { live: Live }) {
  return (
    <section aria-label={live.area.name} className="overflow-hidden rounded-3xl border border-border bg-card">
      <div className="relative">
        <PlacePhoto code={live.area.code} cat={live.area.cat ?? "발달상권"} className="aspect-[16/7] w-full" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-5 pb-2">
          <h2 className="text-xl font-bold tracking-tight">{live.area.name}</h2>
          <span className="text-xs text-muted-foreground">{`${live.source === "live" ? "실시간" : "스냅샷"} ${liveTime(live.at)}`}</span>
        </div>
      </div>
      <div className="px-5 pb-5">
      <PhotoCredit code={live.area.code} cat={live.area.cat ?? "발달상권"} className="pt-1 pb-3 text-right text-muted-foreground/80" />
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat icon={<Users className="size-4" />} k="혼잡" v={<Congest level={live.congest} />} />
        <Stat icon={<Flame className="size-4" />} k="카드 결제" v={payLevel(live.cmrcl?.level)} />
        <Stat icon={<Thermometer className="size-4" />} k="기온" v={live.weather ? `${live.weather.temp.toFixed(0)}°` : "—"} />
      </div>
      </div>
    </section>
  );
}

function Stat({ icon, k, v }: { icon: ReactNode; k: string; v: ReactNode }) {
  return (
    <div className="rounded-2xl bg-secondary px-2 py-3">
      <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
        <span aria-hidden>{icon}</span>
        {k}
      </p>
      <p className="mt-1 text-[15px] font-semibold tabular-nums">{v}</p>
    </div>
  );
}

/** 혼잡도 — 색 점 + 글자 (색만으로 말하지 않기) */
const CONGEST: Record<string, string> = { 여유: "bg-positive", 보통: "bg-lit", "약간 붐빔": "bg-[#f28c3d]", 붐빔: "bg-negative" };
function Congest({ level }: { level: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Dot className={CONGEST[level] ?? "bg-dot"} />
      {level || "—"}
    </span>
  );
}

// ── 내 위치 ─────────────────────────────────────────────────────────────
// 누를 때만 위치를 묻는다. 위치는 이 화면 안에서만 쓰고 서버로 보내지 않는다 (lib/geo.ts)

/** 핫플·축제·야경 목록 위 한 줄 — 켜면 내 위치에서 가까운 순 */
function NearMeBar({ geo, className }: { geo: Geo; className?: string }) {
  const tone = "flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 text-sm";
  if (geo.status === "on")
    return (
      <div className={cn(tone, className)}>
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-2 font-semibold">
          <LocateFixed className="size-4 text-lit" aria-hidden /> 내 위치에서 가까운 순
        </span>
        <Button variant="ghost" size="sm" className="h-9 rounded-full text-muted-foreground" onClick={forget}>끄기</Button>
      </div>
    );
  const note =
    geo.status === "asking" ? "위치 확인 중…"
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요 — 브라우저 설정에서 켤 수 있어요"
    : geo.status === "unavailable" ? "위치를 찾지 못했어요"
    : geo.status === "outside" ? "서울 밖이라 삼청동 골목 기준으로 보여요"
    : "위치는 이 화면에서만 쓰고 저장하지 않아요";
  return (
    <div className={cn(tone, className)}>
      <Button variant="outline" className="h-11 gap-1.5 rounded-full px-4" disabled={geo.status === "asking"} onClick={locate}>
        <LocateFixed className="size-4" aria-hidden /> 내 위치에서 가까운 순
      </Button>
      <span className="text-xs text-muted-foreground" aria-live="polite">{note}</span>
    </div>
  );
}

const pickHot = (code: string) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([code, ...recent().filter((c) => c !== code)].slice(0, 3)));
  } catch {
    /* 저장 못 해도 됨 */
  }
};

/** 오늘 밤 탭 — 내 근처 추천: 골목까지 거리 + 가까운 핫플 · 오늘 저녁 행사 · 밤에도 열린 야경 */
function NearMe({ go, events }: { go: (t: TabId) => void; events: CityEvent[] }) {
  const geo = useGeo();
  const me = myCenter(geo);
  const rec = useMemo(() => (me ? recommend(me, events) : null), [me, events]);
  if (!me || !rec)
    return (
      <section aria-labelledby="h-nearme" className="rounded-3xl border border-border bg-card p-5">
        <h2 id="h-nearme" className="flex items-center gap-2 font-semibold"><LocateFixed className="size-4 text-muted-foreground" aria-hidden /> 내 근처 오늘 밤</h2>
        <p className="mt-1 text-sm text-muted-foreground">가까운 핫플·오늘 행사·야경과 삼청동 골목까지 거리를 알려 드려요.</p>
        <NearMeBar geo={geo} className="mt-2" />
      </section>
    );
  const toAlley = meters(me, alleyCenter);
  return (
    <section aria-labelledby="h-nearme" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="h-nearme" className="flex items-center gap-2 font-semibold"><LocateFixed className="size-4 text-lit" aria-hidden /> 내 근처 오늘 밤</h2>
        <Button variant="ghost" size="sm" className="h-9 rounded-full text-muted-foreground" onClick={forget}>끄기</Button>
      </div>
      <p className="mt-1 text-sm">
        삼청동 골목까지 <b className="tabular-nums">{toAlley < 300 ? "바로 여기" : howFar(toAlley)}</b>
        {toAlley >= 300 && <NaverLink query="삼청동 삼청로" label="길찾기" className="ml-2 inline-flex" />}
      </p>
      <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
        {rec.hot && (
          <NearRow k="핫플" title={rec.hot.item.name} sub={`${rec.hot.item.cat} · ${howFar(rec.hot.m)}`} onClick={() => { pickHot(rec.hot!.item.code); go("hot"); }} />
        )}
        {rec.event && (
          <NearRow k={rec.event.item.festival ? "축제" : "오늘 행사"} title={rec.event.item.title} sub={`${rec.event.item.place} · ${howFar(rec.event.m)}`} href={rec.event.item.url} />
        )}
        {rec.night && (
          <NearRow k="야경" title={rec.night.item.name} sub={`${rec.night.item.hours.slice(0, 20)} · ${howFar(rec.night.m)}`} onClick={() => go("night")} />
        )}
      </ul>
    </section>
  );
}

function recommend(me: LatLon, events: CityEvent[]) {
  const hot = hotspots
    .filter((h) => typeof h.lat === "number" && typeof h.lon === "number")
    .map((h) => ({ item: h, m: meters(me, { lat: h.lat!, lon: h.lon! }) }))
    .sort((a, b) => a.m - b.m)[0];
  const ev = nearbyEvents(events, me, 5000);
  const event = ev.find((x) => isEvening(x.item) || x.item.festival) ?? ev[0];
  const night = nearbySpots(me, 8000).find((x) => lateSpot(x.item));
  return { hot, event, night };
}

function NearRow({ k, title, sub, href, onClick }: { k: string; title: string; sub: string; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="w-14 shrink-0 text-xs font-semibold text-muted-foreground">{k}</span>
      <span className="min-w-0 flex-1">
        <span className="block line-clamp-3 wrap-text font-medium">{title}</span>
        <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">{sub}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
  const cls = "press flex min-h-14 w-full items-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-left hover:bg-accent";
  return (
    <li>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer noopener" className={cls}>{inner}<span className="sr-only">(새 창)</span></a>
      ) : (
        <button type="button" onClick={onClick} className={cls}>{inner}</button>
      )}
    </li>
  );
}

// ── 탭 2. 핫플 ────────────────────────────────────────────────────────────
const CATS = ["관광특구", "고궁·문화유산", "인구밀집지역", "발달상권", "공원"] as const;
const RECENT_KEY = "gatchi-late-recent-hot";

function HotTab() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(() => recent()[0] ?? "POI066");
  const detailRef = useRef<HTMLDivElement>(null);
  const geo = useGeo();
  const me = myCenter(geo);
  const dist = (h: Hotspot) => (me && typeof h.lat === "number" && typeof h.lon === "number" ? meters(me, { lat: h.lat, lon: h.lon }) : null);
  const results = useMemo(() => {
    const base = q.trim() ? searchHotspots(q) : hotspots;
    const f = cat ? base.filter((h) => h.cat === cat) : base;
    // 내 위치를 켜면 (검색어가 없을 때) 가까운 순
    return me && !q.trim() ? [...f].sort((a, b) => (dist(a) ?? 1e9) - (dist(b) ?? 1e9)) : f;
  }, [q, cat, me]);

  const pick = (h: Hotspot) => {
    setCode(h.code);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify([h.code, ...recent().filter((c) => c !== h.code)].slice(0, 3)));
    } catch {
      /* 저장 못 해도 됨 */
    }
    if (matchMedia("(max-width: 1023px)").matches) detailRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="장소 검색 — 예: ㅂㅊ, 성수, 한강"
            aria-label="핫플 검색 (초성도 돼요)"
            className="h-12 rounded-full bg-card pr-12 pl-12 text-base"
          />
          {q && (
            <Button variant="ghost" size="icon" className="absolute top-1/2 right-0.5 -translate-y-1/2" onClick={() => setQ("")} aria-label="검색어 지우기">
              <X className="size-4" aria-hidden />
            </Button>
          )}
        </div>
        <NearMeBar geo={geo} className="mt-3" />
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="분류">
          {CATS.map((c) => (
            <Toggle key={c} pressed={cat === c} onPressedChange={(on) => setCat(on ? c : null)} className="h-11 rounded-full border border-border px-4 text-sm font-medium data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              {c}
            </Toggle>
          ))}
        </div>
        <p className="mt-3 mb-1 text-xs text-muted-foreground" aria-live="polite">
          {results.length}곳 · 서울 실시간 도시데이터{me && !q.trim() ? " · 내 위치에서 가까운 순" : ""}
        </p>
        <ul className="max-h-[56dvh] overflow-y-auto rounded-3xl border border-border bg-card p-1.5 lg:max-h-[620px]">
          {results.length === 0 && <li><Empty pose="map" title="찾는 곳이 없어요" /></li>}
          {results.map((h) => (
            <li key={h.code}>
              <button
                type="button"
                onClick={() => pick(h)}
                aria-pressed={code === h.code}
                className={cn("press group flex w-full items-center gap-3 rounded-2xl p-1.5 pr-3 text-left transition-colors hover:bg-accent", code === h.code && "bg-accent ring-1 ring-lit/60")}
              >
                <PlacePhoto code={h.code} cat={h.cat} className="size-14 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block line-clamp-3 wrap-text font-semibold">{h.name}</span>
                  <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">{h.cat}{dist(h) !== null && ` · ${howFar(dist(h)!)}`}</span>
                </span>
                <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5", code === h.code && "text-lit")} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div ref={detailRef} className="scroll-mt-32 lg:sticky lg:top-20 lg:col-span-7">
        <AreaCard code={code} />
      </div>
    </div>
  );
}

function recent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((c) => typeof c === "string" && hotspots.some((h) => h.code === c)) : [];
  } catch {
    return [];
  }
}

function AreaCard({ code }: { code: string | null }) {
  const { data, loading, error } = useArea(code);
  const spot = hotspots.find((h) => h.code === code);
  if (!code) return <Empty pose="map" title="장소를 골라 주세요" />;
  return (
    <section aria-labelledby="h-area" aria-busy={loading} className="overflow-hidden rounded-3xl border border-border bg-card">
      <div className="relative">
        <PlacePhoto key={code} code={code} cat={spot?.cat} eager className="enter aspect-[16/9] w-full sm:aspect-[16/7]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" aria-hidden />
        {spot && (
          <div className="absolute top-3 right-3 rounded-full bg-background/75 px-1 backdrop-blur-md">
            <NaverLink query={spot.name} label="지도" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 px-5 pb-3 md:px-6">
          <h2 id="h-area" className="text-[28px] leading-tight font-bold tracking-tight text-balance md:text-[32px]">{spot?.name ?? data?.area.name}</h2>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
            {spot?.cat && <Badge variant="secondary" className="rounded-full bg-background/70 backdrop-blur">{spot.cat}</Badge>}
            {data && `${data.source === "live" ? "실시간" : "스냅샷"} ${liveTime(data.at)}`}
          </p>
        </div>
      </div>
      <div className="px-5 pb-5 md:px-6 md:pb-6">
      <PhotoCredit code={code} cat={spot?.cat} className="pt-1 text-right text-muted-foreground/80" />

      {loading && !data && (
        <div className="mt-5 grid gap-3" role="status" aria-label="불러오는 중">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      )}
      {error && !data && (
        <p className="mt-5 rounded-2xl bg-secondary px-4 py-3 text-sm" role="alert">
          지금 정보를 못 가져왔어요. 잠시 뒤 자동으로 다시 시도해요.
        </p>
      )}
      {data && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={<Users className="size-4" />} k="혼잡" v={<Congest level={data.congest} />} />
            <Stat icon={<Users className="size-4" />} k="사람" v={data.ppl ? `${man(data.ppl.min)}~${man(data.ppl.max)}` : "—"} />
            <Stat icon={<Flame className="size-4" />} k="카드 결제" v={payLevel(data.cmrcl?.level)} />
            <Stat icon={<Thermometer className="size-4" />} k="기온" v={data.weather ? `${data.weather.temp.toFixed(0)}°` : "—"} />
          </div>
          {data.series.length > 1 && <Forecast live={data} />}
          {data.events.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-1 text-sm font-semibold text-muted-foreground">근처 행사</h3>
              <ul className="divide-y divide-border">
                {data.events.slice(0, 3).map((e) => (
                  <li key={e.name} className="py-1">
                    {e.url ? <OutLink href={e.url}>{e.name}</OutLink> : <span className="flex min-h-11 items-center font-medium">{e.name}</span>}
                    <span className="block text-xs text-muted-foreground">{e.place}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      </div>
    </section>
  );
}

const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}만` : n.toLocaleString("ko-KR"));

/** 시간대별 인구 예보 — 막대 (텍스트 대안: 표) */
function Forecast({ live }: { live: Live }) {
  const pts = live.series.slice(0, 13);
  const max = Math.max(...pts.map((p) => p.ppl), 1);
  return (
    <figure className="mt-5">
      <figcaption className="mb-2 text-sm font-semibold text-muted-foreground">시간대별 예상 인구</figcaption>
      <div className="flex h-24 items-end gap-1" aria-hidden>
        {pts.map((p) => (
          <div key={p.t} className="flex flex-1 flex-col items-center gap-1">
            <div className={cn("w-full rounded-t-md", p.h >= 21 ? "bg-lit" : "bg-[var(--alone)]")} style={{ height: `${Math.max(4, (p.ppl / max) * 80)}px` }} />
            <span className="text-[10px] text-muted-foreground tabular-nums">{p.h % 24}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>시간대별 예상 인구</caption>
        <tbody>
          {pts.map((p) => (
            <tr key={p.t}><th>{p.h % 24}시</th><td>{p.ppl.toLocaleString("ko-KR")}명</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// ── 탭 3. 축제 ────────────────────────────────────────────────────────────
function FestTab() {
  const { data, loading, error } = useEvents();
  const [festOnly, setFestOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [gu, setGu] = useState("전체");
  const all = data?.events ?? [];
  const gus = useMemo(() => ["전체", ...[...new Set(all.map((e) => e.gu).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"))], [all]);
  const geo = useGeo();
  const me = myCenter(geo);
  const dist = (e: CityEvent) => (me && typeof e.lat === "number" && typeof e.lon === "number" ? meters(me, { lat: e.lat, lon: e.lon }) : null);
  const picked = all.filter((e) => (!festOnly || e.festival) && (!freeOnly || e.free) && (gu === "전체" || e.gu === gu));
  const list = me ? [...picked].sort((a, b) => (dist(a) ?? 1e9) - (dist(b) ?? 1e9)) : picked;
  const nFest = all.filter((e) => e.festival).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-2xl font-bold tracking-tight md:text-[28px]">
          {data ? (
            <>오늘 <span className="text-lit tabular-nums">{all.length}</span>개{nFest > 0 && <span className="text-muted-foreground"> · 축제 {nFest}</span>}</>
          ) : (
            <span className="inline-block h-8 w-40 animate-pulse rounded-lg bg-secondary align-middle" aria-label="불러오는 중" />
          )}
        </p>
        <span className="text-xs text-muted-foreground">{data ? `${data.source === "live" ? "서울 문화행사 정보" : "스냅샷"} · ${data.at.slice(5)} 기준` : ""}</span>
      </div>
      <NearMeBar geo={geo} className="mb-3" />
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="거르기">
        <Toggle pressed={festOnly} onPressedChange={setFestOnly} className="h-11 gap-1.5 rounded-full border border-border px-4 font-semibold data-[state=on]:border-lit data-[state=on]:bg-lit data-[state=on]:text-lit-foreground">
          <PartyPopper className="size-4" aria-hidden /> 축제만
        </Toggle>
        <Toggle pressed={freeOnly} onPressedChange={setFreeOnly} className="h-11 rounded-full border border-border px-4 font-semibold data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
          무료
        </Toggle>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-1.5 px-4" aria-label={`자치구: ${gu}`}>
              <MapPin className="size-4" aria-hidden /> {gu}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="max-h-80 rounded-xl">
            <DropdownMenuRadioGroup value={gu} onValueChange={setGu}>
              {gus.map((g) => (
                <DropdownMenuRadioItem key={g} value={g} className="h-10">{g}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {loading && !data && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="불러오는 중">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-3xl" />)}
        </div>
      )}
      {!loading && error && !data && <Empty title="행사 정보를 못 가져왔어요" />}
      {data && list.length === 0 && <Empty pose="map" title="조건에 맞는 행사가 없어요" />}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, 60).map((e) => <EventCard key={e.id} e={e} m={dist(e)} />)}
      </ul>
      {list.length > 60 && <p className="mt-3 text-sm text-muted-foreground">외 {list.length - 60}개 — 자치구로 좁혀 보세요</p>}
    </div>
  );
}

function EventCard({ e, m }: { e: CityEvent; m?: number | null }) {
  const [imgOk, setImgOk] = useState(true);
  const period = e.start === e.end ? e.start.slice(5).replace("-", ".") : `${e.start.slice(5).replace("-", ".")}~${e.end.slice(5).replace("-", ".")}`;
  const body = (
    <>
      {e.img && imgOk && (
        <div className="mb-3 aspect-[16/9] overflow-hidden rounded-2xl bg-secondary">
          <img src={e.img} alt="" loading="lazy" onError={() => setImgOk(false)} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Badge className={cn("rounded-full", e.festival ? "bg-lit text-lit-foreground" : "bg-secondary text-secondary-foreground")}>{e.cat.replace(/^축제-/, "축제 · ")}</Badge>
        {e.free && <Badge variant="outline" className="rounded-full">무료</Badge>}
      </div>
      <p className="mt-2 line-clamp-2 font-semibold leading-snug">{e.title}</p>
      <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="line-clamp-2 wrap-text">{m != null && <b className="font-semibold text-foreground">{howFar(m)} · </b>}{e.gu} · {e.place}</span></p>
      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums"><CalendarDays className="size-3.5 shrink-0" aria-hidden />{period}</p>
    </>
  );
  return (
    <li>
      {e.url ? (
        <a href={e.url} target="_blank" rel="noreferrer noopener" className="lift group block h-full rounded-3xl border border-border bg-card p-4 hover:border-foreground/30">
          {body}
          <span className="sr-only">(새 창)</span>
        </a>
      ) : (
        <div className="h-full rounded-3xl border border-border bg-card p-4">{body}</div>
      )}
    </li>
  );
}

// ── 탭 4. 야경 — 서울시 야경명소 51곳, 같이 늦게 골목에서 가까운 순 ─────────────────
const NIGHT_CATS = ["공원/광장", "문화/체육", "다리·분수·시설"] as const;

function NightTab({ go }: { go: () => void }) {
  const sync = useSync();
  const now = resolve(sync.pledges);
  const top = groups(now)[0];
  const { data } = useEvents();
  const [cat, setCat] = useState<string | null>(null);
  const [lateOnly, setLateOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const geo = useGeo();
  const me = myCenter(geo);
  const fromAlley = useMemo(() => nearbySpots(), []);
  const all = useMemo(() => nearbySpots(me), [me]);
  const list = all.filter(({ item: s }) => (!cat || s.cat === cat) && (!lateOnly || lateSpot(s)) && (!freeOnly || s.free));
  // 오늘 밤 코스: 골목에서 가장 가까운 '밤에도 여는' 야경명소 → 근처 오늘 행사 → 같이 늦게 골목
  const spot = fromAlley.find(({ item }) => lateSpot(item));
  const ev = nearbyEvents(data?.events ?? []).find((x) => isEvening(x.item) || x.item.festival);

  return (
    <div>
      <section aria-labelledby="h-course" className="mb-5 rounded-3xl border border-lit/50 bg-lit-soft/40 p-5 glow-lit md:p-6">
        <h2 id="h-course" className="flex items-center gap-2 text-sm font-semibold text-lit"><Sparkles className="size-4" aria-hidden /> 오늘 밤 코스 — 야경 보고, 같이 늦게 골목에서</h2>
        <ol className="mt-3 grid gap-2 md:grid-cols-3">
          {spot && (
            <CourseStep n={1} k="야경" title={spot.item.name} sub={`${spot.item.hours.slice(0, 28)} · 골목까지 걸어서 ${walkMin(spot.m)}분`} />
          )}
          {ev && (
            <CourseStep n={2} k={ev.item.festival ? "축제" : "오늘 행사"} title={ev.item.title} sub={`${ev.item.place} · ${ev.item.time ? ev.item.time.slice(0, 24) : distLabel(ev.m)}`} href={ev.item.url} />
          )}
          <li>
            <button type="button" onClick={go} className="lift flex h-full w-full items-start gap-3 rounded-2xl bg-card p-3 text-left">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-lit text-sm font-bold text-lit-foreground tabular-nums">{ev ? 3 : 2}</span>
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">같이 늦게 골목</span>
                <span className="block font-semibold">삼청동</span>
                <span className="block text-sm text-muted-foreground tabular-nums">{top ? `${hourLabel(top.until)}까지 ${openAtLeast(now, top.until)}곳 불 켜짐` : "오늘 약속 모으는 중"}</span>
              </span>
            </button>
          </li>
        </ol>
      </section>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-2xl font-bold tracking-tight md:text-[28px]">
          서울 야경 <span className="text-lit tabular-nums">{list.length}</span>곳
        </p>
        <span className="text-xs text-muted-foreground">{nightSource} · {me ? "내 위치" : "삼청동 골목"}에서 가까운 순</span>
      </div>
      <NearMeBar geo={geo} className="mb-3" />
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="거르기">
        <Toggle pressed={lateOnly} onPressedChange={setLateOnly} className="h-11 gap-1.5 rounded-full border border-border px-4 font-semibold data-[state=on]:border-lit data-[state=on]:bg-lit data-[state=on]:text-lit-foreground">
          <MoonStar className="size-4" aria-hidden /> 밤에도 열린 곳
        </Toggle>
        <Toggle pressed={freeOnly} onPressedChange={setFreeOnly} className="h-11 rounded-full border border-border px-4 font-semibold data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
          무료
        </Toggle>
        {NIGHT_CATS.map((c) => (
          <Toggle key={c} pressed={cat === c} onPressedChange={(on) => setCat(on ? c : null)} className="h-11 rounded-full border border-border px-4 text-sm font-medium data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            {c}
          </Toggle>
        ))}
      </div>
      {list.length === 0 && <Empty pose="map" title="조건에 맞는 곳이 없어요" />}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:grid-cols-3">
        {list.map(({ item, m }) => <NightCard key={item.id} s={item} m={m} from={me ? "내 위치" : "삼청동 골목"} />)}
      </ul>
    </div>
  );
}

function CourseStep({ n, k, title, sub, href }: { n: number; k: string; title: string; sub: string; href?: string }) {
  const body = (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-lit text-sm font-bold text-lit-foreground tabular-nums">{n}</span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{k}</span>
        <span className="block line-clamp-3 wrap-text font-semibold">{title}</span>
        <span className="block line-clamp-2 wrap-text text-sm text-muted-foreground">{sub}</span>
      </span>
    </>
  );
  return (
    <li className="min-w-0">
      {href ? (
        <a href={href} target="_blank" rel="noreferrer noopener" className="lift flex h-full items-start gap-3 rounded-2xl bg-card p-3">
          {body}
          <span className="sr-only">(새 창)</span>
        </a>
      ) : (
        <div className="flex h-full items-start gap-3 rounded-2xl bg-card p-3">{body}</div>
      )}
    </li>
  );
}

function NightCard({ s, m, from }: { s: NightSpot; m: number; from: string }) {
  const late = lateSpot(s);
  return (
    <li className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card">
      <PlacePhoto code={s.id} cat={s.cat} className="aspect-[16/9] w-full" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary" className="rounded-full">{s.cat}</Badge>
          <Badge variant="outline" className="rounded-full">{s.free ? "무료" : "유료"}</Badge>
          {late && <Badge className="rounded-full bg-lit text-lit-foreground">밤에도 열림</Badge>}
        </div>
        <h3 className="mt-2 font-semibold leading-snug">{s.name}</h3>
        {s.desc && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{s.desc}</p>}
        <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
          <li className="flex gap-1.5"><Clock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2">{s.hours || "운영시간 정보 없음"}</span></li>
          {s.subway && <li className="flex gap-1.5"><TrainFront className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{s.subway}</span></li>}
          <li className="flex gap-1.5 tabular-nums"><MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />{from}에서 {distLabel(m)}</li>
        </ul>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <PhotoCredit code={s.id} cat={s.cat} className="min-w-0 text-muted-foreground/80" />
          <NaverLink query={s.name} label="지도" className="shrink-0" />
        </div>
      </div>
    </li>
  );
}

// ── 탭 5. 늦게까지 하는 상권 ─────────────────────────────────────────────
function LateTab({ go }: { go: () => void }) {
  const sync = useSync();
  const now = resolve(sync.pledges);
  const top = groups(now)[0];
  const [gu, setGu] = useState("전체");
  const rows = useMemo(() => demo.seoul.rows.filter((r) => r.stores >= 20).sort((a, b) => b.salesRet - a.salesRet), []);
  const gus = useMemo(() => ["전체", ...[...new Set(rows.map((r) => r.gu))].sort((a, b) => a.localeCompare(b, "ko"))], [rows]);
  const list = rows.filter((r) => gu === "전체" || r.gu === gu).slice(0, 20);
  const max = Math.max(...rows.map((r) => r.salesRet), 1);

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-4">
        <button type="button" onClick={go} className="lift block w-full rounded-3xl border border-lit/50 bg-lit-soft/50 p-5 text-left glow-lit">
          <p className="flex items-center gap-2 text-sm font-semibold text-lit"><MoonStar className="size-4" aria-hidden /> 같이 늦게 골목</p>
          <p className="mt-2 text-2xl font-bold">삼청동</p>
          <p className="mt-1 text-[15px] text-muted-foreground tabular-nums">{top ? `${hourLabel(top.until)}까지 ${openAtLeast(now, top.until)}곳` : "오늘 약속 모으는 중"}</p>
        </button>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          밤 9~12시 외식 매출이 저녁(5~9시)의 몇 %인지 — 높을수록 늦게까지 붐비는 상권. 상권분석서비스 {demo.meta.quarter}, 외식 점포 20곳 이상.
        </p>
      </div>
      <Panel className="lg:col-span-8" title="밤에도 매출이 남는 상권" meta={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-1.5" aria-label={`자치구: ${gu}`}><MapPin className="size-4" aria-hidden /> {gu}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="max-h-80 rounded-xl">
            <DropdownMenuRadioGroup value={gu} onValueChange={setGu}>
              {gus.map((g) => <DropdownMenuRadioItem key={g} value={g} className="h-10">{g}</DropdownMenuRadioItem>)}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      }>
        <ol className="divide-y divide-border">
          {list.map((r, i) => (
            <li key={r.cd} className="grid min-h-14 grid-cols-[1.5rem_1fr_auto] items-center gap-3 py-2">
              <span className="text-center text-sm font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="min-w-0">
                <span className="block line-clamp-3 wrap-text font-medium">{r.name.replace(/\(.*\)$/, "").trim()}</span>
                <span className="mt-1 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <span className="block h-full rounded-full bg-lit" style={{ width: `${(r.salesRet / max) * 100}%` }} />
                  </span>
                  <span className="text-xs text-muted-foreground">{r.gu}</span>
                </span>
              </span>
              <span className="flex items-center gap-1">
                <span className="font-semibold tabular-nums">{pct(r.salesRet)}</span>
                <NaverLink query={`${r.gu} ${r.name.replace(/\(.*\)$/, "").trim()} 맛집`} label="" className="justify-center" />
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
