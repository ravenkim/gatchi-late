// 사장님 첫 페이지(2026-12-18 밤에 처음부터 다시 짬) — 두 걸음이다.
//   1. OwnerArea: 가게가 있는 동을 묻는다(동 이름 검색 · 내 위치). 상호·주소는 아직 묻지 않는다.
//   2. OwnerHub: 그 동의 한 장 — 맨 위 [주변 사장님들과 신청하기] → 지금 열려 있는 동네 이벤트(참여하기) → 이 지역 행사 일정(기간 고르기용)
//      → 아래로 대문처럼 큰 제목 + 그림 하나씩: 세금 혜택(연장영업한 날 수 기준) · 이 동네의 밤에 남는 사람 대비 매출(그래프에서 이 동만 밝힘).
// 상호·주소는 묻지 않는다(2026-12-18 밤, '가게 이름과 주소' 화면을 뺌) — 고른 동의 예시 가게로 신청 화면을 열고, 함께할 가게는 신청 화면의 리스트에 적는다.
// 삼청동 밖 동을 고르면 막지 않고 그 동의 대표 상권으로 연다(lib/place.ts).
// 위치(GPS)는 누른 뒤에만 묻고 서버로 보내지 않는다(lib/geo.ts). 동·상호·가게는 이 기기에만 둔다(lib/owner.ts).
// 화면 정의: docs/screens.md §4.0
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronRight, Flag, LocateFixed, MapPin, Moon, PartyPopper, Search, Users } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Ask } from "@/app/Ask";
import { Dot, Page } from "@/app/bits";
import { Mascot } from "@/app/Mascot";
import { cn } from "@/lib/utils";
import { daysBetween, kstDate, type CityEvent } from "../lib/events";
import { locate, useGeo } from "../lib/geo";
import { MIN_TEAMS } from "../lib/match";
import { cookLabel, typeLabel, useMateInfo } from "../lib/mates";
import { nightAdvice, RECOMMEND_RET, type NightAdvice } from "../lib/nightAdvice";
import { economy, extension, hourLabel, pct } from "../lib/model";
import { distLabel, meters, walkMin, type LatLon } from "../lib/nearby";
import { areaOfCd, cdsOf, clearOwner, dongs, nearestRow, setArea, setStart, useOwner, useOwnerArea, useRegionPledges, type Dong } from "../lib/owner";
import { areaShop, PILOT, placeOf, regionShop, withOwner } from "../lib/place";
import { areaCode } from "../lib/regionMap";
import { search } from "../lib/search";
import { dayLabel, PERIOD_MAX_DAYS, periodLabel, themeGroups, type ThemeGroup } from "../lib/theme";
import { demo, demoMe, shopById } from "../store";
import { useSync } from "../sync";
import { useCustomAreas } from "../twin/customAreas";
import regionFlow from "../data/region-flow.json";
import { usualDaySales } from "../lib/daySales";
import { PairBars } from "../ui/PairBars";
import { RetScatter } from "../ui/RetScatter";
import { useWidth } from "../ui/useWidth";
import { useEvents } from "../useCity";
import { approvalKey, useApprovals } from "../lib/approvals";
import { decisionOf, litOf } from "../lib/lit";

/**
 * 사장님 화면의 한 단계 뒤로 — 신청 화면 → 그 동의 한 장(정보) → 지역 선택.
 * 단계가 주소가 아니라 이 기기 값(lib/owner.ts)이라 브라우저 뒤로 대신 본문 맨 위에 둔다. href를 주면 그 주소(기본 탭)로도 옮긴다
 */
