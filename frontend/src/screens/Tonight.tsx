// 손님 — "오늘 밤 어디 가지?"  다섯 탭: 오늘 밤 골목 · 핫플 · 축제 · 야경 · 늦게까지
// 기획: docs/product-plan.md §5.3 · 화면: docs/design-system.md §8.4
import { Box, CalendarDays, ChevronRight, Clock, Flame, Map as MapIcon, MapPin, MoonStar, PartyPopper, Search, Sparkles, Thermometer, TrainFront, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { Dot, Empty, NaverLink, OutLink, Page, Panel } from "@/app/bits";
import { PhotoCredit, PlacePhoto } from "@/app/PlacePhoto";
import { cn } from "@/lib/utils";
import { groups, openAtLeast, resolve, waiting } from "../lib/match";
import { hourLabel, pct } from "../lib/model";
import { distLabel, isEvening, latestHour, latestHourOn, lateSpot, nearbyEvents, nearbySpots, nightSource, walkMin, type NightSpot } from "../lib/nearby";
import { clock, leftLabel, LINE_COLOR, stationsNow, transitSource, type StationNow } from "../lib/transit";
import type { POI, ShopView } from "../twin/scene";
import { Alley3D } from "../ui/Alley3D";
import { demo, shopById } from "../store";
import { useSync } from "../sync";
import { hotspots, searchHotspots, useArea, useEvents, type CityEvent, type Hotspot, type Live } from "../useCity";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

const TABS = [
  { id: "alley", label: "오늘 밤", icon: MoonStar },
  { id: "hot", label: "핫플", icon: Flame },
  { id: "fest", label: "축제", icon: PartyPopper },
  { id: "night", label: "야경", icon: Sparkles },
  { id: "late", label: "늦게까지", icon: Clock },
] as const;
type TabId = (typeof TABS)[number]["id"];

// 탭은 주소에 남긴다: #/tonight?tab=fest&room=K7QX
function readTab(): TabId {
  const t = new URLSearchParams(location.hash.split("?")[1] ?? "").get("tab");
  return TABS.some((x) => x.id === t) ? (t as TabId) : "alley";
}
function writeTab(t: TabId) {
  const [path, q = ""] = location.hash.replace(/^#/, "").split("?");
  const p = new URLSearchParams(q);
  if (t === "alley") p.delete("tab");
  else p.set("tab", t);
  const s = p.toString();
  history.replaceState(null, "", `#${path}${s ? `?${s}` : ""}`);
}

export function Tonight() {
  const [tab, setTab] = useState<TabId>(readTab);
  const change = (t: TabId) => {
    setTab(t);
    writeTab(t);
  };
  return (
    <Page>
      <Tabs value={tab} onValueChange={(v) => change(v as TabId)}>
        <h1 className="sr-only">오늘 밤</h1>
        <TabsList className="sticky top-[4.5rem] z-20 mb-5 flex w-full md:self-start bg-card/90 shadow-lg shadow-background/60 backdrop-blur md:static md:w-auto md:shadow-none">
          {TABS.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id} className="px-2 sm:px-3 md:px-5">
              <Icon className="size-4" aria-hidden />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="alley"><AlleyTab /></TabsContent>
        <TabsContent value="hot"><HotTab /></TabsContent>
        <TabsContent value="fest"><FestTab /></TabsContent>
        <TabsContent value="night"><NightTab go={() => change("alley")} /></TabsContent>
        <TabsContent value="late"><LateTab go={() => change("alley")} /></TabsContent>
      </Tabs>
    </Page>
  );
}

// ── 탭 1. 오늘 밤 골목 ────────────────────────────────────────────────────
function AlleyTab() {
  const sync = useSync();
  const live = useLive();
  const pledges = sync.pledges;
  const now = resolve(pledges);
  const gs = groups(now);
  const [selected, setSelected] = useState<string | null>(null);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(720);
  const pendingHours = [...new Set(pledges.flatMap((p) => p.tiers.map((t) => t.until)))].filter((h) => waiting(pledges, now, h).length > 0);
  const [view, setView] = useState<"3d" | "map">("3d");
  const nowMs = useMinute();
  const { data: evData } = useEvents();
  const st = useMemo(() => stationsNow(nowMs), [nowMs]);
  // 3D에 보일 것 — 종류별 토글 + 역별 토글(기본: 가까운 두 역)
  const [show, setShow] = useState<Record<ShowKey, boolean>>({ shops: true, subway: true, event: true, night: true });
  const [stOn, setStOn] = useState<Set<string>>(() => new Set(stationsNow().slice(0, 2).map((x) => x.st.id)));
  const toggleSt = (id: string) => setStOn((cur) => {
    const next = new Set(cur);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const pois = useMemo(
    () => tonightPOIs(st.filter((x) => stOn.has(x.st.id)), evData?.events ?? [], nowMs).filter((p) => show[p.kind]),
    [st, stOn, evData, nowMs, show],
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

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight md:text-[28px]" aria-live="polite">
            삼청동 <span className="text-lit tabular-nums">{now.size}곳</span> 켜짐
          </p>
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
        <HomeWay st={st} on={stOn} toggle={view === "3d" && show.subway ? toggleSt : undefined} />
      </div>

      <div className="grid gap-4 lg:col-span-4">
        {live && <LiveStrip live={live} />}
        {gs.length === 0 && <Empty title="아직 켜진 곳이 없어요" />}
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
                        <span className="block truncate font-medium">{s.addr}</span>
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
      </div>
    </div>
  );
}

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
function tonightPOIs(st: StationNow[], events: CityEvent[], ms: number): POI[] {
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
      lines: [s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 300 ? ` · ${leftLabel(s.latest.left)} 남음` : ` ${s.latest.dest}행`}` : "오늘 막차 끝"],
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

type ShowKey = POI["kind"] | "shops";
const SHOW: { key: ShowKey; label: string; dot: string }[] = [
  { key: "shops", label: "같이 늦게 가게", dot: "bg-lit" },
  { key: "subway", label: "지하철 막차", dot: "bg-[#ef7c1c]" },
  { key: "event", label: "오늘 행사", dot: "bg-[#ff5fa2]" },
  { key: "night", label: "야경", dot: "bg-[#8fd3ff]" },
];

/** 집에 가는 길 — 가까운 역의 방향별 막차 (행선지마다 마지막 열차). toggle이 있으면 역 카드를 눌러 3D 표지판을 켜고 끈다 */
function HomeWay({ st, on, toggle }: { st: StationNow[]; on: Set<string>; toggle?: (id: string) => void }) {
  const best = st.filter((s) => s.latest).sort((a, b) => b.latest!.left - a.latest!.left)[0];
  return (
    <section aria-labelledby="h-home" className="mt-4 rounded-3xl border border-border bg-card p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="h-home" className="flex items-center gap-2 text-[17px] font-semibold"><TrainFront className="size-4 text-muted-foreground" aria-hidden /> 집에 가는 길</h2>
        <span className="text-xs text-muted-foreground">{transitSource.split(" · ")[0]}</span>
      </div>
      {best ? (
        <p className="mb-3 text-[15px]">
          가장 늦게 타는 막차 <b className="text-lit tabular-nums">{clock(best.latest!.t)}</b> — {best.st.name}역 {best.latest!.dest}행
          {best.latest!.left <= 300 && <span className="text-muted-foreground"> · {leftLabel(best.latest!.left)} 남음</span>}
        </p>
      ) : (
        <p className="mb-3 text-[15px]">오늘 막차가 모두 끝났어요 — 심야버스·택시를 이용하세요</p>
      )}
      <ul className="grid gap-3 md:grid-cols-3">
        {st.map((s) => (
          <li key={s.st.id} className={cn("rounded-2xl bg-secondary p-3", toggle && on.has(s.st.id) && "ring-1 ring-foreground/30")}>
            <p className="flex items-center gap-2 font-semibold">
              <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[s.st.line] }}>{s.st.line}</span>
              {s.st.name}역
              <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">걸어서 {s.walk}분</span>
            </p>
            {toggle && (
              <button
                type="button"
                aria-pressed={on.has(s.st.id)}
                onClick={() => toggle(s.st.id)}
                className={cn("press mt-2 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold", on.has(s.st.id) ? "border-foreground/30 bg-background/60" : "border-border text-muted-foreground")}
              >
                <Box className="size-3.5" aria-hidden /> {on.has(s.st.id) ? "3D에 표시 중" : "3D에 표시"}
              </button>
            )}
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
      <p className="mt-2 text-xs text-muted-foreground">행선지마다 마지막 열차 · 평일·토·휴일 시간표 (공휴일은 반영 안 됨)</p>
    </section>
  );
}

function LiveStrip({ live }: { live: Live }) {
  return (
    <section aria-label={live.area.name} className="overflow-hidden rounded-3xl border border-border bg-card">
      <div className="relative">
        <PlacePhoto code={live.area.code} cat="발달상권" className="aspect-[16/7] w-full" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-5 pb-2">
          <h2 className="text-xl font-bold tracking-tight">{live.area.name}</h2>
          <span className="text-xs text-muted-foreground">{`${live.source === "live" ? "실시간" : "스냅샷"} ${liveTime(live.at)}`}</span>
        </div>
      </div>
      <div className="px-5 pb-5">
      <PhotoCredit code={live.area.code} cat="발달상권" className="pt-1 pb-3 text-right text-muted-foreground/80" />
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat icon={<Users className="size-4" />} k="혼잡" v={<Congest level={live.congest} />} />
        <Stat icon={<Flame className="size-4" />} k="결제" v={live.cmrcl?.level ?? "—"} />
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

// ── 탭 2. 핫플 ────────────────────────────────────────────────────────────
const CATS = ["관광특구", "고궁·문화유산", "인구밀집지역", "발달상권", "공원"] as const;
const RECENT_KEY = "gatchi-late-recent-hot";

function HotTab() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(() => recent()[0] ?? "POI066");
  const detailRef = useRef<HTMLDivElement>(null);
  const results = useMemo(() => {
    const base = q.trim() ? searchHotspots(q) : hotspots;
    return cat ? base.filter((h) => h.cat === cat) : base;
  }, [q, cat]);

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
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="분류">
          {CATS.map((c) => (
            <Toggle key={c} pressed={cat === c} onPressedChange={(on) => setCat(on ? c : null)} className="h-11 rounded-full border border-border px-4 text-sm font-medium data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              {c}
            </Toggle>
          ))}
        </div>
        <p className="mt-3 mb-1 text-xs text-muted-foreground" aria-live="polite">
          {results.length}곳 · 서울 실시간 도시데이터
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
                  <span className="block truncate font-semibold">{h.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{h.cat}</span>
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
            <Stat icon={<Flame className="size-4" />} k="결제" v={data.cmrcl?.level ?? "—"} />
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
  const list = all.filter((e) => (!festOnly || e.festival) && (!freeOnly || e.free) && (gu === "전체" || e.gu === gu));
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
        {list.slice(0, 60).map((e) => <EventCard key={e.id} e={e} />)}
      </ul>
      {list.length > 60 && <p className="mt-3 text-sm text-muted-foreground">외 {list.length - 60}개 — 자치구로 좁혀 보세요</p>}
    </div>
  );
}

function EventCard({ e }: { e: CityEvent }) {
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
      <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{e.gu} · {e.place}</span></p>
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
  const all = useMemo(() => nearbySpots(), []);
  const list = all.filter(({ item: s }) => (!cat || s.cat === cat) && (!lateOnly || lateSpot(s)) && (!freeOnly || s.free));
  // 오늘 밤 코스: 골목에서 가장 가까운 '밤에도 여는' 야경명소 → 근처 오늘 행사 → 같이 늦게 골목
  const spot = all.find(({ item }) => lateSpot(item));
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
        <span className="text-xs text-muted-foreground">{nightSource} · 삼청동 골목에서 가까운 순</span>
      </div>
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
        {list.map(({ item, m }) => <NightCard key={item.id} s={item} m={m} />)}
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
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{sub}</span>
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

function NightCard({ s, m }: { s: NightSpot; m: number }) {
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
        <ul className="mt-2 grid gap-1 text-sm">
          <li className="flex gap-1.5"><Clock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2">{s.hours || "운영시간 정보 없음"}</span></li>
          {s.subway && <li className="flex gap-1.5"><TrainFront className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{s.subway}</span></li>}
          <li className="flex gap-1.5 tabular-nums"><MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />삼청동 골목에서 {distLabel(m)}</li>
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
                <span className="block truncate font-medium">{r.name.replace(/\(.*\)$/, "").trim()}</span>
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
