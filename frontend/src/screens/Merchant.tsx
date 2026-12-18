// 사장님 — "오늘 내가 늦게까지 열면 얼마 남을까?" → 사장님 시급(남는 돈 ÷ 더 여는 시간)을 최저시급과 비교해 보고 연다. 여는 방식 세 가지:
//   테마로 대표 신청(기본, 2026-12-18) — 대표 사장님이 근처 사장님들과 미리 합의하고, 테마·혜택 한 줄("맥주의 거리", "사이드 안주 서비스")을 적어
//     합의한 가게를 묶어 대표로 신청한다. 대표 포함 4곳이면 바로 켜진다(서울시 없이도 됨). 정의: lib/theme.ts
//   열린 테마에 함께하기 — 다른 대표가 연 테마에 내 가게도 합류한다. 모자란 묶음은 이렇게 채운다
//   행사 지역 — 오늘 근처(1.5km)에 서울시·자치구 행사가 있으면 조건 없이 '나도 동참', 누르면 바로 켜짐
// 삼청동 밖 상권도 같은 화면이다(lib/place.ts) — 그 상권의 업종 평균으로 손익을 계산하고, 약속은 이 기기에만 둔다. 지도·가게 고르기·팝업 공고는 삼청동만.
// 화면 설계: docs/design-system.md §8.3 · 기능 탭(주소 ?tab=, 탭 줄은 Shell): 약속하기 · 근처 행사(near) · 우리 골목(alley) · 계산 근거(why)
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Check, Lock, Map as MapIcon, MapPin, Megaphone, MoonStar, Plus, Receipt, Store, Users, X } from "lucide-react";
import { ko } from "react-day-picker/locale";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Chips, Dot, Empty, Field, Money, NaverLink, Page, Panel } from "@/app/bits";
import { Mascot } from "@/app/Mascot";
import { nightSummary, popRetAt } from "../lib/live";
import { BASE, closeText, offerTonight, standing, tonightOffer, useBoard, withdrawTonight, wonText } from "../lib/notices";
import { distLabel, isEvening, lateSpot, nearbyEvents, nearbySpots, walkMin, type LatLon, type Near, type NightSpot } from "../lib/nearby";
import type { CityEvent } from "../lib/events";
import { groups, JOIN, MIN_TEAMS, openAtLeast, resolve, type Group, type Pledge, type Tier } from "../lib/match";
import { cleanTheme, dayLabel, groupKey, groupOf, PERIOD_MAX_DAYS, periodDays, periodLabel, sameGroup, THEME_MAX, THEMES, themeGroups } from "../lib/theme";
import { KIND_MAX, KINDS, saveMates, useMateInfo } from "../lib/mates";
import { approvalKey, useApprovals } from "../lib/approvals";
import { kstDate } from "../lib/events";
import { AGGLO, conv, convAlone, economy, extension, hourLabel, manwon, NIGHT_PREMIUM, pct, perHour, total, wonH } from "../lib/model";
import { demo, shopById, type Shop } from "../store";
import { cancel, claim, href, pledge, useSync, type RoomPledge } from "../sync";
import { useEvents } from "../useCity";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { MyShop } from "./MyShop";
import { OwnerChoice, OwnerStart } from "./OwnerStart";
import { ADDR_MAX, askShop, clearOwner, setStart, useAsking, useStart, MATES_MAX, NAME_MAX, regionMateId, regionMates, setRegionPledge, shopsNear, useOwner, useRegionPledges, type Owner } from "../lib/owner";
import { PILOT, placeOf, regionShop, withOwner, type Place } from "../lib/place";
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
const NO_NAMES: string[] = [];
/** 약속하기(기본) 말고 다른 기능 탭 */
const OTHER_TABS = ["near", "alley", "why", "shop"];
const THEME_ID = "owner-theme";
const MATE_NAME_ID = "owner-mate-name";
const MATE_ADDR_ID = "owner-mate-addr";
/** 마감 시각 — 22시부터 새벽 3시까지 (25 = 새벽 1시). server/room.ts UNTILS와 같아야 한다 */
const UNTIL_OPTS = [22, 23, 24, 25, 26, 27] as const;
/** 연장 시간에 더 쓰는 인력 — 5명이면 22시 이후 야간 가산(lib/model.ts NIGHT_PREMIUM) */
const STAFF_OPTS = [0, 1, 2, 3, 4, 5] as const;
/** 신청 가게 리스트의 한 줄 — id는 삼청동 골목 가게(지도에 불이 켜질 자리), 그 밖 상권은 적은 내용만 */
type Mate = { id?: string; name: string; addr: string; kind: string };
const NO_MATE: Mate = { name: "", addr: "", kind: "" };

export function Merchant({ tab }: { tab: string | null }) {
  const sync = useSync();
  // 방 모드: 들어오면 가게를 배정받는다 (이미 있으면 같은 가게)
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);
  const owner = useOwner();
  const start = useStart();
  const asking = useAsking();
  // 처음 온 사장님(로컬 모드)에게 가게부터 묻지 않는다 — '함께하기 / 테마 만들기'만 고르면 삼청동 예시 가게로 바로 신청 화면이 열린다.
  // 지역·상호는 '내 가게 정하기'를 눌렀을 때만 묻는다. 방 모드는 서버가 가게를 배정한다
  if (!sync.room && asking) return <OwnerStart />;
  // 첫 페이지는 기본 탭에서만 — 다른 화면이 건 탭 링크(우리 골목·내 가게 등)는 그대로 연다
  if (!sync.room && !start && !OTHER_TABS.includes(tab ?? "")) return <OwnerChoice />;
  if (!sync.room && owner?.region) return <RegionMerchant owner={owner} tab={tab} />;
  const base = sync.you ? shopById.get(sync.you) : undefined;
  if (!base) return <Waiting />;
  // 로컬 모드면 사장님이 적은 주소·상세 주소·술집 여부를 덧입힌다
  const me = sync.room ? base : withOwner(base, owner, PILOT);
  const ctx: Ctx = { room: sync.room, pledges: sync.pledges, locked: sync.locked, error: sync.error, mates: sync.room ? "room" : "pick", mateNames: NO_NAMES, pledge: (t, g, m) => void pledge(t, g, m), cancel: () => void cancel() };
  return <MerchantFor key={me.id} me={me} tab={tab} place={PILOT} ctx={ctx} />;
}