export function OwnerBack({ label, onClick, href }: { label: string; onClick: () => void; href?: string }) {
  const cls = "-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground";
  const body = (
    <>
      <ArrowLeft className="size-4 shrink-0" aria-hidden /> <span className="wrap-text">뒤로 · {label}</span>
    </>
  );
  return href ? (
    <a href={href} onClick={onClick} className={cls}>
      {body}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

// ── 1. 가게가 있는 동 ────────────────────────────────────────────────────────
/** 바로 누를 수 있는 동 — 시범 골목(삼청동)을 맨 앞에, 그다음 외식 점포가 많은 동 */
const QUICK: Dong[] = (() => {
  const pilot = dongs.find((d) => d.cd === PILOT.cd);
  const top = dongs.filter((d) => d !== pilot).sort((a, b) => b.stores - a.stores).slice(0, 7);
  return pilot ? [pilot, ...top] : top;
})();

/** 첫 페이지의 첫 물음 — 사장님 가게가 어느 동에 있는지. 고르면 그 동의 한 장(OwnerHub)이 열린다 */
export function OwnerArea() {
  const geo = useGeo();
  const [q, setQ] = useState("");
  const [want, setWant] = useState(false);
  const hits = useMemo(() => (q.trim() ? search(q, dongs, 8) : []), [q]);
  const pick = (d: Dong) => {
    setArea({ dong: d.name, gu: d.gu, cd: d.cd });
    // 예전에 고른 방식이 남아 있어도 이 동의 첫 페이지부터 보여 준다
    setStart(null);
  };
  /** 지금 위치에서 가장 가까운 상권의 동 */
  const here = (p: LatLon) => {
    const { row } = nearestRow(p);
    const d = dongs.find((x) => x.gu === row.gu && x.name === row.dong);
    if (d) pick(d);
  };

  useEffect(() => {
    if (want && geo.status === "on" && geo.pos) {
      setWant(false);
      here(geo.pos);
    }
  }, [want, geo]); // eslint-disable-line react-hooks/exhaustive-deps

  const note =
    !want ? null
    : geo.status === "asking" ? "위치 확인 중…"
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요 — 동 이름으로 찾아 주세요"
    : geo.status === "unavailable" ? "위치를 찾지 못했어요 — 동 이름으로 찾아 주세요"
    : geo.status === "outside" ? "서울 밖이에요 — 동 이름으로 찾아 주세요"
    : null;

  return (
    <Page>
      <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4">
        <Ask pose="wave" title="사장님, 가게가 어느 동에 있나요?">
          <p className="mt-1 wrap-text text-[15px] text-muted-foreground">그 동네의 이벤트와 행사 일정, 세금 혜택을 보여 드릴게요.</p>
          <div className="mt-3 grid gap-2">
            <label className="relative block">
              <span className="sr-only">동 이름</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 삼청동" autoFocus className="h-12 rounded-2xl pl-9 text-base" />
            </label>
            {hits.length > 0 && (
              <ul className="grid gap-1" aria-label="찾은 동">
                {hits.map((d) => (
                  <li key={d.key}>
                    <button type="button" onClick={() => pick(d)} className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 rounded-xl px-3 py-2 text-left hover:bg-secondary">
                      <b className="wrap-text">{d.name}</b>
                      <span className="text-xs text-muted-foreground">{d.gu}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {q.trim() && !hits.length && <p className="px-1 wrap-text text-sm text-muted-foreground">찾는 동이 없어요. 동 이름(예: 삼청동)이나 구 이름으로 찾아 주세요.</p>}
            {!q.trim() && (
              <ul className="flex flex-wrap gap-2" aria-label="바로 고르기">
                {QUICK.map((d) => (
                  <li key={d.key}>
                    <button type="button" onClick={() => pick(d)} className="press min-h-11 rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40">
                      {d.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="outline"
              className="h-12 justify-start gap-2 rounded-2xl px-4 text-base"
              disabled={geo.status === "asking"}
              onClick={() => {
                setWant(true);
                if (geo.status === "on" && geo.pos) here(geo.pos);
                else locate();
              }}
            >
              <LocateFixed className="size-5" aria-hidden /> 지금 위치로 정하기
            </Button>
            {note && <p className="px-1 text-sm text-muted-foreground" aria-live="polite">{note}</p>}
          </div>
        </Ask>
        <p className="px-1 wrap-text text-xs text-muted-foreground">로그인 없이 이 기기에만 저장해요. 상호와 주소는 신청할 때 정해도 돼요.</p>
      </div>
    </Page>
  );
}

// ── 2. 그 동의 한 장 ─────────────────────────────────────────────────────────
/** 설명 숫자의 기준 — 평소 마감(21시) 뒤 24시까지, MIN_TEAMS곳이 같이 열 때. 신청 화면과 같은 계산(lib/model.ts) */
const EX = { close: 21, until: 24 };
/** 세금 혜택 그래프의 연장영업 날 수 (한 해) */
const TAX_DAYS = [30, 90, 180, 365] as const;
/** 이 지역 행사 — 동 가운데에서 이 거리 안(행사 지역 동참과 같은 기준, lib/nearby.ts) */
const EVENT_M = 1500;
/** 행사 목록은 먼저 이만큼만 보여 준다 */
const EVENTS_FIRST = 5;
const S = demo.seoul;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

/** 언제·누가 오는 동네인지 — 상권별 사람 · 외식 매출 (scripts/build-regions.mjs → data/region-flow.json) */
type Flow = { t: number[]; ts: number[]; d: number[]; ds: number[]; a: number[]; as: number[] };
const FLOW = regionFlow as Record<string, Flow>;
const BANDS = ["6~11시", "11~14시", "14~17시", "17~21시", "21~24시"] as const;
const DAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;
const AGES = ["10대", "20대", "30대", "40대", "50대", "60대+"] as const;
const AGE_FULL = ["10대", "20대", "30대", "40대", "50대", "60대 이상"] as const;
/** "50대예요" · "60대 이상이에요" / "50대가" · "60대 이상이" */
const ageIs = (i: number) => `${AGE_FULL[i]}${i === 5 ? "이에요" : "예요"}`;
const ageSubj = (i: number) => `${AGE_FULL[i]}${i === 5 ? "이" : "가"}`;
const top = (xs: readonly number[]) => xs.indexOf(Math.max(...xs));
/** 천분율 → "22%" */
const mil = (v: number) => `${Math.round(v / 10)}%`;

export function OwnerHub() {
  const sync = useSync();
  const owner = useOwner();
  const picked = useOwnerArea();
  // 가게를 정했으면 그 가게의 동, 아니면 첫 물음에서 고른 동
  const area = useMemo(() => (owner ? areaOfCd(owner.region?.cd ?? PILOT.cd) : picked) ?? areaOfCd(PILOT.cd)!, [owner, picked]);
  const place = useMemo(() => (area.cd === PILOT.cd ? PILOT : placeOf(area.cd)) ?? PILOT, [area]);
  const regionPledges = useRegionPledges(place.cd);
  const pledges = place.pilot ? sync.pledges : regionPledges;
  // 가게를 아직 안 정했으면 그 동의 예시 가게(대표 업종) 기준으로 계산한다
  const me = useMemo(
    () => (place.pilot ? withOwner(shopById.get(sync.you ?? demo.me) ?? demoMe, owner, PILOT) : owner?.region ? regionShop(owner, place) : areaShop(place)),
    [place, owner, sync.you],
  );
  const cityAreas = useCustomAreas();
  const supported = place.pilot || cityAreas.some((a) => a.code === areaCode(place.cd) && a.by !== "owner");

  // 지금 열려 있는 동네 이벤트 — 사장님들이 연 테마 묶음
  // 켜짐 = 성립 + 서울시 승인 (lib/lit.ts)
  const approvals = useApprovals();
  const now = useMemo(() => litOf(pledges, approvals, place.cd), [pledges, approvals, place.cd]);
  const themes = useMemo(() => themeGroups(pledges, now), [pledges, now]);
  const mine = pledges.some((p) => p.shop === me.id);
  const info = useMateInfo();
  const nameOf = (id: string) => (id === me.id ? (owner?.name ?? "우리 가게") : info[id]?.name || (shopById.get(id)?.addr ?? "함께하는 가게"));
  // 줄을 누르면 뜨는 상세 — "event"(서울시 행사 지역) 또는 테마 묶음 key (2026-12-18 밤 요청)
  const [detail, setDetail] = useState<string | null>(null);
  /** 테마 묶음의 지금 상태 — 켜짐 = 성립 + 서울시 승인 (lib/lit.ts) */
  const statusOf = (g: ThemeGroup): { label: string; note: string } => {
    const dec = decisionOf(approvalKey(place.cd, g), approvals);
    const need = MIN_TEAMS - g.shops.length;
    if (g.lit > 0) return { label: "켜짐", note: "서울시 승인을 받아 오늘 밤 손님 화면에 켜져 있어요." };
    if (need > 0) return { label: "모집 중", note: `대표 포함 ${MIN_TEAMS}곳이 모이면 서울시에 신청이 올라가요. ${need}곳 더 함께하면 돼요.` };
    if (dec === "no") return { label: "반려", note: "서울시가 이번 신청을 반려했어요. 대표 사장님이 내용을 고쳐 다시 올릴 수 있어요." };
    if (dec === "ok") return { label: "승인됨", note: g.from && g.from > today ? `서울시가 승인했어요. ${dayLabel(g.from)} 밤부터 켜져요.` : "서울시가 승인했어요." };
    return { label: "승인 대기", note: `${MIN_TEAMS}곳이 모였어요. 서울시가 승인하면 손님 화면에 켜져요.` };
  };
  const actOf = (g: ThemeGroup) => {
    const my = g.shops.includes(me.id);
    return { my, label: my ? "신청 보기" : "참여하기", go: () => (my ? setStart(g.lead === me.id ? "lead" : "join") : setStart("join", { join: g.key })) };
  };

  // 이 지역 행사 — 오늘 진행 중인 것 먼저(축제 · 빨리 끝나는 순), 그다음 7일 안에 시작하는 것
  const { data } = useEvents();
  const today = kstDate(Date.now());
  const events = useMemo(() => {
    const seen = new Set<string>();
    const soon = (e: CityEvent) => e.start > today;
    return [...(data?.events ?? []), ...(data?.soon ?? [])]
      .filter((e) => typeof e.lat === "number" && typeof e.lon === "number" && e.end >= today && !seen.has(e.id) && !!seen.add(e.id))
      .map((e) => ({ e, m: meters(place.center, { lat: e.lat!, lon: e.lon! }) }))
      .filter((x) => x.m <= EVENT_M)
      .sort((a, b) => Number(soon(a.e)) - Number(soon(b.e)) || (soon(a.e) ? a.e.start.localeCompare(b.e.start) : Number(b.e.festival) - Number(a.e.festival) || a.e.end.localeCompare(b.e.end)) || a.m - b.m);
  }, [data, place, today]);
  // 오늘 진행 중인 행사가 근처에 있으면 조건 없이 동참할 수 있다(행사 지역)
  const onNow = events.filter((x) => x.e.start <= today);
  const [allEvents, setAllEvents] = useState(false);
  const maxTo = addDays(today, PERIOD_MAX_DAYS - 1);

  // 세금 혜택 — 연장영업 시간 매출에 붙는 부가세(매출세액 − 의제매입세액)가 상한이다. 화면에는 그 매출 대비 비율과, 날 수별로 가게 한 해 매출 대비 혜택(%) 그래프만 보인다(금액은 뺌).
  // 한 해 숫자라 오늘 예보가 아니라 분기 평균(상권분석서비스)으로 계산한다
  const m = place.model;
  const store = place.perStore[me.cat] ?? place.perStore["기타"];
  const night = extension(m, store, EX.close, EX.until, MIN_TEAMS, 0).reduce((a, r) => a + r.sales, 0);
  const rate = night > 0 ? economy(night, m.foodCostRate).vat / night : 0;
  const rateText = (rate * 100).toFixed(1);

  // 이 동네의 밤 — 남는 사람에 비해 남는 매출 (서울 저녁 외식 상권 가운데 이 동만 밝힌다)
  const row = S.rows.find((r) => r.cd === place.cd);
  const inDong = useMemo(() => cdsOf(area), [area]);
  const [chartRef, chartW] = useWidth<HTMLDivElement>(560);
  const flow = row && FLOW[row.cd];
  // 세금 혜택을 가게 한 해 매출 대비 %로 — 평소 하루 매출(11~21시) = 저녁 시간당 매출 × 시간대별 매출 비율(저녁 = 100, region-flow) × 시간 수.
  // 한 해 매출 = 365 × 평소 하루 + 연장영업한 날 수 × 하룻밤 더 판 매출. 시간대 자료가 없으면 낮도 저녁만큼 판다고 본다
  const dayBase = usualDaySales(store, place.cd);
  const taxShare = (d: number) => {
    const v = (d * night * rate) / (365 * dayBase + d * night);
    return `${(v * 100).toFixed(v < 0.01 ? 2 : 1)}%`;
  };
  // 맨 위 결론: 야간 영업을 추천하는지(밤에 사람이 남는가) → 근거(사람 > 매출) → 몇 시까지(막차) → 근거 (lib/nightAdvice.ts)
  const advice = row ? nightAdvice(place.center, row.popRet, row.salesRet) : null;
  const sign = !row ? "" : row.conv < 0.95 ? ">" : row.conv > 1.05 ? "<" : "≈";
  const gist = !row || !advice ? "" : !advice.ok ? "밤에는 지나는 사람이 적어요" : row.closed ? "유동인구는 많은데,\n해당 지역에서 쓰이는 돈이 적어요" : row.conv < 0.95 ? "밤에 더 팔 여지가 있어요" : "밤에도 손님이 있어요";
  const why =
    !row || !advice
      ? ""
      : !advice.ok
        ? `밤 9시가 넘으면 사람은 저녁의 ${pct(row.popRet)}, 매출은 ${pct(row.salesRet)}로 줄어요. 늦게 열어도 받을 손님이 적어요. 근처에 행사가 있는 날처럼 사람이 모이는 날만 골라 여는 편이 나아요.`
        : row.closed
          ? "사람은 있는데 문 연 가게가 모자란 동네예요."
          : row.conv < 0.95
            ? "밤에 남는 사람만큼은 아직 팔리지 않아요. 같이 열면 그 차이를 줄일 수 있어요."
            : row.conv > 1.05
              ? "사람은 줄어도 남은 손님이 그만큼 더 써요. 늦게 여는 가게가 이미 손님을 받고 있어요."
              : "밤에 남는 사람만큼 매출도 남아요. 늦게 여는 가게가 이미 손님을 받고 있어요.";

  const lead = () => setStart("lead");

  return (
    <Page>
      <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-10">
        <header className="grid gap-2">
          {/* 한 단계 뒤로 — 지역 선택(2026-12-18 밤 요청: 신청 → 정보 → 지역 선택 순서로 되돌아간다) */}
          <OwnerBack label="지역 선택" onClick={() => {
              if (owner) clearOwner();
              setArea(null);
            }} />
          <p className="flex min-w-0 items-center gap-1.5 wrap-text text-sm font-semibold text-muted-foreground">
            <MapPin className="size-4 shrink-0" aria-hidden />
            {area.gu} {area.dong}
            {owner ? ` · ${owner.name}` : ""}
          </p>
          <div className="flex items-end justify-between gap-3">
            <h1 className="min-w-0 wrap-text text-[28px] leading-tight font-bold tracking-tight md:text-4xl">{area.dong}에서 일하시는 사장님,<br />같이 야간 영업을 해볼까요?</h1>
            <Mascot pose="wave" eager className="w-16 shrink-0 sm:w-20" />
          </div>
          <p className="flex items-start gap-2 wrap-text text-sm text-muted-foreground">
            {supported ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden /> : <Users className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <span className="min-w-0">
              {supported ? <b className="text-positive">국가에서 지원 중인 지역이에요!</b> : `아직 지원 지역은 아니지만, 대표 포함 ${MIN_TEAMS}곳이 한 이벤트로 모이면 똑같이 켜져요.`}
            </span>
          </p>
          {advice && (
            <p className="flex items-start gap-2 wrap-text text-sm font-semibold">
              <Moon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0">
                {area.dong}은 연장 영업을 {advice.ok ? <span className="text-positive">추천해요</span> : "추천하지 않아요"}
              </span>
            </p>
          )}
        </header>

        {/* 맨 위 — 주변 사장님들과 신청하기 */}
        <div className="grid gap-2">
          <button type="button" onClick={lead} className="press flex min-h-20 w-full items-center gap-4 rounded-3xl bg-primary px-5 py-4 text-left text-primary-foreground hover:bg-primary/90">
            <Flag className="size-6 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block wrap-text text-xl tracking-tight">주변 사장님들과 신청하기</b>
              <span className="mt-0.5 block wrap-text text-sm text-primary-foreground/80">{mine ? "신청해 둔 내용 보기 · 고치기" : `합의한 가게를 이벤트로 묶어 한 번에 · 대표 포함 ${MIN_TEAMS}곳 · 서울시 승인 뒤 켜져요`}</span>
            </span>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </button>
          {!owner && <p className="px-1 wrap-text text-xs text-muted-foreground">가게 등록 없이 {place.name} 예시 가게로 바로 해 볼 수 있어요.</p>}
        </div>

        {/* 둘째 — 이미 하고 있는 동네 이벤트. 서울시 행사 지역(오늘) 동참이 맨 위, 그 아래 사장님들이 연 테마 */}
        <section aria-labelledby="h-hub-themes">
          <ListHead id="h-hub-themes" title="지금 열려 있는 동네 이벤트" meta={`${themes.length + (onNow.length ? 1 : 0)}개`} />
          {themes.length + onNow.length > 0 ? (
            <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
              {onNow.length > 0 && (
                <HubRow
                  icon={<PartyPopper className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
                  title={`${onNow[0].e.title}${onNow.length > 1 ? ` 외 ${onNow.length - 1}개` : ""}`}
                  sub="서울시 행사 지역 · 기다리지 않고 바로 켜져요"
                  action="동참하기"
                  onClick={() => setStart("join", { join: "event" })}
                  onOpen={() => setDetail("event")}
                />
              )}
              {themes.map((g) => {
                const a = actOf(g);
                return (
                  <HubRow
                    key={g.key}
                    icon={<Dot className={g.lit > 0 ? "bg-lit" : "bg-dot"} />}
                    title={g.theme}
                    sub={`${g.perk ? `혜택 ${g.perk} · ` : ""}대표 ${nameOf(g.lead)} · ${hourLabel(g.until)}까지 · ${periodLabel(g.to, today, g.from)} · ${g.shops.length}곳 · ${statusOf(g).label}`}
                    action={a.label}
                    done={a.my}
                    onClick={a.go}
                    onOpen={() => setDetail(g.key)}
                  />
                );
              })}
            </ul>
          ) : (
            <p className="rounded-3xl border border-dashed border-border px-5 py-6 wrap-text text-[15px] text-muted-foreground">아직 열려 있는 동네 이벤트가 없어요. 위 버튼으로 {area.dong}의 첫 이벤트를 열어 보세요.</p>
          )}
        </section>

        {/* 줄을 누르면 뜨는 상세 — 서울시 행사 지역 */}
        <HubDetail
          open={detail === "event" && onNow.length > 0}
          onClose={() => setDetail(null)}
          title="서울시 행사 지역"
          desc={`오늘 ${short(place.name)} 근처에서 열리는 행사 ${onNow.length}개`}
          action="동참하기"
          onAction={() => setStart("join", { join: "event" })}
        >
          <p className="wrap-text text-[15px] leading-relaxed">
            서울시가 연 행사 근처라 <b>이벤트 이름이나 서울시 승인 없이</b> 신청하면 바로 켜져요. 행사를 보러 온 손님이 끝나고 들르기 좋은 날이에요.
          </p>
          <ul className="mt-4 divide-y divide-border rounded-2xl border border-border" aria-label="오늘 근처 행사">
            {onNow.map(({ e, m: dist }) => (
              <li key={e.id} className="grid gap-1 px-4 py-3">
                {e.url ? (
                  <a href={e.url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center wrap-text font-semibold underline underline-offset-4">
                    {e.title}
                    <span className="sr-only"> (새 창)</span>
                  </a>
                ) : (
                  <b className="wrap-text font-semibold">{e.title}</b>
                )}
                <Facts
                  rows={[
                    ["기간", e.start === e.end ? dayLabel(e.start) : `${dayLabel(e.start)} ~ ${dayLabel(e.end)}`],
                    ["시간", e.time],
                    ["장소", `${e.place} · 걸어서 ${walkMin(dist)}분`],
                    ["분야", e.cat],
                    ["요금", e.free ? "무료" : e.fee || "유료"],
                  ]}
                />
              </li>
            ))}
          </ul>
        </HubDetail>

        {/* 줄을 누르면 뜨는 상세 — 사장님들이 연 테마 */}
        {themes.map((g) => {
          const a = actOf(g);
          const st = statusOf(g);
          const lead = shopById.get(g.lead);
          const ids = [g.lead, ...g.shops.filter((id) => id !== g.lead)].filter((id) => g.shops.includes(id));
          return (
            <HubDetail
              key={g.key}
              open={detail === g.key}
              onClose={() => setDetail(null)}
              title={g.theme}
              desc={`${st.label} · ${g.shops.length}곳`}
              action={a.label}
              onAction={a.go}
            >
              <p className="wrap-text text-[15px] leading-relaxed">{st.note}</p>
              <Facts
                className="mt-3"
                rows={[
                  ["대표", nameOf(g.lead)],
                  ["마감", `${hourLabel(g.until)}까지`],
                  ["기간", periodLabel(g.to, today, g.from)],
                  ["공통 혜택", g.perk],
                ]}
              />
              <p className="mt-5 mb-2 text-[13px] font-semibold text-muted-foreground">함께하는 가게 {g.shops.length}곳</p>
              <ul className="divide-y divide-border rounded-2xl border border-border" aria-label={`${g.theme} 가게`}>
                {ids.map((id) => {
                  const mi = info[id];
                  const s = shopById.get(id);
                  const walk = lead && s && id !== g.lead ? `대표 가게에서 걸어서 ${walkMin(meters(lead, s))}분` : "";
                  const kind = [typeLabel(mi?.type), mi?.kind || s?.kind].filter(Boolean).join(" · ");
                  return (
                    <li key={id} className="grid gap-0.5 px-4 py-3">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <b className="min-w-0 wrap-text font-semibold">{nameOf(id)}</b>
                        {id === g.lead && <Badge className="rounded-full bg-secondary text-secondary-foreground">대표</Badge>}
                        {id === me.id && <Badge className="rounded-full bg-secondary text-secondary-foreground">우리 가게</Badge>}
                      </span>
                      <span className="wrap-text text-xs leading-5 text-muted-foreground">
                        {[kind, [mi?.addr || s?.addr, mi?.detail].filter(Boolean).join(" "), walk, cookLabel(mi?.cook)].filter(Boolean).join(" · ")}
                      </span>
                      {mi?.perk && <span className="wrap-text text-sm font-medium">혜택 {mi.perk}</span>}
                    </li>
                  );
                })}
              </ul>
            </HubDetail>
          );
        })}

        {/* 셋째 — 이 지역 행사 일정. 연장영업 기간을 행사에 맞춰 고르기 쉽게 날짜를 같이 보여 준다 */}
        <section aria-labelledby="h-hub-events">
          <ListHead id="h-hub-events" title="이 지역 행사 일정" meta={data ? `${events.length}개` : undefined} />
          <p className="mb-3 -mt-1 wrap-text text-sm text-muted-foreground">행사가 있는 날에 맞춰 연장영업 기간을 잡아 보세요.</p>
          {events.length > 0 ? (
            <>
              <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
                {events.slice(0, allEvents ? undefined : EVENTS_FIRST).map(({ e, m: dist }) => {
                  const soon = e.start > today;
                  const to = e.end > maxTo ? maxTo : e.end;
                  return (
                    <HubRow
                      key={e.id}
                      icon={
                        <Badge className={cn("w-[4.25rem] shrink-0 justify-center rounded-full", soon ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground")}>
                          {soon ? `${daysBetween(today, e.start)}일 뒤` : e.festival ? "축제" : "진행 중"}
                        </Badge>
                      }
                      title={e.title}
                      href={e.url}
                      sub={`${e.start === e.end ? dayLabel(e.start) : `${dayLabel(e.start)} ~ ${dayLabel(e.end)}`} · ${e.place} · 걸어서 ${walkMin(dist)}분`}
                      action={to > today ? `${dayLabel(to)}까지 신청` : "오늘 하루 신청"}
                      onClick={() => setStart("lead", { ...(soon ? { from: e.start } : {}), to })}
                    />
                  );
                })}
              </ul>
              {events.length > EVENTS_FIRST && (
                <button type="button" onClick={() => setAllEvents(!allEvents)} aria-expanded={allEvents} className="mt-1 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold underline underline-offset-4">
                  {allEvents ? "접기" : `행사 ${events.length - EVENTS_FIRST}개 더 보기`}
                </button>
              )}
            </>
          ) : (
            <p className="rounded-3xl border border-dashed border-border px-5 py-6 wrap-text text-[15px] text-muted-foreground" role="status">
              {data ? "오늘부터 한 주 동안 근처에 잡힌 행사가 없어요. 기간은 신청할 때 달력에서 정할 수 있어요." : "행사 일정을 불러오는 중…"}
            </p>
          )}
          <p className="mt-2 px-1 wrap-text text-xs text-muted-foreground">
            {short(place.name)} 가운데에서 {distLabel(EVENT_M)} 안 · 오늘 진행 중이거나 7일 안에 시작 · 서울시 문화행사 정보{data?.source === "snapshot" ? " (스냅샷)" : ""}
          </p>
        </section>
      </div>

      {/* 아래 — 설명. 대문처럼 장마다 큰 제목 한 줄 + 그림 하나 */}
      {row && advice && (
        <HubSec id="h-hub-ret" pose="sleep" title={<>{area.dong}은 야간 영업을 {advice.ok ? <span className="text-positive">추천합니다</span> : "추천하지 않습니다"}</>}>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:items-center">
            <figure>
              {advice.ok ? (
                <div role="img" aria-label={`밤에 남는 사람 ${pct(row.popRet)}, 밤에 남는 매출 ${pct(row.salesRet)}`} className="flex flex-wrap items-end gap-x-4 gap-y-3 font-extrabold tabular-nums sm:gap-x-6">
                  <Term label="밤에 남는 사람" v={pct(row.popRet)} />
                  <span className="pb-0.5 text-[40px] leading-none text-muted-foreground sm:text-[56px]">{sign}</span>
                  <Term label="밤에 남는 매출" v={pct(row.salesRet)} className="text-negative" />
                </div>
              ) : (
                <div role="img" aria-label={`밤에 남는 사람 ${pct(row.popRet)}, 추천 기준 ${pct(RECOMMEND_RET)}보다 적음`} className="flex flex-wrap items-end gap-x-4 gap-y-3 font-extrabold tabular-nums sm:gap-x-6">
                  <Term label="밤에 남는 사람" v={pct(row.popRet)} className="text-negative" />
                  <span className="pb-0.5 text-[40px] leading-none text-muted-foreground sm:text-[56px]">{"<"}</span>
                  <Term label="추천 기준" v={pct(RECOMMEND_RET)} />
                </div>
              )}
              <p className="mt-5 flex items-baseline gap-2.5 text-[22px] leading-snug font-bold tracking-tight sm:text-[26px]">
                <span aria-hidden className="text-muted-foreground">=</span>
                <span className="min-w-0 wrap-text whitespace-pre-line">{gist}</span>
              </p>
              <p className="mt-2 wrap-text leading-relaxed text-muted-foreground">{why}</p>
            </figure>
            <figure className="rounded-3xl border border-border bg-card p-4 md:p-6">
              <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Dot className="bg-foreground" />
                  <b className="text-foreground">{area.dong}</b>
                  {inDong.length > 1 ? ` 상권 ${inDong.length}곳` : ""}
                </span>
                <span className="flex items-center gap-1.5">
                  <Dot className="bg-dot" />
                  서울 저녁 외식 상권 {S.dinner}곳
                </span>
              </p>
              <div ref={chartRef}>
                <RetScatter
                  rows={S.rows}
                  on={inDong}
                  main={row.cd}
                  W={chartW}
                  H={chartW < 420 ? 260 : 340}
                  label={`서울 저녁 외식 상권 ${S.dinner}곳 가운데 ${area.dong} — 밤에 남는 사람 ${pct(row.popRet)}, 밤에 남는 매출 ${pct(row.salesRet)}`}
                />
              </div>
              <figcaption className="mt-3 wrap-text text-sm leading-relaxed text-muted-foreground">점선보다 아래에 있으면, 남아 있는 사람에 비해 덜 팔고 있다는 뜻이에요.</figcaption>
            </figure>
          </div>
          <Until advice={advice} flow={flow} popRet={row.popRet} salesRet={row.salesRet} />
          {flow && <FlowCards flow={flow} />}
        </HubSec>
      )}

      <HubSec id="h-hub-tax" title="연장영업한 날만큼, 세금 혜택이 쌓여요">
        <div className="grid items-end gap-10 md:grid-cols-[1fr_1.15fr]">
          <div>
            <p className="text-sm font-semibold text-muted-foreground">연장영업 시간에 올린 매출 전체의</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 font-extrabold tracking-[-0.04em] tabular-nums">
              <span className="text-[28px] tracking-normal sm:text-[36px]">최대</span>
              <span className="text-[64px] leading-none sm:text-[88px] lg:text-[104px]">{rateText}</span>
              <span className="text-[28px] tracking-normal sm:text-[40px]">%</span>
            </p>
            <p className="mt-5 wrap-text leading-relaxed text-muted-foreground">세액공제로 돌려받아요. 하루 열 때마다 그날 몫이 더해져요.</p>
          </div>
          <figure>
            <figcaption className="mb-3 text-sm font-semibold text-muted-foreground">한 해에 연장영업한 날 수 → 가게 한 해 매출 대비 세금 혜택</figcaption>
            {TAX_DAYS.map((d) => (
              <div key={d} className="mb-3 grid grid-cols-[3.25rem_minmax(0,1fr)_3.5rem] items-center gap-3 sm:grid-cols-[4rem_minmax(0,1fr)_4.5rem]">
                <span className="text-sm font-semibold tabular-nums">{d}일</span>
                <span className="h-4 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${d}일 연장영업하면 가게 한 해 매출의 최대 ${taxShare(d)}`}>
                  <span className="block h-full rounded-full bg-positive" style={{ width: `${Math.max(3, (d / 365) * 100)}%` }} />
                </span>
                <span className="text-right text-lg font-extrabold tabular-nums sm:text-xl">{taxShare(d)}</span>
              </div>
            ))}
          </figure>
        </div>
      </HubSec>

      {/* 맺음 — 다 읽은 뒤 다시 신청으로 */}
      <div className="mx-auto mt-20 flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-5 md:mt-28 md:p-6">
        <p className="min-w-0 flex-1 basis-56 wrap-text text-lg font-bold">혼자 열면 손해지만, 같이 열면 달라져요.</p>
        <Button size="lg" onClick={lead} className="h-auto min-h-12 rounded-full px-5 py-2 whitespace-normal">
          <span className="wrap-text">주변 사장님들과 신청하기</span> <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Button>
      </div>
    </Page>
  );
}

/** 목록 머리 — 제목 + 개수 */
function ListHead({ id, title, meta }: { id: string; title: string; meta?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
      <h2 id={id} className="wrap-text text-lg font-bold tracking-tight">{title}</h2>
      {meta && <span className="text-sm text-muted-foreground tabular-nums">{meta}</span>}
    </div>
  );
}

/** 목록 한 줄 — 왼쪽 표시 · 제목과 한 줄 설명 · 오른쪽 버튼(좁으면 아래 줄로 내려간다) */
function HubRow({ icon, title, sub, action, onClick, onOpen, href, done = false }: { icon: ReactNode; title: string; sub: string; action: string; onClick(): void; onOpen?: () => void; href?: string; done?: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-5">
      {icon}
      {/* onOpen이 있으면 제목·설명 칸을 눌러 상세를 연다 */}
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-haspopup="dialog" className="group -my-1 min-h-11 min-w-0 flex-1 basis-48 rounded-xl py-1 text-left">
          <span className="flex items-start gap-1">
            <span className="line-clamp-2 min-w-0 wrap-text font-semibold underline-offset-4 group-hover:underline">{title}</span>
            <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
          </span>
          <span className="block line-clamp-3 wrap-text text-xs leading-5 text-muted-foreground">{sub}</span>
          <span className="sr-only"> · 자세히 보기</span>
        </button>
      ) : (
      <span className="min-w-0 flex-1 basis-48">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" className="block line-clamp-2 wrap-text font-semibold underline-offset-4 hover:underline">
            {title}
            <span className="sr-only"> (새 창)</span>
          </a>
        ) : (
          <span className="block line-clamp-2 wrap-text font-semibold">{title}</span>
        )}
        <span className="block line-clamp-3 wrap-text text-xs leading-5 text-muted-foreground">{sub}</span>
      </span>
      )}
      <button type="button" onClick={onClick} className="press ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40">
        {done && <Check className="size-4" aria-hidden />}
        {action}
      </button>
    </li>
  );
}

/** 동네 이벤트 줄을 눌렀을 때 뜨는 상세 모달 — 바닥에 그 줄의 버튼(참여하기 · 동참하기 · 신청 보기)을 그대로 둔다 */
function HubDetail({ open, onClose, title, desc, action, onAction, children }: { open: boolean; onClose(): void; title: string; desc: string; action: string; onAction(): void; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{desc}</DialogDescription>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        <DialogFooter>
          <Button type="button" onClick={onAction} className="h-12 rounded-2xl">
            {action}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 이름 · 값 줄 — 값이 비었으면 그 줄을 뺀다 */
function Facts({ rows, className }: { rows: [string, string | undefined][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm", className)}>
      {rows
        .filter(([, v]) => !!v)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="wrap-text">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

/** 설명 한 장 — 대문(Gate)의 장과 같은 꼴: 큰 제목 한 줄 + 그림 하나. pose를 주면 제목 오른쪽에 반디 */
function HubSec({ id, title, pose, children }: { id: string; title: ReactNode; pose?: "sleep" | "think" | "cheer"; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-28 md:mt-40">
      <div className="mb-9 flex items-end justify-between gap-4 md:mb-12">
        <h2 id={id} className="max-w-3xl min-w-0 wrap-text text-[26px] leading-snug font-bold tracking-tight md:text-[36px] md:leading-tight">
          {title}
        </h2>
        {pose && <Mascot pose={pose} className="w-16 shrink-0 sm:w-20 md:w-24" />}
      </div>
      {children}
    </section>
  );
}

/** 부등호 양쪽 한 칸 — 작은 이름 + 큰 숫자 */
function Term({ label, v, className }: { label: string; v: string; className?: string }) {
  return (
    <span className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold tracking-normal text-muted-foreground">{label}</span>
      <span className={cn("text-[44px] leading-none tracking-[-0.04em] sm:text-[64px]", className)}>{v}</span>
    </span>
  );
}

const Legend = () => (
  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
    <span className="flex items-center gap-1.5">
      <Dot className="bg-foreground" />
      사람(유동인구)
    </span>
    <span className="flex items-center gap-1.5">
      <Dot className="bg-negative" />
      외식 매출
    </span>
  </p>
);
const stName = (n: string) => (n.endsWith("역") ? n : `${n}역`);

/** 몇 시까지 추천하는지 + 근거 — 왼쪽: 막차와 남는 사람, 오른쪽: 시간대 그림 */
function Until({ advice, flow, popRet, salesRet }: { advice: NightAdvice; flow: Flow | undefined; popRet: number; salesRet: number }) {
  const st = advice.station;
  const night = BANDS.length - 1;
  return (
    <div className="mt-20 md:mt-28">
      <h3 className="mb-9 max-w-3xl wrap-text text-[26px] leading-snug font-bold tracking-tight md:mb-12 md:text-[36px] md:leading-tight">
        {advice.ok ? `${hourLabel(advice.until)}까지 여는 것을 추천합니다` : `연다면 ${hourLabel(advice.until)}까지를 추천합니다`}
      </h3>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:items-center">
        <div>
          {st && (
            <Basis label="가까운 역 막차 (2~9호선, 평일)" v={st.last}>
              {stName(st.name)} {st.line}, 걸어서 약 {st.walk}분이에요. 손님은 늦어도 <b className="text-foreground tabular-nums">{st.leave}</b>에는 일어나야 막차를 타요.
            </Basis>
          )}
          <Basis label="밤 9시~자정에 남는 사람" v={pct(popRet)}>
            저녁 대비예요. 같은 시간 외식 매출은 저녁의 {pct(salesRet)}예요.
            {st ? "" : " 걸어갈 만한 지하철역이 없어 막차는 따지지 않았어요."}
          </Basis>
        </div>
        {flow && (
          <FlowCard q="몇 시까지 사람이 있나요" title={popRet >= 0.8 ? "유동인구가 자정까지 저녁만큼 많아요" : popRet >= RECOMMEND_RET ? `밤 9시가 넘어도 저녁 유동인구의 ${pct(popRet)}가 남아요` : `유동인구는 밤 9시부터 저녁의 ${pct(popRet)}로 줄어요`} sub={`사람이 가장 많은 때는 ${BANDS[top(flow.t)]}예요.`}>
            <PairBars
              labels={BANDS}
              pop={flow.t}
              sales={flow.ts}
              hot={[night]}
              fmt={(v) => `${v}%`}
              label={`시간대별 시간당 유동인구와 외식 매출, 저녁 17~21시를 100%로 — ${BANDS.map((b, i) => `${b} 사람 ${flow.t[i]}% 매출 ${flow.ts[i]}%`).join(", ")}`}
            />
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="wrap-text text-xs leading-relaxed text-muted-foreground">시간당 값, 저녁(17~21시) = 100%</p>
              <Legend />
            </div>
          </FlowCard>
        )}
      </div>
    </div>
  );
}

/** 근거 한 줄 — 작은 이름 + 큰 값 + 풀이 */
function Basis({ label, v, children }: { label: string; v: string; children: ReactNode }) {
  return (
    <div className="mb-6 border-l-2 border-border pl-4">
      <p className="wrap-text text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-[32px] leading-none font-extrabold tracking-[-0.03em] tabular-nums sm:text-[40px]">{v}</p>
      <p className="mt-2 wrap-text text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

/** 연장영업 요일과 메뉴를 정할 때 볼 그림 두 장 — 어느 요일에 팔리나 · 누가 쓰나. 제목이 곧 사장님 입장의 해석이다 */
function FlowCards({ flow }: { flow: Flow }) {
  const day = top(flow.ds);
  const dayPop = top(flow.d);
  const age = top(flow.as);
  const agePop = top(flow.a);
  return (
    <div className="mt-16 md:mt-24">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="wrap-text text-lg font-bold tracking-tight md:text-xl">요일과 메뉴를 정할 때 볼 숫자</h3>
        <Legend />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <FlowCard
          q="어느 요일에 잘 팔리나요"
          title={`외식 매출은 ${DAYS[day]}요일에 가장 많아요`}
          sub={`한 주 매출의 ${mil(flow.ds[day])}가 이날 나와요. 사람은 ${DAYS[dayPop]}요일에 가장 많아요(${mil(flow.d[dayPop])}). 연장영업 요일을 고를 때 참고하세요.`}
        >
          <PairBars labels={DAYS} pop={flow.d} sales={flow.ds} hot={[day]} only="sales" fmt={mil} label={`요일별 유동인구와 외식 매출 비중 — ${DAYS.map((d, i) => `${d}요일 사람 ${mil(flow.d[i])} 매출 ${mil(flow.ds[i])}`).join(", ")}`} />
          <p className="mt-3 wrap-text text-xs leading-relaxed text-muted-foreground">한 주를 100%로 본 비중, 하루 전체</p>
        </FlowCard>
        <FlowCard
          q="누가 돈을 쓰나요"
          title={`외식에 돈을 가장 많이 쓰는 손님은 ${ageIs(age)}`}
          sub={`외식 매출의 ${mil(flow.as[age])}예요. 지나는 사람은 ${ageSubj(agePop)} 가장 많아요(${mil(flow.a[agePop])}). 늦은 시간 메뉴와 혜택을 정할 때 참고하세요.`}
        >
          <PairBars labels={AGES} pop={flow.a} sales={flow.as} hot={[age]} only="sales" fmt={mil} label={`연령대별 유동인구와 외식 매출 비중 — ${AGE_FULL.map((a, i) => `${a} 사람 ${mil(flow.a[i])} 매출 ${mil(flow.as[i])}`).join(", ")}`} />
          <p className="mt-3 wrap-text text-xs leading-relaxed text-muted-foreground">전체를 100%로 본 비중, 하루 전체</p>
        </FlowCard>
      </div>
    </div>
  );
}

function FlowCard({ q, title, sub, children }: { q: string; title: string; sub: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col rounded-3xl border border-border bg-card p-4 md:p-6">
      <figcaption className="mb-5 flex-1">
        <span className="block text-sm font-semibold text-muted-foreground">{q}</span>
        <b className="mt-1.5 block wrap-text text-lg leading-snug font-bold tracking-tight">{title}</b>
        <span className="mt-2 block wrap-text text-sm leading-relaxed text-muted-foreground">{sub}</span>
      </figcaption>
      {children}
    </figure>
  );
}
