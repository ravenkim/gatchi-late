// 사장님 — "오늘 내가 늦게까지 열면 얼마 남을까?" → 사장님 시급(남는 돈 ÷ 더 여는 시간)을 최저시급과 비교해 보고 연다. 여는 방식 세 가지:
//   테마로 대표 신청(기본, 2026-12-18) — 대표 사장님이 근처 사장님들과 미리 합의하고, 테마·혜택 한 줄("맥주의 거리", "사이드 안주 서비스")을 적어
//     합의한 가게를 묶어 대표로 신청한다. 대표 포함 4곳이면 성립하고, 서울시가 승인하면 켜진다(lib/lit.ts, 2026-12-18 밤). 정의: lib/theme.ts
//   열린 테마에 함께하기 — 다른 대표가 연 테마에 내 가게도 합류한다. 모자란 묶음은 이렇게 채운다
//   행사 지역 — 오늘 근처(1.5km)에 서울시·자치구 행사가 있으면 조건 없이 '나도 동참', 누르면 바로 켜짐
// 삼청동 밖 상권도 같은 화면이다(lib/place.ts) — 그 상권의 업종 평균으로 손익을 계산하고, 약속은 이 기기에만 둔다. 지도·가게 고르기·팝업 공고는 삼청동만.
// 화면 설계: docs/design-system.md §8.3 · 기능 탭(주소 ?tab=, 탭 줄은 Shell): 약속하기 · 근처 행사(near) · 우리 골목(alley) · 계산 근거(why)
import { ArrowLeft, ArrowRight, CalendarDays, Copy, Share2, CircleAlert, Check, Flag, Lock, Map as MapIcon, MoonStar, PartyPopper, Plus, Store, Users, X } from "lucide-react";
import { ko } from "react-day-picker/locale";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Chips, Dot, Empty, Field, NaverLink, Page, Panel } from "@/app/bits";
import { Mascot } from "@/app/Mascot";
import { nightSummary, popRetAt } from "../lib/live";
import { distLabel, isEvening, lateSpot, meters, nearbyEvents, nearbySpots, walkMin, type LatLon, type Near, type NightSpot } from "../lib/nearby";
import type { CityEvent } from "../lib/events";
import { groups, JOIN, MIN_TEAMS, openAtLeast, resolve, type Group, type Pledge, type Tier } from "../lib/match";
import { cleanTheme, dayLabel, groupKey, groupOf, MATE_RADIUS_M, MATE_RADIUS_TEXT, PERIOD_MAX_DAYS, periodDays, periodLabel, startOf, PERKS, sameGroup, THEME_MAX, THEMES, themeGroups, tooFar, type ThemeGroup } from "../lib/theme";
import { usualDaySales } from "../lib/daySales";
import { COOK_OPTS, cookLabel, DETAIL_MAX, KIND_MAX, KINDS, PERK_MAX, perkLabel, saveMates, SHOP_TYPES, type ShopType, typeLabel, useMateInfo } from "../lib/mates";
import { cn } from "../lib/utils";
import { approvalKey, useApprovals } from "../lib/approvals";
import { decisionOf, litOf } from "../lib/lit";
import { kstDate } from "../lib/events";
import { AGGLO, conv, convAlone, extension, hourLabel, manwon, NIGHT_PREMIUM, pct } from "../lib/model";
import { demo, shopById, type Shop } from "../store";
import { addAlleyShop, isAddedShop, normAddr, placeOf as placedAt, placeShop, useAddedShops } from "../lib/addedShops";
import { cancel, claim, href, pledge, setMyShop, useSync, type RoomPledge } from "../sync";
import { useEvents } from "../useCity";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { MyShop } from "./MyShop";
import { OwnerArea, OwnerBack, OwnerHub } from "./OwnerStart";
import { ADDR_MAX, clearOwner, intentNow, setArea, setStart, useOwnerArea, useStart, MATES_MAX, NAME_MAX, regionMateId, regionMates, setRegionPledge, shopsNear, useOwner, useRegionPledges, type Owner } from "../lib/owner";
import { areaShop, PILOT, placeOf, regionShop, withOwner, type Place } from "../lib/place";
import { areaCode, ensureMap, useMapJob } from "../lib/regionMap";
import { useCustomAreas } from "../twin/customAreas";
import { ProfitBars } from "../ui/ProfitBars";
import { useWidth } from "../ui/useWidth";

const CLOSE = 21; // 이 가게의 평소 마감 (데모)

/** 약속을 읽고 쓰는 곳 — 삼청동은 sync.ts(방·로컬), 그 밖 상권은 이 기기(lib/owner.ts) */
type Ctx = {
  room: string | null;
  pledges: RoomPledge[];
  locked: boolean;
  error: string | null;
  /** 대표가 함께하는 가게를 정하는 법 — pick: 골목 가게에서 고름(삼청동) · type: 상호를 적음(그 밖 상권) · room: 방에 들어온 다른 사장님이 '함께하기'로 합류 */
  mates: "pick" | "type" | "room";
  /** 적어 둔 함께하는 가게 상호 (type) */
  mateNames: string[];
  pledge(tiers: Tier[], group?: Group, mates?: string[]): void;
  cancel(): void;
};
type Mode = "lead" | "join" | "event";
/** 열린 테마 함께하기와 행사 지역 동참은 한 화면(우리 동네 이벤트 참여하기)에서 고른다 (2026-12-18 밤) */
const MODE_TITLE: Record<Mode, string> = { lead: "주변 사장님들과 신청하기", join: "우리 동네 이벤트 참여하기", event: "우리 동네 이벤트 참여하기" };
const NO_NAMES: string[] = [];
/** 약속하기(기본) 말고 다른 기능 탭 */
const OTHER_TABS = ["near", "alley", "why", "shop"];
const THEME_ID = "owner-theme";
const PERK_ID = "owner-perk";
const MATE_NAME_ID = "owner-mate-name";
const MATE_ADDR_ID = "owner-mate-addr";
const MATE_DETAIL_ID = "owner-mate-detail";
const MATE_PERK_ID = "owner-mate-perk";
const MATE_LIST_ID = "owner-mate-list";
/** 마감 시각 — 22시부터 새벽 3시까지 (25 = 새벽 1시). server/room.ts UNTILS와 같아야 한다 */
const UNTIL_OPTS = [22, 23, 24, 25, 26, 27] as const;
/** 신청 가게 리스트의 한 줄 — id는 삼청동 골목 가게(지도에 불이 켜질 자리), 그 밖 상권은 적은 내용만 */
/** cook: 조리시간(분) — 손님 화면의 마지막 주문 추천이 이 값으로 맞춰진다 (lib/lastOrder.ts) */
/** type: 팝업·식당·술집, perk: 그 가게가 드리는 혜택 한 줄 (2026-12-18 밤 — 가게마다 적는다) */
type Mate = { id?: string; name: string; addr: string; detail?: string; kind: string; cook?: number; type?: ShopType; perk?: string };
/** "삼청로 14 2층" — 주소 + 상세주소 */
const fullAddr = (x: { addr: string; detail?: string }) => [x.addr, x.detail].filter(Boolean).join(" ");
const NO_MATE: Mate = { name: "", addr: "", kind: "" };

export function Merchant({ tab }: { tab: string | null }) {
  const sync = useSync();
  // 방 모드: 들어오면 가게를 배정받는다 (이미 있으면 같은 가게)
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);
  const owner = useOwner();
  const start = useStart();
  const area = useOwnerArea();
  // 상호·주소는 따로 묻지 않는다(2026-12-18 밤) — 고른 동의 예시 가게로 열고, 함께할 가게는 신청 화면의 리스트에 적는다. 방 모드는 서버가 가게를 배정한다
  // 첫 페이지(로컬 모드, 기본 탭에서만 — 다른 화면이 건 탭 링크는 그대로 연다. 2026-12-18 밤에 다시 짬):
  //   1. 가게가 있는 동부터 묻는다 → 2. 그 동의 신청 · 동네 이벤트 · 행사 일정 · 설명 한 장. 거기서 고르면 그 동의 예시 가게로 신청 화면이 열린다
  const first = !sync.room && !OTHER_TABS.includes(tab ?? "");
  if (first && !area && !owner) return <OwnerArea />;
  if (first && !start) return <OwnerHub />;
  if (!sync.room && owner?.region) return <RegionMerchant cd={owner.region.cd} owner={owner} tab={tab} />;
  // 가게는 아직 안 정했고 삼청동 밖 동을 골랐으면 그 동 대표 상권의 예시 가게로 연다
  if (!sync.room && !owner && area && area.cd !== PILOT.cd) return <RegionMerchant cd={area.cd} owner={null} tab={tab} />;
  const base = sync.you ? shopById.get(sync.you) : undefined;
  if (!base) return <Waiting />;
  // 로컬 모드면 사장님이 적은 주소·상세 주소·술집 여부를 덧입힌다
  const me = sync.room ? base : withOwner(base, owner, PILOT);
  const ctx: Ctx = { room: sync.room, pledges: sync.pledges, locked: sync.locked, error: sync.error, mates: sync.room ? "room" : "pick", mateNames: NO_NAMES, pledge: (t, g, m) => void pledge(t, g, m), cancel: () => void cancel() };
  return <MerchantFor key={me.id} me={me} tab={tab} place={PILOT} ctx={ctx} />;
}

/** 삼청동 밖 상권의 사장님 — 같은 화면, 약속은 이 기기에만 */
function RegionMerchant({ cd, owner, tab }: { cd: string; owner: Owner | null; tab: string | null }) {
  const place = useMemo(() => placeOf(cd), [cd]);
  const pledges = useRegionPledges(cd);
  const me = useMemo(() => (place ? (owner ? regionShop(owner, place) : areaShop(place)) : null), [owner, place]);
  useEffect(() => {
    // 자료가 없는 상권이면 처음부터 다시 묻는다
    if (!place) owner ? clearOwner() : setArea(null);
  }, [place, owner]);
  if (!place || !me) return null;
  const ctx: Ctx = {
    room: null,
    pledges,
    locked: false,
    error: null,
    mates: "type",
    mateNames: regionMates(cd),
    // 3D 지도는 신청만으로 만들지 않는다 — 서울시가 승인해 켜지면 그때 만든다(아래 MerchantFor의 effect, 2026-12-18 밤 요청)
    pledge: (t, g, m) => setRegionPledge(cd, t, g?.theme, m, g?.to, g?.perk, g?.from),
    cancel: () => setRegionPledge(cd, null),
  };
  return <MerchantFor key={me.id} me={me} tab={tab} place={place} ctx={ctx} />;
}

function Waiting() {
  const sync = useSync();
  const [title, body] =
    sync.status === "missing" ? ["방이 없거나 만료됐어요", "발표 화면의 QR을 다시 찍어 주세요."]
    : sync.status === "full" ? ["가게가 다 찼어요", "일반 사용자 화면에서 골목이 켜지는 걸 봐 주세요."]
    : sync.status === "offline" || sync.status === "nostore" ? ["연결하지 못했어요", "잠시 뒤 다시 시도해요."]
    : ["가게를 배정받는 중…", null];
  return (
    <Page>
      <Empty pose={sync.status === "loading" || sync.status === "ok" ? "wave" : "sleep"} title={title}>
        {sync.error && sync.status !== "loading" ? sync.error : body}
        {(sync.status === "full" || sync.status === "missing") && (
          <div className="mt-4">
            <Button asChild variant="outline">
              <a href={href("/tonight", sync.status === "full" ? sync.room : null)}>일반 사용자 화면</a>
            </Button>
          </div>
        )}
      </Empty>
    </Page>
  );
}

/** 리스트에 처음 넣은 가게로 대표(내 가게)를 바꾸면 화면이 새로 열린다 — 그때 적어 둔 양식을 이어 받는다 */
let carry: { shop: string; theme: string; perk: string; from: string; to: string; until: number; mates: Mate[] } | null = null;

