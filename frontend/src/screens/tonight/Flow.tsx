// 일반 사용자 '오늘 밤' 흐름 — 0 집 묻기 → 1 지역 고르기 → 2 지역 추천 → 3 상권 지도/3D → 4 막차
// 주소: #/tonight · ?area=POI066|my|samcheong · &spot=<상권 코드>. 뒤로 가기가 한 단계씩 되돌린다.
// 묻는 화면에는 마스코트 반디가 나와 말풍선으로 묻는다. 기획: docs/screens.md §5.0
import { ArrowLeft, CalendarDays, ChevronDown, ChevronRight, Clock, ExternalLink, Flame, Ticket, LocateFixed, MapPin, MoonStar, PartyPopper, Search, TrainFront, Utensils } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Ask } from "@/app/Ask";
export { Ask };
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { Mascot, type Pose } from "@/app/Mascot";
import { PhotoCredit, PlacePhoto } from "@/app/PlacePhoto";
import { Dot, NaverLink } from "@/app/bits";
import { cn } from "@/lib/utils";
import { fairSort } from "../../lib/fair";
import { hotList, litAlleysNear, nearbyLate, recommend, SAMCHEONG_CD, type Area, type Spot } from "../../lib/area";
import { locate, howFar, useGeo } from "../../lib/geo";
import { homeLater, setHome, useHome } from "../../lib/home";
import { resolve } from "../../lib/match";
import { pct } from "../../lib/model";
import { eveningToday, isEvening, kstDow, kstMonthDay, latestHourOn, lateSpot, meters, timeOn, nearbyEvents, nearbySpots, nightSpots, type LatLon, type NightSpot } from "../../lib/nearby";
import { area3dAt, areas3d } from "../../twin/areas";

/** 지역(핫플 코드 또는 가운데 좌표)에 3D가 있나 */
const area3dOf = (a: Area) => areas3d.find((x) => x.code === a.code) ?? area3dAt(a.center);
import type { POI, ShopView } from "../../twin/scene";
import { Alley3D } from "../../ui/Alley3D";
import { search } from "../../lib/search";
import { clock, leftLabel, LINE_COLOR, type RouteResult, type StationNow } from "../../lib/transit";
import { EAT_DEFAULT, lastOrder } from "../../lib/lastOrder";
import { spotPOIs } from "../../twin/pois";
import { href, useSync } from "../../sync";
import type { CityEvent } from "../../useCity";
import { useWidth } from "../../ui/useWidth";
import { AreaCard, NearRow } from "../Tonight";
import { DestPicker, RouteBox } from "./train";

const go = (room: string | null, where?: { area?: string | null; spot?: string | null }) => {
  location.hash = href("/tonight", room, null, where);
};

// ── 반디가 묻는 말풍선 ─────────────────────────────────────────────────
/** 0. 집 묻기 — 가까운 지하철역. 이 기기에만 저장, '나중에' 가능 */
export function HomeAsk({ compact = false, why }: { compact?: boolean; why?: string }) {
  return (
    <Ask pose="wave" compact={compact} title="집이 어디세요?">
      <p className="mt-1 text-[15px] text-muted-foreground">
        {why ?? "집 근처 지하철역을 알려 주시면, 오늘 밤 어디서든 집 방향 막차를 계산해 드릴게요."}
      </p>
      <div className="mt-3">
        <DestPicker value="" onPick={(d) => d && setHome(d)} autoFocus={!compact} />
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>이 기기에만 저장하고 서버로 보내지 않아요</span>
        {!compact && (
          <Button variant="ghost" size="sm" className="h-11 rounded-full px-4 text-sm" onClick={homeLater}>
            나중에
          </Button>
        )}
      </p>
    </Ask>
  );
}

/** 집 한 줄 — "집 연신내역 · 바꾸기". 집으로 계산하는 곳(막차·마지막 주문) 바로 옆에 둔다 */
export function HomeLine() {
  const { home } = useHome();
  const [edit, setEdit] = useState(false);
  if (edit || !home)
    return edit ? (
      <div className="rounded-3xl border border-border bg-card p-4">
        <DestPicker value="" onPick={(d) => { if (d) setHome(d); setEdit(false); }} autoFocus />
        <Button variant="ghost" size="sm" className="mt-2 h-11 rounded-full" onClick={() => setEdit(false)}>닫기</Button>
      </div>
    ) : (
      <button type="button" onClick={() => setEdit(true)} className="press flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <TrainFront className="size-4 shrink-0" aria-hidden /> 집을 정하면 막차를 집 방향으로 알려 드려요 <b className="text-foreground">정하기</b>
      </button>
    );
  return (
    <p className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      <TrainFront className="size-4 shrink-0" aria-hidden /> 집 <b className="text-foreground">{home}역</b>
      <button type="button" onClick={() => setEdit(true)} className="press min-h-11 px-1 font-semibold text-foreground underline underline-offset-4">바꾸기</button>
    </p>
  );
}

