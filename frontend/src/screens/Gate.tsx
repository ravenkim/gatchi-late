// 대문 — 맨 위에 제목과 살아 있는 3D 관제 한 칸(GateTwin.tsx, 2026-12-19), 그 아래 역할 네 문(가게 사장님·일반 사용자·서울시 공무원·팝업을 여는 기업 — 주체 이름과 작은 바로가기 문구만), 그 아래로 이 사업의 기획 설명
//   문제 → 경제 효과(두괄식 — 답 먼저) → 해결 → 다섯 단계 흐름(네 주체 → 결과) → 앵커 팝업 → 누가 돈을 내나(세 단계) → 골목에서 상권으로 → 서비스 구성·예산 → 자주 묻는 질문 → 데이터 출처·참고 논문 → 더 보기
// 꾸밈 규칙(Taste Skill 원칙을 손으로 적용): 장마다 큰 제목 한 줄 + 그림 하나. 번호·눈썹 글씨·긴 문단을 쓰지 않고, 문제 장에서 크기를 한 번 크게 바꾼다
// 메뉴 지도는 src/app/nav.ts 한 곳. 숫자는 demo.json(상권분석서비스 분석)·lib/model.ts에서 읽는다 — 슬라이드와 같은 함수
import { ArrowDown, ArrowRight, Building2, ChevronDown, ChevronRight, CreditCard, ExternalLink, Info, Landmark, MapPin, Monitor, MoonStar, Plus, Presentation, Route, Smartphone, Stamp, Store, TrendingUp, Users } from "lucide-react";
import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import Aurora from "@/components/Aurora";
import { cn } from "@/lib/utils";
import SpotlightCard from "@/components/SpotlightCard";
import { Mascot, type Pose } from "@/app/Mascot";
import { ROLES } from "@/app/nav";
import { PLATFORM_FEE, SAMPLE_APPLICANTS, SAMPLE_RULES, sampleNight, WEEK_NIGHTS } from "@/lib/popup";
import { BUDGET, type Item, labor, mm, MOONLIGHT, OVERHEAD, POPUP, popupRevenue, type Role, ROLES as JOBS, sum, TECH_FEE, totalMM } from "@/lib/budget";
import { MIN_TEAMS } from "@/lib/match";
import { AGGLO, DISPLACEMENT, economy, netOf, pct } from "@/lib/model";
import { demo } from "@/store";
import { href, POLL_MS, useSync } from "@/sync";
import { useReducedMotion, useTheme } from "@/theme";
import { GateTwin } from "./GateTwin";

const cardVars = { "--spotlight-card-surface": "var(--card)", "--spotlight-card-border": "var(--border)", "--spotlight-card-shadow": "none" } as CSSProperties;
// 일반 사용자 문만 노랑(불빛 색 --lit, 테마마다 그 테마의 불빛 색)으로 채운다. 가장 먼저 눌러 볼 문이라 눈에 띄게(2026-12-19 요청 "일반 사용자 버튼 색 다르게" · "노랑으로 해봐").
// 불빛 색은 '늦게까지 여는 가게'에만 쓴다는 규칙의 예외는 이 문 하나뿐이다 — 켜진 골목으로 들어가는 문
const mainVars = { ...cardVars, "--spotlight-card-surface": "var(--lit)", "--spotlight-card-border": "var(--lit)" } as CSSProperties;
export const S = demo.seoul;
export const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;
export const SC = S.rows.find((r) => r.cd === demo.alley.cd);
export const net = netOf(S.missedYear, DISPLACEMENT.evidence);
export const eco = economy(net, demo.model.foodCostRate);