/** 삼청동 밖 상권의 사장님 — 같은 화면, 약속은 이 기기에만 */
function RegionMerchant({ owner, tab }: { owner: Owner; tab: string | null }) {
  const cd = owner.region!.cd;
  const place = useMemo(() => placeOf(cd), [cd]);
  const pledges = useRegionPledges(cd);
  const me = useMemo(() => (place ? regionShop(owner, place) : null), [owner, place]);
  useEffect(() => {
    if (!place) clearOwner(); // 자료가 없는 상권이면 처음부터 다시 묻는다
  }, [place]);
  if (!place || !me) return null;
  const ctx: Ctx = {
    room: null,
    pledges,
    locked: false,
    error: null,
    mates: "type",
    mateNames: regionMates(cd),
    // 첫 신청이면 이 상권의 3D 지도도 같이 만든다 — 실패해도 신청은 남는다
    pledge: (t, g, m) => {
      setRegionPledge(cd, t, g?.theme, m, g?.to);
      void ensureMap(place);
    },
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

function MerchantFor({ me, tab, place, ctx: sync }: { me: Shop; tab: string | null; place: Place; ctx: Ctx }) {
  const m = place.model;
  const owner = useOwner();
  const named = !sync.room && owner?.shop === me.id ? owner : null;
  // 실시간 인구 예보는 삼청동 것 — 다른 상권은 분기 평균(상권분석서비스)만 쓴다
  const liveSamcheong = useLive();
  const live = place.pilot ? liveSamcheong : null;
  // 지원 지역 — 시범 골목(삼청동)이거나 서울시가 관제 '골목 추가'로 고른 상권(이 기기)
  const cityAreas = useCustomAreas();
  const supported = place.pilot || cityAreas.some((a) => a.code === areaCode(place.cd) && a.by !== "owner");
  // 삼청동 밖 상권의 3D 지도 — 첫 신청 때 이 기기에서 자동으로 만든다(lib/regionMap.ts)
  const hasAreaMap = cityAreas.some((a) => a.code === areaCode(place.cd));
  const mapJob = useMapJob(place.cd);
  const pledges = sync.pledges;
  const mine = pledges.find((p) => p.shop === me.id);
  const myGroup = mine ? groupOf(mine) : undefined;
  const iLead = myGroup?.lead === me.id;
  // 내가 대표로 묶어 올린 가게 — 다시 신청·취소하면 묶음째 바뀐다 (방 모드는 가게마다 기기가 달라 내 것만 바뀐다)
  const ledIds = useMemo(() => (sync.mates === "room" ? [] : pledges.filter((p) => p.shop !== me.id && p.by !== "seed" && p.group?.lead === me.id).map((p) => p.shop)), [pledges, me.id, sync.mates]);
  const [untilPick, setUntil] = useState(mine?.tiers[0].until ?? 24);
  // 추가 인력 기본값: 0명 — 밤늦게 골목 가게는 사장님 혼자 지키는 경우가 많다. 화면의 큰 숫자는 '사장님 시급'
  const [staff, setStaff] = useState(0);
  const near = useNearby(place.center);
  const [chartRef, chartW] = useWidth<HTMLDivElement>(600);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(600);

  const store = place.perStore[me.cat] ?? place.perStore["기타"];
  const tonight = popRetAt(live, m.popRet);
  const now = resolve(pledges);
  // 여는 방식 — 테마로 대표 신청(기본) · 열린 테마에 함께하기 · 행사 지역 동참(오늘 근처에 서울시 행사가 있을 때만)
  const eventNear = near.events.length > 0;
  // 아직 신청 전이면 첫 화면에서 고른 방식(함께하기·테마 만들기)으로 연다
  const start = useStart();
  const [pick, setPick] = useState<Mode>(() => (mine ? (mine.tiers[0].minShops === JOIN ? "event" : myGroup && !iLead ? "join" : "lead") : !sync.room && start === "join" ? "join" : "lead"));
  const [theme, setTheme] = useState(iLead ? (myGroup?.theme ?? "") : "");
  const [themeMiss, setThemeMiss] = useState(false);
  // 함께하는 가게 — 삼청동은 가게 ID, 그 밖 상권은 적은 상호
  const info = useMateInfo();
  const [mates, setMates] = useState<Mate[]>(() =>
    sync.mates === "type"
      ? sync.mateNames.map((name, i) => ({ name, addr: info[regionMateId(place.cd, i)]?.addr ?? "", kind: info[regionMateId(place.cd, i)]?.kind ?? "" }))
      : ledIds.map((id) => ({ id, name: info[id]?.name ?? "", addr: shopById.get(id)?.addr ?? "", kind: info[id]?.kind || (shopById.get(id)?.kind ?? "") })),
  );
  // 리스트에 넣을 가게 한 곳 — 가게명 · 주소 · 파는 것
  const [draft, setDraft] = useState<Mate>(NO_MATE);
  const [kindCustom, setKindCustom] = useState(false);
  const [mateMiss, setMateMiss] = useState<string | null>(null);
  // 기간 — 오늘 밤부터 고른 날까지 매일 밤 (없으면 오늘 하루)
  const today = kstDate(Date.now());
  const [toPick, setTo] = useState(() => (iLead && myGroup?.to && myGroup.to > today ? myGroup.to : today));
  // 함께할 수 있는 테마 — 다른 대표가 연 묶음
  const open = themeGroups(pledges.filter((p) => p.shop !== me.id), now).filter((g) => g.lead !== me.id);
  const [joinKey, setJoinKey] = useState<string | null>(myGroup && !iLead ? groupKey(myGroup) : null);
  const sel = open.find((g) => g.key === joinKey) ?? open[0];
  const mode: Mode = pick === "event" && eventNear ? "event" : pick === "join" && sel ? "join" : "lead";
  const join = mode === "event";
  // 함께하기는 그 테마의 대표가 정한 시각을 따른다
  const until = mode === "join" && sel ? sel.until : untilPick;
  const sum = nightSummary(live, m.popRet, CLOSE, until);
  const k = join ? JOIN : MIN_TEAMS;
  const themeText = cleanTheme(theme);
  // 함께하기는 기간도 대표가 정한 대로, 행사 지역 동참은 오늘 하루
  const to = mode === "lead" ? toPick : mode === "join" && sel?.to && sel.to > today ? sel.to : today;
  const days = periodDays(to, today);
  const period = days > 1 ? { to } : {};
  const group: Group | undefined = mode === "lead" ? (themeText ? { lead: me.id, theme: themeText, ...period } : undefined) : mode === "join" && sel ? { lead: sel.lead, theme: sel.theme, ...period } : undefined;
  const tiers: Tier[] = [{ until, minShops: k }];
  // 약속에 올라갈 이름표 — 삼청동은 가게 ID, 그 밖 상권은 적은 가게명
  const mateKeys = sync.mates === "pick" ? mates.map((x) => x.id!) : mates.map((x) => x.name);
  const mateIds = mode !== "lead" ? [] : sync.mates === "pick" ? mateKeys : sync.mates === "type" ? mates.map((_, i) => regionMateId(place.cd, i)) : [];
  // 지금 신청하면 올라갈 약속 — 나 + (대표면) 합의한 가게
  const drafts: Pledge[] = [me.id, ...mateIds].map((shop) => ({ shop, tiers, ...(group ? { group } : {}) }));
  const taken = new Set([me.id, ...ledIds, ...mateIds]);
  const others = pledges.filter((p) => !taken.has(p.shop));
  // 신청해 둔 가게인데 지도가 없으면(만들다 창을 닫았을 때 등) 다시 만들기 시작한다. 실패한 뒤에는 버튼으로만 다시 한다
  useEffect(() => {
    if (!place.pilot && mine && !hasAreaMap && mapJob === "idle") void ensureMap(place);
  }, [place, mine, hasAreaMap, mapJob]);
  const ifPledged = resolve([...others, ...drafts]);
  const holds = (ifPledged.get(me.id) ?? -1) >= until;
  const nIf = holds ? openAtLeast(ifPledged, until) : 0;
  // 상인끼리는 성립했을 때(최소 4곳) 기준, 동참은 지금 켜진 가게 + 나 기준
  const nTogether = join ? Math.max(1, nIf) : Math.max(MIN_TEAMS, nIf);
  const nFull = m.togetherAt;

  const alone = extension(m, store, CLOSE, until, 1, staff, tonight);
  const together = extension(m, store, CLOSE, until, nTogether, staff, tonight);
  const full = extension(m, store, CLOSE, until, nFull, staff, tonight);
  const tAlone = total(alone), tTogether = total(together), tFull = total(full);
  // 사장님 시급 = 연장한 시간 동안 남는 돈 ÷ 시간 (사장님 본인 노동의 대가). 최저시급과 비교한다
  const hours = Math.max(1, until - CLOSE);
  const hAlone = perHour(tAlone, hours), hTogether = perHour(tTogether, hours), hFull = perHour(tFull, hours);
  const vsWage = hTogether - m.wage;
  // 서울시 승인 — 켜진 내 신청(테마 묶음)을 서울시가 확인하면 세금 혜택 대상이 된다 (lib/approvals.ts, 이 기기에만)
  const approvals = useApprovals();
  const approval = myGroup ? approvals[approvalKey(place.cd, myGroup)]?.state : undefined;
  // 세금 혜택의 상한 — 더 열어 생긴 하룻밤 매출에 붙는 부가세 (세목·폭은 정해지지 않았다)
  const taxMax = Math.round(economy(together.reduce((a, r) => a + r.sales, 0), m.foodCostRate).vat / 100) * 100;

  // 이 시각 이후까지 약속·동참한 가게 (켜진 가게 먼저, 늦게 닫는 순)
  const sameHour = pledges.filter((p) => p.tiers.some((t) => t.until >= until)).sort((a, b) => (now.get(b.shop) ?? 0) - (now.get(a.shop) ?? 0));
  const curMates = sync.mates === "type" ? sync.mateNames : ledIds;
  const sameMates = mode !== "lead" || sync.mates === "room" || (curMates.length === mateKeys.length && mateKeys.every((x) => curMates.includes(x)));
  const pledgedSame = !!mine && mine.tiers[0].until === until && mine.tiers[0].minShops === k && sameGroup(myGroup, group) && sameMates;
  const myState = mine ? now.get(me.id) : undefined;
  const myJoin = mine?.tiers[0].minShops === JOIN;
  const missing = holds ? 0 : needMore([...others, ...drafts.slice(1)], until, k);
  // 상인끼리: 성립까지 몇 곳 / 동참: 손님이 가장 많이 남는 가게 수(가정)까지 몇 곳
  const progress = join ? Math.min(100, Math.round((nTogether / nFull) * 100)) : holds ? 100 : Math.round(((k - missing) / k) * 100);

  // 가게 이름 — 삼청동은 도로명 주소, 내 가게는 적은 상호, 그 밖 상권에서 함께 적은 가게는 그 상호
  const mateName = (id: string) => (id.startsWith(`${me.id}-m`) ? sync.mateNames[Number(id.slice(me.id.length + 2))] : undefined);
  const nameOf = (id: string) => (id === me.id ? (named?.name ?? me.addr) : info[id]?.name || (shopById.get(id)?.addr ?? mateName(id) ?? "함께하는 가게"));
  // 주소로 고를 수 있는 골목 가게 — 가까운 순, 아직 다른 약속이 없고 리스트에 없는 가게 (삼청동)
  const cands = useMemo(() => {
    if (sync.mates !== "pick") return [];
    const busy = new Set(pledges.filter((p) => !ledIds.includes(p.shop)).map((p) => p.shop));
    return shopsNear(me).filter(({ s }) => s.id !== me.id && !busy.has(s.id));
  }, [sync.mates, pledges, ledIds, me]);
  const q = draft.addr.trim();
  const sugg = cands.filter(({ s }) => !mates.some((x) => x.id === s.id) && (!q || s.id === draft.id || s.addr.includes(q))).slice(0, 4);
  const pickAddr = (shop: Shop) => {
    const known = (KINDS as readonly string[]).includes(shop.kind);
    setDraft((d) => ({ ...d, id: shop.id, addr: shop.addr, kind: d.kind || shop.kind }));
    if (!draft.kind) setKindCustom(!known);
    setMateMiss(null);
  };
  const addMate = () => {
    const name = draft.name.trim().slice(0, NAME_MAX), addr = draft.addr.trim().slice(0, ADDR_MAX), kind = draft.kind.trim().slice(0, KIND_MAX);
    if (mates.length >= MATES_MAX) return setMateMiss(`함께하는 가게는 ${MATES_MAX}곳까지 넣을 수 있어요.`);
    if (sync.mates === "pick") {
      // 삼청동은 지도에 불이 켜질 자리가 있어야 하므로 주소를 골목 가게에서 고른다
      const hit = (draft.id ? shopById.get(draft.id) : undefined) ?? cands.find(({ s }) => s.addr === addr)?.s;
      if (!hit) {
        setMateMiss("주소는 아래 가까운 가게에서 골라 주세요. 지도에서 불이 켜질 자리예요.");
        document.getElementById(MATE_ADDR_ID)?.focus();
        return;
      }
      if (mates.some((x) => x.id === hit.id)) return setMateMiss("이미 리스트에 있는 가게예요.");
      setMates([...mates, { id: hit.id, name, addr: hit.addr, kind: kind || hit.kind }]);
    } else {
      if (!name) {
        setMateMiss("가게명을 적어 주세요.");
        document.getElementById(MATE_NAME_ID)?.focus();
        return;
      }
      if (mates.some((x) => x.name === name)) return setMateMiss("이미 리스트에 있는 가게예요.");
      setMates([...mates, { name, addr, kind }]);
    }
    setDraft(NO_MATE);
    setKindCustom(false);
    setMateMiss(null);
  };

  // 상태 한 줄
  const status = sync.locked
    ? { tone: "lock" as const, text: myState !== undefined ? `확정 · ${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳` : mine ? "확정 · 오늘은 평소대로" : "확정 · 약속 안 함" }
    : mine && myState !== undefined ? { tone: "lit" as const, text: `${myJoin ? "동참" : "성립"} · ${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳 함께` }
    : mine ? { tone: "wait" as const, text: `대기 · 대표 포함 ${MIN_TEAMS}곳 모이면 켜져요` }
    : join ? { tone: "lit" as const, text: `지금 동참하면 바로 켜져요 · ${nIf}곳 함께` }
    : holds ? { tone: "lit" as const, text: mode === "join" ? `지금 함께하면 ${nIf}곳이 켜져요` : `지금 신청하면 ${nIf}곳이 함께 켜져요` }
    : { tone: "wait" as const, text: `${missing}곳 더 모이면 켜져요` };

  const apply = () => {
    // 테마가 비었으면 버튼을 꺼 두지 않고, 눌렀을 때 그 칸으로 데려가 이유를 보여 준다
    if (mode === "lead" && !themeText) {
      setThemeMiss(true);
      document.getElementById(`${THEME_ID}-box`)?.scrollIntoView({ block: "center" });
      document.getElementById(THEME_ID)?.focus();
      return;
    }
    // 리스트에 적은 가게명·주소·파는 것은 이 기기에만 둔다
    if (mode === "lead") saveMates(mates.map((x, n) => [mateIds[n], x]));
    sync.pledge(tiers, group, mode === "lead" ? mateKeys : []);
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

  return (
    <Page className={tab === "shop" ? undefined : "pb-16 md:pb-0"}>
      {/* 가게 줄 */}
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
        {tab !== "shop" && !sync.room && (
          <button type="button" onClick={() => askShop()} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground">
            <MapPin className="size-4" aria-hidden /> {named ? "가게 바꾸기" : "내 가게 정하기"}
          </button>
        )}
        <NaverLink query={place.pilot ? `삼청동 ${me.addr}` : `${place.name} ${named?.name ?? ""}`.trim()} />
      </div>

      {tab === "shop" ? (
        place.pilot ? (
          <MyShop me={me} />
        ) : (
          <Panel title="내 가게" id="h-shop" meta={place.where}>
            <p className="wrap-text text-[15px]">
              <b>{named?.name ?? me.addr}</b> · {me.kind} · {place.name} 상권
            </p>
            <p className="mt-1 wrap-text text-sm text-muted-foreground">이 상권은 가게 지도가 아직 없어서 위치는 상권 가운데로 잡아요. 상호·업종·지역을 바꾸려면 처음부터 다시 정해 주세요.</p>
            <Button variant="outline" className="mt-3 min-h-11" onClick={() => askShop()}>
              <MapPin className="size-4" aria-hidden /> 가게 다시 정하기
            </Button>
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
          <Panel title={`${place.street} ${hourLabel(until)}까지 연장영업`} id="h-alley" meta={`약속·동참 ${sameHour.length} · 켜짐 ${openAtLeast(now, until)}`}>
            {place.pilot ? (
              <div ref={mapRef}>
                <AlleyMap result={now} width={mapW} height={Math.round(Math.min(mapW * 0.6, 520))} focus={pledges.map((p) => p.shop).concat(me.id)} meId={me.id} label={`삼청로 지도 — 흰 고리가 우리 가게, 불빛 색이 오늘 연장영업하는 가게 ${now.size}곳`} />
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
                ) : mine ? (
                  <>
                    <p className="wrap-text text-sm">{place.name} 상권은 3D 지도가 아직 없어요.</p>
                    <Button variant="outline" className="mt-2 min-h-11" onClick={() => void ensureMap(place)}>
                      3D 지도 만들기
                    </Button>
                  </>
                ) : (
                  <p className="wrap-text text-sm text-muted-foreground">{place.name} 상권은 방금 열려서 지도가 아직 없어요. 첫 사장님이 신청하면 3D 지도를 자동으로 만들어요.</p>
                )}
                <p className="mt-2 wrap-text text-xs text-muted-foreground">대표 사장님이 합의한 가게를 묶어 신청하면 아래 목록에 모여요 — 대표 포함 {MIN_TEAMS}곳이면 켜져요.</p>
              </div>
            )}
            <ul className="mt-3 divide-y divide-border" aria-label={`${hourLabel(until)}까지 약속·동참한 가게`}>
              {sameHour.map((p) => {
                const g = groupOf(p);
                const kind = p.shop === me.id ? me.kind : info[p.shop]?.kind || (shopById.get(p.shop)?.kind ?? "함께 신청");
                const on = (now.get(p.shop) ?? -1) >= until;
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
                    <Badge className={on ? "rounded-full bg-lit text-lit-foreground" : "rounded-full bg-secondary text-secondary-foreground"}>{on ? (p.tiers[0].minShops === JOIN ? "동참" : "성립") : "대기"}</Badge>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{groups(now).map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(now, g.until)}곳`).join(" · ") || "아직 켜진 가게가 없어요"}</p>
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
          {/* 맨 위 한 줄 — 지원 지역이면 그 사실만, 아니면 동네 사장님끼리 여는 길을 알린다 */}
          <p className="flex items-start gap-2 wrap-text text-sm text-muted-foreground lg:col-span-12">
            {supported ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden /> : <Users className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <span className="min-w-0">
              <b className="text-foreground">{supported ? "지원 중인 지역이에요!" : "동네 사장님들과 연장 영업하기"}</b>{" "}
              {supported
                ? `${place.name}은 서울시·자치구가 고른 골목이에요 (데모).`
                : `${place.name}은 아직 지원 지역이 아니에요. 그래도 대표 포함 ${MIN_TEAMS}곳이 테마로 모이면 똑같이 켜지고, 골목이 붐비면 서울시가 지원 지역으로 선정해 빈 점포에 기업 팝업을 공모해요.`}
            </span>
          </p>

          {/* 1. 얼마 남나 — 한 숫자. 비교와 계산식은 접어 둔다 */}
          <section aria-labelledby="h-earn" className="px-1 pt-1 lg:col-span-5 lg:col-start-8 lg:row-start-2 lg:px-3 lg:pt-6">
            <h2 id="h-earn" className="wrap-text text-[15px] font-semibold">
              {days > 1 ? `${dayLabel(to)}까지 매일 ` : "오늘 "}
              {hourLabel(until)}까지 열면
            </h2>
            <p className="wrap-text text-[13px] font-medium text-muted-foreground">
              사장님 시급 · {join ? `골목 ${nTogether}곳 함께` : `성립하면 ${nTogether}곳 함께`}
              {staff > 0 ? ` · 알바 ${staff}명 주고` : ""}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-lg font-semibold text-muted-foreground">시간당</span>
              <Money value={hTogether} text={wonH(hTogether)} size="xl" label={`${hourLabel(until)}까지 열 때 사장님 시급, 시간당`} />
            </div>
            <p className="mt-1 wrap-text text-sm font-medium tabular-nums">
              {vsWage >= 0 ? `최저시급 ${m.wage.toLocaleString("ko-KR")}원보다 ${vsWage.toLocaleString("ko-KR")}원 많아요` : hTogether > 0 ? `최저시급 ${m.wage.toLocaleString("ko-KR")}원보다 적어요` : "열면 손해예요"}
              <span className="text-muted-foreground"> · 하룻밤 {hours}시간 합계 {manwon(tTogether)}</span>
            </p>
            <div className="mt-5 grid gap-2">
              <Field label="추가 인력 · 손익 계산에만 써요">
                <Chips value={staff} options={STAFF_OPTS} format={(v) => `${v}명`} onChange={setStaff} label="연장 시간 추가 인력" />
              </Field>
              {staff >= NIGHT_PREMIUM.minStaff && <p className="wrap-text text-xs leading-5 text-muted-foreground">5명부터는 상시 5인 이상 사업장으로 보고 {NIGHT_PREMIUM.from}시 뒤 인건비를 {NIGHT_PREMIUM.rate}배로 계산해요.</p>}
            </div>
            <details className="mt-1">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline-offset-4 hover:underline">혼자 열 때 · {nFull}곳일 때와 비교</summary>
              <div className="grid gap-1.5 pb-1 text-[13px] font-medium text-muted-foreground">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="flex items-center gap-1.5"><Dot className="bg-[var(--alone)]" /> 나 혼자 열면 시간당</span>
                  <Money value={hAlone} text={wonH(hAlone)} size="md" label="혼자 열 때 사장님 시급" />
                </p>
                {nTogether < nFull && (
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="flex items-center gap-1.5"><Dot className="bg-lit" /> {nFull}곳이 함께 열면 시간당</span>
                    <Money value={hFull} text={wonH(hFull)} size="md" label={`${nFull}곳이 함께 열 때 사장님 시급`} />
                  </p>
                )}
                <p className="mt-1 wrap-text text-xs leading-5">
                  사장님 시급 = (매출 − 재료비 − 추가 인력 인건비 − 전기·가스) ÷ {hours}시간. 평소 마감 {hourLabel(CLOSE)} 뒤 더 여는 시간만 계산해요.{" "}
                  <a className="font-semibold text-foreground underline underline-offset-4" href={href("/owner", sync.room, "why")}>계산 근거 보기</a>
                </p>
              </div>
            </details>
          </section>

          {/* 2. 신청 양식 — 번호 순서대로 */}
          <section aria-labelledby="h-decide" className="grid gap-7 rounded-3xl border border-border bg-card p-5 md:p-7 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-2">
            <h2 id="h-decide" className="-mb-2 text-xl font-bold tracking-tight">연장영업 신청</h2>

            <Step n={1} title="여는 방식">
              <div role="group" aria-label="여는 방식" className={`grid grid-cols-1 gap-2 ${eventNear ? "sm:grid-cols-3" : "min-[400px]:grid-cols-2"}`}>
                <ModeButton on={mode === "lead"} onClick={() => setPick("lead")} disabled={sync.locked} title="테마로 대표 신청" />
                <ModeButton on={mode === "join"} onClick={() => setPick("join")} disabled={sync.locked || !sel} title="열린 테마에 함께하기" />
                {eventNear && <ModeButton on={join} onClick={() => setPick("event")} disabled={sync.locked} title="행사 지역 · 나도 동참" />}
              </div>
              <p className="wrap-text text-xs leading-5 text-muted-foreground">
                {join
                  ? `근처에 서울시 행사 ${near.events.length}개가 있어요. 몇 곳을 기다리지 않고 누르면 바로 켜져요.`
                  : mode === "join"
                    ? `먼저 시작한 사장님들의 테마에 우리 가게도 추가로 신청해요. 이미 켜진 테마면 바로 함께 켜지고, 모집 중이면 대표 포함 ${MIN_TEAMS}곳이 모일 때 켜져요.`
                    : sel
                      ? `미리 합의한 가게를 테마로 묶어 한 번에 신청해요. 대표 포함 ${MIN_TEAMS}곳이면 바로 켜져요.`
                      : `미리 합의한 가게를 테마로 묶어 한 번에 신청해요. 대표 포함 ${MIN_TEAMS}곳이면 바로 켜져요. 동네에 열린 테마는 아직 없어요.`}
              </p>
            </Step>

            {mode === "lead" && (
              <Step n={2} title="테마 · 혜택" meta="손님 화면에 이 한 줄로 보여요">
                <div id={`${THEME_ID}-box`} className="grid scroll-mt-24 gap-2">
                  {sync.mates !== "room" && (
                    <Input
                      id={THEME_ID}
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                      maxLength={THEME_MAX}
                      placeholder="예: 맥주의 거리"
                      aria-label="테마 또는 혜택 한 줄"
                      aria-invalid={themeMiss && !themeText}
                      disabled={sync.locked}
                      className="h-12 rounded-2xl text-base"
                    />
                  )}
                  <div role="group" aria-label={sync.mates === "room" ? "테마 고르기" : "테마 예시"} className="flex flex-wrap gap-1.5">
                    {THEMES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={themeText === t}
                        disabled={sync.locked}
                        onClick={() => setTheme(t)}
                        className={`press min-h-11 rounded-full border px-3.5 text-sm font-semibold disabled:opacity-50 ${themeText === t ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  {themeMiss && !themeText && (
                    <p role="alert" className="wrap-text text-sm font-medium text-negative">
                      {sync.mates === "room" ? "테마를 하나 골라 주세요." : "테마나 혜택을 한 줄 적어 주세요."}
                    </p>
                  )}
                </div>
              </Step>
            )}

            {mode === "lead" && (
              <Step n={3} title="신청 가게 리스트" meta={`대표 포함 ${drafts.length}곳 · ${MIN_TEAMS}곳이면 켜져요`}>
                {sync.mates === "room" ? (
                  <p className="wrap-text rounded-2xl border border-border px-3.5 py-3 text-sm">방에 들어온 다른 사장님들이 &lsquo;열린 테마에 함께하기&rsquo;로 합류해요.</p>
                ) : (
                  <>
                    <ul className="divide-y divide-border border-y border-border" aria-label="신청 가게 리스트">
                      <li className="flex min-h-14 items-center gap-3 py-2">
                        <span className="w-9 shrink-0 text-center text-xs font-bold">대표</span>
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 wrap-text text-sm font-semibold">{named?.name ?? me.addr}</span>
                          <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{[named ? me.addr : "", me.kind].filter(Boolean).join(" · ")}</span>
                        </span>
                      </li>
                      {mates.map((x, n) => (
                        <li key={x.id ?? x.name} className="flex min-h-14 items-center gap-3 py-1">
                          <span className="w-9 shrink-0 text-center text-sm font-semibold text-muted-foreground tabular-nums" aria-hidden>{n + 2}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block line-clamp-2 wrap-text text-sm font-semibold">{x.name || x.addr}</span>
                            <span className="block line-clamp-2 wrap-text text-xs text-muted-foreground">{[x.name ? x.addr : "", x.kind].filter(Boolean).join(" · ") || "주소·파는 것 안 적음"}</span>
                          </span>
                          <button type="button" disabled={sync.locked} onClick={() => setMates(mates.filter((_, k2) => k2 !== n))} className="press flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50">
                            <X className="size-4" aria-hidden />
                            <span className="sr-only">{x.name || x.addr} 빼기</span>
                          </button>
                        </li>
                      ))}
                    </ul>

                    {mates.length < MATES_MAX && (
                      <form
                        className="grid gap-2 pt-1"
                        aria-label="가게 추가"
                        onSubmit={(e) => {
                          e.preventDefault();
                          addMate();
                        }}
                      >
                        <p className="text-[13px] font-medium text-muted-foreground">가게 추가 · 가게명, 주소, 파는 것</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <Input
                            id={MATE_NAME_ID}
                            value={draft.name}
                            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                            maxLength={NAME_MAX}
                            placeholder={sync.mates === "pick" ? "가게명 (비우면 주소로 보여요)" : "가게명"}
                            aria-label="가게명"
                            disabled={sync.locked}
                            className="h-12 rounded-2xl text-base"
                          />
                          <Input
                            id={MATE_ADDR_ID}
                            value={draft.addr}
                            onChange={(e) => setDraft({ ...draft, addr: e.target.value, id: undefined })}
                            maxLength={ADDR_MAX}
                            placeholder={sync.mates === "pick" ? "주소 (예: 삼청로 14)" : "주소 (선택)"}
                            aria-label="주소"
                            disabled={sync.locked}
                            className="h-12 rounded-2xl text-base"
                          />
                        </div>
                        {sync.mates === "pick" &&
                          (sugg.length > 0 ? (
                            <ul className="grid grid-cols-1 gap-1.5 min-[400px]:grid-cols-2" aria-label="주소 고르기 — 가까운 골목 가게">
                              {sugg.map(({ s: shop, m: dist }) => (
                                <li key={shop.id}>
                                  <button
                                    type="button"
                                    aria-pressed={draft.id === shop.id}
                                    disabled={sync.locked}
                                    onClick={() => pickAddr(shop)}
                                    className={`press flex min-h-11 w-full flex-wrap items-baseline gap-x-2 rounded-xl border px-3 py-1.5 text-left disabled:opacity-50 ${draft.id === shop.id ? "border-foreground/50 bg-secondary" : "border-border hover:border-foreground/40"}`}
                                  >
                                    <span className="wrap-text text-sm font-semibold">{shop.addr}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {shop.kind} · {distLabel(dist)}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="wrap-text px-1 text-sm text-muted-foreground">그 주소의 골목 가게가 없어요. 도로명(예: 삼청로)으로 찾아 주세요.</p>
                          ))}
                        <div role="group" aria-label="파는 것" className="flex flex-wrap gap-1.5">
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
                                className={`press min-h-11 rounded-full border px-3.5 text-sm font-semibold disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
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
                            className={`press min-h-11 rounded-full border px-3.5 text-sm font-semibold disabled:opacity-50 ${kindCustom ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}
                          >
                            직접 입력
                          </button>
                        </div>
                        {kindCustom && (
                          <Input value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} maxLength={KIND_MAX} placeholder="파는 것 (예: 수제버거)" aria-label="파는 것 직접 입력" disabled={sync.locked} className="h-12 rounded-2xl text-base" />
                        )}
                        {mateMiss && (
                          <p role="alert" className="wrap-text text-sm font-medium text-negative">
                            {mateMiss}
                          </p>
                        )}
                        <Button type="submit" variant="outline" disabled={sync.locked} className="h-12 rounded-2xl">
                          <Plus className="size-4" aria-hidden /> 리스트에 추가
                        </Button>
                      </form>
                    )}
                    <p className="wrap-text text-xs leading-5 text-muted-foreground">
                      {holds ? "함께 열기로 미리 합의한 가게만 넣어 주세요. 지금 신청하면 바로 켜져요." : `함께 열기로 미리 합의한 가게만 넣어 주세요. ${missing}곳 더 넣으면 바로 켜지고, 모자라면 동네 사장님이 '함께하기'로 채울 수 있어요.`}
                    </p>
                  </>
                )}
              </Step>
            )}

            {mode === "join" && sel && (
              <Step n={2} title="함께할 테마">
                <ul className="grid gap-1.5" aria-label="동네에 열린 테마">
                  {open.map((g) => (
                    <li key={g.key}>
                      <button
                        type="button"
                        aria-pressed={sel.key === g.key}
                        disabled={sync.locked}
                        onClick={() => setJoinKey(g.key)}
                        className={`press flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 py-2 text-left disabled:opacity-50 ${sel.key === g.key ? "border-foreground/50 bg-secondary" : "border-border hover:border-foreground/40"}`}
                      >
                        <Dot className={g.lit > 0 ? "bg-lit" : "bg-dot"} />
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-text font-semibold">{g.theme}</span>
                          <span className="block wrap-text text-xs text-muted-foreground">
                            대표 {nameOf(g.lead)} · {hourLabel(g.until)}까지 · {periodLabel(g.to, today)} · {g.shops.length}곳 신청 · {g.lit > 0 ? "켜짐" : "모집 중"}
                          </span>
                        </span>
                        {sel.key === g.key && <Check className="size-4 shrink-0" aria-hidden />}
                      </button>
                    </li>
                  ))}
                </ul>
              </Step>
            )}

            <Step n={mode === "lead" ? 4 : mode === "join" ? 3 : 2} title={mode === "event" ? "마감" : "기간 · 마감"} meta={mode === "join" ? "대표가 정한 대로" : undefined}>
              {mode === "lead" && <PeriodPicker to={to} today={today} onChange={setTo} disabled={sync.locked} />}
              {mode === "join" && (
                <p className="flex items-center gap-2 wrap-text text-sm font-medium">
                  <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden /> {days > 1 ? `오늘 밤 ~ ${dayLabel(to)} · ${days}일 동안 매일 밤` : "오늘 하루"}
                </p>
              )}
              <Chips value={until} options={UNTIL_OPTS} format={hourLabel} onChange={setUntil} label="연장 마감 시각" disabled={sync.locked || mode === "join"} />
            </Step>
          </section>

          {/* 3. 상태와 신청 버튼 */}
          <section aria-label="신청 상태" className="rounded-3xl border border-border bg-card p-5 lg:col-span-5 lg:col-start-8 lg:row-start-3" aria-live="polite">
            <div className="mb-2 flex items-center justify-between gap-2">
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
              {status.tone === "lit" && mine && <Mascot pose="cheer" className="-my-2 ml-auto w-10 shrink-0" />}
              {status.tone === "wait" && mine && <Mascot pose="think" className="-my-2 ml-auto w-10 shrink-0" />}
            </div>
            <Progress value={progress} aria-label={join ? `손님이 가장 많이 남는 ${nFull}곳 중 ${Math.min(nTogether, nFull)}곳` : `성립까지 ${k}곳 중 ${k - missing}곳`} className="h-2 [&>[data-slot=progress-indicator]]:bg-lit" />
            {join && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{Math.min(nTogether, nFull)} / {nFull}곳 — 많이 켜질수록 남은 손님이 쓰는 비율이 올라요</p>}
            {/* 제도 제안이 확정됐다고 보고 사장님 화면에는 받는 것으로 보여 준다(2026-12-18 요청). 금액은 정해진 것이 없어 적지 않는다 */}
            <p className="mt-3 flex items-start gap-2 wrap-text text-sm">
              <Receipt className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                <b>연장영업하고 세금 혜택 받기</b> <span className="font-semibold tabular-nums">· 하룻밤 최대 약 {taxMax.toLocaleString("ko-KR")}원</span>{" "}
                <span className="text-muted-foreground">
                  {approval === "ok"
                    ? "서울시 승인 완료 — 세금 혜택 대상이에요."
                    : approval === "no"
                      ? "서울시가 이 신청을 반려했어요. 테마나 가게를 고쳐 다시 신청해 주세요."
                      : mine && myState !== undefined && !myJoin
                        ? `${openAtLeast(now, myState)}곳이 함께 켜졌어요. 서울시 승인 대기 중이고, 승인되면 대상이 돼요.`
                        : `${MIN_TEAMS}곳 이상이 함께 연 골목의 가게가 대상이에요.`}{" "}
                  더 열어 생긴 매출의 부가세 범위 안에서 깎아 드리고, 세목과 폭은 실증 뒤에 서울시·자치구와 정해요.
                </span>
              </span>
            </p>

            {place.pilot && mine && myState !== undefined && (
              <a href={href("/tonight", sync.room)} className="press enter mt-4 flex min-h-14 items-center gap-3 rounded-2xl border border-lit/50 bg-lit-soft/50 px-4 py-3">
                <MoonStar className="size-5 shrink-0 text-lit" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block wrap-text font-semibold">우리 가게 불이 켜졌어요</span>
                  <span className="block wrap-text text-sm text-muted-foreground">일반 사용자 화면에서 보기</span>
                </span>
                <ArrowRight className="size-4 shrink-0" aria-hidden />
              </a>
            )}

            {place.pilot && mine && myState !== undefined && <FrontOffer me={me} />}

            {/* 삼청동 밖 상권 — 켜졌을 때 지도가 있으면 바로 가기, 아직 없으면 만드는 중이라고 알린다 */}
            {!place.pilot && mine && myState !== undefined && (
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

            <div className="mt-4 hidden md:block">{action}</div>
            {sync.error && (
              <p className="mt-3 text-sm text-negative" role="alert">
                {sync.error}
              </p>
            )}
          </section>
          {!sync.room && (
            <p className="lg:col-span-12">
              <button type="button" onClick={() => setStart(null)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden /> 사장님 첫 페이지로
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

// ── 오늘 밤 가게 앞 자리 — 늦게 여는 밤마다 기업 팝업 공고로 내놓기 (lib/notices.ts, 이 기기에만) ───
function FrontOffer({ me }: { me: Shop }) {
  const sync = useSync();
  const board = useBoard(); // 공고판이 바뀌면 다시 그린다
  const offer = tonightOffer(me.id);
  const st = offer ? standing(offer, board.bids[offer.id] ?? []) : null;
  return (
    <div className="mt-3 rounded-2xl border border-border p-4">
      <p className="flex items-start gap-2 font-semibold">
        <Megaphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="wrap-text">오늘 밤 가게 앞 자리를 기업 팝업으로 내놓기</span>
      </p>
      <p className="mt-1 wrap-text text-sm text-muted-foreground">
        {offer
          ? `기업 화면에 공고했어요 · 입찰 ${board.bids[offer.id]?.length ?? 0}건${st?.top ? ` · 최고 ${wonText(st.top)}` : ""} · ${closeText(offer)}`
          : `늦게 여는 밤마다 할 수 있어요. 기업이 그 밤 하루 자리를 입찰해요 · 최소 입찰가 ${wonText(BASE.front)}`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {offer ? (
          <>
            <Button asChild variant="outline">
              <a href={href("/biz", sync.room)}>기업 화면에서 보기</a>
            </Button>
            <Button variant="outline" onClick={() => withdrawTonight(me.id)}>
              공고 내리기
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => offerTonight(me)}>
            오늘 밤 공고 내기
          </Button>
        )}
      </div>
    </div>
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
function ModeButton({ on, onClick, disabled, title }: { on: boolean; onClick: () => void; disabled?: boolean; title: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      className={`press min-h-12 rounded-2xl border px-3 py-2 text-left wrap-text text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground/40"}`}
    >
      {title}
    </button>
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
function PeriodPicker({ to, today, onChange, disabled }: { to: string; today: string; onChange(v: string): void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const from = toDate(today);
  const max = new Date(from);
  max.setDate(max.getDate() + PERIOD_MAX_DAYS - 1);
  const days = periodDays(to, today);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={disabled} aria-label={`기간 고르기 — 지금 ${days > 1 ? `${dayLabel(to)}까지 ${days}일` : "오늘 하루"}`} className="h-auto min-h-12 w-full justify-start gap-2 rounded-2xl px-3.5 py-2 text-left text-[15px] font-semibold whitespace-normal">
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 wrap-text">{days > 1 ? `오늘 밤 ~ ${dayLabel(to)} · ${days}일 동안 매일 밤` : "오늘 하루만 · 눌러서 기간 정하기"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={6} className="w-auto p-0">
        <Calendar
          mode="range"
          locale={ko}
          defaultMonth={from}
          selected={{ from, to: toDate(to) }}
          onSelect={(_, day) => onChange(toStr(day))}
          disabled={[{ before: from }, { after: max }]}
          className="p-2 [--cell-size:--spacing(11)]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <p className="min-w-0 flex-1 basis-40 wrap-text text-xs text-muted-foreground">오늘 밤부터 누른 날까지 매일 밤 열어요.</p>
          <Button size="sm" className="min-h-11 rounded-full px-4" onClick={() => setOpen(false)}>
            {days > 1 ? `${days}일로 정하기` : "오늘 하루로"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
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
