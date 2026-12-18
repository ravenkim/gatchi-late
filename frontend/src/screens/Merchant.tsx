// 사장님 — "오늘 내가 늦게까지 열면 얼마 남을까?" → 예상 순이익을 보고 연다. 여는 방식 두 가지:
//   상인끼리(기본) — 나 포함 4곳이 같은 시각까지 약속하면 성립(서울시 없이도 됨)
//   행사 지역 — 오늘 근처(1.5km)에 서울시·자치구 행사가 있으면 조건 없이 '나도 동참', 누르면 바로 켜짐
// 화면 설계: docs/design-system.md §8.3 · 기능 탭(주소 ?tab=, 탭 줄은 Shell): 약속하기 · 근처 행사(near) · 우리 골목(alley) · 계산 근거(why)
import { ArrowRight, ChevronRight, Lock, Map as MapIcon, MapPin, MoonStar, PartyPopper, Store } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Chips, Dot, Empty, Field, Money, NaverLink, Page, Panel } from "@/app/bits";
import { Mascot } from "@/app/Mascot";
import { nightSummary, popRetAt } from "../lib/live";
import { isEvening, lateSpot, nearbyEvents, nearbySpots, walkMin, type Near, type NightSpot } from "../lib/nearby";
import type { CityEvent } from "../lib/events";
import { groups, JOIN, MIN_TEAMS, openAtLeast, resolve, withPledge, type Pledge } from "../lib/match";
import { conv, convAlone, extension, hourLabel, manwon, pct, total, type Model } from "../lib/model";
import { demo, shopById, type Shop } from "../store";
import { cancel, claim, href, pledge, useSync } from "../sync";
import { useEvents } from "../useCity";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { MyShop } from "./MyShop";
import { OwnerStart } from "./OwnerStart";
import { clearOwner, useOwner } from "../lib/owner";
import { ProfitBars } from "../ui/ProfitBars";
import { useWidth } from "../ui/useWidth";

const CLOSE = 21; // 이 가게의 평소 마감 (데모)
const m = demo.model as Model;

export function Merchant({ tab }: { tab: string | null }) {
  const sync = useSync();
  // 방 모드: 들어오면 가게를 배정받는다 (이미 있으면 같은 가게)
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);
  const owner = useOwner();
  // 로그인이 없으므로 처음 온 사장님(로컬 모드)은 반디가 지역 → 상호·주소부터 묻는다. 방 모드는 서버가 가게를 배정한다
  if (!sync.room && !owner) return <OwnerStart />;
  const me = sync.you ? shopById.get(sync.you) : undefined;
  if (!me) return <Waiting />;
  return <MerchantFor key={me.id} me={me} tab={tab} />;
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