/** 단계 표시 + 한 단계 뒤로 */
export function FlowBar({ step, back, backLabel }: { step: 1 | 2 | 3 | 4; back?: string; backLabel?: string }) {
  const steps = ["지역", "추천", "지도", "막차"];
  return (
    <nav aria-label="오늘 밤 단계" className="mb-3 flex flex-wrap items-center justify-between gap-2">
      {back ? (
        <a href={back} className="press -ml-2 flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {backLabel}
        </a>
      ) : <span />}
      <ol className="flex items-center gap-1 text-xs text-muted-foreground">
        {steps.map((s, i) => (
          <li key={s} aria-current={i + 1 === step ? "step" : undefined} className={cn("rounded-full px-2 py-1", i + 1 === step ? "bg-foreground font-semibold text-background" : i + 1 < step && "text-foreground")}>
            {i + 1} {s}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// ── 1. 지역 고르기 ─────────────────────────────────────────────────────
export function PickArea({ events, soon = [] }: { events: CityEvent[]; soon?: CityEvent[] }) {
  const sync = useSync();
  const geo = useGeo();
  const [want, setWant] = useState(false);
  const [browse, setBrowse] = useState(false);
  useEffect(() => {
    if (want && geo.status === "on") go(sync.room, { area: "my" });
  }, [want, geo.status, sync.room]);
  const near = () => {
    setWant(true);
    if (geo.status === "on") go(sync.room, { area: "my" });
    else locate();
  };
  const note =
    !want ? null
    : geo.status === "asking" ? "위치 확인 중…"
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요 — 핫플 둘러보기로 골라 주세요"
    : geo.status === "unavailable" ? "위치를 찾지 못했어요 — 핫플 둘러보기로 골라 주세요"
    : geo.status === "outside" ? "서울 밖이에요 — 핫플 둘러보기로 골라 주세요"
    : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <FlowBar step={1} />
      <Ask pose="map" title="오늘 밤 어디로 가 볼까요?">
        <p className="mt-1 text-[15px] text-muted-foreground">내 위치 근처를 보거나, 핫플을 둘러보고 골라 주세요.</p>
      </Ask>
      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
        <button type="button" onClick={near} disabled={geo.status === "asking"} className="press flex min-h-20 min-w-0 items-center gap-3 rounded-3xl border border-border bg-card px-4 text-left hover:bg-accent">
          <LocateFixed className="size-6 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block text-lg font-bold">내 위치로</span>
            <span className="block wrap-text text-sm text-muted-foreground">가까운 행사·야경·상권</span>
          </span>
        </button>
        <button type="button" aria-expanded={browse} aria-controls="hot-browse" onClick={() => setBrowse((v) => !v)} className={cn("press flex min-h-20 min-w-0 items-center gap-3 rounded-3xl border bg-card px-4 text-left hover:bg-accent", browse ? "border-foreground/40" : "border-border")}>
          <Flame className="size-6 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block text-lg font-bold">핫플 둘러보기</span>
            <span className="block wrap-text text-sm text-muted-foreground">핫플 121곳 · 오늘 행사</span>
          </span>
        </button>
      </div>
      {note && <p className="text-sm text-muted-foreground" aria-live="polite">{note}</p>}
      {browse && <HotBrowse events={events} soon={soon} />}
    </div>
  );
}

const WEEK = "일월화수목금토";
/** "2026-12-20" → 요일(0=일) · 월일 · "12.20(일)" */
const dowOf = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const mdOf = (d: string) => ({ m: +d.slice(5, 7), d: +d.slice(8, 10) });
const dayLabel = (d: string) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}(${WEEK[dowOf(d)]})`;
/** 22 → "22시", 19.5 → "19:30", 24.5 → "새벽 0:30" */
const hourText = (h: number) => {
  const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60);
  return `${h >= 24 ? "새벽 " : ""}${mm ? `${hh}:${String(mm).padStart(2, "0")}` : `${hh}시`}`;
};

/** 펼친 행사 — 기간·시간·요금·장소, 원문 링크, 가장 가까운 핫플의 근처 상권으로 */
function EventDetail({ id, e, today, hot, room }: { id: string; e: CityEvent; today: boolean; hot?: { code: string; name: string }; room: string | null }) {
  // 오늘이면 오늘(요일·날짜)에 해당하는 시간 토막만 — "점등식 11. 27."처럼 지난 날짜 토막은 뺀다
  const time = today ? timeOn(e.time, kstDow(), kstMonthDay()) ?? e.time : e.time;
  const [imgOk, setImgOk] = useState(true);
  const day = (d: string) => d.slice(5).replace("-", ".");
  const period = e.start === e.end ? day(e.start) : `${day(e.start)}~${day(e.end)}`;
  return (
    <div id={id} className="px-3 pt-1 pb-3">
      {e.img && imgOk && (
        <div className="mb-3 aspect-[16/9] overflow-hidden rounded-2xl bg-background">
          <img src={e.img} alt="" loading="lazy" onError={() => setImgOk(false)} className="size-full object-cover" />
        </div>
      )}
      <p className="text-xs font-semibold text-muted-foreground">{e.cat.replace(/^축제-/, "축제 · ")}{e.free ? " · 무료" : ""}</p>
      <ul className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
        <li className="flex min-w-0 items-start gap-1.5"><CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="tabular-nums">{period}</span></li>
        {time && <li className="flex min-w-0 items-start gap-1.5"><Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-3 wrap-text">{today ? "오늘 " : ""}{time}</span></li>}
        <li className="flex min-w-0 items-start gap-1.5"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{e.gu} · {e.place}</span></li>
        {!e.free && e.fee && <li className="flex min-w-0 items-start gap-1.5"><Ticket className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{e.fee}</span></li>}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {hot && (
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <a href={href("/tonight", room, null, { area: hot.code })}>{hot.name} 근처 상권 보러가기 <ChevronRight className="size-4" aria-hidden /></a>
          </Button>
        )}
        {e.url && (
          <a href={e.url} target="_blank" rel="noreferrer noopener" className="press flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:text-foreground">
            행사 자세히 <ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(새 창)</span>
          </a>
        )}
      </div>
    </div>
  );
}

/** 펼친 야경 명소 — 사진·운영시간·요금·주소, 근처 상권으로 */
function NightDetail({ id, n, hot, room }: { id: string; n: NightSpot; hot?: { code: string; name: string }; room: string | null }) {
  return (
    <div id={id} className="px-3 pt-1 pb-3">
      <div className="mb-1 overflow-hidden rounded-2xl"><PlacePhoto code={n.id} cat={n.cat} className="aspect-[16/9] w-full" /></div>
      <PhotoCredit code={n.id} cat={n.cat} className="mb-2 text-muted-foreground/80" />
      <p className="text-xs font-semibold text-muted-foreground">{n.cat}{n.free ? " · 무료" : ""}</p>
      <ul className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
        <li className="flex min-w-0 items-start gap-1.5"><Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-3 wrap-text">{n.hours}</span></li>
        <li className="flex min-w-0 items-start gap-1.5"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{n.addr}</span></li>
        {n.subway && <li className="flex min-w-0 items-start gap-1.5"><TrainFront className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{n.subway}</span></li>}
        {!n.free && n.fee && <li className="flex min-w-0 items-start gap-1.5"><Ticket className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="line-clamp-2 wrap-text">{n.fee}</span></li>}
      </ul>
      {n.desc && <p className="mt-2 line-clamp-3 wrap-text text-sm text-muted-foreground">{n.desc}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {hot && (
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <a href={href("/tonight", room, null, { area: hot.code })}>{hot.name} 근처 상권 보러가기 <ChevronRight className="size-4" aria-hidden /></a>
          </Button>
        )}
        {n.url && (
          <a href={n.url} target="_blank" rel="noreferrer noopener" className="press flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:text-foreground">
            자세히 <ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(새 창)</span>
          </a>
        )}
      </div>
    </div>
  );
}

/** 핫플 둘러보기 — 검색 + 오늘 행사가 많은 곳 먼저, 오늘 저녁 행사(누르면 가장 가까운 핫플로) */
function HotBrowse({ events, soon }: { events: CityEvent[]; soon: CityEvent[] }) {
  const sync = useSync();
  const [q, setQ] = useState("");
  // 검색칸을 누르면 핫플 목록, 아니면 오늘 저녁 행사 (닫기 · Esc로 돌아간다)
  const [finding, setFinding] = useState(false);
  const [more, setMore] = useState(false);
  // 펼친 행사 하나 — 누르면 상세 + 근처 상권 보러가기
  const [open, setOpen] = useState<string | null>(null);
  // 아래 목록 — 오늘 저녁 행사 · 야경 보기 좋은 곳 (둘 다 누르면 자세히 → 근처 상권)
  const [kind, setKind] = useState<"event" | "night">("event");
  const [moreNight, setMoreNight] = useState(false);
  const night = useMemo(() => fairSort(nightSpots, (n) => (lateSpot(n) ? 1 : 0), (n) => n.id, 1), []);
  const all = useMemo(() => hotList(events), [events]);
  const hits = q.trim() ? search(q, all.map((x) => ({ ...x.h, n: x.n })), 12).map((h) => ({ h, n: h.n })) : all.slice(0, more ? all.length : 10);
  // 오늘 저녁 — 오늘(요일·날짜) 19시를 넘겨서까지 하는 것, 시간을 모르면 축제만
  const evening = useMemo(() => events.filter((e) => typeof e.lat === "number" && eveningToday(e)).slice(0, 8), [events]);
  // 곧 열려요 — 7일 안에 시작하고, 시작하는 날 저녁에 갈 수 있는 것
  const upcoming = useMemo(
    () => soon.filter((e) => typeof e.lat === "number" && eveningToday(e, dowOf(e.start), mdOf(e.start))).slice(0, 6),
    [soon],
  );
  const nearestHot = (p: LatLon) => all.map((x) => ({ x, m: meters(p, { lat: x.h.lat!, lon: x.h.lon! }) })).sort((a, b) => a.m - b.m)[0]?.x.h;
  const close = () => { setFinding(false); setQ(""); setMore(false); };
  const evRow = (e: CityEvent, today: boolean) => {
    const h = nearestHot({ lat: e.lat!, lon: e.lon! });
    const on = open === e.id;
    const end = today ? latestHourOn(e.time, kstDow(), kstMonthDay()) : null;
    // "10:00~22:00" → 22시까지, "금요일 19:30"(공연 시작) → 19:30
    const ranged = today && /~|까지/.test(timeOn(e.time, kstDow(), kstMonthDay()) ?? "");
    const when = today ? (end != null ? `오늘 ${hourText(end)}${ranged ? "까지" : ""}` : "오늘") : (e.start === e.end ? dayLabel(e.start) : `${dayLabel(e.start)}부터`);
    return (
      <li key={e.id} className={cn("rounded-2xl", on && "bg-secondary")}>
        <button type="button" aria-expanded={on} aria-controls={`ev-${e.id}`} onClick={() => setOpen(on ? null : e.id)} className="press flex min-h-12 w-full items-center gap-2 rounded-2xl px-3 py-1.5 text-left hover:bg-accent">
          <span className="min-w-0 flex-1">
            <span className="block line-clamp-2 wrap-text font-medium">{e.title}</span>
            <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{when}</b> · {e.place}{h ? ` · ${h.name} 근처` : ""}</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} aria-hidden />
        </button>
        {on && <EventDetail id={`ev-${e.id}`} e={e} today={today} hot={h} room={sync.room} />}
      </li>
    );
  };
  return (
    <section id="hot-browse" aria-labelledby="h-hotb" className="rounded-3xl border border-border bg-card p-4 md:p-5">
      <h2 id="h-hotb" className="sr-only">핫플 둘러보기</h2>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => { setQ(e.target.value); setFinding(true); }}
            onFocus={() => setFinding(true)}
            onKeyDown={(e) => { if (e.key === "Escape") { close(); e.currentTarget.blur(); } }}
            placeholder="핫플 이름 — 예: 홍대"
            aria-label="핫플 찾기 (초성도 돼요)"
            aria-expanded={finding}
            aria-controls="hot-list"
            className="h-12 rounded-full bg-secondary pl-12 text-base"
          />
        </div>
        {finding && (
          <Button variant="ghost" className="h-12 shrink-0 rounded-full px-4 text-muted-foreground" onClick={close}>닫기</Button>
        )}
      </div>
      {finding ? (
        <>
          <ul id="hot-list" className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1 sm:grid-cols-2">
            {hits.map(({ h, n }) => (
              <li key={h.code}>
                <a href={href("/tonight", sync.room, null, { area: h.code })} className="press flex min-h-12 items-center gap-2 rounded-2xl px-3 py-1.5 hover:bg-accent">
                  <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-text font-medium">{h.name}</span>
                    <span className="block text-xs text-muted-foreground">{h.cat}</span>
                  </span>
                  {n > 0 && <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold tabular-nums">행사 {n}</span>}
                </a>
              </li>
            ))}
          </ul>
          {q.trim() && hits.length === 0 && <p className="mt-3 px-1 text-sm text-muted-foreground">맞는 핫플이 없어요. 다른 이름이나 초성으로 찾아 보세요.</p>}
          {!q.trim() && !more && (
            <Button variant="ghost" className="mt-1 h-11 w-full rounded-full text-muted-foreground" onClick={() => setMore(true)}>핫플 {all.length}곳 모두 보기</Button>
          )}
        </>
      ) : (
        <>
          <div role="group" aria-label="아래 목록" className="mt-3 mb-2 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
            {([["event", "오늘 저녁 행사", PartyPopper], ["night", "야경 보기 좋은 곳", MoonStar]] as const).map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setOpen(null); }} className={cn("press flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold", kind === k ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4 shrink-0" aria-hidden /><span className="wrap-text">{label}</span>
              </button>
            ))}
          </div>
          <p className="mb-1 px-1 text-xs text-muted-foreground">누르면 자세히 — 그 근처 늦게까지 하는 상권으로 갈 수 있어요</p>
          {kind === "night" ? (
            <>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                {(moreNight ? night : night.slice(0, 8)).map((n) => {
                  const h = nearestHot(n);
                  const on = open === n.id;
                  return (
                    <li key={n.id} className={cn("rounded-2xl", on && "bg-secondary")}>
                      <button type="button" aria-expanded={on} aria-controls={`nv-${n.id}`} onClick={() => setOpen(on ? null : n.id)} className="press flex min-h-12 w-full items-center gap-2 rounded-2xl px-3 py-1.5 text-left hover:bg-accent">
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 wrap-text font-medium">{n.name}</span>
                          <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{lateSpot(n) ? "밤에도 열어요" : n.hours.slice(0, 24)}{h ? ` · ${h.name} 근처` : ""}</span>
                        </span>
                        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} aria-hidden />
                      </button>
                      {on && <NightDetail id={`nv-${n.id}`} n={n} hot={h} room={sync.room} />}
                    </li>
                  );
                })}
              </ul>
              {!moreNight && night.length > 8 && (
                <Button variant="ghost" className="mt-1 h-11 w-full rounded-full text-muted-foreground" onClick={() => setMoreNight(true)}>야경 명소 {night.length}곳 모두 보기</Button>
              )}
            </>
          ) : (
            <>
              <h4 className="mt-1 mb-1 px-1 text-sm font-semibold">오늘 저녁</h4>
              {evening.length ? (
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">{evening.map((e) => evRow(e, true))}</ul>
              ) : (
                <p className="px-1 text-sm text-muted-foreground">오늘 저녁에 하는 행사가 없어요. 야경 보기 좋은 곳을 보거나 위 검색칸을 눌러 핫플을 골라 보세요.</p>
              )}
              {upcoming.length > 0 && (
                <>
                  <h4 className="mt-4 mb-1 px-1 text-sm font-semibold">곧 열려요 <span className="font-normal text-muted-foreground">· 7일 안에 시작</span></h4>
                  <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">{upcoming.map((e) => evRow(e, false))}</ul>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

// ── 2. 지역 추천 · 3. 상권 지도 · 4. 막차 ────────────────────────────────────
export function AreaView({ area, spot, events, st, route }: { area: Area; spot: Spot | null; events: CityEvent[]; st: StationNow[]; route: RouteResult | null }) {
  const sync = useSync();
  const back = spot ? href("/tonight", sync.room, null, { area: area.key }) : href("/tonight", sync.room, null);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
      <div className="min-w-0 lg:col-span-12">
        <FlowBar step={spot ? 3 : 2} back={back} backLabel={spot ? `${area.name} 추천` : "지역 바꾸기"} />
        <p className="text-2xl font-bold tracking-tight md:text-[28px]">{spot ? spot.name : area.name}</p>
        {spot && <p className="text-sm text-muted-foreground">{area.name} 근처 · {spot.gu} {spot.dong}</p>}
      </div>
      {!spot && <LitNear center={area.center} />}
      <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-7", !spot && "order-2 lg:order-none")}>
        {spot ? (
          <SpotView areaKey={area.key} center={spot} spot={spot} events={events} st={st} route={route} />
        ) : (
          <>
            {area3dOf(area) && <SpotView areaKey={area.key} center={area.center} spot={null} events={events} st={st} route={route} />}
            {area.code && <AreaCard code={area.code} />}
          </>
        )}
      </div>
      <div className={cn("min-w-0 lg:col-span-5", !spot && "order-1 lg:order-none")}>
        <AreaRecs area={area} events={events} current={spot?.cd} />
      </div>
    </div>
  );
}

/** 고른 지역 근처에 같이 늦게 켜진 골목이 있으면 맨 위에 (불빛 색 = 같이 늦게) */
function LitNear({ center }: { center: LatLon }) {
  const sync = useSync();
  const near = useMemo(() => litAlleysNear(center), [center]);
  // 약속은 지금 삼청동 시범 골목 가게뿐이라 켜진 가게 수 = 성립한 약속 수
  const lit = resolve(sync.pledges).size;
  if (!near.length) return null;
  return (
    <ul aria-label="이 근처 같이 늦게 켜진 골목" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 lg:col-span-12">
      {near.map(({ item: a, m }) => (
        <li key={a.key}>
          <a href={href("/tonight", sync.room, null, { area: a.key })} className="press flex min-h-16 min-w-0 items-center gap-3 rounded-3xl border border-lit/40 bg-lit-soft/30 px-4 py-3 hover:border-lit">
            <Dot className="bg-lit" />
            <span className="min-w-0 flex-1">
              <span className="block wrap-text font-semibold">이 근처 오늘 늦게까지 여는 골목 · {a.name.replace(/ 골목$/, "")} <span className="text-lit tabular-nums">{lit}곳</span></span>
              <span className="block wrap-text text-sm text-muted-foreground">{howFar(m)} · 사장님들이 오늘 늦게까지 열기로 한 가게를 3D로 봐요</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** 늦게까지 하는 상권 — 처음에 보이는 수 */
const LATE_FIRST = 5;

/** 2. 지역 추천 — 오늘 행사 · 야경 명소 · 늦게까지 붐비는 상권(누르면 3단계) */
export function AreaRecs({ area, events, current }: { area: Area; events: CityEvent[]; current?: string }) {
  const sync = useSync();
  const rec = useMemo(() => recommend(area, events), [area, events]);
  const [moreLate, setMoreLate] = useState(false);
  const late = moreLate ? rec.late : rec.late.slice(0, LATE_FIRST);
  const spotHref = (cd: string) => (cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: area.key, spot: cd }));
  return (
    <section aria-labelledby="h-recs" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-recs" className="text-[17px] font-semibold">{area.name} 오늘 밤 추천</h2>
      <h3 className="mt-4 mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground"><Utensils className="size-4" aria-hidden /> 늦게까지 하는 상권 — 밤에 매출이 많이 남는 순, 누르면 지도</h3>
      {rec.late.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {late.map(({ item: s, m }) => (
            <li key={s.cd}>
              <a href={spotHref(s.cd)} aria-current={current === s.cd ? "page" : undefined} className={cn("press flex min-h-14 w-full items-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-left hover:bg-accent", current === s.cd && "ring-2 ring-foreground/40")}>
                <span className="min-w-0 flex-1">
                  <span className="block line-clamp-2 wrap-text font-medium">{s.name}{s.cd === SAMCHEONG_CD ? <span className="ml-1.5 rounded-full border border-lit/50 px-1.5 text-[11px] font-semibold text-lit">같이 늦게 · 3D</span> : area3dAt(s) && <span className="ml-1.5 rounded-full border border-border px-1.5 text-[11px] font-semibold text-muted-foreground">3D</span>}</span>
                  <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">밤에 남는 매출 {pct(s.salesRet)} · 외식 {s.stores}곳 · {howFar(m)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {rec.late.length > LATE_FIRST && !moreLate && (
        <Button variant="ghost" className="mt-1 h-11 w-full rounded-full text-muted-foreground" onClick={() => setMoreLate(true)}>늦게까지 하는 상권 {rec.late.length}곳 모두 보기</Button>
      )}
      {!rec.late.length && (
        <p className="text-sm text-muted-foreground">근처에 분석한 저녁 외식 상권이 없어요.</p>
      )}
      <h3 className="mt-4 mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground"><PartyPopper className="size-4" aria-hidden /> 오늘 행사</h3>
      {rec.events.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {rec.events.map(({ item: e, m }) => (
            <NearRow key={e.id} k={e.festival ? "축제" : isEvening(e) ? "저녁" : "행사"} title={e.title} sub={`${e.place} · ${howFar(m)}`} href={e.url} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">오늘 근처 행사는 없어요.</p>
      )}
    </section>
  );
}

/** 3·4. 상권 둘레 지도 + 막차 */
/** 3·4. 상권(또는 지역 가운데) 지도 — 3D가 있으면 3D, 없으면 2D + 지하철 막차 */
function SpotView({ areaKey, center, spot, events, st, route }: { areaKey: string; center: LatLon; spot: Spot | null; events: CityEvent[]; st: StationNow[]; route: RouteResult | null }) {
  const { home } = useHome();
  const [train, setTrain] = useState(false);
  const a3 = area3dAt(center);
  const map2d = spot ? <AroundMap areaKey={areaKey} center={spot} spot={spot} events={events} st={train ? st : []} route={route} /> : null;
  const pois = useMemo(() => spotPOIs(center, events, train ? st : [], route), [center, events, train, st, route]);
  const noViews = useMemo(() => new Map<string, ShopView>(), []);
  return (
    <>
      {spot && <SpotClock spot={spot} home={home} route={route} />}
      <section aria-label="상권 지도" className="rounded-3xl border border-border bg-card p-3 md:p-4">
        {spot ? (
          <p className="px-1 text-sm text-muted-foreground tabular-nums">
            밤(21~24시)에 남는 매출 <b className="text-foreground">{pct(spot.salesRet)}</b> · 사람 {pct(spot.popRet)} · 외식 점포 {spot.stores}곳
          </p>
        ) : (
          <p className="px-1 text-sm text-muted-foreground">늦게까지 하는 상권을 누르면 그곳으로 날아가요</p>
        )}
        {a3 ? (
          <Alley3D key={a3.key} area={a3.key} areaName={a3.name} focus={center} views={noViews} pois={pois} shops={false} selected={null} onPick={() => {}} className="mt-2 h-[420px] md:h-[500px]" fallback={map2d} />
        ) : (
          map2d
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="지도에 보일 것">
          <Toggle pressed={train} onPressedChange={setTrain} className="h-11 gap-1.5 rounded-full border border-border px-4 text-sm font-semibold text-muted-foreground data-[state=on]:border-foreground/40 data-[state=on]:bg-secondary data-[state=on]:text-foreground">
            <TrainFront className="size-4" aria-hidden /> 지하철 막차
          </Toggle>
          <NaverLink query={spot?.name ?? a3?.name ?? ""} label="네이버 지도" />
        </div>
        <p className="mt-1 px-1 text-xs text-muted-foreground">
          {a3 ? `${a3.name} 둘레 900m 실제 건물·지형·도로 3D · 표지판: 오늘 행사·야경${train ? "·지하철 막차" : ""}` : "반경 1.2km · 점선 원 500m·1km · 3D는 핫플 8곳과 같이 늦게 골목(삼청동)에서 볼 수 있어요"}
        </p>
      </section>
      {train && (home ? route && <TrainList st={st} route={route} center={center} /> : <HomeAsk compact why="막차를 집 방향으로 보려면 집 근처 역을 알려 주세요." />)}
    </>
  );
}

/**
 * 3. 이 상권에서 — 집 가는 막차와 마지막 주문 추천 (lib/lastOrder.ts).
 * 상권엔 가게별 마감이 없어 막차 기준만, 먹는 시간은 외식 평균(가정)
 */
function SpotClock({ spot, home, route }: { spot: Spot; home: string | null; route: RouteResult | null }) {
  // route는 1분마다 새로 계산된다 → 같이 다시 계산
  const lo = useMemo(() => (home ? lastOrder({ lat: spot.lat, lon: spot.lon, kind: "기타 외식" }, null, home) : null), [spot, home, route]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = lo?.route;
  return (
    <section aria-labelledby="h-spot-clock" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-spot-clock" className="flex items-center gap-2 font-semibold"><Clock className="size-4 text-muted-foreground" aria-hidden /> {spot.name}에서 오늘 밤</h2>
      {!home ? (
        <p className="mt-2 text-sm text-muted-foreground">집을 정하면 여기서 집 가는 막차와 마지막 주문 시각을 알려 드려요.</p>
      ) : !lo || !r ? (
        <p className="mt-2 text-sm text-muted-foreground">오늘 여기서 집({home})까지 가는 막차가 끊겼어요.</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-2xl bg-secondary px-4 py-3">
              <dt className="text-xs text-muted-foreground">마지막 주문 추천</dt>
              <dd className={cn("text-[28px] leading-tight font-bold tabular-nums", lo.left < 0 && "text-muted-foreground line-through")}>{lo.clock}</dd>
              <dd className="text-xs text-muted-foreground tabular-nums">{lo.left < 0 ? "이미 지났어요" : `${leftLabel(lo.left)} 남았어요`}</dd>
            </div>
            <div className="min-w-0 rounded-2xl bg-secondary px-4 py-3">
              <dt className="text-xs text-muted-foreground">집 가는 막차</dt>
              <dd className="text-[28px] leading-tight font-bold tabular-nums">{clock(r.train.t)}</dd>
              <dd className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
                <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[r.from.st.line] ?? "#777" }}>{r.from.st.line}</span>
                <span className="wrap-text">{r.from.st.name}역{r.via ? ` → ${r.via.name} 환승` : ""}</span>
              </dd>
            </div>
          </dl>
          <p className="mt-2 wrap-text text-sm text-muted-foreground">
            <b className="text-foreground tabular-nums">{lo.leave}</b>엔 나서기 — {r.from.st.name}역까지 걸어서 {r.from.walk}분 + 여유 5분.
            마지막 주문 = 나설 시각 − 다 먹기까지 {EAT_DEFAULT}분(가정, 외식 평균).
          </p>
        </>
      )}
      <div className="mt-1 border-t border-border pt-1"><HomeLine /></div>
    </section>
  );
}

/** 4. 막차 — 집까지 가장 늦게 나서도 되는 길 + 근처 역 막차 */
function TrainList({ st, route, center }: { st: StationNow[]; route: RouteResult; center: LatLon }) {
  return (
    <section aria-labelledby="h-spot-train" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-spot-train" className="flex items-center gap-2 font-semibold"><TrainFront className="size-4 text-muted-foreground" aria-hidden /> 집에 가는 막차</h2>
      <RouteBox route={route} center={center} />
      <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
        {st.map((s) => (
          <li key={s.st.id} className="flex min-h-9 flex-wrap items-center gap-x-2">
            <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[s.st.line] ?? "#777" }}>{s.st.line}</span>
            <span className="font-medium">{s.st.name}역</span>
            <span className="text-muted-foreground tabular-nums">걸어서 {s.walk}분 · {s.latest ? `막차 ${clock(s.latest.t)} ${s.latest.dest}행` : "오늘 막차 끝"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 border-t border-border pt-1"><HomeLine /></div>
    </section>
  );
}

// ── 상권 둘레 2D 지도 (타일 없이 — 오프라인 시연에서도 같음) ─────────────────────
const R_M = 1200;
function AroundMap({ areaKey, center, spot, events, st, route }: { areaKey: string; center: LatLon; spot: Spot; events: CityEvent[]; st: StationNow[]; route: RouteResult | null }) {
  const sync = useSync();
  const [ref, w] = useWidth<HTMLDivElement>(600);
  const h = Math.min(Math.max(w, 280), 460);
  const k = (Math.min(w, h) / 2 - 20) / R_M;
  const mLon = 111_320 * Math.cos((center.lat * Math.PI) / 180);
  const xy = (p: LatLon) => [w / 2 + (p.lon - center.lon) * mLon * k, h / 2 - (p.lat - center.lat) * 111_320 * k] as const;
  const inside = (p: LatLon) => meters(center, p) <= R_M;
  const others = nearbyLate(center, R_M).filter((x) => x.item.cd !== spot.cd);
  const evs = events.filter((e) => typeof e.lat === "number" && inside({ lat: e.lat!, lon: e.lon! })).slice(0, 12);
  const label = (s: StationNow) => {
    const r = route?.routes.find((x) => x.from.st.name === s.st.name);
    if (r) return r.train.left >= 0 ? `집 ${r.train.est ? "~" : ""}${clock(r.train.t)}` : "집 막차 끝";
    return s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 120 ? ` · ${leftLabel(s.latest.left)}` : ""}` : "막차 끝";
  };
  const [cx, cy] = xy(center);
  // 역 이름표 — 겹치면 위·아래로 비켜 놓는다 (같은 이름 환승역은 하나만)
  const placed: { left: number; top: number; tw: number }[] = [];
  const names = new Set<string>();
  const tags = st
    .filter((s) => inside(s.st) && !names.has(s.st.name) && (names.add(s.st.name), true))
    .map((s) => {
      const [x, y] = xy(s.st);
      const text = `${s.st.name} ${label(s)}`;
      const tw = text.length * 11 + 14;
      const left = Math.min(Math.max(x - tw / 2, 4), w - tw - 4);
      const hit = (top: number) => top < 2 || top > h - 26 || placed.some((p) => left < p.left + p.tw && p.left < left + tw && top < p.top + 26 && p.top < top + 26);
      const top = [y - 34, y + 12, y - 62, y + 40, y - 90, y + 68].find((t) => !hit(t)) ?? y - 34;
      placed.push({ left, top, tw });
      return { id: s.st.id, x, y, left, top, tw, text, color: LINE_COLOR[s.st.line] ?? "#777" };
    });
  return (
    <div ref={ref} className="mt-2">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${spot.name} 둘레 1.2km — 상권 ${others.length}곳, 행사 ${evs.length}곳${st.length ? `, 지하철역 ${st.length}곳` : ""}`} className="block rounded-2xl bg-secondary/50">
        {[500, 1000].map((r) => (
          <g key={r}>
            <circle cx={cx} cy={cy} r={r * k} fill="none" className="stroke-border" strokeDasharray="4 5" />
            <text x={cx + r * k * 0.71 + 4} y={cy - r * k * 0.71 - 4} className="fill-muted-foreground" fontSize={11}>{r === 500 ? "500m" : "1km"}</text>
          </g>
        ))}
        <text x={w - 14} y={22} textAnchor="end" className="fill-muted-foreground" fontSize={12} fontWeight={700}>N ↑</text>
        {others.map(({ item: s }) => {
          const [x, y] = xy(s);
          return (
            <a key={s.cd} href={s.cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: areaKey, spot: s.cd })} aria-label={`${s.name} 상권`}>
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <circle cx={x} cy={y} r={5} className="fill-muted-foreground" opacity={0.7} />
              <title>{s.name}</title>
            </a>
          );
        })}
        {evs.map((e) => {
          const [x, y] = xy({ lat: e.lat!, lon: e.lon! });
          return <circle key={e.id} cx={x} cy={y} r={5} fill="#ff5fa2"><title>{e.title}</title></circle>;
        })}
        {tags.map((t) => (
          <g key={t.id}>
            <line x1={t.x} y1={t.y} x2={t.x} y2={t.top + (t.top < t.y ? 24 : 0)} className="stroke-border" />
            <circle cx={t.x} cy={t.y} r={7} fill={t.color} stroke="white" strokeWidth={2} />
            <rect x={t.left} y={t.top} width={t.tw} height={24} rx={12} className="fill-card stroke-border" />
            <text x={t.left + t.tw / 2} y={t.top + 16.5} textAnchor="middle" fontSize={12} fontWeight={600} className="fill-foreground">{t.text}</text>
          </g>
        ))}
        <circle cx={cx} cy={cy} r={11} className="fill-foreground" opacity={0.15} />
        <circle cx={cx} cy={cy} r={6} className="fill-foreground" />
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Dot className="bg-foreground" />{spot.name}</span>
        <span className="flex items-center gap-1.5"><Dot className="bg-muted-foreground" />다른 상권</span>
        <span className="flex items-center gap-1.5"><Dot className="bg-[#ff5fa2]" />오늘 행사</span>
        {st.length > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-[#ef7c1c]" />지하철역 막차</span>}
      </p>
    </div>
  );
}

/** 위치가 필요한 'my' 지역인데 아직 위치가 없을 때 */
export function NeedLocation() {
  const geo = useGeo();
  const sync = useSync();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <FlowBar step={2} back={href("/tonight", sync.room, null)} backLabel="지역 바꾸기" />
      <Ask pose="think" title="지금 계신 곳을 확인할게요">
        <p className="mt-1 text-[15px] text-muted-foreground">위치는 이 화면에서만 쓰고 저장하지 않아요.</p>
        <Button className="mt-3 h-11 gap-1.5 rounded-full px-5" disabled={geo.status === "asking"} onClick={locate}>
          <LocateFixed className="size-4" aria-hidden /> 내 위치 확인
        </Button>
        {(geo.status === "denied" || geo.status === "unavailable" || geo.status === "outside") && (
          <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
            {geo.status === "outside" ? "서울 밖이에요." : "위치를 쓸 수 없어요."} <a className="underline underline-offset-4" href={href("/tonight", sync.room, null)}>핫플 둘러보기</a>로 골라 주세요.
          </p>
        )}
      </Ask>
    </div>
  );
}