function MerchantFor({ me, tab, place, ctx: sync }: { me: Shop; tab: string | null; place: Place; ctx: Ctx }) {
  const carried = carry?.shop === me.id ? carry : null;
  carry = null;
  const m = place.model;
  const owner = useOwner();
  const named = !sync.room && owner?.shop === me.id ? owner : null;
  // 실시간 인구 예보는 삼청동 것 — 다른 상권은 분기 평균(상권분석서비스)만 쓴다
  const liveSamcheong = useLive();
  const live = place.pilot ? liveSamcheong : null;
  // 지원 지역 — 시범 골목(삼청동)이거나 서울시가 관제 '골목 추가'로 고른 상권(이 기기)
  const cityAreas = useCustomAreas();
  // 삼청동 밖 상권의 3D 지도 — 첫 신청 때 이 기기에서 자동으로 만든다(lib/regionMap.ts)
  const hasAreaMap = cityAreas.some((a) => a.code === areaCode(place.cd));
  const mapJob = useMapJob(place.cd);
  const pledges = sync.pledges;
  const mine = pledges.find((p) => p.shop === me.id);
  const myGroup = mine ? groupOf(mine) : undefined;
  const iLead = myGroup?.lead === me.id;
  // 내가 대표로 묶어 올린 가게 — 다시 신청·취소하면 묶음째 바뀐다 (방 모드는 가게마다 기기가 달라 내 것만 바뀐다)
  const ledIds = useMemo(() => (sync.mates === "room" ? [] : pledges.filter((p) => p.shop !== me.id && p.by !== "seed" && p.group?.lead === me.id).map((p) => p.shop)), [pledges, me.id, sync.mates]);
  const [untilPick, setUntil] = useState(mine?.tiers[0].until ?? carried?.until ?? 24);
  // 추가 인력 기본값: 0명 — 밤늦게 골목 가게는 사장님 혼자 지키는 경우가 많다. 화면의 큰 숫자는 '사장님 시급'
  // 추가 인력 고르기는 2026-12-18 밤에 뺐다(맨 위 숫자가 매출이 되며). 손익 계산 근거는 0명으로 둔다
  const staff = 0;
  const near = useNearby(place.center);
  const [chartRef, chartW] = useWidth<HTMLDivElement>(600);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(600);

  const store = place.perStore[me.cat] ?? place.perStore["기타"];
  const tonight = popRetAt(live, m.popRet);
  // now = 성립(사장님들끼리 대표 포함 4곳), lit = 손님에게 켜진 것(성립 + 서울시 승인, lib/lit.ts — 2026-12-18 밤)
  const now = resolve(pledges);
  const approvals = useApprovals();
  const lit = litOf(pledges, approvals, place.cd);
  const myLit = mine ? lit.get(me.id) : undefined;
  // 여는 방식 — 테마로 대표 신청(기본) · 열린 테마에 함께하기 · 행사 지역 동참(오늘 근처에 서울시 행사가 있을 때만)
  const eventNear = near.events.length > 0;
  // 아직 신청 전이면 첫 화면에서 고른 방식(함께하기·테마 만들기)으로 연다
  const start = useStart();
  // 첫 페이지에서 참여할 테마·행사를 골라 들어왔으면 그것부터 고른 채로 연다 (lib/owner.ts Intent)
  const intent = sync.room ? {} : intentNow();
  const [pick, setPick] = useState<Mode>(() => (mine ? (mine.tiers[0].minShops === JOIN ? "event" : myGroup && !iLead ? "join" : "lead") : !sync.room && start === "join" ? (intent.join && intent.join !== "event" ? "join" : "event") : "lead"));
  // 테마(필수)와 혜택(선택)은 칸이 따로다 (2026-12-18 밤 요청)
  const [theme, setTheme] = useState(iLead ? (myGroup?.theme ?? "") : (carried?.theme ?? ""));
  const [perk, setPerk] = useState(iLead ? (myGroup?.perk ?? "") : (carried?.perk ?? ""));
  const [themeMiss, setThemeMiss] = useState(false);
  // 함께하는 가게 — 삼청동은 가게 ID, 그 밖 상권은 적은 상호
  const info = useMateInfo();
  const [mates, setMates] = useState<Mate[]>(() =>
    carried ? carried.mates
    : sync.mates === "type"
      ? sync.mateNames.map((name, i) => ({ name, addr: info[regionMateId(place.cd, i)]?.addr ?? "", detail: info[regionMateId(place.cd, i)]?.detail, kind: info[regionMateId(place.cd, i)]?.kind ?? "", cook: info[regionMateId(place.cd, i)]?.cook, type: info[regionMateId(place.cd, i)]?.type, perk: info[regionMateId(place.cd, i)]?.perk }))
      : ledIds.map((id) => ({ id, name: info[id]?.name ?? "", addr: shopById.get(id)?.addr ?? "", detail: info[id]?.detail, kind: info[id]?.kind || (shopById.get(id)?.kind ?? ""), cook: info[id]?.cook, type: info[id]?.type, perk: info[id]?.perk })),
  );
  // 리스트에 넣을 가게 한 곳 — 가게명 · 주소 · 파는 것
  const [draft, setDraft] = useState<Mate>(NO_MATE);
  const [kindCustom, setKindCustom] = useState(false);
  const [mateMiss, setMateMiss] = useState<string | null>(null);
  // 사장님이 넣어 더한 가게 — 리스트에 한 줄로 알린다 (삼청동은 더한 골목 가게 ID, 그 밖은 적은 주소로 찾은 자리)
  useAddedShops();
  const isNewShop = (id?: string, addr?: string) => (!!id && isAddedShop(id)) || (sync.mates === "type" && placedAt(addr)?.src === "owner");
  // 리스트의 가게가 대표 가게에서 너무 멀면(내 가게를 바꿨을 때 등) 신청을 막고 이유를 보여 준다
  const farMate = (x: Mate) => (sync.mates === "pick" && leadIn && x.id && tooFar(me, shopById.get(x.id)) ? meters(me, shopById.get(x.id)!) : null);
  const [farMiss, setFarMiss] = useState(false);
  // 우리 가게 조리시간 — 고르는 즉시 이 기기에 남긴다(신청을 다시 하지 않아도 손님 화면의 마지막 주문에 반영)
  const myCook = info[me.id]?.cook;
  const leadName = info[me.id]?.name || named?.name || "";
  const setMyCook = (cook?: number) => saveMates([[me.id, { ...info[me.id], cook }]]);
  // 가게 추가는 눌러야 모달로 뜨고, 한 곳을 넣으면 닫힌다 — 폰에서 양식이 길어지지 않게
  const [adding, setAdding] = useState(false);
  // 신청 가게 리스트는 비어서 시작한다(2026-12-18 밤 요청) — 처음 넣는 가게가 대표(우리 가게)다. 이미 신청했으면 대표가 들어 있다
  const [leadIn, setLeadIn] = useState(() => !!mine || ledIds.length > 0 || !!carried);
  const [leadMiss, setLeadMiss] = useState(false);
  // 가게 추가 모달 맨 위 '대표 가게' 체크 — 대표를 아직 안 넣었으면 체크된 채로 열고, 넣었으면 꺼 둔다(2026-12-18 밤 요청)
  const [asLead, setAsLead] = useState(false);
  useEffect(() => setAdding(false), [mates.length, leadIn]);
  useEffect(() => {
    if (adding) setAsLead(!leadIn);
  }, [adding, leadIn]);
  // 기간 — 오늘 밤부터 고른 날까지 매일 밤 (없으면 오늘 하루)
  const today = kstDate(Date.now());
  // 첫 페이지의 행사 일정에서 '이 날까지 신청'을 눌렀으면 그 날짜로 연다
  const [toPick, setTo] = useState(() => (iLead && myGroup?.to && myGroup.to > today ? myGroup.to : carried && carried.to > today ? carried.to : !mine && intent.to && intent.to > today ? intent.to : today));
  // 기간 첫날 — 오늘 밤이 아니어도 된다(2026-12-18 밤 요청). 첫날이 오기 전에는 켜지지 않는다(lib/lit.ts)
  const [fromPick, setFrom] = useState(() => (iLead && myGroup?.from && myGroup.from > today ? myGroup.from : carried && carried.from > today ? carried.from : !mine && intent.from && intent.from > today ? intent.from : today));
  // 함께할 수 있는 테마 — 다른 대표가 연 묶음
  const open = themeGroups(pledges.filter((p) => p.shop !== me.id), now).filter((g) => g.lead !== me.id);
  const [joinKey, setJoinKey] = useState<string | null>(myGroup && !iLead ? groupKey(myGroup) : intent.join && intent.join !== "event" ? intent.join : null);
  // 대표 가게에서 걸어갈 수 있는 거리(MATE_RADIUS_M)의 테마에만 함께할 수 있다 — 멀면 그 거리(m), 아니면 null. 좌표가 있는 삼청동 가게끼리만 따진다
  const leadFar = (g: ThemeGroup) => {
    const lead = shopById.get(g.lead);
    return place.pilot && tooFar(lead, me) ? meters(lead!, me) : null;
  };
  const joinable = open.filter((g) => leadFar(g) === null);
  const sel = joinable.find((g) => g.key === joinKey) ?? joinable[0];
  // 먼 테마를 눌렀을 때 그 줄의 이유를 또렷하게 보여 준다
  const [farKey, setFarKey] = useState<string | null>(() => (joinKey && open.some((g) => g.key === joinKey && leadFar(g) !== null) ? joinKey : null));
  // 참여(열린 테마·행사 지역)는 한 화면이다: 고른 쪽이 없으면 남은 쪽으로, 둘 다 없으면 대표 신청으로
  const mode: Mode = pick === "lead" ? "lead" : pick === "join" && sel ? "join" : eventNear ? "event" : sel ? "join" : "lead";
  // 여는 방식은 탭이 아니라 고르는 화면이다(2026-12-18 밤 요청): 고르면 그 방식의 신청 화면으로 넘어간다.
  // 첫 페이지에서 이미 골랐거나(로컬) 약속이 있으면 바로 신청 화면, 아니면(방 모드 · 행사 일정으로 들어온 경우) 고르는 화면부터
  const [chosen, setChosen] = useState(() => !!mine || (!sync.room && (start === "lead" || start === "join")));
  const [noTheme, setNoTheme] = useState(false);
  /** 참여하기는 열린 테마가 있으면 그 테마, 없고 근처 행사가 있으면 행사 지역 동참으로 연다 */
  const choose = (v: "lead" | "join") => {
    if (v === "join" && !sel && !eventNear) return setNoTheme(true);
    setNoTheme(false);
    // 참여 화면은 서울시 행사가 맨 위다 — 근처 행사가 있으면 그것부터 골라 둔다
    setPick(v === "lead" ? "lead" : eventNear ? "event" : "join");
    setChosen(true);
  };
  const join = mode === "event";
  // 함께하기는 그 테마의 대표가 정한 시각을 따른다
  const until = mode === "join" && sel ? sel.until : untilPick;
  const sum = nightSummary(live, m.popRet, CLOSE, until);
  const k = join ? JOIN : MIN_TEAMS;
  const themeText = cleanTheme(theme);
  const perkText = cleanTheme(perk);
  // 함께하기는 기간도 대표가 정한 대로, 행사 지역 동참은 오늘 하루
  const to = mode === "lead" ? toPick : mode === "join" && sel?.to && sel.to > today ? sel.to : today;
  const from = startOf(mode === "lead" ? fromPick : mode === "join" ? sel?.from : undefined, today);
  const days = periodDays(to, today, from);
  const period = { ...(from > today ? { from } : {}), ...(days > 1 ? { to } : {}) };
  const group: Group | undefined =
    mode === "lead"
      ? themeText ? { lead: me.id, theme: themeText, ...(perkText && sync.mates === "room" ? { perk: perkText } : {}), ...period } : undefined
      : mode === "join" && sel ? { lead: sel.lead, theme: sel.theme, ...(sel.perk ? { perk: sel.perk } : {}), ...period } : undefined;
  const tiers: Tier[] = [{ until, minShops: k }];
  // 약속에 올라갈 이름표 — 삼청동은 가게 ID, 그 밖 상권은 적은 가게명
  const mateKeys = sync.mates === "pick" ? mates.map((x) => x.id!) : mates.map((x) => x.name);
  const mateIds = mode !== "lead" ? [] : sync.mates === "pick" ? mateKeys : sync.mates === "type" ? mates.map((_, i) => regionMateId(place.cd, i)) : [];
  // 지금 신청하면 올라갈 약속 — 나 + (대표면) 합의한 가게
  const drafts: Pledge[] = [me.id, ...mateIds].map((shop) => ({ shop, tiers, ...(group ? { group } : {}) }));
  const taken = new Set([me.id, ...ledIds, ...mateIds]);
  const others = pledges.filter((p) => !taken.has(p.shop));
  // 삼청동 밖 상권의 3D 지도는 서울시가 승인해 켜졌을 때 만든다(2026-12-18 밤 요청 "승인이 돼야 지도가 만들어져야"). 실패한 뒤에는 버튼으로만 다시 한다
  const mapReady = !place.pilot && myLit !== undefined;
  useEffect(() => {
    if (mapReady && !hasAreaMap && mapJob === "idle") void ensureMap(place);
  }, [place, mapReady, hasAreaMap, mapJob]);
  const ifPledged = resolve([...others, ...drafts]);
  const holds = (ifPledged.get(me.id) ?? -1) >= until;
  const nIf = holds ? openAtLeast(ifPledged, until) : 0;
  // 상인끼리는 성립했을 때(최소 4곳) 기준, 동참은 지금 켜진 가게 + 나 기준
  const nTogether = join ? Math.max(1, nIf) : Math.max(MIN_TEAMS, nIf);
  const nFull = m.togetherAt;

  const alone = extension(m, store, CLOSE, until, 1, staff, tonight);
  const together = extension(m, store, CLOSE, until, nTogether, staff, tonight);
  // 맨 위 숫자는 추정 매출(재료비·인건비를 빼기 전) 기준 (2026-12-18 밤 요청, 손익은 '계산 근거' 탭)
  const sTogether = together.reduce((a, r) => a + r.sales, 0);
  // 가게당 평소 하루 매출(11~21시 추정, lib/daySales.ts) 대비 하룻밤 더 파는 매출 — 화면 맨 위 한 숫자
  const lift = sTogether / Math.max(1, usualDaySales(store, place.cd));
  const liftText = (lift * 100).toFixed(lift < 0.1 ? 1 : 0);
  // 비교 — 나 혼자 같은 시각까지 열 때
  const liftAlone = alone.reduce((a, r) => a + r.sales, 0) / Math.max(1, usualDaySales(store, place.cd));
  const aloneText = (liftAlone * 100).toFixed(liftAlone < 0.1 ? 1 : 0);
  // 서울시 승인 — 성립한 내 신청(테마 묶음)을 서울시가 확인하면 켜지고, 세금 혜택 대상이 된다 (lib/approvals.ts · lib/lit.ts)
  const approval = myGroup ? decisionOf(approvalKey(place.cd, myGroup), approvals) : undefined;
  // 지금 신청할 묶음이 이미 승인된 묶음인가(승인된 테마에 함께하기) — 아니면 성립해도 승인을 기다린다
  const draftOk = !group || decisionOf(approvalKey(place.cd, group), approvals) === "ok";

  // 이 시각 이후까지 약속·동참한 가게 (켜진 가게 먼저, 늦게 닫는 순)
  const sameHour = pledges.filter((p) => p.tiers.some((t) => t.until >= until)).sort((a, b) => (now.get(b.shop) ?? 0) - (now.get(a.shop) ?? 0));
  const curMates = sync.mates === "type" ? sync.mateNames : ledIds;
  const sameMates = mode !== "lead" || sync.mates === "room" || (curMates.length === mateKeys.length && mateKeys.every((x) => curMates.includes(x)));
  // 함께하는 가게의 조리시간만 고쳐도 다시 신청(저장)할 수 있게 한다
  const sameCook = mode !== "lead" || mates.every((x, n) => (info[mateIds[n]]?.cook ?? 0) === (x.cook ?? 0));
  const pledgedSame = !!mine && mine.tiers[0].until === until && mine.tiers[0].minShops === k && sameGroup(myGroup, group) && sameMates && sameCook;
  const myState = mine ? now.get(me.id) : undefined;
  const myJoin = mine?.tiers[0].minShops === JOIN;
  const missing = holds ? 0 : needMore([...others, ...drafts.slice(1)], until, k);

  // 가게 이름 — 삼청동은 도로명 주소, 내 가게는 적은 상호, 그 밖 상권에서 함께 적은 가게는 그 상호
  const mateName = (id: string) => (id.startsWith(`${me.id}-m`) ? sync.mateNames[Number(id.slice(me.id.length + 2))] : undefined);
  const nameOf = (id: string) => (id === me.id ? (named?.name ?? me.addr) : info[id]?.name || (shopById.get(id)?.addr ?? mateName(id) ?? "함께하는 가게"));
  // 동료 사장님께 보낼 신청 내역 — 카톡에 그대로 붙여 넣는 글(2026-12-18 밤 요청). 가게 줄은 신청 가게 리스트 그대로
  const shareText = () => {
    const shop = (name: string, x?: { addr?: string; detail?: string; kind?: string; type?: ShopType; perk?: string }) =>
      [name, x?.addr && x.addr !== name ? fullAddr({ addr: x.addr, detail: x.detail }) : "", typeLabel(x?.type), x?.kind, perkLabel(x?.perk)].filter(Boolean).join(" · ");
    const link = `${location.origin}${location.pathname}${href("/owner", sync.room)}`;
    const head = `[같이 늦게] ${place.name} 연장영업 ${join ? "동참" : "신청"}했어요`;
    const when = `기간: ${periodLabel(to, today, from)} · ${hourLabel(until)}까지`;
    if (join) return [head, "", `행사: ${near.events[0]?.item.title ?? "근처 서울시 행사"}`, when, "", "행사 지역이라 승인 없이 오늘 밤 바로 켜져요. 같이 열어요!", link].join("\n");
    const lines = mode === "lead"
      ? [shop(`${info[me.id]?.name || named?.name || me.addr} (대표)`, { addr: info[me.id]?.addr || me.addr, detail: info[me.id]?.detail, kind: info[me.id]?.kind || me.kind, type: info[me.id]?.type, perk: info[me.id]?.perk }), ...mates.map((x) => shop(x.name || x.addr, x))]
      : [];
    return [
      head,
      "",
      `이벤트: ${group?.theme ?? ""}`,
      ...(group?.perk ? [`혜택: ${group.perk}`] : []),
      when,
      ...(mode === "join" && sel ? [`대표: ${nameOf(sel.lead)} · 지금 ${sel.shops.length + 1}곳`] : []),
      ...(lines.length ? ["", `신청 가게 ${lines.length}곳`, ...lines.map((l, i) => `${i + 1}. ${l}`)] : []),
      "",
      `대표 포함 ${MIN_TEAMS}곳이 모이고 서울시가 승인하면 손님 화면에 켜져요. 같이 열어요!`,
      link,
    ].join("\n");
  };
  const copyShare = async () => {
    const text = shareText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ok");
    } catch {
      // http(같은 와이파이 시연)에서는 clipboard API가 없다 — 옛 방식으로 복사
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.append(ta);
      ta.select();
      setCopied(document.execCommand("copy") ? "ok" : "fail");
      ta.remove();
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  // 주소로 고를 수 있는 골목 가게 — 가까운 순, 아직 다른 약속이 없고 리스트에 없는 가게 (삼청동)
  const cands = useMemo(() => {
    if (sync.mates !== "pick") return [];
    const busy = new Set(pledges.filter((p) => !ledIds.includes(p.shop)).map((p) => p.shop));
    // 대표 가게로 넣을 때는 내 자리(예시 가게)도 고를 수 있다
    return shopsNear(me).filter(({ s }) => (s.id !== me.id || (asLead && !leadIn)) && !busy.has(s.id));
  }, [sync.mates, pledges, ledIds, me, asLead, leadIn]);
  const q = draft.addr.trim();
  // 보기에는 대표 가게에서 걸어갈 수 있는 거리(MATE_RADIUS_M) 안의 가게만 나온다
  // 대표를 아직 안 정했으면 거리 기준이 없다 — 대표를 넣은 뒤 먼 가게는 리스트에서 알려 준다
  // 같은 주소에 골목 가게가 둘 이상이면(한 건물에 여러 가게) 한 줄만 보인다 — 고른 가게가 있으면 그 가게로
  const sugg = cands
    .filter(({ s, m: dist }) => (!leadIn || dist <= MATE_RADIUS_M) && !mates.some((x) => x.id === s.id) && (!q || s.id === draft.id || s.addr.includes(q)))
    .filter((c, _, all) => {
      const same = all.filter((o) => o.s.addr === c.s.addr);
      return (same.find((o) => o.s.id === draft.id) ?? same[0]) === c;
    })
    .slice(0, 4);
  // 적은 주소의 가게가 있기는 한데 너무 먼 경우 — 왜 안 나오는지 알려 준다
  const farHit = leadIn && q && sugg.length === 0 ? cands.find(({ s, m: dist }) => dist > MATE_RADIUS_M && s.addr.includes(q)) : undefined;
  // 적은 주소가 골목 가게(공공 데이터)에 아예 없으면 그 가게를 이 기기 지도 데이터에 더한다 (2026-12-19 요청 "사장님이 입력했는데 해당 가게가 안 보이면 데이터에 추가 자동으로").
  // 같은 주소의 골목 가게가 있는데 보기에 없으면(다른 약속 중·너무 멂) 더하지 않는다
  const autoAdd = (addr: string, kind: string, name: string): Shop | undefined => {
    const k = normAddr(addr);
    if (!k || demo.alley.shops.some((s) => normAddr(s.addr) === k && !isAddedShop(s.id))) return undefined;
    const s = addAlleyShop(addr, kind, name, me);
    if (s) shopById.set(s.id, s);
    return s ?? undefined;
  };
  const NO_ADDR = "도로명주소를 적어 주세요(예: 삼청로 127). 보기에 없는 가게면 지도에 새로 더해요.";
  const pickAddr = (shop: Shop) => {
    // 주소만 채운다 — 분야는 사장님이 고른다(2026-12-18 밤 요청: 주소 칸에 가게가 보이지 않게)
    setDraft((d) => ({ ...d, id: shop.id, addr: shop.addr }));
    setMateMiss(null);
  };
  /** 리스트의 첫 가게 = 대표(우리 가게). 삼청동은 골목 가게에서 고른 자리로 내 가게를 바꾼다 */
  const addLead = (name: string, addr: string, kind: string) => {
    const done = () => {
      setDraft(NO_MATE);
      setKindCustom(false);
      setMateMiss(null);
      setLeadMiss(false);
    };
    if (sync.mates === "pick") {
      const hit = (draft.id ? shopById.get(draft.id) : undefined) ?? cands.find(({ s }) => normAddr(s.addr) === normAddr(addr) || s.addr === addr)?.s ?? autoAdd(addr, kind, name);
      if (!hit) {
        setMateMiss(NO_ADDR);
        document.getElementById(MATE_ADDR_ID)?.focus();
        return;
      }
      saveMates([[hit.id, { name, addr: hit.addr, detail: draft.detail, kind: kind || hit.kind, cook: draft.cook, type: draft.type, perk: draft.perk }]]);
      done();
      if (hit.id === me.id) return setLeadIn(true);
      carry = { shop: hit.id, theme, perk, from: fromPick, to: toPick, until: untilPick, mates: mates.filter((x) => x.id !== hit.id) };
      setMyShop(hit.id);
      return;
    }
    if (!name) {
      setMateMiss("가게명을 적어 주세요.");
      document.getElementById(MATE_NAME_ID)?.focus();
      return;
    }
    saveMates([[me.id, { name, addr, detail: draft.detail, kind, cook: draft.cook, type: draft.type, perk: draft.perk }]]);
    // 삼청동 밖 — 적은 주소의 자리를 공공 데이터에서 찾아 두고, 없으면 지도 데이터에 더한다(3D에 그 자리로 보인다)
    if (addr) void placeShop(addr, kind, name, me);
    done();
    setLeadIn(true);
  };
  const addMate = () => {
    const name = draft.name.trim().slice(0, NAME_MAX), addr = draft.addr.trim().slice(0, ADDR_MAX), kind = draft.kind.trim().slice(0, KIND_MAX);
    if (mates.length >= MATES_MAX) return setMateMiss(`함께하는 가게는 ${MATES_MAX}곳까지 넣을 수 있어요.`);
    if (asLead && !leadIn) return addLead(name, addr, kind);
    if (sync.mates === "pick") {
      // 삼청동은 지도에 불이 켜질 자리가 있어야 하므로 주소를 골목 가게에서 고른다
      const hit = (draft.id ? shopById.get(draft.id) : undefined) ?? cands.find(({ s }) => normAddr(s.addr) === normAddr(addr) || s.addr === addr)?.s ?? autoAdd(addr, kind, name);
      if (!hit) {
        setMateMiss(NO_ADDR);
        document.getElementById(MATE_ADDR_ID)?.focus();
        return;
      }
      if (mates.some((x) => x.id === hit.id)) return setMateMiss("이미 리스트에 있는 가게예요.");
      if (leadIn && tooFar(me, hit)) return setMateMiss(`대표 가게에서 ${distLabel(meters(me, hit))} 떨어진 가게예요. ${MATE_RADIUS_TEXT} 안의 가게만 넣을 수 있어요.`);
      setMates([...mates, { id: hit.id, name, addr: hit.addr, detail: draft.detail?.trim() || undefined, kind: kind || hit.kind, cook: draft.cook, type: draft.type, perk: draft.perk?.trim().slice(0, PERK_MAX) || undefined }]);
    } else {
      if (!name) {
        setMateMiss("가게명을 적어 주세요.");
        document.getElementById(MATE_NAME_ID)?.focus();
        return;
      }
      if (mates.some((x) => x.name === name)) return setMateMiss("이미 리스트에 있는 가게예요.");
      setMates([...mates, { name, addr, detail: draft.detail?.trim() || undefined, kind, cook: draft.cook, type: draft.type, perk: draft.perk?.trim().slice(0, PERK_MAX) || undefined }]);
      if (addr) void placeShop(addr, kind, name, me);
    }
    setDraft(NO_MATE);
    setKindCustom(false);
    setMateMiss(null);
  };

  // 상태 한 줄
  const status = sync.locked
    ? { tone: "lock" as const, text: myState !== undefined ? `확정 · ${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳` : mine ? "확정 · 오늘은 평소대로" : "확정 · 약속 안 함" }
    : mine && myState !== undefined && myLit === undefined ? { tone: "wait" as const, text: approval === "no" ? "반려 · 서울시가 신청을 돌려보냈어요" : `성립 · ${openAtLeast(now, myState)}곳 · 서울시 승인되면 켜져요` }
    : mine && myLit !== undefined ? { tone: "lit" as const, text: `${myJoin ? "동참" : "켜짐"} · ${hourLabel(myLit)}까지 ${openAtLeast(lit, myLit)}곳 함께` }
    : mine ? { tone: "wait" as const, text: `대기 · 대표 포함 ${MIN_TEAMS}곳이 모이면 서울시 승인으로 넘어가요` }
    : join ? { tone: "lit" as const, text: `지금 동참하면 바로 켜져요 · ${nIf}곳 함께` }
    : holds && draftOk ? { tone: "lit" as const, text: `지금 함께하면 ${nIf}곳이 켜져요` }
    : holds ? { tone: "wait" as const, text: `지금 신청하면 ${nIf}곳이 모여요 · 서울시 승인 뒤 켜져요` }
    : { tone: "wait" as const, text: `${missing}곳 더 모이면 서울시 승인으로 넘어가요` };

  // 신청을 누른 뒤 '신청이 완료되었어요' 창 — 약속이 실제로 기록된 뒤(pledgedSame)에만 띄운다(방 모드는 서버 답을 기다림). 2026-12-18 밤 요청
  const [applied, setApplied] = useState<Mode | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const apply = () => {
    // 테마가 비었으면 버튼을 꺼 두지 않고, 눌렀을 때 그 칸으로 데려가 이유를 보여 준다
    if (mode === "lead" && !themeText) {
      setThemeMiss(true);
      document.getElementById(`${THEME_ID}-box`)?.scrollIntoView({ block: "center" });
      document.getElementById(THEME_ID)?.focus();
      return;
    }
    // 리스트가 비었으면(대표 가게를 안 넣었으면) 리스트로 데려가 이유를 보여 준다
    if (mode === "lead" && sync.mates !== "room" && !leadIn) {
      setLeadMiss(true);
      document.getElementById(MATE_LIST_ID)?.scrollIntoView({ block: "center" });
      return;
    }
    // 대표 가게에서 너무 먼 가게가 리스트에 있으면 그 리스트로 데려가 이유를 보여 준다
    if (mode === "lead" && mates.some((x) => farMate(x) !== null)) {
      setFarMiss(true);
      document.getElementById(MATE_LIST_ID)?.scrollIntoView({ block: "center" });
      return;
    }
    // 리스트에 적은 가게명·주소·파는 것은 이 기기에만 둔다
    if (mode === "lead") saveMates(mates.map((x, n) => [mateIds[n], x]));
    sync.pledge(tiers, group, mode === "lead" ? mateKeys : []);
    setApplied(mode);
  };
  const action = sync.locked ? (
    <Button size="lg" disabled className="w-full">
      <Lock className="size-4" aria-hidden /> 오후 5시 확정
    </Button>
  ) : pledgedSame ? (
    <Button size="lg" variant="outline" className="w-full" onClick={() => sync.cancel()}>
      {join ? "동참 취소" : mode === "join" ? "함께하기 취소" : "대표 신청 취소"}
    </Button>
  ) : (
    <Button size="lg" className="h-auto min-h-11 w-full py-2 whitespace-normal" onClick={apply}>
      <span className="wrap-text">
        {join ? `나도 ${hourLabel(until)}까지 동참` : mode === "join" ? `${hourLabel(until)}까지 함께하기` : `${drafts.length > 1 ? `${drafts.length}곳 ` : ""}대표로 신청 · ${hourLabel(until)}까지`}
      </span>
    </Button>
  );

  // 신청 완료 페이지 — 테마 신청·함께하기는 서울시 승인 뒤 켜지고, 행사 지역 동참은 승인 없이 바로 켜진다(lib/lit.ts).
  // 모달이 아니라 한 페이지로 띄운다(2026-12-18 밤 요청). 신청이 실제로 기록된 뒤(pledgedSame)에만 — 방 모드는 서버 답을 기다린다
  const done = !!applied && pledgedSame;
  useEffect(() => {
    if (done) window.scrollTo({ top: 0 });
  }, [done]);
  const closeDone = () => {
    setApplied(null);
    setCopied(null);
  };
  if (done)
    return (
      <Page>
        <div className="mx-auto grid max-w-md grid-cols-[minmax(0,1fr)] gap-6">
          {/* 한 단계 뒤로 — 방금 낸 신청 화면(고치거나 취소할 수 있다) */}
          <OwnerBack label="신청 화면" onClick={closeDone} />
          <header className="grid justify-items-center gap-2 text-center">
            <Mascot pose="cheer" eager className="w-32" />
            <h1 className="wrap-text text-[28px] leading-tight font-bold tracking-tight md:text-4xl">{applied === "event" ? "동참이 완료되었어요!" : "신청이 완료되었어요!"}</h1>
            <p className="wrap-text text-lg">{applied === "event" ? "오늘 밤 바로 켜져요." : "승인되면 알려드릴게요!"}</p>
          </header>

          {/* 동료 사장님들에게 공유하기 — 신청 내역을 카톡에 붙여 넣을 글로 복사. 폰이면 공유 창(카톡)으로 바로 보낼 수도 있다 */}
          <section aria-labelledby="h-share" className="grid gap-2">
            <h2 id="h-share" className="wrap-text text-sm font-semibold text-muted-foreground">
              동료 사장님들에게 보낼 글
            </h2>
            <pre className="rounded-3xl border border-border bg-card px-4 py-3 font-sans text-sm leading-relaxed whitespace-pre-wrap select-all">{shareText()}</pre>
            <Button size="lg" className="mt-2 h-auto min-h-11 w-full py-2 whitespace-normal" onClick={() => void copyShare()}>
              {copied === "ok" ? <Check className="size-4 shrink-0" aria-hidden /> : <Copy className="size-4 shrink-0" aria-hidden />}
              <span className="wrap-text">{copied === "ok" ? "신청 내역을 복사했어요" : "동료 사장님들에게 공유하기"}</span>
            </Button>
            {copied === "ok" && (
              <p role="status" className="wrap-text text-center text-sm text-muted-foreground">
                카톡 대화방에 붙여 넣어 보내 주세요.
              </p>
            )}
            {copied === "fail" && (
              <p role="alert" className="wrap-text text-center text-sm text-negative">
                복사하지 못했어요. 위 글을 길게 눌러 복사해 주세요.
              </p>
            )}
            {canShare && (
              <Button size="lg" variant="outline" className="w-full" onClick={() => void navigator.share({ text: shareText() }).catch(() => {})}>
                <Share2 className="size-4 shrink-0" aria-hidden /> 카톡 등으로 바로 보내기
              </Button>
            )}
          </section>

          <div className="grid gap-2">
            <Button size="lg" variant="outline" className="w-full" onClick={closeDone}>
              신청 내역 보기 · 고치기
            </Button>
            {!sync.room && (
              <Button asChild size="lg" variant="ghost" className="w-full">
                <a href={href("/owner", null)} onClick={() => {
                    closeDone();
                    setStart(null);
                  }}>
                  우리 동네 정보로
                </a>
              </Button>
            )}
          </div>
        </div>
      </Page>
    );

  return (
    <Page className={tab === "shop" ? undefined : "pb-16 md:pb-0"}>
      {/* 한 단계 뒤로 — 그 동의 한 장(정보). 다른 탭에 있어도 기본 탭 주소로 돌아간다. 방 모드는 첫 페이지가 없어 두지 않는다 */}
      {!sync.room && (
        <div className="mb-2">
          <OwnerBack label="우리 동네 정보" href={href("/owner", null)} onClick={() => setStart(null)} />
        </div>
      )}
      {/* 가게 줄 — 대표 신청 화면에서는 두지 않는다(2026-12-18 밤 요청: 대표 가게는 신청 가게 리스트에서 정한다) */}
      {!tab && !sync.room && chosen && mode === "lead" && <h1 className="sr-only">주변 사장님들과 신청하기</h1>}
      {!(!tab && !sync.room && chosen && mode === "lead") && (
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex size-10 items-center justify-center rounded-2xl bg-secondary" aria-hidden>
          <Store className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="wrap-text text-xl font-bold tracking-tight md:text-2xl">{named ? named.name : me.addr}</h1>
          <p className="wrap-text text-sm text-muted-foreground">
            {named ? `${me.addr} · ` : sync.room ? "" : "예시 가게 · "}
            {me.kind} · 평소 {hourLabel(CLOSE)} 마감{sync.room ? ` · 방 ${sync.room}` : ""}
          </p>
        </div>
        <NaverLink query={place.pilot ? `삼청동 ${me.addr}` : `${place.name} ${named?.name ?? ""}`.trim()} />
      </div>
      )}

      {tab === "shop" ? (
        place.pilot ? (
          <MyShop me={me} />
        ) : (
          <Panel title="내 가게" id="h-shop" meta={place.where}>
            <p className="wrap-text text-[15px]">
              <b>{named?.name ?? me.addr}</b> · {me.kind} · {place.name} 상권
            </p>
            <p className="mt-1 wrap-text text-sm text-muted-foreground">이 상권은 가게 지도가 아직 없어서 위치는 상권 가운데로 잡아요.</p>
          </Panel>
        )
      ) : tab === "near" ? (
        near.ready && near.events.length + near.spots.length > 0 ? (
          <NearbyPanel near={near} until={until} full />
        ) : (
          <Empty title={near.ready ? "오늘은 근처 행사가 없어요" : "행사 정보를 불러오는 중…"}>골목 1.5km 안 · 서울 문화행사 정보</Empty>
        )
      ) : tab === "alley" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Panel title={`${place.street} ${hourLabel(until)}까지 연장영업`} id="h-alley" meta={`약속·동참 ${sameHour.length} · 켜짐 ${openAtLeast(lit, until)}`}>
            {place.pilot ? (
              <div ref={mapRef}>
                <AlleyMap result={lit} width={mapW} height={Math.round(Math.min(mapW * 0.6, 520))} focus={pledges.map((p) => p.shop).concat(me.id)} meId={me.id} label={`삼청로 지도 — 흰 고리가 우리 가게, 불빛 색이 오늘 연장영업하는 가게 ${lit.size}곳`} />
              </div>
            ) : (
              <div className="rounded-2xl border border-border p-3.5" aria-live="polite">
                {hasAreaMap ? (
                  <>
                    <p className="wrap-text text-sm">{place.name} 상권 3D 지도가 준비됐어요.</p>
                    <Button asChild variant="outline" className="mt-2 min-h-11">
                      <a href={href("/twin", null, null, { area: areaCode(place.cd) })}>
                        <MapIcon className="size-4" aria-hidden /> 3D 지도 보기
                      </a>
                    </Button>
                  </>
                ) : mapJob === "building" ? (
                  <p className="wrap-text text-sm">{place.name} 상권 3D 지도를 만드는 중이에요. 건물과 도로를 받아 오고 있어요 — 신청은 이미 접수됐어요.</p>
                ) : mapJob === "failed" ? (
                  <>
                    <p className="wrap-text text-sm">지도 서버가 붐벼서 3D 지도를 아직 만들지 못했어요. 신청은 그대로 접수됐어요.</p>
                    <Button variant="outline" className="mt-2 min-h-11" onClick={() => void ensureMap(place)}>
                      지도 다시 만들기
                    </Button>
                  </>
                ) : mapReady ? (
                  <>
                    <p className="wrap-text text-sm">{place.name} 상권은 3D 지도가 아직 없어요.</p>
                    <Button variant="outline" className="mt-2 min-h-11" onClick={() => void ensureMap(place)}>
                      3D 지도 만들기
                    </Button>
                  </>
                ) : (
                  <p className="wrap-text text-sm text-muted-foreground">{place.name} 상권은 아직 3D 지도가 없어요. 신청이 서울시 승인을 받아 켜지면 3D 지도를 자동으로 만들어요.</p>
                )}
                <p className="mt-2 wrap-text text-xs text-muted-foreground">대표 사장님이 합의한 가게를 묶어 신청하면 아래 목록에 모여요 — 대표 포함 {MIN_TEAMS}곳이 모이고 서울시가 승인하면 켜져요.</p>
              </div>
            )}
            <ul className="mt-3 divide-y divide-border" aria-label={`${hourLabel(until)}까지 약속·동참한 가게`}>
              {sameHour.map((p) => {
                const g = groupOf(p);
                const kind = p.shop === me.id ? me.kind : info[p.shop]?.kind || (shopById.get(p.shop)?.kind ?? "함께 신청");
                const on = (lit.get(p.shop) ?? -1) >= until;
                // 성립했지만 서울시 승인 전 — 아직 손님에게는 켜지지 않았다
                const held = !on && (now.get(p.shop) ?? -1) >= until;
                return (
                  <li key={p.shop} className="flex min-h-12 items-center gap-3 py-2">
                    <Dot className={on ? "bg-lit" : "bg-dot"} />
                    <span className="min-w-0 flex-1">
                      <span className="block line-clamp-2 wrap-text font-medium">
                        {nameOf(p.shop)}
                        {p.shop === me.id && <span className="text-muted-foreground"> · 우리</span>}
                      </span>
                      <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">
                        {kind}
                        {g ? ` · ${g.theme}${g.lead === p.shop ? " · 대표" : ""}` : " · 행사 지역 동참"}
                      </span>
                    </span>
                    <Badge className={on ? "rounded-full bg-lit text-lit-foreground" : "rounded-full bg-secondary text-secondary-foreground"}>{on ? (p.tiers[0].minShops === JOIN ? "동참" : "켜짐") : held ? "승인 대기" : "대기"}</Badge>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{groups(lit).map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(lit, g.until)}곳`).join(" · ") || "아직 켜진 가게가 없어요"}</p>
          </Panel>

        </div>
      ) : tab === "why" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
          <Panel
            className="lg:col-span-7"
            title={`${hourLabel(until)}까지 시간대별`}
            id="h-profit"
            meta={
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1.5"><Dot className="bg-[var(--alone)]" />혼자</span>
                <span className="flex items-center gap-1.5"><Dot className="bg-lit" />{nTogether}곳</span>
              </span>
            }
          >
            <div ref={chartRef}>
              <ProfitBars alone={alone} together={together} width={chartW} height={chartW < 420 ? 200 : 230} />
            </div>
          </Panel>

          <div className="lg:col-span-5">
          <Panel title="이 숫자는 이렇게 나와요" id="h-why">
            <ol className="grid gap-2 rounded-2xl bg-secondary p-4 text-[15px] leading-7 font-medium">
              <li>저녁 점포당 시간당 매출</li>
              <li>× 오늘 밤 남는 사람 <span className="text-sm font-normal text-muted-foreground">({place.pilot ? "실시간 인구 예보" : "분기 평균"})</span></li>
              <li>× 남은 사람이 쓰는 비율 <span className="text-sm font-normal text-muted-foreground">(혼자 → 같이 열수록 오름)</span></li>
              <li className="text-muted-foreground">− 재료비 − 전기·가스 − 인건비</li>
            </ol>
            <dl className="mt-4 grid gap-2 text-sm">
              <Kv k="저녁 점포당 시간당 매출" v={manwon(store.eveHour, false)} />
              <Kv k={live && sum.fromLive > 0 ? `밤에 남는 사람 (오늘 예보 · 평소 ${pct(m.popRet)})` : "밤에 남는 사람 / 저녁"} v={pct(live && sum.fromLive > 0 ? sum.avg : m.popRet)} />
              <Kv k="남은 사람이 쓰는 비율 · 혼자" v={convAlone(m, store).toFixed(2)} />
              <Kv k={`남은 사람이 쓰는 비율 · ${nTogether}곳`} v={conv(m, nTogether, convAlone(m, store)).toFixed(2)} />
              <Kv k="원가율 · 전기·가스" v={`${pct(m.foodCostRate)} · ${m.utilityPerHour.toLocaleString("ko-KR")}원/시간`} />
              <Kv k={staff >= NIGHT_PREMIUM.minStaff ? `인건비 (최저시급, 5인 이상 — ${NIGHT_PREMIUM.from}시 뒤 ${NIGHT_PREMIUM.rate}배)` : "인건비 (최저시급, 5인 미만 — 야간 가산 없음)"} v={`${m.wage.toLocaleString("ko-KR")}원 × ${staff}명`} />
              {until > 24 && <Kv k="자정 뒤 남는 사람" v={live && sum.fromLive > 0 ? "오늘 예보" : "21~24시 평균으로 잡음"} />}
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {place.name} {me.kind} {store.stores || "전체"}곳 평균(밤에 닫는 가게까지 넣은 보수적 값) · 상권분석서비스 {demo.meta.quarter}. 같이 여는 가게가 n곳이면 남은 손님이 쓰는 비율이 혼자 × n^{AGGLO.elasticity} (집적 탄력성, {AGGLO.source} — 실증에서 확인할 값), 서울 저녁 외식 상권 중앙값이 상한.
              {live && sum.fromLive > 0 && ` 밤 인구는 ${live.area.name} 예보 (${live.source === "live" ? "실시간" : "스냅샷"} ${liveTime(live.at)}).`}
            </p>
          </Panel>
          </div>
        </div>
      ) : (
        <PledgeTab>
          {/* 1. 얼마나 더 파나 — 가게당 평소 하루 매출 대비 % 한 숫자 (2026-12-18 밤 요청: "평소 매출의 몇 % 상승, 심플하게") */}
          <section aria-labelledby="h-earn" className="px-1 pt-1 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:px-3 lg:pt-6">
            <h2 id="h-earn" className="wrap-text text-[15px] font-semibold">
              {from > today ? `${dayLabel(from)}부터 ` : ""}{days > 1 ? `${dayLabel(to)}까지 매일 ` : from > today ? "" : "오늘 "}
              {hourLabel(until)}까지 열면
            </h2>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 font-extrabold tabular-nums text-positive">
              <span className="text-[56px] leading-none tracking-[-0.04em] sm:text-[64px]">+{liftText}</span>
              <span className="text-3xl">%</span>
            </p>
            <p className="mt-2 wrap-text text-[15px] font-semibold">가게당 평소 하루 매출보다 약 {liftText}% 더 팔 것으로 예상돼요.</p>
            <p className="mt-2 flex items-center gap-1.5 wrap-text text-sm font-medium text-muted-foreground tabular-nums">
              <Dot className="bg-[var(--alone)]" /> 혼자 열면 +{aloneText}%
            </p>
          </section>

          {/* 2-0. 여는 방식 고르기 — 고르면 그 방식의 신청 화면으로 */}
          {!chosen && (
            <section aria-labelledby="h-mode" className="grid gap-3 rounded-3xl border border-border bg-card p-5 md:p-7 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <h2 id="h-mode" className="text-xl font-bold tracking-tight">어떻게 여실래요?</h2>
              <ul className="grid gap-2" aria-label="여는 방식 고르기">
                <li><ModeButton onClick={() => choose("lead")} disabled={sync.locked} icon={Flag} title="주변 사장님들과 신청하기" body="합의한 가게를 이벤트로 묶어 대표로 신청" /></li>
                <li>
                  <ModeButton
                    onClick={() => choose("join")}
                    disabled={sync.locked}
                    icon={Users}
                    title="우리 동네 이벤트 참여하기"
                    body={[joinable.length > 0 ? `열린 이벤트 ${joinable.length}개` : "", eventNear ? `근처 서울시 행사 ${near.events.length}개` : ""].filter(Boolean).join(" · ") || "먼저 시작한 이벤트 · 행사 지역에 우리 가게도 참여"}
                  />
                </li>
              </ul>
              {noTheme && (
                <p role="alert" className="wrap-text text-sm font-medium">
                  {open.length > 0 ? `열린 이벤트가 모두 내 가게에서 ${MATE_RADIUS_TEXT}보다 멀고, 근처 행사도 아직 없어요.` : "동네에 열린 이벤트도, 근처 행사도 아직 없어요."} &lsquo;주변 사장님들과 신청하기&rsquo;로 먼저 열어 보세요.
                </p>
              )}
            </section>
          )}

          {/* 2. 신청 양식 — 번호 순서대로 */}
          {chosen && (
          <section aria-labelledby="h-decide" className="grid gap-7 rounded-3xl border border-border bg-card p-5 md:p-7 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <div className="-mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 id="h-decide" className="wrap-text text-xl font-bold tracking-tight">{MODE_TITLE[mode]}</h2>
              {!mine && (
                <button type="button" disabled={sync.locked} onClick={() => setChosen(false)} className="-mx-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
                  <ArrowLeft className="size-4" aria-hidden /> 방식 다시 고르기
                </button>
              )}
            </div>
            <p className="-mt-4 wrap-text text-[13px] leading-5 text-muted-foreground">
              {mode !== "lead"
                ? "먼저 시작한 이벤트나 서울시 행사 지역에 우리 가게도 참여해요."
                : `합의한 가게를 이벤트로 묶어 한 번에 신청해요.${pick !== "lead" ? " 가까이에 열린 이벤트도 근처 행사도 아직 없어 먼저 시작하는 화면을 열었어요." : ""}`}
            </p>

            {mode === "lead" && (
              <Step n={1} title={sync.mates === "room" ? "이벤트 · 혜택" : "이벤트"} meta="손님 화면에 함께 보여요">
                {/* 테마는 필수, 혜택은 선택 — 칸을 나눴다. 방 모드는 둘 다 보기에서만 고르고, 그 밖에는 예시를 글자로만 보여 준다(2026-12-18 밤 요청) */}
                <div className="grid gap-4">
                  <div id={`${THEME_ID}-box`} className="grid scroll-mt-24 gap-2">
                    <p id={`${THEME_ID}-label`} className="text-[13px] font-semibold">
                      이벤트 이름 <span className="font-medium text-muted-foreground">· 필수</span>
                    </p>
                    {sync.mates === "room" ? (
                      <div role="group" aria-labelledby={`${THEME_ID}-label`} className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                        {THEMES.map((t) => {
                          const on = themeText === t;
                          return (
                            <button key={t} type="button" aria-pressed={on} disabled={sync.locked} onClick={() => setTheme(t)} className={`press min-h-11 shrink-0 rounded-full whitespace-nowrap border px-3.5 text-sm font-semibold disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}>
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        <Input
                          id={THEME_ID}
                          value={theme}
                          onChange={(e) => setTheme(e.target.value)}
                          maxLength={THEME_MAX}
                          placeholder="우리 골목 이벤트 이름 한 줄"
                          aria-labelledby={`${THEME_ID}-label`}
                          aria-required
                          aria-invalid={themeMiss && !themeText}
                          disabled={sync.locked}
                          className="h-12 rounded-2xl text-base"
                        />
                        <p className="wrap-text px-1 text-[13px] leading-5 text-muted-foreground">예: {THEMES.join(" · ")}</p>
                      </>
                    )}
                    {themeMiss && !themeText && (
                      <p role="alert" className="wrap-text text-sm font-medium text-negative">
                        {sync.mates === "room" ? "이벤트를 하나 골라 주세요." : "이벤트 이름을 한 줄 적어 주세요."}
                      </p>
                    )}
                  </div>
                  {/* 혜택은 가게마다 [가게 추가]에서 적는다(2026-12-18 밤 요청). 방 모드는 다른 사장님이 각자 기기에서 합류하므로 테마 공통 혜택을 보기에서 고른다 */}
                  {sync.mates === "room" && (
                  <div className="grid gap-2">
                    <p id={`${PERK_ID}-label`} className="text-[13px] font-semibold">
                      혜택 <span className="font-medium text-muted-foreground">· 선택</span>
                    </p>
                      <div role="group" aria-labelledby={`${PERK_ID}-label`} className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                        {PERKS.map((t) => {
                          const on = perkText === t;
                          return (
                            <button key={t} type="button" aria-pressed={on} disabled={sync.locked} onClick={() => setPerk(on ? "" : t)} className={`press min-h-11 shrink-0 rounded-full whitespace-nowrap border px-3.5 text-sm font-semibold disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}>
                              {t}
                            </button>
                          );
                        })}
                      </div>
                  </div>
                  )}
                </div>
              </Step>
            )}

            {mode === "lead" && (
              <Step n={2} title="신청 가게 리스트" meta={`대표 포함 ${sync.mates === "room" ? drafts.length : (leadIn ? 1 : 0) + mates.length}곳 · ${MIN_TEAMS}곳이면 승인 신청`}>
                {sync.mates === "room" ? (
                  <p className="wrap-text rounded-2xl border border-border px-3.5 py-3 text-sm">방에 들어온 다른 사장님들이 &lsquo;우리 동네 이벤트 참여하기&rsquo;로 합류해요.</p>
                ) : (
                  <>
                    <ul id={MATE_LIST_ID} className="divide-y divide-border border-y border-border empty:border-0" aria-label="신청 가게 리스트">
                      {leadIn && (
                        <li className="flex min-h-14 items-center gap-3 py-2">
                          <span className="w-9 shrink-0 text-center text-xs font-bold">대표</span>
                          <span className="min-w-0 flex-1">
                            <span className="block line-clamp-2 wrap-text text-sm font-semibold">{leadName || me.addr}</span>
                            <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{[leadName ? fullAddr({ addr: me.addr, detail: info[me.id]?.detail }) : info[me.id]?.detail ?? "", typeLabel(info[me.id]?.type), info[me.id]?.kind || me.kind, cookLabel(myCook), perkLabel(info[me.id]?.perk)].filter(Boolean).join(" · ")}</span>
                            {isNewShop(me.id, info[me.id]?.addr) && <span className="block wrap-text text-xs font-medium text-muted-foreground">공공 데이터에 없어 지도에 새로 더한 가게 · 위치는 같은 길 가까운 번지</span>}
                          </span>
                        </li>
                      )}
                      {mates.map((x, n) => (
                        <li key={x.id ?? x.name} className="flex min-h-14 items-center gap-3 py-1">
                          <span className="w-9 shrink-0 text-center text-sm font-semibold text-muted-foreground tabular-nums" aria-hidden>{n + (leadIn ? 2 : 1)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block line-clamp-2 wrap-text text-sm font-semibold">{x.name || x.addr}</span>
                            <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{[x.name ? fullAddr(x) : x.detail ?? "", typeLabel(x.type), x.kind, cookLabel(x.cook), perkLabel(x.perk)].filter(Boolean).join(" · ") || "주소·분야 안 적음"}</span>
                            {isNewShop(x.id, x.addr) && <span className="block wrap-text text-xs font-medium text-muted-foreground">공공 데이터에 없어 지도에 새로 더한 가게 · 위치는 같은 길 가까운 번지</span>}
                            {farMate(x) !== null && <span className="block wrap-text text-xs font-medium text-negative">대표 가게에서 {distLabel(farMate(x)!)} · 너무 멀어요, 빼 주세요</span>}
                          </span>
                          <button type="button" disabled={sync.locked} onClick={() => setMates(mates.filter((_, k2) => k2 !== n))} className="press flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50">
                            <X className="size-4" aria-hidden />
                            <span className="sr-only">{x.name || x.addr} 빼기</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {farMiss && mates.some((x) => farMate(x) !== null) && (
                      <p role="alert" className="wrap-text text-sm font-medium text-negative">
                        대표 가게에서 {MATE_RADIUS_TEXT}보다 먼 가게가 있어요. 그 가게를 빼고 다시 신청해 주세요.
                      </p>
                    )}

                    {leadMiss && !leadIn && (
                      <p role="alert" className="wrap-text text-sm font-medium text-negative">
                        대표 가게를 넣어 주세요. [가게 추가]에서 맨 위 &lsquo;대표 가게&rsquo;를 체크해요.
                      </p>
                    )}
                    {mates.length < MATES_MAX && (
                      <Button type="button" variant="outline" disabled={sync.locked} onClick={() => setAdding(true)} className="h-12 rounded-2xl">
                        <Plus className="size-4" aria-hidden /> 가게 추가
                      </Button>
                    )}
                    {/* 가게 추가는 모달로 띄운다(2026-12-18 밤 요청) — 양식이 리스트 아래로 길게 늘어지지 않게 */}
                    <Dialog
                      open={adding && mates.length < MATES_MAX}
                      onOpenChange={(o) => {
                        setAdding(o);
                        if (!o) setMateMiss(null);
                      }}
                    >
                      <DialogContent
                        // 폰에서는 열자마자 자판이 올라와 주소 보기를 가리지 않게, 첫 칸 대신 모달 자체에 초점을 둔다
                        onOpenAutoFocus={(e) => {
                          if (!window.matchMedia("(pointer: coarse)").matches) return;
                          e.preventDefault();
                          (e.currentTarget as HTMLElement).focus();
                        }}
                      >
                        <DialogHeader>
                          <DialogTitle>가게 추가</DialogTitle>
                          <DialogDescription>미리 합의한 가게만 넣어 주세요</DialogDescription>
                        </DialogHeader>
                        <form
                          className="flex min-h-0 flex-1 flex-col"
                          aria-label="가게 추가"
                          onSubmit={(e) => {
                            e.preventDefault();
                            addMate();
                          }}
                        >
                          <DialogBody className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <ModalRow label="종류">
                              <TypeChips value={draft.type} onChange={(type) => setDraft({ ...draft, type })} disabled={sync.locked} />
                            </ModalRow>
                            <LeadCheck checked={asLead && !leadIn} disabled={leadIn || sync.locked} onChange={setAsLead} />
                            <ModalRow label="가게명" htmlFor={MATE_NAME_ID}>
                              <Input
                                id={MATE_NAME_ID}
                                value={draft.name}
                                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                                maxLength={NAME_MAX}
                                placeholder={sync.mates === "pick" ? "가게명 (비우면 주소로 보여요)" : "가게명"}
                                disabled={sync.locked}
                                className="h-12 rounded-2xl text-base"
                              />
                            </ModalRow>
                            <ModalRow label="주소" htmlFor={MATE_ADDR_ID}>
                              <Input
                                id={MATE_ADDR_ID}
                                value={draft.addr}
                                onChange={(e) => setDraft({ ...draft, addr: e.target.value, id: undefined })}
                                maxLength={ADDR_MAX}
                                placeholder={sync.mates === "pick" ? "주소 (예: 삼청로 14)" : "주소 (선택)"}
                                disabled={sync.locked}
                                className="h-12 rounded-2xl text-base"
                              />
                            </ModalRow>
                            {sync.mates === "pick" && q &&
                              (sugg.length > 0 ? (
                                <ul className="grid grid-cols-1 gap-1.5 min-[400px]:grid-cols-2 max-sm:[&>li:nth-child(n+4)]:hidden" aria-label="주소 찾기">
                                  {sugg.map(({ s: shop }) => (
                                    <li key={shop.id}>
                                      <button
                                        type="button"
                                        aria-pressed={draft.id === shop.id}
                                        disabled={sync.locked}
                                        onClick={() => pickAddr(shop)}
                                        className={`press flex min-h-11 w-full flex-wrap items-baseline gap-x-2 rounded-xl border px-3 py-1.5 text-left disabled:opacity-50 ${draft.id === shop.id ? "border-foreground/50 bg-secondary" : "border-border hover:border-foreground/40"}`}
                                      >
                                        <span className="wrap-text text-sm font-semibold">{shop.addr}</span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="wrap-text px-1 text-sm text-muted-foreground">
                                  {farHit
                                    ? `그 주소는 대표 가게에서 ${distLabel(farHit.m)} 떨어져 있어요. ${MATE_RADIUS_TEXT} 안의 주소만 넣을 수 있어요.`
                                    : "찾는 주소가 없어요. 도로명(예: 삼청로)으로 찾아 주세요."}
                                </p>
                              ))}
                            <ModalRow label="상세주소" htmlFor={MATE_DETAIL_ID}>
                              <Input
                                id={MATE_DETAIL_ID}
                                value={draft.detail ?? ""}
                                onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
                                maxLength={DETAIL_MAX}
                                placeholder="상세주소 (예: 2층, 선택)"
                                disabled={sync.locked}
                                className="h-12 rounded-2xl text-base"
                              />
                            </ModalRow>
                            <ModalRow label="분야">
                            <div role="group" aria-label="분야" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                              {KINDS.map((kd) => {
                                const on = !kindCustom && draft.kind === kd;
                                return (
                                  <button
                                    key={kd}
                                    type="button"
                                    aria-pressed={on}
                                    disabled={sync.locked}
                                    onClick={() => {
                                      setKindCustom(false);
                                      setDraft({ ...draft, kind: on ? "" : kd });
                                    }}
                                    className={`press min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
                                  >
                                    {kd}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                aria-pressed={kindCustom}
                                disabled={sync.locked}
                                onClick={() => {
                                  setKindCustom(!kindCustom);
                                  if (!kindCustom && (KINDS as readonly string[]).includes(draft.kind)) setDraft({ ...draft, kind: "" });
                                }}
                                className={`press min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap disabled:opacity-50 ${kindCustom ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
                              >
                                직접 입력
                              </button>
                            </div>
                            {kindCustom && (
                              <Input value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} maxLength={KIND_MAX} placeholder="분야 (예: 수제버거)" aria-label="분야 직접 입력" disabled={sync.locked} className="h-12 rounded-2xl text-base" />
                            )}
                            </ModalRow>
                            <ModalRow label="평균 조리시간">
                              <CookChips label="평균 조리시간" hideLabel value={draft.cook} onChange={(cook) => setDraft({ ...draft, cook })} disabled={sync.locked} />
                            </ModalRow>
                            <ModalRow label="혜택" htmlFor={MATE_PERK_ID}>
                              <Input
                                id={MATE_PERK_ID}
                                value={draft.perk ?? ""}
                                onChange={(e) => setDraft({ ...draft, perk: e.target.value })}
                                maxLength={PERK_MAX}
                                placeholder={`예: ${PERKS[1]} (선택)`}
                                disabled={sync.locked}
                                className="h-12 rounded-2xl text-base"
                              />
                            </ModalRow>
                          </DialogBody>
                          <DialogFooter>
                            {mateMiss && (
                              <p role="alert" className="wrap-text text-sm font-medium text-negative">
                                {mateMiss}
                              </p>
                            )}
                            <Button type="submit" disabled={sync.locked} className="h-12 rounded-2xl">
                              <Plus className="size-4" aria-hidden /> 리스트에 추가
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </>
                )}
              </Step>
            )}

            {mode !== "lead" && (
              <Step n={1} title="참여할 이벤트">
                {eventNear && <p className="mt-1 text-[13px] font-semibold text-muted-foreground">서울시가 연 행사 · {owner ? "내 가게 근처" : `${place.name} 근처`}</p>}
                <ul className="grid gap-1.5" aria-label="서울시가 연 행사">
                  {eventNear && (
                    <li>
                      <button
                        type="button"
                        aria-pressed={join}
                        disabled={sync.locked}
                        onClick={() => setPick("event")}
                        className={`press flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 py-2 text-left disabled:opacity-50 ${join ? "border-foreground/50 bg-secondary" : "border-border hover:border-foreground/40"}`}
                      >
                        <PartyPopper className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 wrap-text font-semibold">{near.events[0].item.title}{near.events.length > 1 ? ` 외 ${near.events.length - 1}개` : ""}</span>
                          <span className="block wrap-text text-xs text-muted-foreground">행사 지역 동참 · 기다리지 않고 바로 켜져요</span>
                        </span>
                        {join && <Check className="size-4 shrink-0" aria-hidden />}
                      </button>
                    </li>
                  )}
                </ul>
                {open.length > 0 && <p className="mt-2 text-[13px] font-semibold text-muted-foreground">사장님들이 연 이벤트</p>}
                <ul className="grid gap-1.5" aria-label="사장님들이 연 이벤트">
                  {open.map((g) => {
                    const far = leadFar(g);
                    const on = far === null && mode === "join" && sel?.key === g.key;
                    return (
                      <li key={g.key}>
                        <button
                          type="button"
                          aria-pressed={on}
                          aria-disabled={far !== null}
                          disabled={sync.locked}
                          onClick={() => {
                            // 먼 테마는 고르지 않고, 꺼 두는 대신 누르면 이유를 또렷하게 보여 준다
                            if (far !== null) return setFarKey(g.key);
                            setFarKey(null);
                            setJoinKey(g.key);
                            setPick("join");
                          }}
                          className={`press flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 py-2 text-left disabled:opacity-50 ${on ? "border-foreground/50 bg-secondary" : far !== null ? "border-dashed border-border" : "border-border hover:border-foreground/40"}`}
                        >
                          <Dot className={g.lit > 0 ? "bg-lit" : "bg-dot"} />
                          <span className="min-w-0 flex-1">
                            <span className="block wrap-text font-semibold">{g.theme}</span>
                            <span className="block wrap-text text-xs text-muted-foreground">
                              {g.perk ? `혜택 ${g.perk} · ` : ""}대표 {nameOf(g.lead)} · {hourLabel(g.until)}까지 · {periodLabel(g.to, today, g.from)} · {g.shops.length}곳 · {g.lit > 0 ? (decisionOf(approvalKey(place.cd, g), approvals) === "ok" ? "켜짐" : "승인 대기") : "모집 중"}
                            </span>
                            {far !== null && (
                              <span role={farKey === g.key ? "alert" : undefined} className={`block wrap-text text-xs font-medium ${farKey === g.key ? "text-negative" : "text-muted-foreground"}`}>
                                대표 가게에서 {distLabel(far)} · {MATE_RADIUS_TEXT} 안의 가게만 함께할 수 있어요
                              </span>
                            )}
                          </span>
                          {on && <Check className="size-4 shrink-0" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Step>
            )}

            <Step n={mode === "lead" ? 3 : 2} title={mode === "event" ? "마감" : "기간 · 마감"} meta={mode === "join" ? "대표가 정한 대로" : undefined}>
              {mode === "lead" && (
                <PeriodPicker
                  from={from}
                  to={to}
                  today={today}
                  onChange={(f, t) => {
                    setFrom(f);
                    setTo(t);
                  }}
                  disabled={sync.locked}
                />
              )}
              {mode === "join" && (
                <p className="flex items-center gap-2 wrap-text text-sm font-medium">
                  <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden /> {periodText(from, to, today)}
                </p>
              )}
              <Chips value={until} options={UNTIL_OPTS} format={hourLabel} onChange={setUntil} label="연장 마감 시각" disabled={sync.locked || mode === "join"} cols={3} />
              {/* 조리시간은 가게마다 — 대표 신청은 가게 추가 모달에서 가게마다 적는다(여기서는 뺐다, 2026-12-18 밤 요청).
                  참여하기·행사 지역 동참은 가게 추가가 없어 우리 가게 것을 여기서 고른다 */}
              {mode !== "lead" && (
                <>
                  <CookChips label="우리 가게 조리시간" value={myCook} onChange={setMyCook} />
                  <p className="-mt-1 wrap-text text-xs text-muted-foreground">주문받아 음식이 나가기까지. 손님 화면의 마지막 주문 시각을 이 시간에 맞춰요.</p>
                </>
              )}
            </Step>
            {/* 신청하기 — 양식 맨 밑. 폰에서는 화면 아래 고정 바에 있다 */}
            <div className="hidden md:block">{action}</div>
          </section>
          )}

          {/* 3. 신청 뒤 상태 — 신청 전에는 두지 않는다. 신청 버튼은 양식 맨 밑 한 개 (2026-12-18 밤 요청: "없애고 심플하게 맨 밑에 신청하기만") */}
          {chosen && mine && (
          <section aria-label="신청 상태" className="px-1 lg:col-span-5 lg:col-start-8 lg:row-start-2" aria-live="polite">
            <Badge
              className={
                status.tone === "lit" ? "rounded-full bg-lit text-lit-foreground"
                : status.tone === "lock" ? "rounded-full border-border bg-transparent text-foreground"
                : "rounded-full bg-secondary text-secondary-foreground"
              }
            >
              {status.tone === "lock" && <Lock className="size-3" aria-hidden />}
              {status.text}
            </Badge>

            {place.pilot && mine && myLit !== undefined && (
              <a href={href("/tonight", sync.room)} className="press enter mt-4 flex min-h-14 items-center gap-3 rounded-2xl border border-lit/50 bg-lit-soft/50 px-4 py-3">
                <MoonStar className="size-5 shrink-0 text-lit" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block wrap-text font-semibold">우리 가게 불이 켜졌어요</span>
                  <span className="block wrap-text text-sm text-muted-foreground">일반 사용자 화면에서 보기</span>
                </span>
                <ArrowRight className="size-4 shrink-0" aria-hidden />
              </a>
            )}


            {/* 삼청동 밖 상권 — 승인돼 켜졌을 때 지도가 있으면 바로 가기, 아직 없으면 만드는 중이라고 알린다 */}
            {mapReady && (
              hasAreaMap ? (
                <a href={href("/twin", null, null, { area: areaCode(place.cd) })} className="press enter mt-4 flex min-h-14 items-center gap-3 rounded-2xl border border-lit/50 bg-lit-soft/50 px-4 py-3">
                  <MoonStar className="size-5 shrink-0 text-lit" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">우리 가게 불이 켜졌어요</span>
                    <span className="block wrap-text text-sm text-muted-foreground">{place.name} 상권 3D 지도에서 보기</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </a>
              ) : (
                <div className="mt-4 rounded-2xl border border-border px-4 py-3" role="status">
                  <p className="wrap-text font-semibold">{mapJob === "failed" ? "지도를 아직 만들지 못했어요" : "지도를 생성 중이에요"}</p>
                  <p className="wrap-text text-sm text-muted-foreground">
                    {mapJob === "failed" ? "지도 서버가 붐벼요. 연장영업은 그대로 켜져 있어요." : "잠시 후(약 1분 뒤) 다시 시도해 주세요. 연장영업은 그대로 켜져 있어요."}
                  </p>
                  {mapJob === "failed" && (
                    <Button variant="outline" className="mt-2 min-h-11" onClick={() => void ensureMap(place)}>
                      지도 다시 만들기
                    </Button>
                  )}
                </div>
              )
            )}


            {sync.error && (
              <p className="mt-3 text-sm text-negative" role="alert">
                {sync.error}
              </p>
            )}
          </section>
          )}
          {!sync.room && (
            <p className="lg:col-span-12">
              <button type="button" onClick={() => setStart(null)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden /> 우리 동네 정보로
              </button>
            </p>
          )}
        </PledgeTab>
      )}

      {/* 모바일: 약속·동참 버튼은 화면 아래에 고정 */}
      {/* 내 가게 탭은 가게를 고르는 화면이라 약속 버튼을 띄우지 않는다(정하기 버튼과 겹침) */}
      {tab !== "shop" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">{action}</div>
      )}
    </Page>
  );
}

// ── 오늘 밤 근처 — "이런 행사가 근처에서 있으니 늦게까지 열면 좋다" ───────────────────
// 문화행사(오늘 진행, 골목 1.5km 안, 저녁까지 하는 것 먼저)와 밤에도 열린 야경명소(2km 안)
type Nearby = { events: Near<CityEvent>[]; spots: Near<NightSpot>[]; live: boolean; ready: boolean };
function useNearby(center: LatLon): Nearby {
  const { data } = useEvents();
  const events = useMemo(() => nearbyEvents(data?.events ?? [], center), [data, center]);
  const spots = useMemo(() => nearbySpots(center, 2000).filter((x) => lateSpot(x.item)), [center]);
  return { events, spots, live: data?.source === "live", ready: !!data };
}

function NearbyPanel({ near, until, full = false }: { near: Nearby; until: number; full?: boolean }) {
  if (!near.ready || near.events.length + near.spots.length === 0) return null;
  const evening = near.events.filter((x) => isEvening(x.item)).length;
  const fest = near.events.filter((x) => x.item.festival).length;
  return (
    <Panel title="오늘 밤 근처에서" id="h-near" meta={`골목 1.5km 안 · ${near.live ? "서울 문화행사 정보" : "스냅샷"}`} className="scroll-mt-24">
      <p className="text-[15px] leading-relaxed">
        오늘 걸어서 20분 안에서 행사 <b className="tabular-nums">{near.events.length}개</b>
        {fest > 0 && <>(축제 {fest})</>}가 열려요{evening > 0 && <>. 그중 <b className="tabular-nums">{evening}개</b>는 저녁까지 해요</>}.
        {near.spots.length > 0 && <> 밤에도 열린 야경명소 <b className="tabular-nums">{near.spots.length}곳</b>도 가까워요.</>}
        {" "}끝나고 나온 사람들이 골목을 지나가니, <b>{hourLabel(until)}까지</b> 열어 두면 그 손님을 받을 수 있어요.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {near.events.slice(0, full ? 12 : 3).map(({ item: e, m }) => (
          <li key={e.id} className="flex min-h-14 items-center gap-3 py-2">
            <Badge className={isEvening(e) || e.festival ? "shrink-0 rounded-full bg-primary text-primary-foreground" : "shrink-0 rounded-full bg-secondary text-secondary-foreground"}>
              {e.festival ? "축제" : isEvening(e) ? "저녁까지" : e.cat.split(/[-/]/)[0]}
            </Badge>
            <span className="min-w-0 flex-1">
              {e.url ? (
                <a href={e.url} target="_blank" rel="noreferrer noopener" className="relative block line-clamp-3 wrap-text font-medium underline-offset-4 hover:underline">
                  {e.title}<span className="sr-only"> (새 창)</span>
                </a>
              ) : (
                <span className="block line-clamp-3 wrap-text font-medium">{e.title}</span>
              )}
              <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{e.place}{e.time ? ` · ${e.time}` : ""}</span>
            </span>
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">걸어서 {walkMin(m)}분</span>
          </li>
        ))}
        {near.spots.slice(0, full ? 6 : 2).map(({ item: s, m }) => (
          <li key={s.id} className="flex min-h-14 items-center gap-3 py-2">
            <Badge variant="outline" className="shrink-0 rounded-full">야경</Badge>
            <span className="min-w-0 flex-1">
              <span className="block line-clamp-2 wrap-text font-medium">{s.name}</span>
              <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{s.hours}</span>
            </span>
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">걸어서 {walkMin(m)}분</span>
          </li>
        ))}
      </ul>
      {near.events.length > (full ? 12 : 3) && <p className="mt-2 text-xs text-muted-foreground">외 행사 {near.events.length - (full ? 12 : 3)}개 · 일반 사용자 화면 &lsquo;축제&rsquo;·&lsquo;야경&rsquo; 탭에서 같이 보여요</p>}
    </Panel>
  );
}

/** 내 약속이 성립하려면 같은 시각 이후까지 여는 가게가 몇 곳 더 필요한가 */
function needMore(others: Pledge[], until: number, k: number): number {
  for (let extra = 1; extra <= 20; extra++) {
    const ghosts: Pledge[] = Array.from({ length: extra }, (_, i) => ({ shop: `ghost-${i}`, tiers: [{ until, minShops: 1 }] }));
    const r = resolve([...others, ...ghosts, { shop: "me", tiers: [{ until, minShops: k }] }]);
    if ((r.get("me") ?? -1) >= until) return extra;
  }
  return 20;
}

/** 여는 방식 고르기 — 44px 이상, 고른 쪽은 글자색 반전 */
/** 여는 방식 하나 — 누르면 그 방식의 신청 화면으로 넘어간다 */
function ModeButton({ onClick, disabled, icon: Icon, title, body }: { onClick: () => void; disabled?: boolean; icon: typeof Flag; title: string; body: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="press flex min-h-16 w-full items-center gap-4 rounded-2xl border border-border px-4 py-3 text-left hover:border-foreground/40 disabled:cursor-not-allowed disabled:opacity-50">
      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="block wrap-text text-base">{title}</b>
        <span className="block wrap-text text-sm text-muted-foreground">{body}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** 조리시간 고르기 — 가게마다 하나, 다시 누르면 지운다. 폰에서는 옆으로 넘기는 한 줄 */
/** 가게 추가 모달의 한 줄 — 위에 이름, 아래에 칸 하나 (2026-12-18 밤 요청: 가게명 → 주소 → 상세주소 → 분야 → 평균 조리시간) */
function ModalRow({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="px-1 text-[13px] font-semibold text-muted-foreground">{label}</label>
      ) : (
        <span className="px-1 text-[13px] font-semibold text-muted-foreground">{label}</span>
      )}
      {children}
    </div>
  );
}

function CookChips({ label, hideLabel, value, onChange, disabled }: { label: string; hideLabel?: boolean; value?: number; onChange(v?: number): void; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex items-center gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {!hideLabel && <span className="shrink-0 text-[13px] font-medium whitespace-nowrap text-muted-foreground">{label}</span>}
      {COOK_OPTS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          disabled={disabled}
          onClick={() => onChange(value === c ? undefined : c)}
          className={`press min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap tabular-nums disabled:opacity-50 ${value === c ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
        >
          {c}분
        </button>
      ))}
    </div>
  );
}

/** 가게 종류 — 팝업·식당·술집 (가게 추가 모달 맨 위, 2026-12-18 밤 요청). 다시 누르면 풀린다 */
function TypeChips({ value, onChange, disabled }: { value?: ShopType; onChange(v?: ShopType): void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="종류" className="flex flex-wrap gap-1.5">
      {SHOP_TYPES.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          disabled={disabled}
          onClick={() => onChange(value === k ? undefined : k)}
          className={`press min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap disabled:opacity-50 ${value === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** 약속하기 탭 틀 — 폰은 한 줄(손익 → 양식 → 상태), 넓은 화면은 왼쪽 양식 · 오른쪽 손익과 상태 */
function PledgeTab({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">{children}</div>;
}

/** 양식의 한 단계 — 번호 · 제목 · 한 줄 설명 */
function Step({ n, title, meta, children }: { n: number; title: string; meta?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2.5">
      <h3 className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold tabular-nums" aria-hidden>
          {n}
        </span>
        <span className="text-base font-semibold">{title}</span>
        {meta && <span className="wrap-text text-[13px] text-muted-foreground">{meta}</span>}
      </h3>
      {children}
    </div>
  );
}

const toDate = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const toStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** 기간 고르기 — 오늘 밤부터 고른 날까지 매일 밤. 시작은 늘 오늘이고 끝나는 날만 누른다 (shadcn Calendar · Popover) */
function PeriodPicker({ from, to, today, onChange, disabled }: { from: string; to: string; today: string; onChange(from: string, to: string): void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  // 달력을 열면 먼저 시작일, 그다음 끝나는 날을 누른다
  const [phase, setPhase] = useState<"start" | "end">("start");
  const min = toDate(today);
  const max = new Date(min);
  max.setDate(max.getDate() + PERIOD_MAX_DAYS - 1);
  const days = periodDays(to, today, from);
  const text = periodText(from, to, today);
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPhase("start");
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={disabled} aria-label={`기간 고르기 — 지금 ${text}`} className="h-auto min-h-12 w-full justify-start gap-2 rounded-2xl px-3.5 py-2 text-left text-[15px] font-semibold whitespace-normal">
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 wrap-text">{days > 1 || from > today ? text : "오늘 하루만 · 기간 정하기"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={6} className="w-auto p-0">
        <Calendar
          mode="range"
          locale={ko}
          defaultMonth={toDate(from)}
          selected={{ from: toDate(from), to: toDate(to) }}
          // 시작일 → 끝나는 날 차례로 누른다. 끝나는 날로 시작일보다 앞을 누르면 그날을 시작일로 다시 고른다
          onSelect={(_, day) => {
            const d = toStr(day);
            if (phase === "start" || d < from) {
              onChange(d, d);
              setPhase("end");
            } else {
              onChange(from, d);
              setPhase("start");
            }
          }}
          disabled={[{ before: min }, { after: max }]}
          className="p-2 [--cell-size:--spacing(11)]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <p className="min-w-0 flex-1 basis-40 wrap-text text-xs text-muted-foreground" aria-live="polite">{phase === "start" ? "시작일을 눌러요." : "끝나는 날을 눌러요. 하루만 열면 그대로 정하기."} 그 사이 매일 밤 열어요.</p>
          <Button size="sm" className="min-h-11 rounded-full px-4" onClick={() => setOpen(false)}>
            {days > 1 ? `${days}일로 정하기` : from > today ? "하루로 정하기" : "오늘 하루로"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** "오늘 밤 ~ 12월 24일 · 7일 동안 매일 밤" · "12월 20일 ~ 12월 24일 · 5일 동안 매일 밤" · "12월 20일 하루" · "오늘 하루" */
function periodText(from: string, to: string, today: string) {
  const days = periodDays(to, today, from);
  const start = from > today ? dayLabel(from) : "오늘 밤";
  if (days > 1) return `${start} ~ ${dayLabel(to)} · ${days}일 동안 매일 밤`;
  return from > today ? `${dayLabel(from)} 하루` : "오늘 하루";
}

/** 가게 추가 모달 맨 위 — '대표 가게' 체크(2026-12-18 밤 요청). 대표를 이미 넣었으면 꺼 둔다.
 *  글자 옆 ! 를 누르거나 마우스를 올리면 왜 가운데 가게를 대표로 해야 하는지 툴팁으로 뜬다 */
function LeadCheck({ checked, disabled, onChange }: { checked: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  const [tip, setTip] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-1 rounded-2xl bg-secondary py-0.5 pr-2 pl-1">
      <label className={cn("flex min-h-11 items-center gap-3 rounded-xl px-2.5", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-[var(--foreground)]" />
        <span className="text-sm font-semibold whitespace-nowrap">대표 가게</span>
      </label>
      <Popover open={tip} onOpenChange={setTip}>
        <PopoverAnchor asChild>
          <button
            type="button"
            aria-expanded={tip}
            onClick={() => setTip(true)}
            onMouseEnter={() => setTip(true)}
            onMouseLeave={() => setTip(false)}
            className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <CircleAlert className="size-4" aria-hidden />
            <span className="sr-only">대표 가게는 어떻게 고르나요</span>
          </button>
        </PopoverAnchor>
        <PopoverContent role="tooltip" side="bottom" align="start" collisionPadding={12} onOpenAutoFocus={(e) => e.preventDefault()} className="w-auto max-w-[min(19rem,calc(100vw-1.5rem))] rounded-xl bg-foreground px-3 py-2 text-background">
          <p className="wrap-text text-[13px] leading-5 font-semibold">가장 가운데 있는 가게를 대표로 해 주세요.</p>
          <p className="mt-1 wrap-text text-[13px] leading-5">대표 가게에서 {MATE_RADIUS_TEXT} 안의 가게만 함께 신청할 수 있어요. 가운데 가게가 대표면 주변 가게를 고루 넣을 수 있어요.</p>
        </PopoverContent>
      </Popover>
      {disabled && <span className="text-xs text-muted-foreground">이미 넣었어요</span>}
    </div>
  );
}

function Kv({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium whitespace-nowrap tabular-nums">{v}</dd>
    </div>
  );
}
