// 일반 사용자 '오늘 밤' 흐름 — 0 집 묻기 → 1 지역 고르기 → 2 지역 추천 → 3 상권 지도/3D → 4 막차
// 주소: #/tonight · ?area=POI066|my|samcheong · &spot=<상권 코드> · &ev=<행사 id>. 뒤로 가기가 한 단계씩 되돌린다.
// 행사로 들어오면(&ev=) 지도에 그 행사장을 크게 띄우고 근처 상권을 한 화면에 모은다. 지하철역은 막차 토글을 켜야 보인다(기본 꺼짐 — 상권을 골랐으면 막차 카드 오른쪽 위, 아니면 지도 맨 위).
// 묻는 화면에는 마스코트 반디가 나와 말풍선으로 묻는다. 기획: docs/screens.md §5.0
import { ArrowLeft, Box, CalendarDays, ChevronDown, ChevronRight, Clock, ExternalLink, Flame, Gift, type LucideIcon, Ticket, Loader2, LocateFixed, MapPin, MoonStar, PartyPopper, Search, Store, TrainFront, Utensils } from "lucide-react";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ask } from "@/app/Ask";
export { Ask };
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Mascot, type Pose } from "@/app/Mascot";
import { PhotoCredit, PlacePhoto } from "@/app/PlacePhoto";
import { Dot, NaverLink } from "@/app/bits";
import { cn } from "@/lib/utils";
import { fairSort } from "../../lib/fair";
import { AREA_RADIUS, areaOf, hotList, litAlleysNear, nearbyLate, recommend, SAMCHEONG_CD, spots, type Area, type Spot } from "../../lib/area";
import { locate, howFar, useGeo } from "../../lib/geo";
import { homeLater, setHome, useHome } from "../../lib/home";
import { useOwner, useRegionPledges } from "../../lib/owner";
import { themeGroups } from "../../lib/theme";
import { areaCode } from "../../lib/regionMap";
import { untilLabel } from "../../lib/tonightDemo";
import { useCustomAreas } from "../../twin/customAreas";
import { pct } from "../../lib/model";
import { eveningToday, isEvening, kstDow, kstMonthDay, latestHourOn, lateSpot, meters, timeOn, nearbyEvents, nearbySpots, nightSpots, type LatLon, type NightSpot } from "../../lib/nearby";
import { area3dAt, areas3d } from "../../twin/areas";

/** 지역(핫플 코드 또는 가운데 좌표)에 3D가 있나 */
import type { POI, ShopView } from "../../twin/scene";
import { Alley3D } from "../../ui/Alley3D";
import { search } from "../../lib/search";
import { clock, clockMin, leftLabel, LINE_COLOR, serviceNow, stationsNow, type RouteResult, type StationNow } from "../../lib/transit";
import { EAT_DEFAULT, lastOrder } from "../../lib/lastOrder";
import { eventLayer, spotPOIs } from "../../twin/pois";
import { href, useSync } from "../../sync";
import type { CityEvent } from "../../useCity";
import { useWidth } from "../../ui/useWidth";
import { useBaseTiles } from "../../lib/baseTiles";
import { AreaCard, NearRow } from "../Tonight";
import { DestPicker, RouteBox } from "./train";
import { useApprovals } from "../../lib/approvals";
import { demoLitOf, litOf } from "../../lib/lit";
import { useSpotEvents } from "../../lib/spotEvents";
import { demoPledges } from "../../lib/seongsuDemo";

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

/**
 * 한 단계 뒤로 — 본문이 아니라 위 헤더(Shell의 #flow-back)에 그린다. 단계 칩과 기능 탭 줄은 2026-12-18에 뺐다.
 * 어디로 돌아갈지는 화면마다 달라서 화면이 정하고, 자리만 헤더를 빌린다
 */
export function FlowBar({ back, backLabel }: { back: string; backLabel: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("flow-back")), []);
  if (!slot) return null;
  return createPortal(
    <a href={back} className="press flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4 shrink-0" aria-hidden /> <span className="line-clamp-2 min-w-0 wrap-text">{backLabel}</span>
    </a>,
    slot,
  );
}

/** 지도에 무엇을 보일지 켜고 끄는 스위치 한 줄 — 글자까지 눌린다(44px) */
function MapSwitch({ icon: Icon, label, on, set, className }: { icon: LucideIcon; label: string; on: boolean; set: (v: boolean) => void; className?: string }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold", on ? "text-foreground" : "text-muted-foreground", className)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="wrap-text">{label}</span>
      <Switch checked={on} onCheckedChange={set} />
    </label>
  );
}

// ── 1. 지역 고르기 ─────────────────────────────────────────────────────
/** 1단계에서 펼쳐 둔 것 — 상권으로 갔다가 뒤로 와도 그대로 펼쳐 둔다(이 탭 메모리에만) */
type PickOpen = "near" | "hot" | null;
let pickMemo: PickOpen = null;