function MerchantFor({ me, tab }: { me: Shop; tab: string | null }) {
  const sync = useSync();
  const owner = useOwner();
  const named = !sync.room && owner?.shop === me.id ? owner : null;
  const live = useLive();
  const pledges = sync.pledges;
  const mine = pledges.find((p) => p.shop === me.id);
  const [until, setUntil] = useState(mine?.tiers[0].until ?? 24);
  // 추가 인력 기본값: 1명을 써도 함께 열면 남는 업종은 1명, 아니면 사장님 혼자(0명)
  const [staff, setStaff] = useState(() => {
    const st = demo.alley.perStore[me.cat as keyof typeof demo.alley.perStore];
    return total(extension(m, st, CLOSE, 24, 5, 1)) > 0 ? 1 : 0;
  });
  const near = useNearby();
  const [chartRef, chartW] = useWidth<HTMLDivElement>(600);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(600);

  const store = demo.alley.perStore[me.cat as keyof typeof demo.alley.perStore];
  const tonight = popRetAt(live, m.popRet);
  const sum = nightSummary(live, m.popRet, CLOSE, until);
  const others = pledges.filter((p) => p.shop !== me.id);
  const now = resolve(pledges);
  // 여는 방식 — 행사 지역 동참은 오늘 근처에 서울시 행사가 있을 때만 고를 수 있다
  const eventNear = near.events.length > 0;
  const [pick, setPick] = useState<"alley" | "event">(() => (mine?.tiers[0].minShops === JOIN ? "event" : "alley"));
  const join = pick === "event" && eventNear;
  const k = join ? JOIN : MIN_TEAMS;
  const mineDraft: Pledge = { shop: me.id, tiers: [{ until, minShops: k }] };
  const ifPledged = withPledge(others, mineDraft);
  const holds = (ifPledged.get(me.id) ?? -1) >= until;
  const nIf = holds ? openAtLeast(ifPledged, until) : 0;
  // 상인끼리는 성립했을 때(최소 4곳) 기준, 동참은 지금 켜진 가게 + 나 기준
  const nTogether = join ? Math.max(1, nIf) : Math.max(MIN_TEAMS, nIf);
  const nFull = m.togetherAt;

  const alone = extension(m, store, CLOSE, until, 1, staff, tonight);
  const together = extension(m, store, CLOSE, until, nTogether, staff, tonight);
  const full = extension(m, store, CLOSE, until, nFull, staff, tonight);
  const tAlone = total(alone), tTogether = total(together), tFull = total(full);

  // 이 시각 이후까지 약속·동참한 가게 (켜진 가게 먼저, 늦게 닫는 순)
  const sameHour = pledges.filter((p) => p.tiers.some((t) => t.until >= until)).sort((a, b) => (now.get(b.shop) ?? 0) - (now.get(a.shop) ?? 0));
  const pledgedSame = mine && mine.tiers[0].until === until && mine.tiers[0].minShops === k;
  const myState = mine ? now.get(me.id) : undefined;
  const myJoin = mine?.tiers[0].minShops === JOIN;
  const missing = holds ? 0 : needMore(others, until, k);
  // 상인끼리: 성립까지 몇 곳 / 동참: 손님이 가장 많이 남는 가게 수(가정)까지 몇 곳
  const progress = join ? Math.min(100, Math.round((nTogether / nFull) * 100)) : holds ? 100 : Math.round(((k - missing) / k) * 100);

  // 상태 한 줄
  const status = sync.locked
    ? { tone: "lock" as const, text: myState !== undefined ? `확정 · ${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳` : mine ? "확정 · 오늘은 평소대로" : "확정 · 약속 안 함" }
    : mine && myState !== undefined ? { tone: "lit" as const, text: `${myJoin ? "동참" : "성립"} · ${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳 함께` }
    : mine ? { tone: "wait" as const, text: `대기 · 우리 포함 ${MIN_TEAMS}곳 모이면 열어요` }
    : join ? { tone: "lit" as const, text: `지금 동참하면 바로 켜져요 · ${nIf}곳 함께` }
    : holds ? { tone: "lit" as const, text: `지금 약속하면 ${nIf}곳 함께` }
    : { tone: "wait" as const, text: `${missing}곳 더 모이면 열려요` };

  const action = sync.locked ? (
    <Button size="lg" disabled className="w-full">
      <Lock className="size-4" aria-hidden /> 오후 5시 확정
    </Button>
  ) : pledgedSame ? (
    <Button size="lg" variant="outline" className="w-full" onClick={() => void cancel()}>
      {join ? "동참 취소" : "약속 취소"}
    </Button>
  ) : (
    <Button size="lg" className="w-full" onClick={() => void pledge(mineDraft.tiers)}>
      {join ? `나도 ${hourLabel(until)}까지 동참` : `${hourLabel(until)}까지 약속`}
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
            {named ? `${me.addr} · ` : ""}
            {me.kind} · 평소 {hourLabel(CLOSE)} 마감{sync.room ? ` · 방 ${sync.room}` : ""}
          </p>
        </div>
        {tab !== "shop" && !sync.room && (
          <button type="button" onClick={clearOwner} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground">
            <MapPin className="size-4" aria-hidden /> 가게 바꾸기
          </button>
        )}
        <NaverLink query={`삼청동 ${me.addr}`} />
      </div>

      {tab === "shop" ? (
        <MyShop me={me} />
      ) : tab === "near" ? (
        near.ready && near.events.length + near.spots.length > 0 ? (
          <NearbyPanel near={near} until={until} full />
        ) : (
          <Empty title={near.ready ? "오늘은 근처 행사가 없어요" : "행사 정보를 불러오는 중…"}>골목 1.5km 안 · 서울 문화행사 정보</Empty>
        )
      ) : tab === "alley" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Panel title={`삼청로 ${hourLabel(until)}까지 연장영업`} id="h-alley" meta={`약속·동참 ${sameHour.length} · 켜짐 ${openAtLeast(now, until)}`}>
            <div ref={mapRef}>
              <AlleyMap result={now} width={mapW} height={Math.round(Math.min(mapW * 0.6, 520))} focus={pledges.map((p) => p.shop).concat(me.id)} meId={me.id} label={`삼청로 지도 — 흰 고리가 우리 가게, 불빛 색이 오늘 연장영업하는 가게 ${now.size}곳`} />
            </div>
            <ul className="mt-3 divide-y divide-border" aria-label={`${hourLabel(until)}까지 약속·동참한 가게`}>
              {sameHour.map((p) => {
                const s = shopById.get(p.shop)!;
                const on = (now.get(p.shop) ?? -1) >= until;
                return (
                  <li key={p.shop} className="flex min-h-12 items-center gap-3 py-2">
                    <Dot className={on ? "bg-lit" : "bg-dot"} />
                    <span className="min-w-0 flex-1">
                      <span className="block line-clamp-2 wrap-text font-medium">
                        {s.addr}
                        {p.shop === me.id && <span className="text-muted-foreground"> · 우리</span>}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {s.kind}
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
              <li>× 오늘 밤 남는 사람 <span className="text-sm font-normal text-muted-foreground">(실시간 인구 예보)</span></li>
              <li>× 남은 사람이 쓰는 비율 <span className="text-sm font-normal text-muted-foreground">(혼자 → 같이 열수록 오름)</span></li>
              <li className="text-muted-foreground">− 재료비 − 전기·가스 − 인건비</li>
            </ol>
            <dl className="mt-4 grid gap-2 text-sm">
              <Kv k="저녁 점포당 시간당 매출" v={manwon(store.eveHour, false)} />
              <Kv k={live && sum.fromLive > 0 ? `밤에 남는 사람 (오늘 예보 · 평소 ${pct(m.popRet)})` : "밤에 남는 사람 / 저녁"} v={pct(live && sum.fromLive > 0 ? sum.avg : m.popRet)} />
              <Kv k="남은 사람이 쓰는 비율 · 혼자" v={convAlone(m, store).toFixed(2)} />
              <Kv k={`남은 사람이 쓰는 비율 · ${nTogether}곳 (가정)`} v={conv(m, nTogether, convAlone(m, store)).toFixed(2)} />
              <Kv k="원가율 · 전기·가스" v={`${pct(m.foodCostRate)} · ${m.utilityPerHour.toLocaleString("ko-KR")}원/시간`} />
              <Kv k="인건비 (최저시급, 5인 미만 — 야간 가산 없음)" v={`${m.wage.toLocaleString("ko-KR")}원 × ${staff}명`} />
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              삼청동 {me.kind} {store.stores || "전체"}곳 평균(밤에 닫는 가게까지 넣은 보수적 값) · 상권분석서비스 {demo.meta.quarter}. {nFull}곳이 함께 열면 서울 저녁 외식 상권 중앙값까지 오른다고 가정.
              {live && sum.fromLive > 0 && ` 밤 인구는 ${live.area.name} 예보 (${live.source === "live" ? "실시간" : "스냅샷"} ${liveTime(live.at)}).`}
            </p>
          </Panel>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
        <section aria-labelledby="h-decide" className="rounded-3xl border border-border bg-card p-5 md:p-6 lg:col-span-7">
          <h2 id="h-decide" className="sr-only">
            오늘 밤 결정
          </h2>
          {/* 화면의 한 숫자 — 오늘 내가 열면 얼마. 지금 동참한 가게 + 나 기준. 아래는 혼자일 때 · 가장 많이 모였을 때 비교 */}
          <div className="rounded-2xl bg-lit-soft/60 p-4 md:p-5">
            <p className="text-[15px] font-semibold">오늘 {hourLabel(until)}까지 열면</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium text-muted-foreground">
              <b className="font-semibold text-foreground">예상 순이익</b>
              <span className="tabular-nums">({hourLabel(CLOSE)}–{hourLabel(until)} {until - CLOSE}시간 합계 · {join ? `골목 ${nTogether}곳 함께` : `성립하면 ${nTogether}곳 함께`})</span>
            </p>
            <div className="mt-1">
              <Money value={tTogether} text={manwon(tTogether)} size="xl" label={`오늘 ${hourLabel(until)}까지 열 때 예상 순이익`} />
            </div>
            <div className="mt-3 grid gap-1.5 border-t border-foreground/10 pt-3 text-[13px] font-medium text-muted-foreground">
              {nTogether > 1 && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="flex items-center gap-1.5"><Dot className="bg-[var(--alone)]" /> 나 혼자 열면</span>
                  <Money value={tAlone} text={manwon(tAlone)} size="md" label="혼자 열 때" />
                </p>
              )}
              {nTogether < nFull && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="flex items-center gap-1.5"><Dot className="bg-lit" /> {nFull}곳이 함께 열면 (가정)</span>
                  <Money value={tFull} text={manwon(tFull)} size="md" label={`${nFull}곳이 함께 열 때`} />
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            오늘 밤 하루, 평소 마감 {hourLabel(CLOSE)} 뒤 {hourLabel(until)}까지 더 열 때 · 예상 순이익 = 매출 − 재료비 − 추가 인력 인건비 − 전기·가스 (사장님 본인 몫은 빼지 않음)
          </p>

          {near.events.length + near.spots.length > 0 && (
            <a
              href={href("/owner", sync.room, "near")}
              className="press mt-3 flex min-h-11 w-full items-center gap-2 rounded-2xl border border-border px-3 py-2 text-left text-sm hover:border-foreground/40"
            >
              <PartyPopper className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                오늘 근처 행사 <b className="tabular-nums">{near.events.length}개</b>
                {near.spots.length > 0 && <> · 밤 야경명소 <b className="tabular-nums">{near.spots.length}곳</b></>} — 늦게 열 이유
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          )}

          <div className="mt-5 grid gap-4">
            <Field label="마감">
              <Chips value={until} options={[22, 23, 24] as const} format={hourLabel} onChange={setUntil} label="연장 마감 시각" disabled={sync.locked} />
            </Field>
            <Field label="여는 방식">
              <div role="group" aria-label="여는 방식" className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                <ModeButton on={!join} onClick={() => setPick("alley")} disabled={sync.locked} title="상인끼리 약속" sub={`우리 포함 ${MIN_TEAMS}곳 모이면 열기`} />
                <ModeButton on={join} onClick={() => setPick("event")} disabled={sync.locked || !eventNear} title="행사 지역 · 나도 동참" sub={eventNear ? `근처 서울시 행사 ${near.events.length}개 · 바로 켜짐` : "오늘 근처 행사 없음"} />
              </div>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {join
                  ? "서울시·자치구가 연 행사 근처라 손님이 모여요. 몇 곳을 기다리지 않고 누르면 바로 '연장영업'으로 켜져요."
                  : `서울시 없이 상인끼리도 돼요. 다른 가게 ${MIN_TEAMS - 1}곳이 같은 시각까지 약속하면 성립해서 같이 열어요.`}
              </p>
            </Field>
            <Field label="추가 인력">
              <Chips value={staff} options={[0, 1, 2] as const} format={(v) => `${v}명`} onChange={setStaff} label="연장 시간 추가 인력" />
              <p className="mt-1.5 text-xs text-muted-foreground">0명 = 사장님 혼자 · 1명 = 알바 1명 더</p>
            </Field>
          </div>

          <div className="mt-5" aria-live="polite">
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
            {join && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{Math.min(nTogether, nFull)} / {nFull}곳 — 많이 켜질수록 남은 손님이 쓰는 비율이 서울 저녁 상권 중앙값까지 올라요 (가정)</p>}
          </div>

          {mine && myState !== undefined && (
            <a
              href={href("/tonight", sync.room)}
              className="press enter mt-4 flex min-h-14 items-center gap-3 rounded-2xl border border-lit/50 bg-lit-soft/50 px-4 py-3"
            >
              <MoonStar className="size-5 shrink-0 text-lit" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">우리 가게 불이 켜졌어요</span>
                <span className="block text-sm text-muted-foreground">일반 사용자 화면에서 우리 가게가 이렇게 보여요</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
                일반 사용자 화면 <ArrowRight className="size-4" aria-hidden />
              </span>
            </a>
          )}

          <div className="mt-5 hidden md:block">{action}</div>
          {sync.error && (
            <p className="mt-3 text-sm text-negative" role="alert">
              {sync.error}
            </p>
          )}
        </section>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-5">
          <Panel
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

            <a href={href("/owner", sync.room, "alley")} className="lift press flex min-h-16 items-center gap-4 rounded-3xl border border-border bg-card px-5 py-4 hover:border-foreground/30">
              <MapIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">삼청로 {hourLabel(until)} 약속·동참 {sameHour.length}곳 · 켜짐 {openAtLeast(now, until)}곳</span>
                <span className="block text-sm text-muted-foreground">어느 가게가 늦게까지 여는지 지도로 보기</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          </div>
        </div>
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
function useNearby(): Nearby {
  const { data } = useEvents();
  const events = useMemo(() => nearbyEvents(data?.events ?? []), [data]);
  const spots = useMemo(() => nearbySpots(undefined, 2000).filter((x) => lateSpot(x.item)), []);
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
function ModeButton({ on, onClick, disabled, title, sub }: { on: boolean; onClick: () => void; disabled?: boolean; title: string; sub: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      className={`press min-h-14 rounded-2xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground/40"}`}
    >
      <span className="block wrap-text text-sm font-semibold">{title}</span>
      <span className={`block wrap-text text-xs ${on ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{sub}</span>
    </button>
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