export function Gate({ room }: { room: string | null }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const sync = useSync();

  return (
    <main className="relative isolate overflow-hidden pb-6">
      {theme.id !== "contrast" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden>
          <Aurora colorStops={theme.aurora} amplitude={0.8} blend={0.6} speed={0.4} lightMode={!!theme.light} paused={still} />
        </div>
      )}

      {/* 맨 위 — 왼쪽 제목, 오른쪽 살아 있는 3D 관제(2026-12-19 요청 "들어오자마자 호기심 끌 수 있게"). 1024px 아래에서는 제목 밑에 한 칸으로 */}
      <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 md:px-6 md:pt-20 md:pb-14 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-10 lg:pt-12 lg:pb-12">
        <div className="min-w-0">
          {/* 반디 — 좁은 화면은 제목 오른쪽 위, 두 칸(1024px~)에서는 3D와 겹치지 않게 제목 위에 */}
          <Mascot pose="wave" eager className="enter-3 absolute top-14 right-2 w-24 drop-shadow-[0_0_32px_var(--lit-soft)] sm:w-32 md:top-8 md:right-6 md:w-44 lg:static lg:mb-3 lg:block lg:w-32" />
          {/* 타이틀 — 움직이는 글자 효과에 기대지 않고 늘 보이게 그냥 글자로 둔다 (효과가 멈추면 제목이 통째로 안 보였다) */}
          <h1 className="enter pr-24 text-6xl leading-[1.05] font-extrabold tracking-[-0.04em] sm:pr-0 md:text-7xl">같이 늦게</h1>
          <p className="enter-2 mt-5 max-w-xl pr-24 text-lg leading-relaxed text-muted-foreground sm:pr-0 md:text-xl">
            혼자 열면 손해지만, <span className="font-semibold text-lit">같이 열면</span> 우리 골목이 켜져요.
          </p>
        </div>
        <GateTwin className="enter-3 mt-8 min-w-0 lg:mt-0" />
      </section>

      {/* 맨 위 — 네 역할로 바로 가기. 카드에는 주체 이름과 작은 바로가기 문구만 둔다(2026-12-18 밤, 기능 칩·설명 뺌). 카드 전체가 링크. 폰은 한 줄씩, 그 위로는 2×2, 넓은 화면(1280px~)은 한 줄에 넷 */}
      <section aria-label="누가 쓰나" className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 md:gap-5 md:px-6 xl:grid-cols-4">
        {ROLES.map((r, i) => {
          const main = r.key === "guest";
          return (
          <SpotlightCard
            key={r.key}
            spotlightColor={main ? "#fff" : "var(--lit)"}
            intensity={0.22}
            theme={main || !theme.light ? "dark" : "light"}
            className={`h-full border-0 !p-0 enter${i ? `-${Math.min(i + 1, 3)}` : ""}`}
            style={main ? mainVars : cardVars}
          >
            {/* 낮은 카드 — 아이콘과 제목이 한 줄, 그 아래 작은 글씨. 첫 화면에 아래 사업 설명이 걸쳐 보이게 높이를 줄였다 */}
            <a href={href(r.path, room)} className={`press group block h-full rounded-[inherit] p-4 focus-visible:-outline-offset-4 md:p-5 ${main ? "text-lit-foreground focus-visible:outline-lit-foreground" : ""}`}>
              <span className="flex items-center gap-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors ${main ? "bg-lit-foreground/10 group-hover:bg-lit-foreground group-hover:text-lit" : "bg-secondary text-foreground group-hover:bg-foreground group-hover:text-background"}`}>
                  <r.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 wrap-text text-xl leading-snug font-bold tracking-tight">{r.door}</span>
              </span>
              <span className={`mt-2.5 block wrap-text text-[13px] leading-relaxed ${main ? "" : "text-muted-foreground group-hover:text-foreground"}`}>
                {r.go}
                <ArrowRight className="ml-1 inline size-3.5 align-[-2px] transition-transform duration-150 group-hover:translate-x-[3px]" aria-hidden />
              </span>
              {/* 링크 밑 — 어느 기기로 보는 사이트인지. 일반 사용자만 PC + 모바일, 나머지는 PC (2026-12-18 밤) */}
              <span className={`mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold ${main ? "" : "text-muted-foreground"}`}>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${main ? "bg-lit-foreground/10" : "bg-secondary"}`}>
                  <Monitor className="size-3.5" aria-hidden /> PC
                </span>
                {r.key === "guest" && (
                  <>
                    <span aria-hidden>+</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-lit-foreground/10 px-2 py-0.5">
                      <Smartphone className="size-3.5" aria-hidden /> 모바일
                    </span>
                  </>
                )}
              </span>
            </a>
          </SpotlightCard>
          );
        })}
      </section>

      <aside aria-label="이 화면 안내" className="mx-auto mt-6 max-w-6xl px-4 md:mt-8 md:px-6">
        {/* 안내보다 위에 둔다(2026-12-19 요청 "이거 2개 순서 바꿔 줘"). 네 흐름을 실제 화면 캡처로 처음부터 끝까지 이은 지도 (#/flows, 2026-12-19) */}
        <a href="#/flows" className="press flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 font-semibold backdrop-blur hover:bg-accent md:px-6">
          <span className="flex min-w-0 items-center gap-3">
            <Route className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="wrap-text">전체 화면 흐름 보러가기</span>
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden />
        </a>
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-4 py-4 backdrop-blur md:px-6 md:py-5">
          <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="wrap-text text-[15px] leading-relaxed text-muted-foreground">
            <b className="font-semibold text-foreground">이 첫 화면은 해커톤 심사용이에요.</b> 역할을 한곳에서 둘러보게 모아 두었어요. 실제 서비스에서는{" "}
            <b className="font-semibold text-foreground">일반 사용자 · 사장님 · 서울시 공무원 · 기업</b>이 각자 자기 역할의 화면만 따로 보게 됩니다.
          </p>
        </div>
      </aside>

      {/* 아래 — 사업 설명. 장마다 큰 제목 한 줄 + 그림 하나 */}
      <Sec n="1" pose="sleep" title={<>몇몇 지역은 밖에 사람들이 남아 있는데도,<br />가게들이 일찍 문을 닫습니다</>}>
        <div className="grid items-end gap-10 md:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="text-[56px] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-[88px] lg:text-[112px]">
              {eok(S.missedYear)}
              <span className="ml-1 text-[28px] tracking-normal sm:text-[40px]">원</span>
            </p>
            <p className="mt-5 wrap-text leading-relaxed text-muted-foreground">닫히는 골목 {S.closed}곳이 해마다 놓치는 밤 매출</p>
          </div>
          {SC && (
            <figure>
              <figcaption className="mb-3 text-sm font-semibold text-muted-foreground">삼청동 · 밤 9시 이후, 저녁 대비</figcaption>
              <Bar label="사람" v={SC.popRet} className="bg-foreground" />
              <Bar label="매출" v={SC.salesRet} className="bg-negative" />
            </figure>
          )}
        </div>
      </Sec>

      {/* 두괄식 — 문제 바로 다음에 답(경제 효과)을 먼저 보여 주고, 방법은 그 아래로 (2026-12-18 밤 요청) */}
      <Sec
        n="6"
        wide
        title={
          <>
            이 골목 가게들이 활성화되면, <br className="max-md:hidden" />
            활성화하는 데 사용한 돈보다 세금과 일자리가 더 늘어납니다
          </>
        }
      >
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-3">
          <Stat v={`${eok(net)}원`} k="새로 생기는 밤 매출 · 해마다" />
          <Stat v={`${eok(eco.vat)}원`} k="부가세 · 해마다" />
          <Stat v={`${Math.round(eco.jobs).toLocaleString("ko-KR")}명`} k="일자리" />
        </div>
      </Sec>

      {/* 문제·답 다음, 방법이 시작되는 자리 — 가운데 큰 글자로 끊어 준다 (2026-12-18 밤 요청) */}
      <Sec
        n="2"
        lead="HOW?"
        title={
          // 사용자가 세 줄로 적은 제목 — 넓은 화면(md~)에서만 그 자리에서 끊고, 폰은 어절 단위로 흐른다
          <>
            다양한 혜택을 받은 사장님들이 <br className="hidden md:block" />
            이벤트와 함께 다양한 컨셉으로 <br className="hidden md:block" />
            연장 영업을 합니다
          </>
        }
      >
        <ol className="grid items-start gap-6 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:gap-3">
          <Node icon={Store} t="사장님들끼리 연장 영업을 신청!" d={`${MIN_TEAMS}곳 이상이 이벤트와 혜택을 정해 한 번에`} />
          <FlowArrow />
          <Node icon={Stamp} t="서울시 공무원 승인" d="담당 공무원이 신청을 확인해요" />
          <FlowArrow />
          <Node icon={MoonStar} t="켜진 골목 공개" d="손님은 오늘의 이벤트를 보고 찾아와요" lit />
        </ol>
        {/* 시작은 소상공인 — 대표 사장님이 근처 사장님들과 합의해 테마로 묶어 신청한다. 행사가 없는 날에도 된다는 것을 먼저 밝힌다 */}
        <ul className="mt-10 grid gap-4 text-[15px] leading-7 text-muted-foreground">
          <li className="wrap-text">
            <b className="text-foreground">사장님끼리, 이벤트로</b> 근처 사장님들과 이벤트와 혜택을 정하고, 가게 {MIN_TEAMS}곳 이상을 모아 대표가 한 번에 신청해요.
          </li>
          <li className="wrap-text">
            <b className="text-foreground">너도 나도 동참</b> 주변에서 열린 이벤트에 내 가게도 참여할 수 있어요.
          </li>
          <li className="wrap-text">
            <b className="text-foreground">WHY?</b> 한 해에 일정 횟수 이상 연장 영업을 신청하면 세금 혜택을 받아요.
          </li>
        </ul>
      </Sec>

      <Sec
        n="flow"
        wide
        title={
          // 사용자가 두 줄로 적은 제목 — 넓은 화면(md~)에서만 그 자리에서 끊는다
          <>
            사장님들이 이벤트를 신청하고, 일반 사용자가 모이면, <br className="hidden md:block" />
            서울시가 선정하여, 기업이 들어옵니다.
          </>
        }
      >
        {/* 다섯 단계를 오른쪽으로 (2026-12-18 밤 요청 "오른쪽으로 5단계로") — 네 주체의 단계 뒤에 결과(완전 핫플 → 경제 활성화)를 다섯째 칸으로 둔다.
            1024px부터 한 줄에 다섯, 그 아래는 세로로 쌓는다. 칸 사이 화살표는 꾸밈 */}
        <ol className="grid gap-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.4fr)] lg:gap-4" aria-label="골목이 켜지는 다섯 단계">
          {FLOW.map((f, i) => (
            <li key={f.who} className="relative flex gap-4 rounded-3xl border border-border bg-card p-5 lg:flex-col lg:gap-5 xl:p-6">
              <StepArrow />
              <span className="flex shrink-0 flex-col items-start gap-3 lg:flex-row lg:items-center lg:justify-between">
                <span className={cn("flex size-12 items-center justify-center rounded-2xl", f.lit ? "bg-lit text-lit-foreground shadow-[0_0_32px_var(--lit-soft)]" : "bg-secondary")}>
                  <f.icon className="size-6" aria-hidden />
                </span>
                <span className="hidden text-sm font-bold text-muted-foreground tabular-nums lg:block" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="block text-sm font-semibold text-muted-foreground">
                  <span className="sr-only">{i + 1}단계 · </span>
                  {f.who}
                </span>
                <span className="mt-0.5 block wrap-text text-lg leading-snug font-bold text-balance md:text-xl">{dots(f.what)}</span>
                <span className="mt-2 block wrap-text text-sm leading-relaxed text-pretty text-muted-foreground">{dots(f.how)}</span>
                {f.to && (
                  <a href={f.to(room)} className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-sm font-semibold underline underline-offset-4">
                    <span className="wrap-text">{f.link}</span> <ArrowRight className="size-4 shrink-0" aria-hidden />
                  </a>
                )}
              </span>
            </li>
          ))}
          {/* 다섯째 — 네 주체가 움직인 끝. 색을 뒤집어 도착점으로 보이게(불빛 색은 쓰지 않는다) */}
          <li className="relative flex gap-4 rounded-3xl bg-foreground p-5 text-background lg:flex-col lg:justify-between lg:gap-5 xl:p-7">
            <span className="flex shrink-0 flex-col items-start gap-3 lg:flex-row lg:items-center lg:justify-between">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-background/15">
                <TrendingUp className="size-6" aria-hidden />
              </span>
              <span className="hidden text-sm font-bold text-background/60 tabular-nums lg:block" aria-hidden>05</span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-background/70">
                <span className="sr-only">5단계 · </span>그러면
              </span>
              <span className="mt-1 block text-[30px] leading-[1.15] font-extrabold tracking-[-0.03em] md:text-[34px] lg:text-[26px] xl:text-[32px]">
                <span className="block">완전 핫플</span>
                <span className="block wrap-text">
                  <ArrowRight className="mr-1.5 inline size-[0.8em] align-[-0.08em] text-background/60" aria-hidden />
                  <span className="sr-only">에서 </span>
                  경제 활성화
                </span>
              </span>
              <span className="mt-3 block wrap-text text-sm leading-relaxed text-background/75">밤에도 붐비는 골목이 되고, 매출과 세금 · 일자리가 늘어납니다</span>
            </span>
          </li>
        </ol>
      </Sec>

      <Sec n="3" title="빈 점포는 동네 주민과 기업들의 팝업으로">
        {/* 다른 장과 같은 전체 폭(2026-12-19 요청). 넓을수록 자리 칸을 납작하게 해 높이가 커지지 않게 한다 */}
        <div>
          <p className="mb-5 text-sm font-semibold text-muted-foreground">한 골목의 팝업 6자리 (예시)</p>
          <ul className="grid grid-cols-6 gap-1.5 sm:gap-2.5" aria-label="자리 6개 — 골목 가게 3, 동네 마켓 셀러 1, 기업 2">
            {(["alley", "alley", "alley", "local", "brand", "brand"] as const).map((t, i) => {
              const T = TIERS[t];
              return (
                <li key={i} className={`flex aspect-[3/4] items-center justify-center rounded-xl sm:rounded-2xl md:aspect-square lg:aspect-[4/3] ${T.cell}`}>
                  <T.icon className="size-5 sm:size-7" aria-hidden />
                </li>
              );
            })}
          </ul>
          {/* 넓은 화면(lg~)은 위 자리 6칸과 같은 칸에 맞춘다 — 골목 가게는 1~3번 칸 아래, 동네 마켓 셀러는 4번, 기업은 5~6번 (2026-12-19 요청 "글자가 그림이랑 안 맞아") */}
          <ul className="mt-8 grid gap-5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-2.5">
            {(["alley", "local", "brand"] as const).map((t) => {
              const T = TIERS[t];
              return (
                <li key={t} className={`flex items-start gap-2.5 ${{ alley: "lg:col-span-3", local: "lg:col-span-1", brand: "lg:col-span-2" }[t]}`}>
                  <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${T.cell}`}>
                    <T.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold">{T.label}</span>
                    <span className="mt-0.5 block wrap-text text-sm leading-relaxed text-muted-foreground"><Phrases t={T.rule} /></span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        {/* 입찰 예시 — lib/popup.ts sampleNight의 한 밤 계산을 1주(× WEEK_NIGHTS)로 보여 준다 */}
        <figure className="mt-12 rounded-3xl border border-border bg-card p-5 md:mt-14 md:p-8">
          <figcaption className="wrap-text">
            <span className="text-lg font-bold">입찰 예시</span>
            <span className="block text-sm text-muted-foreground">1주 기준 · 신청자·입찰가는 예시, 나누는 비율은 가정</span>
          </figcaption>
          <div className="mt-7 grid gap-10 lg:grid-cols-2">
            <div>
              <p className="mb-3 wrap-text font-semibold">
                골목 가게 {nAlley}곳이 먼저 자리를 잡고, 남은 {SAMPLE_RULES.slots - nAlley}자리는 동네 마켓 {nLocalWon} · 기업 {brandsWon.length}
              </p>
              <ul className="grid gap-3 text-sm leading-relaxed">
                <li className="wrap-text">
                  <b>동네 마켓</b> <span className="text-muted-foreground">해당 지역 주민 n팀 중 추첨 {nLocalWon}팀</span>
                </li>
                <li className="wrap-text">
                  <b>기업</b> <span className="text-muted-foreground">{brandsAll.length}곳이 시장가 입찰, 높은 {brandsWon.length}곳 낙찰</span>
                </li>
              </ul>
              <ul className="mt-6 grid gap-3.5">
                {brandsAll.map((b) => {
                  const won = brandsWon.includes(b);
                  return (
                    <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1">
                      <span className="wrap-text text-sm">
                        {b.label} <span className={`text-xs font-semibold ${won ? "" : "text-muted-foreground"}`}>{won ? "낙찰" : "밀림"}</span>
                      </span>
                      <span className="row-span-2 text-right font-bold tabular-nums">{wk(b.bid ?? 0)}</span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                        <span className={`block h-full rounded-full ${won ? "bg-foreground" : "bg-foreground/25"}`} style={{ width: `${((b.bid ?? 0) / topBid) * 100}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <p className="mb-3 wrap-text font-semibold">기업 낙찰금 {wk(SAMPLE.brandTotal)}원이 가는 곳</p>
              <span className="flex h-5 overflow-hidden rounded-full bg-secondary" role="img" aria-label={SPLIT.map((x) => `${x.k} ${wk(x.v)}원`).join(", ")}>
                {SPLIT.map((x) => (
                  <span key={x.k} className={x.cls} style={{ width: `${(x.v / SAMPLE.brandTotal) * 100}%` }} />
                ))}
              </span>
              <ul className="mt-6 grid gap-3 text-sm">
                {SPLIT.map((x) => (
                  <li key={x.k} className="flex items-start gap-2">
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${x.cls}`} aria-hidden />
                    <span className="min-w-0 flex-1 wrap-text">
                      {x.k} <span className="text-muted-foreground">{x.how}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{wk(x.v)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 wrap-text rounded-2xl bg-secondary px-4 py-3.5 text-sm leading-relaxed">
                동네 마켓 셀러는 자리료 {wk(SAMPLE_RULES.localFee)}원 중 <b>{wk(localPays)}원</b>만, 골목 가게는 <b>0원</b>을 냅니다.
              </p>
            </div>
          </div>
        </figure>
      </Sec>

      {/* 누가 돈을 내나 — 기획(docs/product-plan.md §11)의 세 단계 순서대로. 사장님은 실증 내내 무료 */}
      <Sec n="4" pose="think" title="몇몇 골목에서 먼저 실증하고, 단계별로 서울 전체로 넓혀 갑니다">
        <ol className="grid gap-4 lg:grid-cols-3 lg:gap-5" aria-label="단계별로 돈을 내는 곳">
          {STAGES.map((s, i) => (
            <li key={s.step} className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background tabular-nums">{i + 1}</span>
                <span className="text-xl font-bold">{s.step}</span>
                <span className="text-sm font-semibold text-muted-foreground">{s.when}</span>
              </p>
              <p className="mt-2.5 wrap-text text-sm leading-relaxed text-muted-foreground">{s.where}</p>
              <ul className="mt-5 divide-y divide-border border-t border-border" aria-label={`${s.step} 단계에 돈을 내는 곳`}>
                {s.pay.map((p) => (
                  <li key={p.who} className="flex items-start gap-3 py-4 last:pb-0">
                    <p.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
                        {p.who}
                        {p.first && <span className="rounded-full bg-foreground px-2 py-0.5 text-xs font-semibold text-background">첫 고객</span>}
                      </span>
                      <span className="mt-1 block wrap-text text-sm leading-relaxed text-muted-foreground">{p.what}</span>
                      <span className="mt-1 block wrap-text text-sm font-semibold">{p.how}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <p className="mt-10 wrap-text text-sm leading-relaxed text-muted-foreground">사장님은 약속·동참이 끝까지 무료예요. 리포트 구독은 원하는 가게만 받는 부가 수익입니다.</p>
      </Sec>

      {/* 넓히는 단위 — 가게 몇 곳 → 골목 → 상권 하나. 시기·대상 상권은 위 장의 세 단계에 있다 */}
      <Sec n="5" title="하나의 골목에서 하나의 상권으로">
        {/* 흐름이 보이게 — 단계 카드 셋을 화살표로 잇고, 점(가게) 가운데 켜진 수가 4곳 → 절반 → 전부로 늘어난다 */}
        <ol className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-3">
          {GROW.map((g, i) => (
            <Fragment key={g.step}>
              {i > 0 && (
                <li className="flex items-center justify-center text-muted-foreground" aria-hidden>
                  <ArrowDown className="size-6 md:hidden" />
                  <ArrowRight className="hidden size-7 md:block" />
                </li>
              )}
              <li className="rounded-3xl border border-border bg-card p-5 md:p-6">
                <span className="grid grid-cols-8 gap-1.5" aria-hidden>
                  {Array.from({ length: GROW_DOTS }, (_, d) => (
                    <span key={d} className={cn("aspect-square rounded-full", g.on.includes(d) ? "bg-foreground" : "bg-foreground/12")} />
                  ))}
                </span>
                <span className="mt-4 block text-sm font-semibold text-muted-foreground">
                  {i + 1}단계 · {g.n}
                </span>
                <span className="mt-0.5 block text-2xl font-bold">{g.step}</span>
                <span className="mt-2 block wrap-text leading-relaxed text-muted-foreground">{g.d}</span>
              </li>
            </Fragment>
          ))}
        </ol>
      </Sec>

      <Sec n="ops" pose="watch" title="지금은 해커톤용으로, 실증부터는 공공 서비스로 운영합니다">
        <ArchFigure />

        <h3 className="mt-10 mb-4 text-xl font-bold md:text-2xl">
          단계별 예산 <span className="text-base font-semibold text-muted-foreground">SW사업 대가산정 가이드 · 팀 추정</span>
        </h3>
        {/* 근거 한 줄 — 자세한 출처는 맨 아래 '데이터 출처 · 참고 논문' (2026-12-18 밤 요청으로 줄여 위로 올림) */}
        <p className="-mt-2 mb-4 wrap-text text-xs leading-relaxed text-muted-foreground">
          근거 · KOSA 2026 SW기술자 평균임금 · SW사업 대가산정 가이드(제경비·기술료 상한) · 별밤서울 · 솔라피 문자 단가 · 달빛야장 보도. 인원·개월·클라우드 요금은 발주 전 견적으로 바꿉니다.
        </p>
        {/* 인건비 식 — 가이드 투입공수 방식 그대로 */}
        <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-3xl border border-border bg-card px-5 py-4 text-sm">
          <span className="font-semibold">인건비 =</span>
          {[
            ["M/M", "직무별 투입공수"],
            ["월평균임금", "KOSA 2026 직무별"],
            [`(1 + ${Math.round(OVERHEAD * 100)}%)`, "제경비"],
            [`(1 + ${Math.round(TECH_FEE * 100)}%)`, "기술료"],
          ].map(([v, k], i) => (
            <span key={k} className="flex items-center gap-2">
              {i > 0 && <span className="text-muted-foreground">×</span>}
              <span className="rounded-xl bg-secondary px-2.5 py-1">
                <b className="tabular-nums">{v}</b> <span className="text-muted-foreground">{k}</span>
              </span>
            </span>
          ))}
          <span className="text-muted-foreground">+ 직접경비</span>
        </div>
        {/* 직무별 투입공수 표 */}
        <div className="mb-4 rounded-3xl border border-border bg-card px-4 py-3 sm:px-5">
          <table className="w-full text-sm">
            <caption className="sr-only">단계별 직무 투입공수(M/M)와 KOSA 2026년 적용 월평균임금</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 pr-2 text-left font-semibold">직무 · 월평균임금</th>
                {BUDGET.map((b) => (
                  <th key={b.step} className="w-[3.25rem] py-2 text-right font-semibold sm:w-20">
                    {b.step}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-border">
              {(Object.keys(JOBS) as Role[]).map((r) => (
                <tr key={r}>
                  <td className="py-2 pr-2">
                    <span className="block wrap-text font-semibold">{JOBS[r].name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">월 {money(JOBS[r].month)}원</span>
                  </td>
                  {BUDGET.map((b) => {
                    const m = b.staff.filter((x) => x.role === r).reduce((a, x) => a + mm(x), 0);
                    return (
                      <td key={b.step} className={`py-2 text-right tabular-nums ${m ? "font-semibold" : "text-muted-foreground"}`}>
                        {m || "–"}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="py-2 pr-2 font-bold">합계 M/M</td>
                {BUDGET.map((b) => (
                  <td key={b.step} className="py-2 text-right text-base font-extrabold tabular-nums">
                    {totalMM(b)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          {BUDGET.map((b) => {
            const total = sum(b);
            const rows: Item[] = [{ k: `인건비 ${totalMM(b)} M/M`, won: labor(b), basis: "출처" }, ...b.items];
            return (
              <li key={b.step} className="rounded-3xl border border-border bg-card p-5">
                <p className="text-sm font-semibold text-muted-foreground">
                  {b.when} · {b.scope}
                </p>
                <p className="mt-1 flex items-baseline justify-between gap-3">
                  <span className="text-xl font-bold">{b.step}</span>
                  <span className="text-[32px] leading-10 font-extrabold tracking-tight tabular-nums">{eok1(total)}</span>
                </p>
                <span className="mt-3 flex h-3 overflow-hidden rounded-full bg-secondary" role="img" aria-label={rows.map((i) => `${i.k} ${money(i.won)}원`).join(", ")}>
                  {rows.map((it, j) => (
                    <span key={it.k} className={SHADE[j]} style={{ width: `${(it.won / total) * 100}%` }} />
                  ))}
                </span>
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {rows.map((it, j) => (
                    <li key={it.k} className="flex items-start gap-2">
                      <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${SHADE[j]}`} aria-hidden />
                      <span className="min-w-0 flex-1 wrap-text text-muted-foreground">
                        {it.k}
                      </span>
                      <span className="tabular-nums">{money(it.won)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
        {/* 해마다 비용 vs 들어오는 돈 — 같은 눈금 */}
        <figure className="mt-12 rounded-3xl border border-border bg-card p-5 md:mt-14 md:p-8">
          <figcaption className="mb-4 font-bold">153곳 플랫폼, 해마다</figcaption>
          {[
            { k: "운영비", v: sum(BUDGET[2]), cls: "bg-foreground", t: eok1(sum(BUDGET[2])) },
            { k: "기업 팝업 수수료", v: popupRevenue(), cls: "bg-foreground/50", t: eok1(popupRevenue()) },
            { k: "늘어나는 부가세 (목표)", v: eco.vat, cls: "bg-positive", t: eok(eco.vat) },
          ].map((r) => (
            <div key={r.k} className="mb-3 grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.75rem] items-center gap-3 sm:grid-cols-[11rem_minmax(0,1fr)_4rem]">
              <span className="wrap-text text-sm font-semibold">{r.k}</span>
              <span className="h-4 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${r.k} ${r.t}원`}>
                <span className={`block h-full rounded-full ${r.cls}`} style={{ width: `${(r.v / Math.max(eco.vat, sum(BUDGET[2]))) * 100}%` }} />
              </span>
              <span className="text-right font-bold tabular-nums">{r.t}</span>
            </div>
          ))}
          <p className="mt-4 wrap-text text-sm leading-relaxed text-muted-foreground">
            운영비는 늘어나는 부가세의 약 {Math.round((sum(BUDGET[2]) / eco.vat) * 100)}%이고, 약 {Math.round((popupRevenue() / sum(BUDGET[2])) * 100)}%를 기업 팝업 수수료로 메웁니다(보수적으로 잡아 성립률 {pct(POPUP.litRate)} · 낙찰가 {money(POPUP.bid)}원 · 수수료 {pct(POPUP.fee)}). 확산 단계는 골목당 약 {eok1(sum(BUDGET[1]) / 20)}원입니다. 서울 달빛야장은 6곳에서 2028년 25곳으로 늘리고, 상권마다 최대 {eok(MOONLIGHT)}원을 지원한다고 보도됐습니다.
          </p>
        </figure>
      </Sec>

      <Sec n="7" title="자주 묻는 질문">
        <div className="divide-y divide-border border-y border-border">
          {FAQ.map(([q, ans]) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold md:text-lg [&::-webkit-details-marker]:hidden">
                <span className="wrap-text">{q}</span>
                <Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="max-w-3xl pb-5 wrap-text whitespace-pre-line text-muted-foreground">{ans}</p>
            </details>
          ))}
        </div>
      </Sec>

      {/* 맨 끝 — 쓴 데이터와 참고한 논문·통계·지침. 목록의 근거는 docs/data-sources.md (원문에서 확인한 것만) */}
      <Sec n="8" title="쓴 데이터와 참고한 논문을 모두 밝힙니다">
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
          {REFS.map((g) => (
            <section key={g.h} aria-label={g.h}>
              <h3 className="text-lg font-bold">{g.h}</h3>
              {g.note && <p className="mt-1 wrap-text text-sm leading-relaxed text-muted-foreground">{g.note}</p>}
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {g.items.map((r) => {
                  const body = (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-text font-semibold">{r.t}</span>
                        <span className="mt-0.5 block wrap-text text-sm leading-relaxed text-muted-foreground">{r.d}</span>
                      </span>
                      {r.url && <ExternalLink className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />}
                    </>
                  );
                  return (
                    <li key={r.t}>
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noreferrer" className="press -mx-2 flex min-h-11 items-start gap-3 rounded-lg px-2 py-3 hover:bg-accent">
                          {body}
                        </a>
                      ) : (
                        <div className="flex min-h-11 items-start gap-3 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </Sec>

      <section aria-label="더 보기" className="mx-auto mt-28 grid max-w-6xl gap-3 px-4 md:mt-36 md:grid-cols-2 md:px-6">
        <More to="#/about" icon={Presentation} t="서비스 소개" d="발표 슬라이드" />
        <More to={href("/seoul", room)} icon={Landmark} t="닫히는 골목" d={`서울 ${S.dinner}곳 분석`} />
      </section>

      <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted-foreground md:px-6">
        서울 저녁 외식 상권 {S.dinner}곳 분석 · {demo.meta.quarter} · 서울시 상권분석서비스 (서울 열린데이터광장)
      </p>
    </main>
  );
}

// 골목이 켜지는 네 단계 — 일이 일어나는 순서(2026-12-18 바꿈): 소상공인이 테마로 먼저 켠다 → 시민이 모인다 → 서울시가 활성화된 상권을 선정한다 → 빈 점포에 기업이 들어온다
// (자리 배정 순서는 골목 가게가 먼저, lib/popup.ts)
// 링크 글자는 맨 위 역할 카드의 바로가기 문구(nav.ts `go`)와 같게 둔다
const goText = (key: string) => ROLES.find((r) => r.key === key)?.go ?? "";
export const FLOW: { icon: typeof Store; who: string; what: string; how: string; lit?: boolean; to?: (room: string | null) => string; link?: string }[] = [
  { icon: Store, who: "골목 상인", what: "이벤트 대표 신청", how: `대표 사장님이 합의한 가게를 이벤트·혜택으로 묶어 신청 · ${MIN_TEAMS}곳이면 성립 · 행사 근처면 바로 동참`, lit: true, to: (r) => href("/owner", r), link: goText("owner") },
  { icon: MoonStar, who: "시민", what: "켜진 골목 즐기기", how: "오늘의 이벤트와 늦게까지 여는 가게를 보고, 막차 전에 마지막 주문", to: (r) => href("/tonight", r), link: goText("guest") },
  { icon: Landmark, who: "서울시·자치구", what: "활성화된 상권 선정 · 팝업 공고", how: "사장님들이 켠 상권을 관제에서 보고 골라, 빈 점포와 기간(1주·1달)을 공고", to: (r) => href("/seoul", r, "popup"), link: goText("city") },
  { icon: Building2, who: "기업", what: "공고 보고 입찰 · 부스 열기", how: "빈 점포는 기간 단위, 가게 앞 자리는 그 밤 하루 · 시장가", to: (r) => href("/biz", r), link: goText("biz") },
];

// 서비스 구성도 — 지금(해커톤) · 실증부터(공공 서비스) 두 장. 그림은 scripts/build-arch.mjs가 그린다(npm run arch → public/arch/).
// 넓은 화면은 가로 1920×1080, 폰은 세로로 다시 짠 그림(글자가 읽히게). 내용의 근거: docs/design.md §3 · docs/product-plan.md §13
export const ARCH_IMG = {
  now: {
    label: "지금 · 해커톤",
    h: 4204,
    alt: `지금 구성도. 브라우저(React SPA, three.js, 기기 저장소, 위치)가 Vercel 서울 리전의 정적 파일과 함수 세 개(/api/room, /api/live, /api/events)를 HTTPS로 부른다. 방 상태는 ${POLL_MS / 1000}초마다 다시 묻고 Upstash Redis(도쿄)에 72시간 둔다. 실시간 인구와 행사는 서울 열린데이터광장에서 캐시해 받고, 분기 데이터는 빌드할 때 묶는다. 3D 지도 데이터는 브라우저가 OpenStreetMap과 AWS 지형에서 직접 받는다.`,
  },
  next: {
    label: "실증부터 · 공공 서비스",
    h: 5674,
    alt: "실증부터의 구성도. 사장님·시민 웹, 기업 입찰 콘솔, 자치구 관리자 콘솔이 공공 클라우드(CSAP 보안인증, 국내 리전)의 로드밸런서로 들어온다. 클라우드 안에는 웹·API 서버 두 대, 수집 배치, 실시간 푸시(SSE·웹소켓), 인증·권한이 있고, PostgreSQL·PostGIS, 국내 Redis, 감사 로그에 저장한다. 밖으로는 서울 열린데이터광장, 카드사 매출 데이터, POS·지도 앱, 문자·결제와 잇는다.",
  },
} as const;
const SHADE = ["bg-foreground", "bg-foreground/50", "bg-foreground/25", "bg-foreground/10"];
/** 1억 이상은 "1.5억", 아래는 "900만" */
const money = (v: number) => (v >= 1e8 ? eok1(v) : `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`);
export const eok1 = (v: number) => `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}억`;

// 입찰 예시 (lib/popup.ts) — 기기마다 같은 결과가 나오게 시드 고정
export const SAMPLE = sampleNight();
export const nAlley = SAMPLE.seats.filter((x) => x.who.tier === "alley").length;
export const nLocalWon = SAMPLE.seats.filter((x) => x.who.tier === "local").length;
export const localPays = SAMPLE.seats.find((x) => x.who.tier === "local")?.pays ?? 0;
const brandsAll = SAMPLE_APPLICANTS.filter((a) => a.tier === "brand").sort((a, b) => (b.bid ?? 0) - (a.bid ?? 0));
const brandsWon = SAMPLE.seats.filter((x) => x.who.tier === "brand").map((x) => x.who);
const topBid = brandsAll[0]?.bid ?? 1;
/** 만 원, 소수 한 자리 */
/** 입찰 예시 금액 — 한 밤 예시를 1주(7밤)로 보여 준다 */
export const wk = (v: number) => `${((v * WEEK_NIGHTS) / 1e4).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만`;
export const SPLIT = [
  { k: "빈 점포 사용료·운영", how: "임대인 · 전기 · 청소 · 안전", v: SAMPLE.host, cls: "bg-foreground/25" },
  { k: "상인회 기금", how: "골목 공동 홍보", v: SAMPLE.fund, cls: "bg-foreground/45" },
  { k: "셀러 자리료 보조", how: `${nLocalWon}팀 × ${wk(localPays)}`, v: SAMPLE.subsidy, cls: "bg-foreground/70" },
  { k: "플랫폼 수수료", how: `${Math.round(PLATFORM_FEE * 100)}% · 우리 매출`, v: SAMPLE.platform, cls: "bg-foreground" },
];

// 예상 질문 — 답은 docs/demo-script.md §3 Q&A와 같은 내용을 짧게
const EUL = S.rows.find((r) => r.cd === "3120031");
// 데이터 출처 · 참고 논문 — docs/data-sources.md에 적은 것만 옮긴다(원문에서 확인한 숫자만 계산에 쓴다). 새로 넣으면 그 문서와 소개 슬라이드 '출처' 장도 같이 고친다
type Ref = { t: string; d: string; url?: string };
const REFS: { h: string; note?: string; items: Ref[] }[] = [
  {
    h: "서울 열린데이터광장",
    note: "공공누리 출처 표시. 키 없이 볼 수 있게 서버가 대신 받아 옵니다.",
    items: [
      { t: `서울시 상권분석서비스 — 추정매출 · 점포 · 길단위인구 · 상권 영역 (${demo.meta.quarter})`, d: "사장님 손익 기준값, 닫히는 골목 분석, 상권별 업종 매출" },
      { t: "서울시 실시간 도시데이터 (OA-21285)", d: "오늘 밤 인구 예보, 핫플 121곳 혼잡 · 5분마다" },
      { t: "서울시 문화행사 정보 (OA-15486)", d: "오늘 저녁 행사, 사장님 행사 지역 동참 · 30분마다" },
      { t: "서울교통공사 지하철 막차 · 역 위치 · 노선별 역 순서", d: "집에 가는 막차, 마지막 주문 추천 시각 (2~9호선 355역)" },
      { t: "서울시 버스노선별 정류장별 시간대별 승하차 인원 · 버스정류소 위치정보 (OA-15067)", d: "막차를 놓쳤을 때 심야버스(N버스) 14개 노선" },
      { t: "서울시 야경명소 정보 (OA-22579)", d: "야경 보기 좋은 곳 51곳" },
      { t: "일반 · 휴게음식점 인허가 (종로구)", d: "삼청동 가게 83곳의 위치와 업종" },
    ],
  },
  {
    h: "계산에 쓴 논문",
    items: [
      {
        t: "Koster, H.R.A., Pasidis, I., van Ommeren, J. (2019). Shopping externalities and retail concentration: Evidence from Dutch shopping streets. Journal of Urban Economics 114, 103194.",
        d: `같이 열면 손님이 얼마나 느는가 — 근처 가게 수에 대한 수입 탄력성 ${AGGLO.range}, 그 위쪽 ${AGGLO.elasticity}를 씀`,
        url: "https://doi.org/10.1016/j.jue.2019.103194",
      },
      {
        t: "Gonzalez-Navarro, M., Lee, J., Lee, S. Restricting Large Firms to Protect Small Businesses: Evidence from Retail Operating-Day Restrictions. 워킹페이퍼.",
        d: `옮겨 온 소비 ${pct(DISPLACEMENT.evidence)} — 늘어난 밤 매출에서 먼저 빼고 순증만 계산 (Table 3, 2019 수도권 카드 거래)`,
        url: "https://sujinhome.github.io/assets/papers/LeeSujin_Paper_retail_shopping_day_restriction.pdf",
      },
    ],
  },
  {
    h: "함께 읽은 논문 · 보고서",
    items: [
      {
        t: "Wolinsky, A. (1983). Retail Trade Concentration Due to Consumers' Imperfect Information. Bell Journal of Economics 14(1), 275–282.",
        d: "어디가 열렸는지 모르면 가게가 모여 있을수록 손님이 온다 — '오늘 늦게 여는 가게 공개'의 이론 근거",
        url: "https://ideas.repec.org/a/rje/bellje/v14y1983ispringp275-282.html",
      },
      {
        t: "신지민 · 홍찬영 · 이가인 · 우영진 (2025). 야간경제 활성화를 위한 지역별 수요의 시공간적 분석: 서울시 사례를 중심으로. 한국경제지리학회지 28(1), 52–66.",
        d: "서울의 야간 수요는 지역마다 다르게 모여 있다 — 골목 단위로 보는 이유",
        url: "https://koreascience.or.kr/article/JAKO202512764802401.page",
      },
      {
        t: "양준석 · 김수동 (2019). 대형마트 의무휴업이 중소서비스업체에 미치는 효과: 신용카드매출 데이터를 활용한 분석. 산업조직연구 27(3), 1–26.",
        d: "의무휴업일에 인근 중소서비스업 매출이 약 6.1% 높았다 — 옆 가게로 옮겨 가는 소비",
        url: "https://doi.org/10.36354/KJIO.27.3.1",
      },
      {
        t: "김현아 · 서진형 · 조춘한 · Napel, F.L.C. · 정환 (2022). 대형마트의 의무휴업일이 주변 상권에 미친 영향 — 음식점의 매출 성과를 중심으로. 유통물류연구 9(4), 19–35.",
        d: "인근 음식점의 이용 건수는 늘고 건당 매출은 줄었다",
        url: "https://doi.org/10.22321/jdl2022090402",
      },
      {
        t: "신현재 (2021). 코로나19 사회적 거리두기 정책이 소상공인 매출에 미친 영향 분석: 2차 확산 시기를 중심으로. 중소기업정책연구 6(2), 1–32.",
        d: "거리두기(영업 제한)가 소상공인 매출을 유의하게 줄였다 — 이중차분법",
        url: "https://doi.org/10.23099/jsmep.2021.6.2.1",
      },
      {
        t: "Kim, S., Kim, H. (2022). Structural Relationship between COVID-19, Night-Time Economic Vitality, and Credit-Card Sales. Buildings 12(10), 1606.",
        d: "코로나19 · 야간경제 활력 · 카드 매출의 관계 (영업시간 효과만 따로 추정하지는 않음)",
        url: "https://doi.org/10.3390/buildings12101606",
      },
      {
        t: "Rhee (2024). Assessing the Economic Impact of Covid-19 through a Counterfactual Analysis. East Asian Economic Review 28(1), 69–94.",
        d: "호프 · 주점 매출이 반사실 대비 골목 −5.24% ~ 관광 상권 −27.1%",
        url: "https://doi.org/10.11644/kiep.eaer.2024.28.1.431",
      },
      {
        t: "Rizzica, L., Roma, G., Rovigatti, G. (2020). The effects of shop opening hours deregulation: evidence from Italy. Banca d'Italia Working Paper No. 1281.",
        d: "영업시간 규제를 풀자 소매 고용 약 +3%, 점포 수 약 +2% (매출 순증은 다루지 않음)",
      },
      {
        t: "엄문연 · 조윤경. 쿨한 야간관광도시 서울. 서울연구원.",
        d: "최근 1년 야간활동 경험 78.8% · 1회 평균 지출 74,562원 (서울시 2023년 여론조사 재인용)",
      },
    ],
  },
  {
    h: "통계 · 법령 · 지침",
    items: [
      { t: "한국은행 「2020년 기준년 산업연관표」 작성 결과 (2024)", d: "음식점및숙박서비스 생산유발계수 · 부가가치유발계수", url: "https://eiec.kdi.re.kr/policy/materialView.do?num=250896" },
      { t: "한국은행 「2020년 고용표」 작성 결과 (2024)", d: "음식점 및 숙박 서비스 취업유발계수 — 일자리", url: "https://eiec.kdi.re.kr/policy/materialView.do?num=253220" },
      { t: "부가가치세법 제30조 · 제42조 · 제72조, 지방세법 제69조", d: "부가세율 10% · 의제매입세액 · 지방소비세", url: "https://www.law.go.kr/법령/부가가치세법" },
      { t: "영국 Homes and Communities Agency, Additionality Guide 4판 (2014)", d: "옮겨 온 소비 표준값(중간 50%)과 비교", url: "https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/378177/additionality_guide_2014_full.pdf" },
      { t: "한국인공지능·소프트웨어산업협회 「2026년 적용 SW기술자 평균임금 공표」", d: "운영 예산의 직무별 월평균임금", url: "https://www.sw.or.kr/site/kipa/ex/board/View.do?cbIdx=304&bcIdx=64717&gubun=G" },
      { t: "한국인공지능·소프트웨어산업협회 「SW사업 대가산정 가이드」 2025년 개정판", d: "투입공수 방식 — 제경비 · 기술료", url: "https://www.sw.or.kr/site/kipa/ex/board/View.do?cbIdx=379&bcIdx=63625&gubun=G" },
      { t: "서울시 내 손안에 서울 「즐거움이 빛나는 '별밤서울'」 (2026.8)", d: "달빛야장 2026년 6곳 → 2028년 25곳, 비교용", url: "https://mediahub.seoul.go.kr/archives/2019126" },
      { t: "솔라피 공개 요금", d: "알림 문자(LMS) 한 통 45원", url: "https://solapi.com/msg" },
    ],
  },
  {
    h: "지도 · 3D · 사진 · 그림",
    items: [
      { t: "국토교통부 GIS건물통합정보 (브이월드)", d: "삼청동 3D 건물 1,180동의 윤곽 · 높이 · 구조" },
      { t: "OpenStreetMap — © OpenStreetMap contributors (ODbL)", d: "도로, 핫플 지역 건물, 장소 이름" },
      { t: "AWS Open Data Terrain Tiles", d: "지형 높이" },
      { t: "위키백과 · 위키미디어 공용", d: "핫플 · 야경명소 사진 101장 — 자유 라이선스만, 사진마다 출처 표기" },
      { t: "반디 · 장소 분류 그림", d: "FLUX.1 schnell로 만든 그림 — 실제 사진이 아님. 글꼴 Pretendard (SIL OFL)" },
    ],
  },
];

// 답 안의 \n은 줄바꿈으로 보인다(whitespace-pre-line)
const FAQ: [string, string][] = [
  ["그래서 얼마를 버나요?", "단계마다 돈을 내는 곳이 다릅니다.\n1단계 실증 — 서울시·자치구의 실증 사업비\n2단계 확산 — 자치구 데이터 플랫폼 용역, 기업 팝업 자리 수수료와 효과 리포트, 카드사 제휴\n3단계 플랫폼 — POS·결제 앱 라이선스, 지도 앱 영업 정보 API 이용료\n사장님은 기본 무료이고, 원하는 가게만 리포트를 구독해요."],
  ["첫 고객은 누구인가요?", "서울시·자치구입니다. 사장님들이 이벤트로 묶어 올린 신청을 승인하고, 그렇게 켜진 상권을 골라 빈 점포에 기업 팝업을 공모합니다. 지원과 기업 자리가 손님이 모이는 것이 확인된 골목으로만 가고, 그 집행·성과 관리를 이 화면으로 합니다."],
  ["서울시가 승인해야 문을 여나요?", `네. 대표 사장님을 포함해 ${MIN_TEAMS}곳이 한 이벤트로 모이면 서울시에 신청이 올라가고, 서울시 공무원이 승인하면 그때 손님 화면에 켜집니다.\n실제 사업에서는 참여 업체 조건(업종·위생·영업 신고 등)이 생길 수 있어서, 서울시가 확인한 뒤 공개해요. 승인된 가게는 세금 혜택 대상이 되고, 삼청동 밖 상권은 승인되면 그때 3D 지도가 만들어집니다.\n서울시가 연 행사 지역에 동참하는 가게는 기다리지 않고 바로 켜져요.`],
  ["사장님들이 참여할까요?", `네, 판단할 자료를 충분히 드립니다. 가게가 있는 동만 고르면 이렇게 보여 줘요.\n이 상권이 밤에 열 만한지 — 밤에 남는 사람과 매출로\n몇 시까지 열면 좋을지 — 막차 시각과 시간대별 사람으로\n오늘 열면 얼마 남는지 — 업종 평균 손익으로\n연장영업한 날 수만큼 세금 혜택도 쌓여요(제안 — 세목·폭은 실증 뒤 서울시·자치구와 협의). ${MIN_TEAMS}곳이 모이지 않으면 평소대로 닫으니 손해도 없어요.`],
  ["같이 열면 손님이 정말 느나요?", `근거 논문은 ${AGGLO.source} "Shopping externalities and retail concentration"입니다. 네덜란드 쇼핑거리(카페·식당 16%)에서 근처 가게가 늘면 가게 수입이 오르는 정도(탄력성)가 ${AGGLO.range}였고, 그 위쪽 ${AGGLO.elasticity}를 씁니다 — 4곳이 함께 열면 남은 손님이 쓰는 비율이 혼자일 때의 2배. 서울 저녁 외식 상권 중앙값보다는 오르지 않게 막았습니다.${EUL ? ` 이미 같이 늦게 여는 을지로3가는 밤에도 저녁 매출의 ${pct(EUL.salesRet)}가 남아요.` : ""} 실증에서 가장 먼저 확인할 값입니다.`],
  ["경제 효과 숫자의 출처는요?", `서울시 상권분석서비스 추정매출 (${demo.meta.quarter}) · 한국은행 2020년 기준년 산업연관표·고용표 · 부가가치세법·지방세법 · Gonzalez-Navarro·이재철·이수진 워킹페이퍼(유사 업종 연구)`],
  ["대기업이 골목 상권을 뺏지 않나요?", "팝업은 손님을 끌어오는 앵커일 뿐입니다. 서울시가 사장님들이 켠 상권 가운데서 골라 빈 점포를 1주·1달 단위로 공고하고, 골목 가게가 무조건 먼저(무료), 가게 없이 마켓처럼 장사해 보려는 해당 지역 주민은 추첨·자리료 보조, 기업은 남은 자리만 시장가로 받습니다. 판매보다 체험 중심이고, 방문객을 골목 가게로 안내해요."],
  ["임대료만 오르지 않나요?", "빈 점포는 공고한 기간(1주·1달)만, 가게 앞 자리는 그 밤 하루만 쓰는 자리라 기존 임대차는 건드리지 않습니다. 낙찰가 상한과 한 사업자 연속 낙찰 제한을 둡니다."],
  ["네이버·배민이 하면 끝 아닌가요?", "경쟁자가 아니라 3단계 고객입니다. 핵심은 지도가 아니라 근처 가게들이 이벤트로 함께 여는 신청·매칭과 '오늘 밤 실제 영업' 데이터이고, 지도 앱의 영업시간 오류를 이 데이터로 메웁니다.\n나아가 이들과 연계해 막차 시간에 맞춰 포장 주문까지 받게 하면, 늦게 연 가게의 매출이 더 늘어 경제 활성화로 이어집니다."],
  ["약속을 안 지키면요?", "데모에는 신뢰 장치가 없습니다. 실증에서는 신청 기록과 그 시간대 카드 매출(카드사 제휴)로 실제로 연 가게만 가려 지원과 세금 혜택을 줍니다."],
  ["지원 지역이 아닌 동네는요?", `어느 상권이든 사장님끼리 이벤트로 묶어 신청할 수 있고, 서울시 승인을 거쳐 켜집니다. 서울 저녁 외식 상권 ${S.dinner}곳은 고르는 순간 열리고, 그 상권의 업종 평균으로 손익을 계산합니다. 그렇게 켜진 골목이 붐비면 서울시가 지원 지역으로 선정해 빈 점포에 기업 팝업을 공모해요. 지원금은 지원 지역에만 가지만, ${MIN_TEAMS}곳 이상이 함께 연 가게에는 연장영업한 날 수만큼 세금 혜택을 주자고 제안합니다(제안 — 세목·폭은 실증 뒤 서울시·자치구와 협의).`],
  ["빈 점포 데이터는 있나요?", "아직 없습니다. 상권분석서비스의 개·폐업 수로 후보를 좁히고, 실제 빈 점포는 자치구·상인회 조사로 확인합니다. 그래서 공실 숫자는 쓰지 않았어요."],
  ["운영 비용은 얼마나 드나요?", `SW사업 대가산정 가이드 방식대로 직무별 투입공수(M/M)에 KOSA 2026 직무별 월평균임금을 곱하고 제경비·기술료를 더했습니다. 실증 ${totalMM(BUDGET[0])} M/M ${eok1(sum(BUDGET[0]))}, 확산 1년 ${totalMM(BUDGET[1])} M/M ${eok1(sum(BUDGET[1]))}, 153곳 플랫폼은 해마다 ${totalMM(BUDGET[2])} M/M ${eok1(sum(BUDGET[2]))}입니다. 비용은 가이드 범위의 상한으로 보수적으로 잡았습니다. 늘어나는 부가세의 약 ${Math.round((sum(BUDGET[2]) / eco.vat) * 100)}%이고, 약 ${Math.round((popupRevenue() / sum(BUDGET[2])) * 100)}%를 기업 팝업 수수료로 메웁니다.`],
  ["개인정보는요?", "데모에서는 로그인이 없습니다. 위치는 누른 뒤에만 묻고 서버로 보내지 않으며, 집·상호는 이 기기 안에만 둡니다. 서버에는 가게 ID와 마감 시각, 고른 이벤트·혜택·기간만 보냅니다.\n실증부터는 가입 없이 사장님만 문자 인증을 한 번 하고(휴대폰 번호만 보관), 개인정보 영향평가를 거친 뒤 운영합니다."],
];

// 앵커 팝업 자리 — 색만으로 나누지 않게 아이콘을 함께 (불빛 색은 쓰지 않는다)
export const TIERS = {
  alley: { label: "골목 가게", rule: "무조건 먼저 · 무료", icon: Store, cell: "border border-lit/50 bg-lit-soft text-lit" },
  local: { label: "동네 마켓 셀러", rule: "가게 없는 주민 · 구 안에서 추첨 · 일부 보조", icon: Users, cell: "border border-foreground/25 bg-foreground/12 text-foreground" },
  brand: { label: "기업", rule: "남은 자리 · 시장가", icon: Building2, cell: "border border-border bg-card text-muted-foreground" },
} as const;

// 단계별로 돈을 내는 곳 — docs/product-plan.md §11 표. 소개 슬라이드 11장(돈·단계)이 이 표를 그대로 읽는다
type Payer = { icon: typeof Store; who: string; what: string; how: string; first?: true };
export const STAGES: { step: string; when: string; where: string; pay: Payer[] }[] = [
  {
    step: "실증",
    when: "2027 봄",
    where: "우수 후보 골목 · 2주",
    pay: [
      { icon: Landmark, who: "서울시·자치구", what: "먼저 우수 후보 골목에서 2주 동안 효과 확인", how: "실증 사업", first: true },
      { icon: Store, who: "사장님", what: "약속 · 동참 · 손익 계산", how: "무료" },
    ],
  },
  {
    step: "확산",
    when: "2027 하반기",
    where: "점수 높은 닫히는 골목부터",
    pay: [
      { icon: Landmark, who: "자치구", what: "닫히는 골목 분석 · 야간 지원금 성과 관리", how: "데이터 플랫폼 용역" },
      { icon: Building2, who: "기업 브랜드", what: "빈 점포 · 가게 앞 팝업 자리 입찰", how: "자리 수수료 · 효과 리포트" },
      { icon: CreditCard, who: "카드사", what: "켜진 골목 야간 캐시백 · 매출 변화 분석", how: "제휴" },
    ],
  },
  {
    step: "플랫폼",
    when: "2028~",
    where: "서울 전체 · 닫히는 골목 모두",
    pay: [
      { icon: Smartphone, who: "POS·결제 앱", what: "사장님 앱 속 '같이 연장' 버튼", how: "라이선스 · 연동 수수료" },
      { icon: MapPin, who: "지도 앱", what: "오늘 밤 실제 영업 정보", how: "API 이용료" },
      { icon: Store, who: "사장님", what: "기본 무료 · 주간 예측 리포트", how: "원하는 가게만 월 구독" },
    ],
  },
];

// 넓히는 단위 — 가게 몇 곳이 골목을 켜고, 골목이 이어져 상권 하나가 된다. 점포 수는 상권분석서비스(demo.alley.storesFood)
/** 단계 카드의 점 수 (8 × 3) — 점 하나가 가게 하나 */
export const GROW_DOTS = 24;
export const GROW = [
  { n: `가게 ${MIN_TEAMS}곳`, step: "골목 하나", d: `대표 사장님이 ${MIN_TEAMS}곳을 이벤트로 묶어 신청하면 그 골목이 켜집니다`, on: [9, 10, 11, 12] },
  { n: "가게에서 가게로", step: "옆 골목까지", d: `켜진 가게가 늘수록 남은 손님이 더 씁니다. ${MIN_TEAMS}곳이 함께 열면 혼자일 때의 2배`, on: [1, 2, 3, 4, 9, 10, 11, 12, 13, 17, 18, 19] },
  { n: "상권 전체", step: "상권 하나", d: "상권 전체를 밤에도 여는 상권으로 만드는 것이 목표입니다", on: Array.from({ length: GROW_DOTS }, (_, i) => i) },
];

/** " · "로 이은 글을 구절 단위로 줄바꿈한다 — 좁은 칸에서 "구 / 안에서 추첨"처럼 구절 가운데가 끊기거나 줄이 "·"로 시작하지 않게.
 * 구절 하나가 칸보다 길면 그 안에서는 평소처럼(어절 단위) 넘어간다. 띄어쓰기 없는 "·"(예: 이벤트·혜택) 자리에서는 끊지 않는다 (2026-12-19) */
/** 긴 문장용 — 줄이 "·"로 시작하지 않게 "·"를 앞 낱말에 붙이고, 띄어쓰기 없는 "·"(예: 이벤트·혜택)에서는 끊지 않는다. 구절 단위로 끊는 Phrases는 짧은 구절에만 쓴다 */
const dots = (t: string) => t.replace(/(\S)·(\S)/g, "$1\u2060·\u2060$2").replaceAll(" · ", "\u00A0· ");

function Phrases({ t }: { t: string }) {
  const parts = t.split(" · ");
  return (
    <>
      {parts.map((x, i) => (
        <Fragment key={i}>
          <span className="inline-block">
            {x.replaceAll("·", "\u2060·\u2060")}
            {i < parts.length - 1 && " ·"}
          </span>
          {i < parts.length - 1 && " "}
        </Fragment>
      ))}
    </>
  );
}

/** lead는 장 제목 바로 위에 가운데로 크게 두는 한마디(예: HOW?). wide는 두 줄로 끊어 쓴 긴 제목이 세 줄로 넘어가지 않게 제목 칸을 넓힌다. pose를 주면 제목 오른쪽에 반디를 머리 장식으로 둔다 — 한 화면에 하나만 보이게 이웃한 장에는 주지 않는다 (design-system.md §2.2) */
function Sec({ n, title, pose, wide, lead, children }: { n: string; title: ReactNode; pose?: Pose; wide?: boolean; lead?: string; children: ReactNode }) {
  const id = `sec-${n}`;
  return (
    <section aria-labelledby={id} className="mx-auto mt-40 max-w-6xl px-4 md:mt-56 md:px-6">
      {lead && <p className="mb-24 text-center text-[64px] leading-none font-extrabold tracking-[-0.04em] sm:text-[96px] md:mb-36 lg:text-[128px]">{lead}</p>}
      <div className="mb-9 flex items-end justify-between gap-4 md:mb-12">
        <h2 id={id} className={cn("min-w-0 wrap-text text-[26px] leading-snug font-bold tracking-tight md:text-[36px] md:leading-tight", wide ? "max-w-4xl" : "max-w-3xl")}>
          {title}
        </h2>
        {pose && <Mascot pose={pose} className="w-16 shrink-0 sm:w-20 md:w-24" />}
      </div>
      {children}
    </section>
  );
}

/** 구성도의 상자 하나 — 굵은 이름·설명은 실증부터, 흐린 줄은 지금(해커톤) */
/** 구성도 두 장 — 탭으로 고르고, 누르면 큰 그림(새 창) */
function ArchFigure() {
  const [v, setV] = useState<keyof typeof ARCH_IMG>("now");
  const a = ARCH_IMG[v];
  return (
    <figure className="rounded-3xl border border-border bg-card p-3 md:p-5">
      <div role="group" aria-label="구성도 고르기" className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1 sm:max-w-md">
        {(Object.keys(ARCH_IMG) as (keyof typeof ARCH_IMG)[]).map((k) => (
          <button key={k} type="button" aria-pressed={v === k} onClick={() => setV(k)} className={cn("press min-h-11 rounded-full px-3 text-sm font-semibold wrap-text", v === k ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
            {ARCH_IMG[k].label}
          </button>
        ))}
      </div>
      <a href={`/arch/${v}.png`} target="_blank" rel="noreferrer noopener" className="press block overflow-hidden rounded-2xl border border-border">
        <picture>
          <source media="(min-width: 768px)" srcSet={`/arch/${v}.png`} width={1920} height={1080} />
          <img key={v} src={`/arch/${v}-m.png`} width={1200} height={a.h} alt={a.alt} loading="lazy" decoding="async" className="h-auto w-full" />
        </picture>
        <span className="sr-only">(새 창에서 크게 보기)</span>
      </a>
      <figcaption className="mt-4 wrap-text text-sm leading-relaxed text-muted-foreground">그림을 누르면 크게 볼 수 있어요. 개인정보는 영향평가를 거친 뒤 운영합니다.</figcaption>
    </figure>
  );
}

function Bar({ label, v, className }: { label: string; v: number; className: string }) {
  return (
    <div className="mb-3 grid grid-cols-[2.5rem_minmax(0,1fr)_3rem] items-center gap-3">
      <span className="text-sm font-semibold">{label}</span>
      <span className="h-4 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${label} ${pct(v)} 남음`}>
        <span className={`block h-full rounded-full ${className}`} style={{ width: `${Math.max(3, Math.min(100, v * 100))}%` }} />
      </span>
      <span className="text-right text-xl font-extrabold tabular-nums">{pct(v)}</span>
    </div>
  );
}

function Node({ icon: Icon, t, d, lit = false }: { icon: typeof Store; t: string; d: string; lit?: boolean }) {
  return (
    <li className="flex items-center gap-4 sm:flex-col sm:text-center">
      <span className={`flex size-16 shrink-0 items-center justify-center rounded-full md:size-20 ${lit ? "bg-lit text-lit-foreground shadow-[0_0_40px_var(--lit-soft)]" : "bg-secondary"}`}>
        <Icon className="size-7 md:size-9" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block wrap-text text-lg font-bold md:text-xl">{t}</span>
        <span className="block wrap-text text-sm text-muted-foreground">{d}</span>
      </span>
    </li>
  );
}

/** 흐름 칸 사이 화살표 — 넓은 화면은 오른쪽, 좁은 화면은 아래. 칸 경계에 걸쳐 둔다 */
function StepArrow() {
  return (
    <span className="absolute -bottom-[22px] left-11 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-background text-muted-foreground lg:top-[42px] lg:-right-[22px] lg:bottom-auto lg:left-auto lg:translate-x-0" aria-hidden>
      <ChevronDown className="size-4 lg:hidden" />
      <ChevronRight className="hidden size-4 lg:block" />
    </span>
  );
}

function FlowArrow() {
  return (
    <li className="hidden pt-6 sm:block md:pt-8" aria-hidden>
      <ArrowRight className="size-6 text-muted-foreground" />
    </li>
  );
}

function Stat({ v, k }: { v: string; k: string }) {
  return (
    <div className="border-t border-border py-4 last:col-span-2 md:last:col-span-1">
      <p className="wrap-text text-[30px] leading-10 font-extrabold tracking-tight tabular-nums md:text-[44px] md:leading-[52px]">{v}</p>
      <p className="mt-1 wrap-text text-sm text-muted-foreground">{k}</p>
    </div>
  );
}

function More({ to, icon: Icon, t, d }: { to: string; icon: typeof Store; t: string; d: string }) {
  return (
    <a href={to} className="lift press flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 hover:border-foreground/30">
      <Icon className="size-6 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{t}</span>
        <span className="block wrap-text text-sm text-muted-foreground">{d}</span>
      </span>
    </a>
  );
}