export function PickArea({ events, soon = [], near: nearFirst = false }: { events: CityEvent[]; soon?: CityEvent[]; near?: boolean }) {
  const geo = useGeo();
  // 아래에 펼칠 것 하나 — 내 위치 근처 추천 또는 핫플 둘러보기 (2026-12-18 밤: 내 위치도 다른 화면으로 넘기지 않고 아래에 펼친다)
  // 위의 두 버튼(내 위치로 · 핫플 둘러보기)은 늘 이 화면 맨 위에 있다. ?area=my로 돌아와도 이 화면에서 내 위치 쪽을 펼친다
  const [open, setOpenState] = useState<PickOpen>(() => (nearFirst ? "near" : pickMemo));
  const setOpen = (v: PickOpen | ((cur: PickOpen) => PickOpen)) =>
    setOpenState((cur) => {
      const next = typeof v === "function" ? v(cur) : v;
      pickMemo = next;
      return next;
    });
  useEffect(() => {
    if (nearFirst) pickMemo = "near";
  }, [nearFirst]);
  const asking = open === "near" && geo.status === "asking";
  const near = () => {
    // 위치가 이미 있으면 접고 펴기, 없으면(새로고침 등) 다시 묻는다
    if (open === "near" && geo.status === "on") return setOpen(null);
    setOpen("near");
    if (geo.status !== "on" && geo.status !== "asking") locate();
  };
  const me = open === "near" && geo.status === "on" && geo.pos ? areaOf("my", geo.pos) : null;
  const note =
    open !== "near" ? null
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요 — 핫플 둘러보기로 골라 주세요"
    : geo.status === "unavailable" ? "위치를 찾지 못했어요 — 핫플 둘러보기로 골라 주세요"
    : geo.status === "outside" ? "서울 밖이에요 — 핫플 둘러보기로 골라 주세요"
    : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Ask pose="map" title="오늘 밤 어디로 가 볼까요?">
        <p className="mt-1 text-[15px] text-muted-foreground">내 위치 근처를 보거나, 핫플을 둘러보고 골라 주세요.</p>
      </Ask>
      {/* 폭이 줄어도 늘 가로 두 칸 — 세로로 쌓지 않는다(2026-12-19 요청). 좁으면 안쪽 여백만 줄인다 */}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-expanded={open === "near"} aria-controls="near-browse" aria-busy={asking} onClick={near} className={cn("press flex min-h-20 min-w-0 items-center gap-2 rounded-3xl border bg-card px-3 py-3 text-left hover:bg-accent min-[400px]:gap-3 min-[400px]:px-4", open === "near" ? "border-foreground/40" : "border-border")}>
          {asking ? <Loader2 className="size-6 shrink-0 animate-spin text-muted-foreground" aria-hidden /> : <LocateFixed className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
          <span className="min-w-0">
            <span className="block wrap-text text-lg leading-6 font-bold">내 위치로</span>
            <span className="block wrap-text text-sm text-muted-foreground">{asking ? "위치 확인 중…" : "가까운 행사·야경·상권"}</span>
          </span>
        </button>
        <button type="button" aria-expanded={open === "hot"} aria-controls="hot-browse" onClick={() => setOpen((v) => (v === "hot" ? null : "hot"))} className={cn("press flex min-h-20 min-w-0 items-center gap-2 rounded-3xl border bg-card px-3 py-3 text-left hover:bg-accent min-[400px]:gap-3 min-[400px]:px-4", open === "hot" ? "border-foreground/40" : "border-border")}>
          <Flame className="size-6 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block wrap-text text-lg leading-6 font-bold">핫플 둘러보기</span>
            <span className="block wrap-text text-sm text-muted-foreground">핫플 121곳 · 오늘 행사</span>
          </span>
        </button>
      </div>
      <div aria-live="polite" className="contents">
        {asking && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> 위치를 받아 오는 중이에요…
          </p>
        )}
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {me && (
        <div id="near-browse" className="min-w-0">
          <AreaRecs area={me} events={events} />
        </div>
      )}
      {open === "hot" && <HotBrowse events={events} soon={soon} />}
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
/** 펼친 아래에 두는 이동 버튼 하나 — 근처 상권으로 */
type Go = { href: string; label: string };

function EventDetail({ id, e, today, go: goTo }: { id: string; e: CityEvent; today: boolean; go?: Go }) {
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
        {goTo && (
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <a href={goTo.href}>{goTo.label} <ChevronRight className="size-4" aria-hidden /></a>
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
/** 펼친 야경 명소 — 명소 정보 + 근처 상권으로 가는 버튼. 목록 줄에는 상권을 붙이지 않는다(2026-12-18 밤 "야경만 나오게") */
function NightDetail({ id, n, go: goTo }: { id: string; n: NightSpot; go?: Go }) {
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
        {goTo && (
          <Button asChild className="h-11 rounded-full px-5 font-semibold">
            <a href={goTo.href}>{goTo.label} <ChevronRight className="size-4" aria-hidden /></a>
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

/** 핫플 둘러보기 아래 목록 — 여는 상권이 맨 앞(2026-12-18 밤 요청 "오늘 저녁 행사 · 야경 앞에 여는 상권") */
const BROWSE_TABS = [["open", "여는 상권", Store], ["event", "오늘 저녁 행사", PartyPopper], ["night", "야경 보기 좋은 곳", MoonStar]] as const;
type BrowseTab = (typeof BROWSE_TABS)[number][0];
let browseMemo: BrowseTab = "open";

/** 핫플 둘러보기 — 검색 + 오늘 행사가 많은 곳 먼저. 아래 목록은 여는 상권 · 오늘 저녁 행사 · 야경 */
function HotBrowse({ events, soon }: { events: CityEvent[]; soon: CityEvent[] }) {
  const sync = useSync();
  const [q, setQ] = useState("");
  // 검색칸을 누르면 핫플 목록, 아니면 오늘 저녁 행사 (닫기 · Esc로 돌아간다)
  const [finding, setFinding] = useState(false);
  const [more, setMore] = useState(false);
  // 펼친 행사 하나 — 누르면 상세 + 근처 상권 보러가기
  const [open, setOpen] = useState<string | null>(null);
  // 아래 목록 — 여는 상권(누르면 그 상권 지도) · 오늘 저녁 행사 · 야경 보기 좋은 곳(둘은 누르면 자세히 → 근처 상권)
  // 고른 목록은 뒤로 가기로 돌아와도 그대로(이 탭 메모리에만)
  const [kind, setKindState] = useState<BrowseTab>(() => browseMemo);
  const setKind = (k: BrowseTab) => { browseMemo = k; setKindState(k); };
  // 여는 상권 — 오늘 사장님들이 연 곳 먼저, 그다음 서울시·자치구 지원 상권
  const hotOf = useHotOf();
  const openInfo = useOpenInfo();
  const opened = spots
    .map((sp) => ({ sp, hot: hotOf(sp.cd) }))
    .filter((x): x is { sp: Spot; hot: "owner" | "city" } => !!x.hot)
    .sort((a, b) => Number(b.hot === "owner") - Number(a.hot === "owner") || b.sp.salesRet - a.sp.salesRet);
  const [moreNight, setMoreNight] = useState(false);
  // 야경 — 내 위치를 받았으면 가까운 순, 아니면 밤에도 여는 곳 먼저. 줄마다 거리를 붙인다(2026-12-18 밤 요청)
  const geo = useGeo();
  const me = geo.status === "on" ? geo.pos : undefined;
  const night = useMemo(
    () => (me ? [...nightSpots].sort((a, b) => meters(me, a) - meters(me, b)) : fairSort(nightSpots, (n) => (lateSpot(n) ? 1 : 0), (n) => n.id, 1)),
    [me],
  );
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
        {on && <EventDetail id={`ev-${e.id}`} e={e} today={today} go={h ? { href: href("/tonight", sync.room, null, { area: h.code, ev: e.id }), label: "지도에서 행사장 · 근처 상권 보기" } : undefined} />}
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
          <div role="group" aria-label="아래 목록" className="mt-3 mb-2 grid grid-cols-3 gap-1 rounded-[1.75rem] bg-secondary p-1 sm:rounded-full">
            {BROWSE_TABS.map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setOpen(null); }} className={cn("press flex min-h-11 items-center justify-center gap-1.5 rounded-3xl px-1.5 py-1 text-center text-[13px] leading-4 font-semibold sm:rounded-full sm:px-2 sm:text-sm", kind === k ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="hidden size-4 shrink-0 min-[480px]:block" aria-hidden /><span className="min-w-0 wrap-text">{label}</span>
              </button>
            ))}
          </div>
          <p className="mb-1 px-1 wrap-text text-xs text-muted-foreground">{kind === "open" ? "오늘 사장님들이 같이 늦게 열기로 한 상권 먼저 — 누르면 지도와 오늘 여는 가게" : "누르면 자세히 — 그 근처 늦게까지 하는 상권으로 갈 수 있어요"}</p>
          {kind === "open" ? (
            opened.length ? (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5 sm:grid-cols-2">
                {opened.map(({ sp, hot }) => {
                  const h = nearestHot(sp);
                  const o = hot === "owner" ? openInfo(sp.cd) : null;
                  return (
                    <li key={sp.cd}>
                      <a href={sp.cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: h?.code ?? "samcheong", spot: sp.cd })} className="press flex h-full min-h-14 items-center gap-2 rounded-2xl bg-secondary px-3 py-2 hover:bg-accent">
                        <span className="min-w-0 flex-1">
                          <span className={cn("mb-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", hot === "owner" ? "border-lit/50 text-lit" : "border-foreground/30")}>
                            <Flame className="size-3" aria-hidden /> {hot === "owner" ? "오늘 사장님들이 연 곳" : "서울시·자치구 지원"}
                          </span>
                          <span className="block line-clamp-2 wrap-text font-medium">{sp.name}{o?.theme ? <span className="font-normal text-muted-foreground"> · {o.theme}</span> : null}</span>
                          <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">
                            {o && o.n > 0 ? `${untilLabel(o.until)}까지 · ${o.n}곳 함께${o.demo ? " (예시)" : ""}` : `밤에 남는 매출 ${pct(sp.salesRet)}`} · {sp.gu} {sp.dong}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-1 wrap-text text-sm text-muted-foreground">오늘은 아직 같이 늦게 열기로 한 상권이 없어요. 오늘 저녁 행사나 야경 보기 좋은 곳을 둘러보세요.</p>
            )
          ) : kind === "night" ? (
            <>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                {(moreNight ? night : night.slice(0, 8)).map((n) => {
                  const h = nearestHot(n);
                  const on = open === n.id;
                  // 거리 — 내 위치가 있으면 내 위치에서, 없으면 가장 가까운 핫플에서
                  const far = me ? `내 위치에서 ${howFar(meters(me, n))}` : h ? `${h.name}에서 ${howFar(meters(n, { lat: h.lat!, lon: h.lon! }))}` : "";
                  return (
                    <li key={n.id} className={cn("rounded-2xl", on && "bg-secondary")}>
                      <button type="button" aria-expanded={on} aria-controls={`nv-${n.id}`} onClick={() => setOpen(on ? null : n.id)} className="press flex min-h-12 w-full items-center gap-2 rounded-2xl px-3 py-1.5 text-left hover:bg-accent">
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 wrap-text font-medium">{n.name}</span>
                          <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{far}</b>{far ? " · " : ""}{lateSpot(n) ? "밤에도 열어요" : n.hours.slice(0, 24)}</span>
                        </span>
                        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} aria-hidden />
                      </button>
                      {on && <NightDetail id={`nv-${n.id}`} n={n} go={h ? { href: href("/tonight", sync.room, null, { area: h.code }), label: `${h.name} 근처 상권 보러가기` } : undefined} />}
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
export function AreaView({ area, spot, venue, events, st, route }: { area: Area; spot: Spot | null; venue?: CityEvent | null; events: CityEvent[]; st: StationNow[]; route: RouteResult | null }) {
  const sync = useSync();
  const vAt = useMemo<LatLon | null>(() => (venue ? { lat: venue.lat!, lon: venue.lon! } : null), [venue]);
  const back = spot ? href("/tonight", sync.room, null, { area: area.key, ev: venue?.id }) : href("/tonight", sync.room, null, venue ? { area: area.key } : undefined);
  const map = !!spot || !!venue;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
      <div className="min-w-0 lg:col-span-12">
        <FlowBar back={back} backLabel={spot && venue ? "행사장 지도" : map ? `${area.name} 추천` : "지역 바꾸기"} />
        <p className="wrap-text text-2xl font-bold tracking-tight md:text-[28px]">{spot ? spot.name : venue ? venue.title.replace(/^\[[^\]]*\]\s*/, "") : area.name}</p>
        {spot ? <p className="text-sm text-muted-foreground">{area.name} 근처 · {spot.gu} {spot.dong}</p> : venue && <p className="wrap-text text-sm text-muted-foreground">오늘 행사 · {venue.place}</p>}
      </div>
      {!map && <LitNear center={area.center} />}
      {spot ? (
        <>
          {/* 3단계 — 상권을 누른 화면: 막차 카드 · 지도 / 핫플 보기 · 근처 행사 · 근처 야경.
              다른 상권 추천(AreaRecs)은 2026-12-18 밤에 뺐다 — 다른 상권은 뒤로 가서 고른다 */}
          <SpotPage areaKey={area.key} areaCode={area.code} spot={spot} venue={venue ?? null} events={events} st={st} route={route} />
        </>
      ) : venue && vAt ? (
        <>
          {/* 행사로 들어온 화면 — 행사장을 크게 띄운 지도 · 그 근처 상권 */}
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-7">
            <SpotView areaKey={area.key} center={vAt} spot={null} venue={venue} events={events} st={st} route={route} />
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-5">
            <VenueSpots areaKey={area.key} venue={venue} at={vAt} />
          </div>
        </>
      ) : (
        <>
          {/* 2단계 — 추천만: 상권 · 행사 · 야경 탭. 지도는 상권이나 행사를 눌러야 나온다 */}
          <div className={cn("min-w-0", area.code ? "lg:col-span-7" : "lg:col-span-8")}>
            <AreaRecs area={area} events={events} />
          </div>
          {area.code && (
            <div className="min-w-0 lg:col-span-5">
              <AreaCard code={area.code} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * 3단계 상권 화면 — 왼쪽(폰은 위) 막차 카드 · 지도, 오른쪽(폰은 아래) 핫플 보기 · 근처 행사 · 근처 야경.
 * 야경·근처 행사를 지도에 보일지는 각 칸 오른쪽 위 스위치가 정한다(기본 꺼짐, 2026-12-18 밤 — 지도 위에서 옮김)
 * 핫플 지역(예: 성수카페거리)에서 들어왔으면 그 지역 실시간 카드(혼잡·사람·카드 결제·기온·시간대별 인구·근처 행사)를 맨 아래에 둔다(2026-12-19)
 */
function SpotPage({ areaKey, areaCode, spot, venue, events, st, route }: { areaKey: string; areaCode?: string; spot: Spot; venue: CityEvent | null; events: CityEvent[]; st: StationNow[]; route: RouteResult | null }) {
  const [night, setNight] = useState(false);
  const [near, setNear] = useState(false);
  return (
    <>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-7">
        <SpotView areaKey={areaKey} center={spot} spot={spot} venue={venue} events={events} st={st} route={route} layers={{ night, near }} />
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-5">
        <SpotEvents spot={spot} />
        <SpotNearEvents areaKey={areaKey} spot={spot} events={events} on={near} set={setNear} />
        <SpotNearNight spot={spot} on={night} set={setNight} />
        {areaCode && <AreaCard code={areaCode} />}
      </div>
    </>
  );
}

/** 상권 화면 '근처 행사' — 지도 3D 표지판과 같은 반경(twin/pois.ts) */
const SPOT_EV_R = 1200;
/** 상권 화면 '근처 야경' — 지도 3D 표지판과 같은 반경 */
const SPOT_NIGHT_R = 1500;

/** 근처 행사 칸 — 오늘 이 상권 1.2km 안 행사. 누르면 펼쳐 자세히, 행사장과 이 상권을 한 지도에 모아 볼 수 있다 */
function SpotNearEvents({ areaKey, spot, events, on, set }: { areaKey: string; spot: Spot; events: CityEvent[]; on: boolean; set: (v: boolean) => void }) {
  const sync = useSync();
  const list = useMemo(() => nearbyEvents(events, spot, SPOT_EV_R).slice(0, 6), [events, spot]);
  const [unfold, setUnfold] = useState<string | null>(null);
  return (
    <section aria-labelledby="h-spot-near-ev" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="h-spot-near-ev" className="flex min-w-0 items-center gap-2 text-[17px] font-semibold"><CalendarDays className="size-5 shrink-0 text-muted-foreground" aria-hidden /> 근처 행사</h2>
        {list.length > 0 && <MapSwitch icon={MapPin} label="지도에 보이기" on={on} set={set} className="ml-auto" />}
      </div>
      <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">오늘 {howFar(SPOT_EV_R)} 안 · 누르면 자세히</p>
      {list.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {list.map(({ item: e, m }) => (
            <FoldRow key={e.id} id={`sev-${e.id}`} k={e.festival ? "축제" : isEvening(e) ? "저녁" : undefined} title={e.title} sub={`${e.place} · ${howFar(m)}`} on={unfold === e.id} toggle={() => setUnfold(unfold === e.id ? null : e.id)}>
              <EventDetail id={`sev-${e.id}`} e={e} today go={{ href: href("/tonight", sync.room, null, { area: areaKey, spot: spot.cd, ev: e.id }), label: "행사장과 이 상권 한 지도에 보기" }} />
            </FoldRow>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">오늘 이 근처 행사는 없어요.</p>
      )}
    </section>
  );
}

/** 근처 야경 칸 — 이 상권 1.5km 안 야경 명소. 누르면 펼쳐 자세히 */
function SpotNearNight({ spot, on, set }: { spot: Spot; on: boolean; set: (v: boolean) => void }) {
  const list = useMemo(() => nearbySpots(spot, SPOT_NIGHT_R).slice(0, 4), [spot]);
  const [unfold, setUnfold] = useState<string | null>(null);
  return (
    <section aria-labelledby="h-spot-near-night" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="h-spot-near-night" className="flex min-w-0 items-center gap-2 text-[17px] font-semibold"><MoonStar className="size-5 shrink-0 text-muted-foreground" aria-hidden /> 근처 야경</h2>
        {list.length > 0 && <MapSwitch icon={MapPin} label="지도에 보이기" on={on} set={set} className="ml-auto" />}
      </div>
      <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">{howFar(SPOT_NIGHT_R)} 안 가까운 순 · 누르면 자세히</p>
      {list.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {list.map(({ item: n, m }) => (
            <FoldRow key={n.id} id={`snv-${n.id}`} k={lateSpot(n) ? "밤에도" : "야경"} title={n.name} sub={`${howFar(m)} · ${n.hours}`} on={unfold === n.id} toggle={() => setUnfold(unfold === n.id ? null : n.id)}>
              <NightDetail id={`snv-${n.id}`} n={n} />
            </FoldRow>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">걸어갈 만한 거리에 야경 명소가 없어요.</p>
      )}
    </section>
  );
}

/** 행사장 근처 상권 — 핫플(오늘 사장님들이 연 곳 · 서울시 지원) 먼저, 그다음 가까운 순. 누르면 행사장과 그 상권을 한 지도에 모아 보여 준다 */
function VenueSpots({ areaKey, venue, at }: { areaKey: string; venue: CityEvent; at: LatLon }) {
  const sync = useSync();
  const hotOf = useHotOf();
  const rank = (cd: string) => ({ owner: 0, city: 1, none: 2 })[hotOf(cd) ?? "none"];
  const near = spots.map((s) => ({ s, m: meters(at, s) })).filter((x) => x.m <= VENUE_R).sort((a, b) => rank(a.s.cd) - rank(b.s.cd) || a.m - b.m).slice(0, 6);
  return (
    <section aria-labelledby="h-venue-spots" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-venue-spots" className="text-[17px] font-semibold">행사장 근처 상권</h2>
      <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">행사 끝나고 걸어갈 수 있는 곳 · 누르면 행사장과 한 지도에 모아 보여요</p>
      {near.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {near.map(({ s, m }) => {
            const hot = hotOf(s.cd);
            return (
              <li key={s.cd}>
                <a href={s.cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: areaKey, spot: s.cd, ev: venue.id })} className="press flex min-h-14 w-full items-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-left hover:bg-accent">
                  <span className="min-w-0 flex-1">
                    {hot && (
                      <span className={cn("mb-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", hot === "owner" ? "border-lit/50 text-lit" : "border-foreground/30")}>
                        <Flame className="size-3" aria-hidden /> 핫플 · {hot === "owner" ? "오늘 사장님들이 연 곳" : "서울시·자치구 지원"}
                      </span>
                    )}
                    <span className="block line-clamp-2 wrap-text font-medium">{s.name}</span>
                    <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">행사장에서 {howFar(m)} · 밤에 남는 매출 {pct(s.salesRet)}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">행사장 1.2km 안에 분석한 저녁 외식 상권이 없어요.</p>
      )}
      {venue.url && (
        <a href={venue.url} target="_blank" rel="noreferrer noopener" className="press mt-2 flex min-h-11 w-max items-center gap-1.5 rounded-full text-sm font-semibold text-muted-foreground hover:text-foreground">
          행사 자세히 <ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(새 창)</span>
        </a>
      )}
    </section>
  );
}
/** 행사장 근처 상권을 모으는 반경(m) */
const VENUE_R = 1200;

/** 고른 지역 근처에 같이 늦게 켜진 골목이 있으면 맨 위에 (불빛 색 = 같이 늦게) */
function LitNear({ center }: { center: LatLon }) {
  const sync = useSync();
  const near = useMemo(() => litAlleysNear(center), [center]);
  const approvals = useApprovals();
  // 약속은 지금 삼청동 시범 골목 가게뿐이라 켜진 가게 수 = 성립하고 서울시가 승인한 약속 수 (lib/lit.ts)
  const lit = litOf(sync.pledges, approvals).size;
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


type RecTab = "late" | "event" | "night";
let recTabMemo: RecTab = "late";
const REC_TABS: { id: RecTab; label: string; Icon: typeof Utensils }[] = [
  { id: "late", label: "상권", Icon: Utensils },
  { id: "event", label: "행사", Icon: PartyPopper },
  { id: "night", label: "야경", Icon: MoonStar },
];

/** 2. 지역 추천 — 탭 셋: 늦게까지 하는 상권(누르면 3단계) · 오늘 행사 · 야경 보기 좋은 곳 (2026-12-18) */
export function AreaRecs({ area, events, current }: { area: Area; events: CityEvent[]; current?: string }) {
  const sync = useSync();
  const rec = useMemo(() => recommend(area, events), [area, events]);
  // 고른 탭은 뒤로 가기로 돌아와도 그대로(이 탭 메모리에만)
  const [tab, setTabState] = useState<RecTab>(() => recTabMemo);
  const setTab = (t: RecTab) => { recTabMemo = t; setTabState(t); };
  // 펼친 행사·야경 하나 — 누르면 자세히 + 근처 상권으로 가는 버튼 (상권만 바로 이동)
  const [unfold, setUnfold] = useState<string | null>(null);
  const [moreLate, setMoreLate] = useState(false);
  const hotOf = useHotOf();
  // 상권 탭은 핫플만 (2026-12-19 요청 "핫플인 곳만 보여주자") — 오늘 사장님들이 연 곳 → 서울시·자치구 지원, 그 안은 밤 매출 순.
  // recommend의 12곳 자르기 전 반경 안 전부에서 고른다 (밤 매출이 낮은 핫플도 빠지지 않게)
  const rank = (cd: string) => ({ owner: 0, city: 1, none: 2 })[hotOf(cd) ?? "none"];
  const hotLate = nearbyLate(area.center).filter((x) => hotOf(x.item.cd)).sort((a, b) => rank(a.item.cd) - rank(b.item.cd));
  const late = moreLate ? hotLate : hotLate.slice(0, LATE_FIRST);
  const spotHref = (cd: string, ev?: string) => (cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: area.key, spot: cd, ev }));
  const count: Record<RecTab, number> = { late: hotLate.length, event: rec.events.length, night: rec.night.length };
  // 행사·야경 옆에 붙이는 근처 상권 — 그곳에서 1.2km 안 핫플 상권이 있으면 가장 가까운 핫플, 없으면 가장 가까운 저녁 외식 상권(480곳 중)
  const nearSpot = (p: LatLon, ev?: string): NearSpot | null => {
    const c = spots.map((x) => ({ name: x.name, m: meters(p, x), hot: hotOf(x.cd), href: spotHref(x.cd, ev) })).filter((x) => x.m <= HOT_NEAR).sort((a, b) => a.m - b.m);
    return c.find((x) => x.hot) ?? c[0] ?? null;
  };
  return (
    <section aria-labelledby="h-recs" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-recs" className="text-[17px] font-semibold">{area.name} 오늘 밤 추천</h2>
      <div role="group" aria-label="추천 종류" className="mt-3 mb-3 grid grid-cols-3 gap-1 rounded-full bg-secondary p-1">
        {REC_TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={cn("press flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold", tab === id ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <Icon className="size-4 shrink-0" aria-hidden />
            <span>{label}</span>
            <span className="tabular-nums font-normal text-muted-foreground" aria-label={`${count[id]}곳`}>{count[id]}</span>
          </button>
        ))}
      </div>

      {tab === "late" && (
        <>
          <h3 className="font-semibold">늦게까지 하는 상권</h3>
          <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">오늘 사장님들이 연 곳 먼저, 그다음 서울시·자치구가 지원하는 곳 · 누르면 지도와 오늘 여는 가게</p>
          {hotLate.length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
              {late.map(({ item: s, m }) => {
                const hot = hotOf(s.cd);
                return (
                  <li key={s.cd}>
                    <a href={spotHref(s.cd)} aria-current={current === s.cd ? "page" : undefined} className={cn("press flex min-h-14 w-full items-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-left hover:bg-accent", current === s.cd && "ring-2 ring-foreground/40")}>
                      <span className="min-w-0 flex-1">
                        {hot && (
                          <span className={cn("mb-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", hot === "owner" ? "border-lit/50 text-lit" : "border-foreground/30")}>
                            <Flame className="size-3" aria-hidden /> 핫플 · {hot === "owner" ? "오늘 사장님들이 연 곳" : "서울시·자치구 지원"}
                          </span>
                        )}
                        <span className="block line-clamp-2 wrap-text font-medium">{s.name}{(s.cd === SAMCHEONG_CD || area3dAt(s)) && <span className="ml-1.5 rounded-full border border-border px-1.5 text-[11px] font-semibold text-muted-foreground">3D</span>}</span>
                        <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">밤에 남는 매출 {pct(s.salesRet)} · 외식 {s.stores}곳 · {howFar(m)}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="wrap-text text-sm text-muted-foreground">이 근처에는 아직 오늘 밤 핫플이 없어요. 행사나 야경을 둘러보세요.</p>
          )}
          {hotLate.length > LATE_FIRST && !moreLate && (
            <Button variant="ghost" className="mt-1 h-11 w-full rounded-full text-muted-foreground" onClick={() => setMoreLate(true)}>늦게까지 하는 상권 {hotLate.length}곳 모두 보기</Button>
          )}
        </>
      )}

      {tab === "event" && (
        <>
          <h3 className="font-semibold">오늘 행사</h3>
          <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">누르면 자세히 — 행사장 지도와 근처 상권으로 갈 수 있어요</p>
          {rec.events.length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
              {rec.events.map(({ item: e, m }) => (
                <FoldRow key={e.id} id={`rev-${e.id}`} k={e.festival ? "축제" : isEvening(e) ? "저녁" : undefined} title={e.title} sub={`${e.place} · ${howFar(m)}`} on={unfold === e.id} toggle={() => setUnfold(unfold === e.id ? null : e.id)}>
                  <EventDetail id={`rev-${e.id}`} e={e} today go={{ href: href("/tonight", sync.room, null, { area: area.key, ev: e.id }), label: "지도에서 행사장 · 근처 상권 보기" }} />
                </FoldRow>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">오늘 근처 행사는 없어요.</p>
          )}
        </>
      )}

      {tab === "night" && (
        <>
          <h3 className="font-semibold">야경 보기 좋은 곳</h3>
          <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">가까운 순 · 누르면 자세히 — 근처 상권으로 갈 수 있어요</p>
          {rec.night.length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
              {rec.night.map(({ item: n, m }) => (
                <FoldRow key={n.id} id={`rnv-${n.id}`} k={lateSpot(n) ? "밤에도" : "야경"} title={n.name} sub={`${howFar(m)} · ${n.hours}`} on={unfold === n.id} toggle={() => setUnfold(unfold === n.id ? null : n.id)}>
                  {(() => {
                    const near = nearSpot(n);
                    return <NightDetail id={`rnv-${n.id}`} n={n} go={near ? { href: near.href, label: `근처 상권 ${near.name} 보러가기` } : undefined} />;
                  })()}
                </FoldRow>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">야경 명소 정보를 불러오지 못했어요.</p>
          )}
        </>
      )}
    </section>
  );
}

type NearSpot = { name: string; m: number; hot: Hot; href: string };
type Hot = "owner" | "city" | null;
/** 핫플 — 오늘 사장님들이 연 상권(성립·동참)과 서울시·자치구가 지원하는 상권. 라벨을 붙여 맨 위에 먼저 보여 준다 */
function useHotOf(): (cd: string) => Hot {
  const sync = useSync();
  const owner = useOwner();
  const myRegion = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myRegion);
  const cityAreas = useCustomAreas();
  const approvals = useApprovals();
  const litSamcheong = useMemo(() => litOf(sync.pledges, approvals).size > 0, [sync.pledges, approvals]);
  const litRegion = useMemo(() => litOf(regionPledges, approvals, myRegion).size > 0, [regionPledges, approvals, myRegion]);
  // 성수·삼청동 예시 신청 묶음(lib/seongsuDemo.ts)이 켜진 상권도 '오늘 사장님들이 연 곳'
  const litDemo = useMemo(() => demoLitOf(approvals), [approvals]);
  return (cd) =>
    (cd === SAMCHEONG_CD && litSamcheong) || (cd === myRegion && litRegion) || litDemo.has(cd) ? "owner"
    : cd === SAMCHEONG_CD || cityAreas.some((a) => a.code === areaCode(cd) && a.by !== "owner") ? "city"
    : null;
}
/** 오늘 사장님들이 연 상권의 한 줄 정보 — 몇 곳이 몇 시까지, 어떤 테마로. 삼청동·내 상권의 약속에서 */
function useOpenInfo(): (cd: string) => { n: number; until: number; theme?: string; demo?: boolean } {
  const sync = useSync();
  const owner = useOwner();
  const myRegion = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myRegion);
  const approvals = useApprovals();
  const of = (pledges: Parameters<typeof themeGroups>[0], cd?: string) => {
    const r = litOf(pledges, approvals, cd);
    return { n: r.size, until: Math.max(0, ...r.values()), theme: themeGroups(pledges, r).find((g) => g.lit > 0)?.theme };
  };
  const samcheong = useMemo(() => of(sync.pledges), [sync.pledges, approvals]); // eslint-disable-line react-hooks/exhaustive-deps
  const region = useMemo(() => of(regionPledges, myRegion), [regionPledges, approvals, myRegion]); // eslint-disable-line react-hooks/exhaustive-deps
  const demoLit = useMemo(() => demoLitOf(approvals), [approvals]);
  return (cd) => {
    if (cd === SAMCHEONG_CD && samcheong.n > 0) {
      const d = demoLit.get(cd);
      return d ? { ...samcheong, n: samcheong.n + d.size, until: Math.max(samcheong.until, ...d.values()) } : samcheong;
    }
    if (cd === myRegion && region.n > 0) return region;
    const d = demoLit.get(cd);
    return d ? { n: d.size, until: Math.max(...d.values()), theme: themeGroups(demoPledges(cd), d).find((g) => g.lit > 0)?.theme, demo: true } : { n: 0, until: 0 };
  };
}
/** 행사·야경 옆 근처 상권을 '핫플'로 고르는 거리(m) — 걸어서 15분 남짓 */
const HOT_NEAR = 1200;

/** 행사·야경 한 줄 — 위: 그곳(새 창) / 아래: 그 근처 상권과 걷는 시간(누르면 상권 지도) */
/** 행사·야경 한 줄 — 누르면 아래로 펼쳐 자세히(EventDetail·NightDetail). 바로 이동은 상권 줄만 한다 */
function FoldRow({ id, k, title, sub, on, toggle, children }: { id: string; /** 왼쪽 작은 딱지 — 행사 목록의 그냥 "행사"처럼 뻔하면 비운다 */ k?: string; title: string; sub: string; on: boolean; toggle: () => void; children: ReactNode }) {
  return (
    <li className="overflow-hidden rounded-2xl bg-secondary">
      <button type="button" aria-expanded={on} aria-controls={id} onClick={toggle} className="press flex min-h-14 w-full items-center gap-2 px-3 py-2 text-left hover:bg-accent">
        {k && <span className="w-14 shrink-0 text-xs font-semibold text-muted-foreground">{k}</span>}
        <span className="min-w-0 flex-1">
          <span className="block line-clamp-3 wrap-text font-medium">{title}</span>
          <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground tabular-nums">{sub}</span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} aria-hidden />
      </button>
      {on && children}
    </li>
  );
}

/**
 * 지도 아래 — 이 상권에 묶인 오늘 밤 이벤트별 가게 목록 (2026-12-18 밤 요청 "해당 상권에 묶인 이벤트 별로 가게 리스트와 정보").
 * 계산은 lib/spotEvents.ts — 서울시 지역 3D 관제 패널과 같은 함수를 쓴다.
 */
export function SpotEvents({ spot, demoOnly = false }: { spot: Spot; /** 예시 묶음만 — 삼청동 골목 화면은 실제 테마를 위 '오늘 밤 테마'에서 따로 보여 준다 */ demoOnly?: boolean }) {
  const all = useSpotEvents([spot.cd]).get(spot.cd)?.list ?? [];
  const list = demoOnly ? all.filter((e) => e.demo) : all;
  // 테마(이벤트)마다 접고 펼친다 — 처음엔 맨 위 하나만 펼침(2026-12-19 요청 "핫플 보기 테마별 cascade")
  const [flip, setFlip] = useState<Set<string>>(() => new Set());
  const isOpen = (key: string, i: number) => (i === 0) !== flip.has(key);
  const toggle = (key: string) => setFlip((f) => { const n = new Set(f); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  if (demoOnly && !list.length) return null;
  return (
    <section aria-labelledby="h-spot-ev" className="rounded-3xl border border-border bg-card p-5">
      <h2 id="h-spot-ev" className="flex flex-wrap items-center gap-2 text-[17px] font-semibold">
        <Flame className="size-5 shrink-0 text-muted-foreground" aria-hidden /> 핫플 보기
      </h2>
      <p className="mt-0.5 mb-3 wrap-text text-sm text-muted-foreground">사장님들이 함께 신청한 이벤트마다 오늘 늦게 여는 가게예요. 이벤트를 누르면 가게가 펼쳐져요</p>
      {!list.length && <p className="text-sm text-muted-foreground">오늘 {spot.name}에 사장님들이 함께 연 이벤트는 아직 없어요.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 empty:hidden">
        {list.map((ev, i) => {
          const on = isOpen(ev.key, i);
          const id = `spot-ev-${i}`;
          return (
          <article key={ev.key} aria-label={`${ev.tag} ${ev.title}`} className="overflow-hidden rounded-2xl bg-secondary">
            <button type="button" aria-expanded={on} aria-controls={id} onClick={() => toggle(ev.key)} className="press flex min-h-14 w-full items-start gap-2 p-3 text-left hover:bg-accent">
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-start gap-2">
                  <span className="mt-0.5 shrink-0 rounded-md bg-lit px-1.5 text-[11px] font-semibold text-background">{ev.tag}</span>
                  <span className="min-w-0 wrap-text font-semibold">{ev.title}</span>
                  {ev.demo && <span className="mt-0.5 shrink-0 rounded-md border border-border px-1.5 text-[11px] text-muted-foreground">예시</span>}
                </span>
                <span className="mt-1 block wrap-text text-xs text-muted-foreground tabular-nums">
                  {ev.lead ? `대표 ${ev.lead} · ` : ""}
                  {ev.shops.length}곳 · {untilLabel(ev.until)}까지{ev.period ? ` · ${ev.period}` : ""}
                </span>
              </span>
              <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} aria-hidden />
            </button>
            {on && (
            <div id={id} className="px-3 pb-3">
            {ev.perk && (
              <p className="mt-2 flex min-w-0 items-start gap-2 rounded-xl bg-background/60 px-3 py-2 text-sm text-positive">
                <Gift className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 wrap-text"><span className="font-semibold">혜택</span> · {ev.perk}</span>
              </p>
            )}
            <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-1">
              {ev.shops.map((x) => (
                <li key={x.id} className="flex min-h-11 items-center gap-2 rounded-xl bg-background/60 py-1.5 pr-1 pl-3">
                  <Dot className="bg-lit" />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-start gap-1.5">
                      {x.type === "popup" && <span className="mt-0.5 shrink-0 rounded-md border border-border px-1.5 text-[11px] font-semibold">{x.tag ?? "팝업"}</span>}
                      <span className="min-w-0 line-clamp-2 wrap-text text-sm font-medium">{x.name}</span>
                    </span>
                    {x.what && <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{x.what}</span>}
                    {x.perk && (
                      <span className="mt-0.5 flex min-w-0 items-start gap-1 text-xs text-positive">
                        <Gift className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <span className="min-w-0 wrap-text"><span className="font-semibold">혜택</span> · {x.perk}</span>
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums">{untilLabel(x.until)}까지</span>
                  {x.addr && <NaverLink query={x.addr} label="" className="size-11 shrink-0 justify-center" />}
                </li>
              ))}
            </ul>
            </div>
            )}
          </article>
          );
        })}
      </div>
    </section>
  );
}

/** 3·4. 상권 둘레 지도 + 막차 */
/** 3·4. 상권(또는 지역 가운데) 지도 — 3D가 있으면 3D, 없으면 2D + 지하철 막차 */
let mapViewMemo: "3d" | "2d" = "3d";

function SpotView({ areaKey, center, spot, venue, events, st, route, layers }: { areaKey: string; center: LatLon; spot: Spot | null; venue?: CityEvent | null; events: CityEvent[]; st: StationNow[]; route: RouteResult | null; layers?: { night: boolean; near: boolean } }) {
  const { home } = useHome();
  // 막차 토글 — 기본 꺼짐. 켜면 지도에 지하철역과 막차 시각이 뜬다.
  // 상권을 골랐으면 위 막차 카드 오른쪽 위에('지도에 막차 위치 보이기'), 아니면 지도 맨 위에('막차 시간 알아보기') 하나만 둔다
  const [train, setTrain] = useState(false);
  // 지도에는 누른 행사(venue)만 — 야경·근처 행사는 토글을 켜야 보인다(기본 꺼짐, 2026-12-18).
  // 상권 화면은 그 토글이 '근처 행사' · '근처 야경' 칸에 있어 layers로 받고(SpotPage), 행사장 화면은 지도 오른쪽 위에 둔다
  const [nightOwn, setNight] = useState(false);
  const [nearOwn, setNear] = useState(false);
  const night = layers ? layers.night : nightOwn;
  const near = layers ? layers.near : nearOwn;
  // 내 위치 — 이미 위치를 받았으면 켜 두고, 아니면 스위치를 켤 때 그때 묻는다(lib/geo.ts, 저장·전송 없음)
  const geo = useGeo();
  const [meOn, setMeOn] = useState(geo.status === "on");
  const onMe = (v: boolean) => {
    setMeOn(v);
    if (v && geo.status !== "on" && geo.status !== "asking") locate();
  };
  const me = meOn && geo.status === "on" ? geo.pos : undefined;
  const meNote = !meOn ? null : geo.status === "asking" ? "위치를 받아 오는 중이에요…" : geo.status === "denied" ? "위치 권한이 꺼져 있어요" : geo.status === "unavailable" ? "위치를 찾지 못했어요" : geo.status === "outside" ? "서울 밖이라 지도에 표시하지 않아요" : null;
  const vAt = useMemo<LatLon | null>(() => (venue ? { lat: venue.lat!, lon: venue.lon! } : null), [venue]);
  // 행사장과 고른 상권이 한 화면에 모이게 — 둘의 가운데를 바라본다
  const look = useMemo<LatLon>(() => (vAt && spot ? { lat: (vAt.lat + spot.lat) / 2, lon: (vAt.lon + spot.lon) / 2 } : center), [vAt, spot, center]);
  // 3D가 있는 상권은 [3D | 2D]로 바꿔 볼 수 있다 — 기본 3D, 고른 쪽은 뒤로 와도 그대로(이 탭 메모리, 2026-12-18 밤)
  const [view, setViewState] = useState<"3d" | "2d">(() => mapViewMemo);
  const setView = (v: "3d" | "2d") => { mapViewMemo = v; setViewState(v); };
  const a3 = view === "3d" ? area3dAt(look) : null;
  const has3d = !!area3dAt(look);
  const map2d = spot || vAt ? <AroundMap areaKey={areaKey} spot={spot} venue={venue ?? null} events={near ? events : []} night={night} st={train ? st : []} route={route} me={me} /> : null;
  // 이 상권에 사장님들이 신청한 이벤트 — 3D에 묶음별 색 구역 + 불빛 기둥 (관제와 같은 eventLayer, 좌표를 아는 성수 예시만)
  const spotEv = useSpotEvents(spot ? [spot.cd] : []);
  const layer = useMemo(() => eventLayer(spotEv), [spotEv]);
  const pois = useMemo(() => [...layer.pois, ...spotPOIs(center, events, train ? st : [], route, venue, { events: near, night, me })], [layer, center, events, train, st, route, venue, near, night, me]);
  const noViews = useMemo(() => new Map<string, ShopView>(), []);
  return (
    <>
      {spot && <SpotClock spot={spot} home={home} route={route} train={train} onTrain={setTrain} />}
      <section aria-label={venue ? "행사장 지도" : "상권 지도"} className="rounded-3xl border border-border bg-card p-3 md:p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="지도에 보일 것">
          {has3d && (
            <div role="group" aria-label="지도 보기 방식" className="mr-1 grid grid-cols-2 gap-0.5 rounded-full bg-secondary p-0.5">
              {(["3d", "2d"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("press min-h-11 min-w-11 rounded-full px-3 text-sm font-semibold", view === v ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {v.toUpperCase()}
                </button>
              ))}
            </div>
          )}
          {!spot && <MapSwitch icon={TrainFront} label="막차 시간 알아보기" on={train} set={setTrain} className="mr-2" />}
          <NaverLink query={venue && !spot ? venue.place : (spot?.name ?? a3?.name ?? "")} label="네이버 지도" />
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-0">
            <MapSwitch icon={LocateFixed} label="내 위치 보기" on={meOn} set={onMe} />
            {!layers && (
              <>
                <MapSwitch icon={MoonStar} label="야경 보기" on={night} set={setNight} />
                <MapSwitch icon={CalendarDays} label="근처 행사 보기" on={near} set={setNear} />
              </>
            )}
          </div>
        </div>
        {meNote && (
          <p className="mb-1 flex items-center gap-1.5 px-1 text-sm text-muted-foreground" aria-live="polite">
            {geo.status === "asking" && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />}
            {meNote}
          </p>
        )}
        {venue && (
          <p className="mb-1 flex items-start gap-1.5 px-1 text-sm">
            <span className="mt-1 size-3 shrink-0 rounded-full bg-[#ff5fa2] ring-2 ring-[#ff5fa2]/30" aria-hidden />
            <span className="min-w-0 wrap-text">
              <b>행사장</b> · {venue.place}
              {spot && vAt && <span className="text-muted-foreground tabular-nums"> · {spot.name}까지 {howFar(meters(vAt, spot))}</span>}
            </span>
          </p>
        )}
        {spot ? null : venue ? (
          <p className="px-1 text-sm text-muted-foreground">근처 상권을 누르면 행사장과 한 지도에 모아 보여요</p>
        ) : (
          <p className="px-1 text-sm text-muted-foreground">늦게까지 하는 상권을 누르면 그곳으로 날아가요</p>
        )}
        {a3 ? (
          <Alley3D key={a3.key} area={a3.key} areaName={a3.name} focus={look} views={noViews} pois={pois} zones={layer.zones} shops={false} selected={null} onPick={() => {}} className="mt-2 h-[420px] md:h-[500px]" fallback={map2d} />
        ) : (
          <>
            {!has3d && map2d && (
              // 3D 지도가 없는 상권 — 2D 지도 위에 안내 한 줄(2026-12-18 밤 요청)
              <p role="status" className="mt-2 flex items-start gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm">
                <Box className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 wrap-text">
                  <b className="font-semibold">해당 지역은 아직 3D 지도가 생성되지 않았어요!</b> 본 서비스에서 만나요
                </span>
              </p>
            )}
            {map2d}
          </>
        )}
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          {a3 ? `${a3.name} 둘레 900m 실제 건물·지형·도로 3D · 표지판: ${me ? "내 위치·" : ""}${venue ? "행사장(크게)·" : ""}${near ? "근처 행사·" : ""}${night ? "야경·" : ""}오늘 여는 가게${train ? "·지하철 막차" : ""}` : has3d ? "점선 원 500m·1km · 2D 지도" : "점선 원 500m·1km · 2D 지도"}
        </p>
      </section>
      {train && (home ? route && <TrainList st={st} route={route} center={center} /> : <HomeAsk compact why="막차를 집 방향으로 보려면 집 근처 역을 알려 주세요." />)}
    </>
  );
}

/**
 * 3. 이 상권에서 — 집 가는 막차 · 출발 권장 · 마지막 주문 세 값만 (lib/lastOrder.ts).
 * 상권엔 가게별 마감이 없어 막차 기준만, 먹는 시간은 외식 평균(가정) — 설명 문장은 2026-12-18에 빼고 각 칸의 title에만 둔다
 */
function SpotClock({ spot, home, route, train, onTrain }: { spot: Spot; home: string | null; route: RouteResult | null; train: boolean; onTrain: (v: boolean) => void }) {
  // route는 1분마다 새로 계산된다 → 같이 다시 계산
  const lo = useMemo(() => (home ? lastOrder({ lat: spot.lat, lon: spot.lon, kind: "기타 외식" }, null, home) : null), [spot, home, route]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = lo?.route;
  // 집을 모르거나 집 가는 막차가 끊겼어도 마지막 주문은 늘 보인다(2026-12-19 요청) —
  // 그때는 이 상권에서 가장 가까운, 아직 열차가 남은 역의 막차로 계산한다(다 끊겼으면 가장 가까운 역의 오늘 막차, 지난 시각은 줄 긋기)
  const near = useMemo(() => {
    if (lo && r) return null;
    const { min } = serviceNow();
    const list = stationsNow(Date.now(), spot).filter((x) => x.dirs.length);
    const s = list.find((x) => x.latest) ?? list[0];
    if (!s) return null;
    const t = s.latest ?? s.dirs.flatMap((d) => d.trains).sort((a, b) => b.left - a.left)[0];
    const leave = min + t.left - s.walk - 5;
    const at = leave - EAT_DEFAULT;
    return { s, t, leave: clockMin(leave), at: clockMin(at), gone: at < min, trainGone: t.left < 0 };
  }, [spot, lo, r, route]); // eslint-disable-line react-hooks/exhaustive-deps
  const cells = lo && r
    ? [
        { k: "집 가는 막차", v: clock(r.train.t), tip: `${r.from.st.line} ${r.from.st.name}역${r.via ? ` → ${r.via.name} 환승` : ""}`, gone: false },
        { k: "출발 권장", v: lo.leave ?? "—", tip: `${r.from.st.name}역까지 걸어서 ${r.from.walk}분 + 여유 5분`, gone: false },
        { k: "마지막 주문", v: lo.clock, tip: `출발 권장 시각 − 다 먹기까지 ${EAT_DEFAULT}분(외식 평균으로 잡음)`, gone: lo.left < 0 },
      ]
    : near
      ? [
          { k: `${near.s.st.name}역 막차`, v: clock(near.t.t), tip: `${near.s.st.line} ${near.s.st.name}역 · ${near.t.dest}행 · 걸어서 ${near.s.walk}분`, gone: near.trainGone },
          { k: "출발 권장", v: near.leave, tip: `${near.s.st.name}역까지 걸어서 ${near.s.walk}분 + 여유 5분`, gone: near.trainGone },
          { k: "마지막 주문", v: near.at, tip: `출발 권장 시각 − 다 먹기까지 ${EAT_DEFAULT}분(외식 평균으로 잡음)`, gone: near.gone },
        ]
      : null;
  return (
    <section aria-labelledby="h-spot-clock" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="h-spot-clock" className="flex min-w-0 items-center gap-2 font-semibold"><Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden /> <span className="min-w-0 wrap-text">{spot.name}에서 오늘 밤</span></h2>
        <MapSwitch icon={TrainFront} label="지도에 막차 위치 보이기" on={train} set={onTrain} className="ml-auto" />
      </div>
      {!(lo && r) && (
        <p className="mt-2 wrap-text text-sm text-muted-foreground">
          {home ? `오늘 여기서 집(${home})까지 가는 막차가 끊겼어요.` : "집을 정하기 전이에요."}
          {near && ` 가장 가까운 ${near.s.st.name}역 막차로 계산했어요.`}
        </p>
      )}
      {cells && (
        // 세 값만 — 막차 · 출발 권장 · 마지막 주문(2026-12-18). 좁은 화면에서는 한 줄에 하나씩
        <dl className="mt-3 grid grid-cols-1 gap-2 min-[440px]:grid-cols-3">
          {cells.map((x) => (
            <div key={x.k} title={x.tip} className="flex min-w-0 items-baseline justify-between gap-3 rounded-2xl bg-secondary px-4 py-3 min-[440px]:block">
              <dt className="wrap-text text-xs text-muted-foreground">{x.k}</dt>
              <dd className={cn("text-[26px] leading-tight font-bold tabular-nums", x.gone && "text-muted-foreground line-through")}>{x.v}</dd>
            </div>
          ))}
        </dl>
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
// 가운데: 고른 상권 · 행사로 들어왔으면 행사장(크게). 둘 다 있으면 둘의 가운데로 잡고 둘이 한 화면에 모이게 줄인다.
// 근처 상권 가운데 핫플(오늘 사장님들이 연 곳 · 서울시 지원)은 이름을 붙여 보여 준다.
const R_M = 1200;
function AroundMap({ areaKey, spot, venue, events, night, st, route, me }: { areaKey: string; spot: Spot | null; venue: CityEvent | null; events: CityEvent[]; night: boolean; st: StationNow[]; route: RouteResult | null; me?: LatLon }) {
  const sync = useSync();
  const hotOf = useHotOf();
  const [ref, w] = useWidth<HTMLDivElement>(600);
  const h = Math.min(Math.max(w, 280), 460);
  const vAt: LatLon | null = venue ? { lat: venue.lat!, lon: venue.lon! } : null;
  const both = vAt && spot ? meters(vAt, spot) : 0;
  const center: LatLon = vAt && spot ? { lat: (vAt.lat + spot.lat) / 2, lon: (vAt.lon + spot.lon) / 2 } : (spot ?? vAt)!;
  // 둘 다 있으면 둘 사이 거리에 맞춰 당겨 본다(가까우면 크게), 하나면 1.2km
  const R = vAt && spot ? Math.min(Math.max(both / 2 + 350, 500), 1600) : R_M;
  const k = (Math.min(w, h) / 2 - 20) / R;
  // 웹 메르카토르 — 바탕 지도 타일(Esri, 키 없음)과 점이 정확히 겹치게 같은 투영을 쓴다(2026-12-18 밤)
  const Z = Math.log2(156_543.034 * Math.cos((center.lat * Math.PI) / 180) * k); // k(px/m)에 맞는 소수 줌
  const S = 256 * 2 ** Z;
  const merc = (p: LatLon) => {
    const r = (p.lat * Math.PI) / 180;
    return [(p.lon + 180) / 360, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2] as const;
  };
  const [cmx, cmy] = merc(center);
  const xy = (p: LatLon) => {
    const [mx, my] = merc(p);
    return [w / 2 + (mx - cmx) * S, h / 2 + (my - cmy) * S] as const;
  };
  const tiles = useBaseTiles(Z, cmx, cmy, w, h);
  const clip = useId();
  const inside = (p: LatLon) => meters(center, p) <= R;
  const others = nearbyLate(center, R).filter((x) => x.item.cd !== spot?.cd);
  const evs = events.filter((e) => e.id !== venue?.id && typeof e.lat === "number" && inside({ lat: e.lat!, lon: e.lon! })).slice(0, 12);
  const nights = night ? nearbySpots(center, R).slice(0, 6) : [];
  const label = (s: StationNow) => {
    const r = route?.routes.find((x) => x.from.st.name === s.st.name);
    if (r) return r.train.left >= 0 ? `집 ${r.train.est ? "~" : ""}${clock(r.train.t)}` : "집 막차 끝";
    return s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 120 ? ` · ${leftLabel(s.latest.left)}` : ""}` : "막차 끝";
  };
  const [cx, cy] = xy(center);
  // 이름표 — 겹치면 위·아래로 비켜 놓는다 (같은 이름 환승역은 하나만). 행사장·고른 상권·핫플 상권·역 순으로 자리를 잡는다
  const placed: { left: number; top: number; tw: number }[] = [];
  const place = (x: number, y: number, text: string, gap = 0) => {
    const tw = text.length * 11 + 14;
    const left = Math.min(Math.max(x - tw / 2, 4), w - tw - 4);
    const hit = (top: number) => top < 2 || top > h - 26 || placed.some((q) => left < q.left + q.tw && q.left < left + tw && top < q.top + 26 && q.top < top + 26);
    const top = [y - 34 - gap, y + 12 + gap, y - 62 - gap, y + 40 + gap, y - 90 - gap, y + 68 + gap].find((t) => !hit(t)) ?? y - 34 - gap;
    placed.push({ left, top, tw });
    return { x, y, left, top, tw, text };
  };
  const vTag = vAt ? place(...xy(vAt), "행사장", 12) : null;
  // 내 위치 — 지도 원 밖이면 원 가장자리에 그 방향으로, 거리와 함께
  const meAt = (() => {
    if (!me) return null;
    const m = meters(center, me);
    const [x, y] = xy(me);
    if (m <= R) return { x, y, out: false, tag: place(x, y, "내 위치") };
    const f = (R * k) / Math.hypot(x - cx, y - cy);
    const ex = cx + (x - cx) * f, ey = cy + (y - cy) * f;
    return { x: ex, y: ey, out: true, tag: place(ex, ey, `내 위치 ${howFar(m)}`) };
  })();
  const sTag = spot ? place(...xy(spot), short(spot.name)) : null;
  const hots = others
    .map(({ item: s }) => ({ s, hot: hotOf(s.cd) }))
    .filter((x) => x.hot)
    .slice(0, 4)
    .map(({ s, hot }) => ({ cd: s.cd, hot, ...place(...xy(s), short(s.name)) }));
  const names = new Set<string>();
  const tags = st
    .filter((s) => inside(s.st) && !names.has(s.st.name) && (names.add(s.st.name), true))
    .map((s) => ({ id: s.st.id, color: LINE_COLOR[s.st.line] ?? "#777", ...place(...xy(s.st), `${s.st.name} ${label(s)}`) }));
  const spotHref = (cd: string) => (cd === SAMCHEONG_CD ? href("/tonight", sync.room, null, { area: "samcheong" }) : href("/tonight", sync.room, null, { area: areaKey, spot: cd, ev: venue?.id }));
  const pill = (t: { x: number; y: number; left: number; top: number; tw: number; text: string }, bold = false) => (
    <>
      <line x1={t.x} y1={t.y} x2={t.x} y2={t.top + (t.top < t.y ? 24 : 0)} className="stroke-border" />
      <rect x={t.left} y={t.top} width={t.tw} height={24} rx={12} className={bold ? "fill-foreground" : "fill-card stroke-border"} />
      <text x={t.left + t.tw / 2} y={t.top + 16.5} textAnchor="middle" fontSize={12} fontWeight={bold ? 700 : 600} className={bold ? "fill-background" : "fill-foreground"}>{t.text}</text>
    </>
  );
  return (
    <div ref={ref} className="mt-2">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${venue ? `행사장 ${venue.place}` : ""}${venue && spot ? "과 " : ""}${spot ? `${spot.name}` : ""} 둘레 ${R >= 1000 ? `${(R / 1000).toFixed(1)}km` : `${Math.round(R / 10) * 10}m`} — 상권 ${others.length}곳, 행사 ${evs.length + (venue ? 1 : 0)}곳${nights.length ? `, 야경 ${nights.length}곳` : ""}${st.length ? `, 지하철역 ${st.length}곳` : ""}`} className="block rounded-2xl bg-secondary/50">
        <defs>
          <clipPath id={clip}><rect width={w} height={h} rx={16} /></clipPath>
        </defs>
        {/* 바탕 지도 — Esri 어두운 회색 타일(키 없음), 테마와 상관없이 어두운 지도 하나. 못 받으면 빈 바탕 그대로 */}
        <g clipPath={`url(#${clip})`} opacity={0.9} aria-hidden>
          {tiles.map((t) => <image key={t.key} href={t.url} x={t.x} y={t.y} width={t.size + 0.5} height={t.size + 0.5} preserveAspectRatio="none" />)}
        </g>
        {[500, 1000].filter((r) => r < R).map((r) => (
          <g key={r}>
            <circle cx={cx} cy={cy} r={r * k} fill="none" className="stroke-border" strokeDasharray="4 5" />
            <text x={cx + r * k * 0.71 + 4} y={cy - r * k * 0.71 - 4} className="fill-muted-foreground" fontSize={11}>{r === 500 ? "500m" : "1km"}</text>
          </g>
        ))}
        <text x={w - 14} y={22} textAnchor="end" className="fill-muted-foreground" fontSize={12} fontWeight={700}>N ↑</text>
        {vAt && spot && <line x1={xy(vAt)[0]} y1={xy(vAt)[1]} x2={xy(spot)[0]} y2={xy(spot)[1]} className="stroke-foreground" strokeWidth={1.5} strokeDasharray="2 5" opacity={0.5} />}
        {others.map(({ item: s }) => {
          const [x, y] = xy(s);
          const hot = hotOf(s.cd);
          return (
            <a key={s.cd} href={spotHref(s.cd)} aria-label={`${s.name} 상권${hot ? " · 핫플" : ""}`}>
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <circle cx={x} cy={y} r={hot ? 7 : 5} className={hot === "owner" ? "fill-lit" : hot ? "fill-foreground" : "fill-muted-foreground"} opacity={hot ? 1 : 0.7} />
              <title>{s.name}</title>
            </a>
          );
        })}
        {evs.map((e) => {
          const [x, y] = xy({ lat: e.lat!, lon: e.lon! });
          return <circle key={e.id} cx={x} cy={y} r={venue ? 4 : 5} fill="#ff5fa2" opacity={venue ? 0.55 : 1}><title>{e.title}</title></circle>;
        })}
        {nights.map(({ item: n }) => {
          const [x, y] = xy(n);
          return <circle key={n.id} cx={x} cy={y} r={5} fill="#8fd3ff" stroke="white" strokeWidth={1.5}><title>{`야경 · ${n.name}`}</title></circle>;
        })}
        {hots.map((t) => <g key={t.cd}>{pill(t)}</g>)}
        {tags.map((t) => (
          <g key={t.id}>
            {pill(t)}
            <circle cx={t.x} cy={t.y} r={7} fill={t.color} stroke="white" strokeWidth={2} />
          </g>
        ))}
        {sTag && (
          <g>
            {pill(sTag, true)}
            <circle cx={sTag.x} cy={sTag.y} r={11} className="fill-foreground" opacity={0.15} />
            <circle cx={sTag.x} cy={sTag.y} r={6} className="fill-foreground" />
          </g>
        )}
        {meAt && (
          <g>
            <line x1={meAt.x} y1={meAt.y} x2={meAt.x} y2={meAt.tag.top + (meAt.tag.top < meAt.y ? 24 : 0)} stroke="#2f80ff" />
            <rect x={meAt.tag.left} y={meAt.tag.top} width={meAt.tag.tw} height={24} rx={12} fill="#2f80ff" />
            <text x={meAt.tag.left + meAt.tag.tw / 2} y={meAt.tag.top + 16.5} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{meAt.tag.text}</text>
            {!meAt.out && <circle cx={meAt.x} cy={meAt.y} r={16} fill="#2f80ff" opacity={0.18} />}
            <circle cx={meAt.x} cy={meAt.y} r={meAt.out ? 5 : 7} fill="#2f80ff" stroke="white" strokeWidth={2.5} />
          </g>
        )}
        {vTag && (
          <g>
            <circle cx={vTag.x} cy={vTag.y} r={30} fill="#ff5fa2" opacity={0.14} />
            <circle cx={vTag.x} cy={vTag.y} r={20} fill="#ff5fa2" opacity={0.25} />
            <rect x={vTag.left} y={vTag.top} width={vTag.tw} height={24} rx={12} fill="#ff5fa2" />
            <text x={vTag.left + vTag.tw / 2} y={vTag.top + 16.5} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{vTag.text}</text>
            <circle cx={vTag.x} cy={vTag.y} r={12} fill="#ff5fa2" stroke="white" strokeWidth={3} />
          </g>
        )}
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
        {meAt && <span className="flex items-center gap-1.5"><Dot className="bg-[#2f80ff] ring-2 ring-[#2f80ff]/30" />내 위치</span>}
        {venue && <span className="flex items-center gap-1.5"><Dot className="bg-[#ff5fa2] ring-2 ring-[#ff5fa2]/30" />행사장</span>}
        {spot && <span className="flex items-center gap-1.5"><Dot className="bg-foreground" />{spot.name}</span>}
        {hots.some((x) => x.hot === "owner") && <span className="flex items-center gap-1.5"><Dot className="bg-lit" />오늘 사장님들이 연 상권</span>}
        <span className="flex items-center gap-1.5"><Dot className="bg-muted-foreground" />{spot ? "다른 상권" : "근처 상권"}</span>
        {evs.length > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-[#ff5fa2]/60" />{venue ? "다른 행사" : "오늘 행사"}</span>}
        {nights.length > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-[#8fd3ff]" />야경</span>}
        {st.length > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-[#ef7c1c]" />지하철역 막차</span>}
      </p>
      <p className="mt-1 px-1 text-[11px] text-muted-foreground/80">
        지도 Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">Esri</a> · Esri, HERE, Garmin, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">OpenStreetMap</a> contributors
      </p>
    </div>
  );
}
/** 이름표에 쓰는 짧은 상권 이름 — 괄호 설명은 뺀다 */
const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

/** 위치가 필요한 'my' 지역인데 아직 위치가 없을 때 */
export function NeedLocation() {
  const geo = useGeo();
  const sync = useSync();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <FlowBar back={href("/tonight", sync.room, null)} backLabel="지역 바꾸기" />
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

