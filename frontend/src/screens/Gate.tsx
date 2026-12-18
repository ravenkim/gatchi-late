// 대문 — 맨 위에 역할 세 문(그 역할의 기능 칩 포함), 그 아래로 이 사업의 기획 설명
//   문제 → 해결 → 네 단계 흐름 → 앵커 팝업 → 누가 돈을 내나 → 운영 계획 → 서비스 구성·예산 → 경제 효과 → 자주 묻는 질문 → 더 보기
// 꾸밈 규칙(Taste Skill 원칙을 손으로 적용): 장마다 큰 제목 한 줄 + 그림 하나. 번호·눈썹 글씨·긴 문단을 쓰지 않고, 문제 장에서 크기를 한 번 크게 바꾼다
// 메뉴 지도는 src/app/nav.ts 한 곳. 숫자는 demo.json(상권분석서비스 분석)·lib/model.ts에서 읽는다 — 슬라이드와 같은 함수
import { ArrowRight, Building2, CreditCard, Handshake, Info, Landmark, MapPin, MoonStar, Plus, Presentation, Smartphone, Store, Users } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import Aurora from "@/components/Aurora";
import BlurText from "@/components/BlurText";
import CountUp from "@/components/CountUp";
import SpotlightCard from "@/components/SpotlightCard";
import { Mascot } from "@/app/Mascot";
import { ROLES } from "@/app/nav";
import { PLATFORM_FEE, SAMPLE_APPLICANTS, SAMPLE_RULES, sampleNight } from "@/lib/popup";
import { BUDGET, type Item, labor, mm, MOONLIGHT, OVERHEAD, POPUP, popupRevenue, type Role, ROLES as JOBS, sum, TECH_FEE, totalMM } from "@/lib/budget";
import { MIN_TEAMS, resolve } from "@/lib/match";
import { DISPLACEMENT, economy, netOf, pct } from "@/lib/model";
import { demo } from "@/store";
import { href, POLL_MS, useSync } from "@/sync";
import { useReducedMotion, useTheme } from "@/theme";

const cardVars = { "--spotlight-card-surface": "var(--card)", "--spotlight-card-border": "var(--border)", "--spotlight-card-shadow": "none" } as CSSProperties;
const S = demo.seoul;
const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;
const SC = S.rows.find((r) => r.cd === demo.alley.cd);
const net = netOf(S.missedYear, DISPLACEMENT.evidence);
const eco = economy(net, demo.model.foodCostRate);

export function Gate({ room }: { room: string | null }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const sync = useSync();
  const lit = resolve(sync.pledges).size;

  return (
    <main className="relative isolate overflow-hidden pb-6">
      {theme.id !== "contrast" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden>
          <Aurora colorStops={theme.aurora} amplitude={0.8} blend={0.6} speed={0.4} lightMode={!!theme.light} paused={still} />
        </div>
      )}

      <section className="relative mx-auto max-w-6xl px-4 pt-10 pb-6 md:px-6 md:pt-12 md:pb-8">
        <Mascot pose="wave" eager className="enter-3 absolute top-14 right-2 w-24 drop-shadow-[0_0_32px_var(--lit-soft)] sm:w-32 md:top-8 md:right-6 md:w-44" />
        <p className="enter inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-sm font-medium text-muted-foreground backdrop-blur">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-lit opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-lit" />
          </span>
          오늘 밤 삼청동{" "}
          <b className="text-foreground tabular-nums">
            <CountUp to={lit} duration={1.2} />곳
          </b>{" "}
          켜짐
        </p>
        <h1 className="mt-4 text-5xl leading-[1.05] font-extrabold tracking-[-0.04em] md:text-6xl">
          <BlurText text="같이 늦게" animateBy="letters" delay={60} trigger="load" className="inline-flex" />
        </h1>
        <p className="enter-2 mt-3 max-w-xl pr-24 text-lg text-muted-foreground sm:pr-0 md:text-xl">
          혼자 열면 손해, <span className="font-semibold text-lit">같이 열면</span> 골목이 켜져요.
        </p>
      </section>

      {/* 맨 위 — 세 역할로 바로 가기 */}
      <section aria-label="누가 쓰나 — 할 수 있는 것" className="mx-auto grid max-w-6xl gap-3 px-4 md:gap-4 md:px-6 lg:grid-cols-3">
        {ROLES.map((r, i) => (
          <SpotlightCard
            key={r.key}
            spotlightColor="var(--lit)"
            intensity={0.22}
            theme={theme.light ? "light" : "dark"}
            className={`h-full border-0 p-5 md:p-6 enter${i ? `-${Math.min(i + 1, 3)}` : ""}`}
            style={cardVars}
          >
            <a href={href(r.path, room)} className="press group -m-2 flex items-center gap-4 rounded-2xl p-2 focus-visible:outline-offset-2">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-foreground transition-colors group-hover:bg-foreground group-hover:text-background">
                <r.icon className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-bold tracking-tight md:text-2xl">{r.label}</span>
                <span className="mt-0.5 block text-[15px] text-muted-foreground wrap-text">{r.line}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-[3px] group-hover:text-foreground" aria-hidden />
            </a>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${r.label} 기능`}>
              {r.tabs.map((t) => (
                <li key={t.label}>
                  <a
                    href={href(t.path, room, t.id)}
                    title={t.hint}
                    className="press flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background/40 px-3.5 text-sm font-semibold hover:border-foreground/30 hover:bg-accent"
                  >
                    <t.icon className="size-4 text-muted-foreground" aria-hidden />
                    {t.label}
                  </a>
                </li>
              ))}
            </ul>
          </SpotlightCard>
        ))}
      </section>

      <aside aria-label="이 화면 안내" className="mx-auto mt-3 max-w-6xl px-4 md:mt-4 md:px-6">
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-4 py-3 backdrop-blur md:px-5">
          <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="wrap-text text-[15px] text-muted-foreground">
            <b className="font-semibold text-foreground">이 첫 화면은 해커톤 심사용이에요.</b> 세 역할을 한곳에서 둘러보게 모아 두었어요. 실제 서비스에서는{" "}
            <b className="font-semibold text-foreground">일반 사용자 · 사장님 · 서울시 공무원</b>이 각자 자기 역할의 화면만 따로 보게 됩니다.
          </p>
        </div>
      </aside>

      {/* 아래 — 사업 설명. 장마다 큰 제목 한 줄 + 그림 하나 */}
      <Sec n="1" title="사람은 남는데, 가게는 일찍 꺼집니다">
        <div className="grid items-end gap-10 md:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="text-[56px] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-[88px] lg:text-[112px]">
              {eok(S.missedYear)}
              <span className="ml-1 text-[28px] tracking-normal sm:text-[40px]">원</span>
            </p>
            <p className="mt-3 wrap-text text-muted-foreground">닫히는 골목 {S.closed}곳이 해마다 놓치는 밤 매출 (추정)</p>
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

      <Sec n="2" title={`${MIN_TEAMS}곳이 모이면, 골목이 켜집니다`}>
        <ol className="grid items-start gap-6 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:gap-3">
          <Node icon={Store} t="약속" d="오늘 열면 얼마 남는지 보고 누르기" />
          <FlowArrow />
          <Node icon={Handshake} t={`${MIN_TEAMS}곳이면 성립`} d="안 모이면 평소대로" lit />
          <FlowArrow />
          <Node icon={MoonStar} t="켜진 골목 공개" d="손님은 늦게까지 여는 곳만" />
        </ol>
        <p className="mt-6 wrap-text text-sm leading-6 text-muted-foreground">
          서울시·자치구 행사가 열리는 날, 그 근처 가게는 기다리지 않아도 돼요. <b className="text-foreground">&lsquo;나도 동참&rsquo;</b>을 누르면 바로 켜져요.
        </p>
      </Sec>

      <Sec n="flow" title="서울시가 고르고, 기업이 열고, 상인이 켜고, 시민이 즐깁니다">
        <ol className="grid gap-0 lg:grid-cols-4 lg:gap-4" aria-label="골목이 켜지는 네 단계">
          {FLOW.map((f, i) => (
            <li key={f.who} className="relative flex gap-4 pb-8 last:pb-0 lg:flex-col lg:gap-3 lg:pb-0">
              {/* 이어지는 선 — 모바일은 세로, PC는 가로 */}
              {i < FLOW.length - 1 && (
                <>
                  <span className="absolute top-16 bottom-0 left-8 w-0.5 -translate-x-1/2 bg-border lg:hidden" aria-hidden />
                  <span className="absolute top-8 left-16 hidden h-0.5 w-[calc(100%-4rem+1rem)] bg-border lg:block" aria-hidden />
                  <ArrowRight className="absolute top-[22px] -right-[18px] hidden size-5 text-muted-foreground lg:block" aria-hidden />
                </>
              )}
              <span className={`relative flex size-16 shrink-0 items-center justify-center rounded-full ${f.lit ? "bg-lit text-lit-foreground shadow-[0_0_40px_var(--lit-soft)]" : "border border-border bg-card"}`}>
                <f.icon className="size-7" aria-hidden />
                <span className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background tabular-nums">{i + 1}</span>
              </span>
              <span className="min-w-0 pt-1 lg:pt-0">
                <span className="block text-sm font-semibold text-muted-foreground">{f.who}</span>
                <span className="block wrap-text text-lg font-bold md:text-xl">{f.what}</span>
                <span className="mt-1 block wrap-text text-sm text-muted-foreground">{f.how}</span>
                {f.to && (
                  <a href={f.to(room)} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4">
                    {f.link} <ArrowRight className="size-4" aria-hidden />
                  </a>
                )}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-6 wrap-text text-sm text-muted-foreground">그림은 일이 일어나는 순서예요. 자리를 고르는 차례는 골목 가게가 무조건 먼저입니다.</p>
      </Sec>

      <Sec n="3" title="빈 점포는, 골목 가게부터 팝업 자리로">
        <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="mb-4 text-sm font-semibold text-muted-foreground">연장영업 가게가 켜진 밤에만 열리는 6자리 (예시)</p>
            <ul className="grid grid-cols-6 gap-1.5 sm:gap-2.5" aria-label="자리 6개 — 골목 가게 2, 동네 2, 기업 2">
              {(["alley", "alley", "local", "local", "brand", "brand"] as const).map((t, i) => {
                const T = TIERS[t];
                return (
                  <li key={i} className={`flex aspect-[3/4] items-center justify-center rounded-xl sm:rounded-2xl ${T.cell}`}>
                    <T.icon className="size-5 sm:size-7" aria-hidden />
                  </li>
                );
              })}
            </ul>
            <ul className="mt-5 grid gap-3 sm:grid-cols-3">
              {(Object.keys(TIERS) as (keyof typeof TIERS)[]).map((t, i) => {
                const T = TIERS[t];
                return (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${T.cell}`}>
                      <T.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold">
                        {i + 1}. {T.label}
                      </span>
                      <span className="block wrap-text text-sm text-muted-foreground">{T.rule}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 md:p-6">
            <Mascot pose="cheer" className="w-20 shrink-0 sm:w-24" />
            <div className="min-w-0">
              <p className="wrap-text text-lg font-bold">기업이 낸 자리료로 동네 가게가 문을 엽니다</p>
              <a href={href("/seoul", room, "popup")} className="press mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background">
                배정 해 보기 <ArrowRight className="size-4" aria-hidden />
              </a>
            </div>
          </div>
        </div>
        {/* 입찰 예시 — lib/popup.ts sampleNight, 숫자는 계산 결과 그대로 */}
        <figure className="mt-8 rounded-3xl border border-border bg-card p-5 md:p-6">
          <figcaption className="wrap-text">
            <span className="text-lg font-bold">입찰 예시 · 삼청동, 가게가 켜진 금요일 밤 {SAMPLE_RULES.slots}자리</span>
            <span className="block text-sm text-muted-foreground">신청자·입찰가는 예시, 나누는 비율은 가정</span>
          </figcaption>
          <div className="mt-5 grid gap-8 lg:grid-cols-2">
            <div>
              <p className="mb-3 wrap-text font-semibold">
                골목 가게 {nAlley}곳이 먼저 자리를 잡고, 남은 {SAMPLE_RULES.slots - nAlley}자리를 동네와 기업이 반씩
              </p>
              <ul className="grid gap-2 text-sm">
                <li className="wrap-text">
                  <b>동네</b> <span className="text-muted-foreground">종로구 신청 {nLocalApply}곳 중 추첨 {nLocalWon}곳 · 마포구 {SAMPLE.outside.length}곳은 대상 아님</span>
                </li>
                <li className="wrap-text">
                  <b>기업</b> <span className="text-muted-foreground">{brandsAll.length}곳이 시장가 입찰, 높은 {brandsWon.length}곳 낙찰</span>
                </li>
              </ul>
              <ul className="mt-4 grid gap-2.5">
                {brandsAll.map((b) => {
                  const won = brandsWon.includes(b);
                  return (
                    <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-3 gap-y-1">
                      <span className="wrap-text text-sm">
                        {b.label} <span className={`text-xs font-semibold ${won ? "" : "text-muted-foreground"}`}>{won ? "낙찰" : "밀림"}</span>
                      </span>
                      <span className="row-span-2 text-right font-bold tabular-nums">{man(b.bid ?? 0)}</span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                        <span className={`block h-full rounded-full ${won ? "bg-foreground" : "bg-foreground/25"}`} style={{ width: `${((b.bid ?? 0) / topBid) * 100}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <p className="mb-3 wrap-text font-semibold">기업 낙찰금 {man(SAMPLE.brandTotal)}원이 가는 곳</p>
              <span className="flex h-5 overflow-hidden rounded-full bg-secondary" role="img" aria-label={SPLIT.map((x) => `${x.k} ${man(x.v)}원`).join(", ")}>
                {SPLIT.map((x) => (
                  <span key={x.k} className={x.cls} style={{ width: `${(x.v / SAMPLE.brandTotal) * 100}%` }} />
                ))}
              </span>
              <ul className="mt-4 grid gap-2 text-sm">
                {SPLIT.map((x) => (
                  <li key={x.k} className="flex items-start gap-2">
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${x.cls}`} aria-hidden />
                    <span className="min-w-0 flex-1 wrap-text">
                      {x.k} <span className="text-muted-foreground">{x.how}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{man(x.v)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 wrap-text rounded-2xl bg-secondary px-4 py-3 text-sm">
                동네 가게는 자리료 {man(SAMPLE_RULES.localFee)}원 중 <b>{man(localPays)}원</b>만, 골목 가게는 <b>0원</b>을 냅니다.
              </p>
            </div>
          </div>
        </figure>
      </Sec>

      <Sec n="4" title="돈을 내는 곳은 여섯입니다">
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
          {PAYERS.map((p) => (
            <li key={p.who} className="rounded-3xl border border-border bg-card p-4 md:p-5">
              <p.icon className="size-6 text-muted-foreground" aria-hidden />
              <p className="mt-3 wrap-text font-bold">{p.who}</p>
              {p.first && <p className="text-xs font-semibold text-muted-foreground">첫 고객</p>}
              <p className="mt-0.5 wrap-text text-sm text-muted-foreground">{p.what}</p>
            </li>
          ))}
        </ul>
      </Sec>

      <Sec n="5" title={`두 골목에서 시작해 ${S.closed}곳으로`}>
        <ol className="relative grid gap-6 sm:grid-cols-3 sm:gap-4">
          <span className="absolute top-[11px] right-[16%] left-[16%] hidden h-0.5 bg-border sm:block" aria-hidden />
          {STAGES.map((s) => (
            <li key={s.step} className="relative flex gap-4 sm:flex-col sm:items-center sm:gap-3 sm:text-center">
              <span className="mt-0.5 size-6 shrink-0 rounded-full border-4 border-background bg-foreground sm:mt-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-muted-foreground">{s.when}</span>
                <span className="block text-xl font-bold">{s.step}</span>
                <span className="block wrap-text text-muted-foreground">{s.where}</span>
              </span>
            </li>
          ))}
        </ol>
      </Sec>

      <Sec n="ops" title="지금은 해커톤용으로, 실증부터는 공공 서비스로 운영합니다">
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="hidden grid-cols-[9rem_1fr_2rem_1.3fr] gap-3 border-b border-border px-5 py-3 text-sm font-semibold text-muted-foreground md:grid">
            <span />
            <span>지금 · 해커톤</span>
            <span />
            <span className="text-foreground">실증부터 · 공공 사업</span>
          </div>
          <ul className="divide-y divide-border">
            {OPS.map(([k, now, next]) => (
              <li key={k} className="grid gap-1 px-4 py-3.5 md:grid-cols-[9rem_1fr_2rem_1.3fr] md:items-center md:gap-3 md:px-5">
                <span className="text-sm font-semibold">{k}</span>
                <span className="wrap-text text-sm text-muted-foreground">
                  <span className="md:hidden">지금 · </span>
                  {now}
                </span>
                <ArrowRight className="hidden size-4 text-muted-foreground md:block" aria-hidden />
                <span className="wrap-text font-semibold">
                  <span className="text-sm font-normal text-muted-foreground md:hidden">공공 사업 · </span>
                  {next}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <h3 className="mt-10 mb-4 text-xl font-bold md:text-2xl">
          단계별 예산 <span className="text-base font-semibold text-muted-foreground">SW사업 대가산정 가이드 · 팀 추정</span>
        </h3>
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
                        {it.basis === "가정" && <span className="text-xs"> (가정)</span>}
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
        <figure className="mt-8 rounded-3xl border border-border bg-card p-5 md:p-6">
          <figcaption className="mb-4 font-bold">153곳 플랫폼, 해마다</figcaption>
          {[
            { k: "운영비", v: sum(BUDGET[2]), cls: "bg-foreground", t: eok1(sum(BUDGET[2])) },
            { k: "기업 팝업 수수료 (가정)", v: popupRevenue(), cls: "bg-foreground/50", t: eok1(popupRevenue()) },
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
          <p className="mt-2 wrap-text text-sm text-muted-foreground">
            운영비는 늘어나는 부가세의 약 {Math.round((sum(BUDGET[2]) / eco.vat) * 100)}%이고, 약 {Math.round((popupRevenue() / sum(BUDGET[2])) * 100)}%를 기업 팝업 수수료로 메웁니다(보수적으로 잡아 성립률 {pct(POPUP.litRate)} · 낙찰가 {money(POPUP.bid)}원 · 수수료 {pct(POPUP.fee)}, 가정). 확산 단계는 골목당 약 {eok1(sum(BUDGET[1]) / 20)}원입니다. 서울 달빛야장은 6곳에서 2028년 25곳으로 늘리고, 상권마다 최대 {eok(MOONLIGHT)}원을 지원한다고 보도됐습니다.
          </p>
        </figure>
        <p className="mt-3 wrap-text text-xs text-muted-foreground">
          근거 · 한국인공지능·소프트웨어산업협회 「2026년 적용 SW기술자 평균임금 공표」(2025.12.19, 직무별 월평균임금) · 같은 협회 「SW사업 대가산정 가이드」 2025년 개정판 표1-4(제경비 144~154%, 기술료 20~40% — 보수적으로 상한 사용) · 서울시 '별밤서울'(내 손안에 서울 2026.8, 달빛야장 2028년 25곳) · 솔라피 공개 단가(문자 LMS 45원). 달빛야장 상권당 20억 원은 보도(머니투데이 2026.9). 직무·인원·개월, 공공 클라우드 요금, 영향평가 비용은 가정 — 발주 전 견적과 기능점수 산정으로 바꿉니다.
        </p>
      </Sec>

      <Sec n="6" title="옮겨 온 소비를 빼고도, 세금과 일자리가 늘어납니다">
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-3">
          <Stat v={`${eok(eco.vat)}원`} k="부가세 · 해마다" />
          <Stat v={`${Math.round(eco.jobs).toLocaleString("ko-KR")}명`} k="일자리" />
          <Stat v={`${eok(net)}원`} k="순증 밤 매출 · 해마다" />
        </div>
        <p className="mt-3 wrap-text text-xs text-muted-foreground">
          한국은행 2020 산업연관표·고용표 · 옮겨 온 소비 {pct(DISPLACEMENT.evidence)}를 먼저 뺌(유사 업종 연구, 가정)
        </p>
      </Sec>

      <Sec n="7" title="자주 묻는 질문">
        <div className="divide-y divide-border border-y border-border">
          {FAQ.map(([q, ans]) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold md:text-lg [&::-webkit-details-marker]:hidden">
                <span className="wrap-text">{q}</span>
                <Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="max-w-3xl pb-5 wrap-text text-muted-foreground">{ans}</p>
            </details>
          ))}
        </div>
      </Sec>

      <section aria-label="더 보기" className="mx-auto mt-16 grid max-w-6xl gap-3 px-4 md:mt-20 md:grid-cols-2 md:px-6">
        <More to="#/about" icon={Presentation} t="서비스 소개" d="발표 슬라이드" />
        <More to={href("/seoul", room)} icon={Landmark} t="닫히는 골목" d={`서울 ${S.dinner}곳 분석`} />
      </section>

      <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted-foreground md:px-6">
        서울 저녁 외식 상권 {S.dinner}곳 분석 · {demo.meta.quarter} · 서울시 상권분석서비스 (서울 열린데이터광장)
      </p>
    </main>
  );
}

// 골목이 켜지는 네 단계 — 일이 일어나는 순서 (자리 배정 순서는 골목 가게가 먼저, lib/popup.ts)
const FLOW: { icon: typeof Store; who: string; what: string; how: string; lit?: boolean; to?: (room: string | null) => string; link?: string }[] = [
  { icon: Landmark, who: "서울시·자치구", what: "열 골목 고르기", how: "그래프에서 놓친 밤 매출 · 근처 행사 기준으로", to: (r) => href("/seoul", r), link: "닫히는 골목" },
  { icon: Building2, who: "기업", what: "팝업 입찰 · 부스 열기", how: "가게가 켜진 밤의 빈 점포를 시장가로", to: (r) => href("/seoul", r, "popup"), link: "팝업 자리" },
  { icon: Store, who: "골목 상인", what: "'반디 불 밝히기' 신청", how: `${MIN_TEAMS}곳이 모이면 성립 · 행사 근처면 바로 동참`, lit: true, to: (r) => href("/owner", r), link: "약속하기" },
  { icon: MoonStar, who: "시민", what: "켜진 골목 즐기기", how: "오늘 늦게까지 여는 가게를 보고, 막차 전에 마지막 주문", to: (r) => href("/tonight", r), link: "오늘 밤" },
];

// 서비스 구성 — 지금(해커톤) → 실증부터(공공 사업). 자세히: docs/product-plan.md §13 · docs/design.md §3
const OPS: [string, string, string][] = [
  ["서버", "Vercel 함수 3개 (서울 리전)", "공공 클라우드(보안인증 CSAP, 국내 리전) — 웹·API 서버 두 대로 이중화"],
  ["저장", "Upstash Redis(도쿄) — 시연 방만 72시간 보관", "PostgreSQL·PostGIS — 가게·약속·성립·입찰 이력 보관, 매일 백업"],
  ["실시간", `${POLL_MS / 1000}초마다 다시 묻기`, "서버가 바뀐 것만 밀어 주기 + Redis(국내)"],
  ["데이터 수집", "빌드할 때 열린데이터를 JSON으로 묶음", "매일·분기 자동 수집 배치, 수집 실패 알림"],
  ["사장님 확인", "없음 (데모 — 누구나 약속 가능)", "문자 인증 한 번, 가입 없이 · 휴대폰 번호만 보관"],
  ["관리", "없음", "자치구 관리자 화면(골목 지정·빈 점포 등록·배정 확정) · 감사 로그"],
  ["개인정보", "위치·집은 기기 안에만", "그대로 유지 — 서버엔 가게·마감 시각만, 영향평가 후 운영"],
];
const SHADE = ["bg-foreground", "bg-foreground/50", "bg-foreground/25", "bg-foreground/10"];
/** 1억 이상은 "1.5억", 아래는 "900만" */
const money = (v: number) => (v >= 1e8 ? eok1(v) : `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`);
const eok1 = (v: number) => `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}억`;

// 입찰 예시 (lib/popup.ts) — 기기마다 같은 결과가 나오게 시드 고정
const SAMPLE = sampleNight();
const nAlley = SAMPLE.seats.filter((x) => x.who.tier === "alley").length;
const nLocalWon = SAMPLE.seats.filter((x) => x.who.tier === "local").length;
const nLocalApply = nLocalWon + SAMPLE.waiting.length;
const localPays = SAMPLE.seats.find((x) => x.who.tier === "local")?.pays ?? 0;
const brandsAll = SAMPLE_APPLICANTS.filter((a) => a.tier === "brand").sort((a, b) => (b.bid ?? 0) - (a.bid ?? 0));
const brandsWon = SAMPLE.seats.filter((x) => x.who.tier === "brand").map((x) => x.who);
const topBid = brandsAll[0]?.bid ?? 1;
/** 만 원, 소수 한 자리 */
const man = (v: number) => `${(v / 1e4).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만`;
const SPLIT = [
  { k: "빈 점포 사용료·운영", how: "임대인 · 전기 · 청소 · 안전", v: SAMPLE.host, cls: "bg-foreground/25" },
  { k: "상인회 기금", how: "골목 공동 홍보", v: SAMPLE.fund, cls: "bg-foreground/45" },
  { k: "동네 자리료 보조", how: `${nLocalWon}곳 × ${man(localPays)}`, v: SAMPLE.subsidy, cls: "bg-foreground/70" },
  { k: "플랫폼 수수료", how: `${Math.round(PLATFORM_FEE * 100)}% · 우리 매출`, v: SAMPLE.platform, cls: "bg-foreground" },
];

// 예상 질문 — 답은 docs/demo-script.md §3 Q&A와 같은 내용을 짧게
const EUL = S.rows.find((r) => r.cd === "3120031");
const FAQ: [string, string][] = [
  ["그래서 얼마를 버나요?", "1단계는 서울시·자치구 실증 사업, 2단계는 자치구 데이터 플랫폼 용역과 기업 팝업 자리 수수료·효과 리포트, 3단계는 POS·결제사 라이선스와 지도 앱 영업 정보 API입니다. 사장님 구독은 부가 수익이에요."],
  ["첫 고객은 누구인가요?", "자치구입니다. 야간 지원금을 성립한 골목과 행사 지역에서 동참한 가게에만 주면 예산이 실제로 불 켜진 거리로만 가고, 그 집행·성과 관리를 이 화면으로 합니다."],
  ["대기업이 골목 상권을 뺏지 않나요?", "팝업은 손님을 끌어오는 앵커일 뿐입니다. 골목에 연장영업 가게가 켜진 밤에만 열고, 골목 가게가 무조건 먼저, 같은 구 소상공인은 추첨·보조, 기업은 남은 자리만 시장가로 받습니다. 판매보다 체험 중심이고, 방문객을 골목 가게로 안내해요."],
  ["임대료만 오르지 않나요?", "그날 밤 한정 자리라 기존 임대차는 건드리지 않습니다. 낙찰가 상한과 한 사업자 연속 낙찰 제한을 둡니다."],
  ["같이 열면 손님이 정말 느나요?", `같이 열면 서울의 평범한 골목(저녁 외식 상권 중앙값)까지만 오른다고 잡았습니다.${EUL ? ` 이미 같이 늦게 여는 을지로3가는 밤에도 저녁 매출의 ${pct(EUL.salesRet)}가 남아요.` : ""} 가정이라 실증에서 가장 먼저 확인합니다.`],
  ["사장님이 왜 또 앱을 쓰나요?", "새 앱이 아니라 문자 링크로 30초면 됩니다. 오늘 열면 얼마 남는지 먼저 보여 주고, 상인끼리 약속은 성립하지 않으면 평소대로 닫으니 손해가 없어요. 지원금은 성립한 골목과 행사 지역 동참 가게만 받아요. 나중엔 쓰던 POS·결제 앱 안의 버튼 하나가 됩니다."],
  ["네이버·배민이 하면 끝 아닌가요?", "경쟁자가 아니라 3단계 고객입니다. 핵심은 지도가 아니라 골목 여러 곳의 조건부 약속 매칭과 '오늘 밤 실제 영업' 데이터이고, 지도 앱의 영업시간 오류를 이 데이터로 메웁니다."],
  ["약속을 안 지키면요?", "데모에는 신뢰 장치가 없습니다. 실증에서는 성립한 골목과 행사 지역에서 동참한 뒤 실제로 연 가게만 심야 전기료·인건비 지원을 받게 합니다."],
  ["빈 점포 데이터는 있나요?", "아직 없습니다. 상권분석서비스의 개·폐업 수로 후보를 좁히고, 실제 빈 점포는 자치구·상인회 조사로 확인합니다. 그래서 공실 숫자는 쓰지 않았어요."],
  ["운영 비용은 얼마나 드나요?", `SW사업 대가산정 가이드 방식대로 직무별 투입공수(M/M)에 KOSA 2026 직무별 월평균임금을 곱하고 제경비·기술료를 더했습니다. 실증 ${totalMM(BUDGET[0])} M/M ${eok1(sum(BUDGET[0]))}, 확산 1년 ${totalMM(BUDGET[1])} M/M ${eok1(sum(BUDGET[1]))}, 153곳 플랫폼은 해마다 ${totalMM(BUDGET[2])} M/M ${eok1(sum(BUDGET[2]))}입니다. 비용은 가이드 범위의 상한으로 보수적으로 잡았습니다. 늘어나는 부가세의 약 ${Math.round((sum(BUDGET[2]) / eco.vat) * 100)}%이고, 약 ${Math.round((popupRevenue() / sum(BUDGET[2])) * 100)}%를 기업 팝업 수수료(가정)로 메웁니다.`],
  ["개인정보는요?", "로그인이 없습니다. 위치·집·상호는 이 기기 안에만 두고, 서버에는 가게 ID와 마감 시각만 보냅니다."],
];

// 앵커 팝업 자리 — 색만으로 나누지 않게 아이콘을 함께 (불빛 색은 쓰지 않는다)
const TIERS = {
  alley: { label: "골목 가게", rule: "무조건 먼저 · 무료", icon: Store, cell: "bg-foreground text-background" },
  local: { label: "동네 소상공인", rule: "구 안에서 추첨 · 일부 보조", icon: Users, cell: "bg-secondary text-foreground" },
  brand: { label: "기업", rule: "남은 자리 · 시장가", icon: Building2, cell: "border-2 border-dashed border-border text-muted-foreground" },
} as const;

const PAYERS = [
  { icon: Landmark, who: "서울시·자치구", what: "지원금 성과 관리", first: true },
  { icon: Building2, who: "기업 브랜드", what: "팝업 자리 입찰" },
  { icon: Smartphone, who: "POS·결제 앱", what: "'같이 연장' 모듈" },
  { icon: MapPin, who: "지도 앱", what: "오늘 밤 영업 API" },
  { icon: CreditCard, who: "카드사", what: "야간 캐시백 제휴" },
  { icon: Store, who: "사장님", what: "기본 무료 · 리포트 구독" },
];

const STAGES = [
  { step: "실증", when: "2027 봄", where: "삼청동 · 연희동 8주" },
  { step: "확산", when: "2027 하반기", where: "점수 상위 20곳" },
  { step: "플랫폼", when: "2028~", where: `닫히는 골목 ${S.closed}곳` },
];

function Sec({ n, title, children }: { n: string; title: ReactNode; children: ReactNode }) {
  const id = `sec-${n}`;
  return (
    <section aria-labelledby={id} className="mx-auto mt-16 max-w-6xl px-4 md:mt-24 md:px-6">
      <h2 id={id} className="mb-6 max-w-3xl wrap-text text-[26px] leading-snug font-bold tracking-tight md:mb-8 md:text-[36px] md:leading-tight">
        {title}
      </h2>
      {children}
    </section>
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
        <span className="block text-lg font-bold md:text-xl">{t}</span>
        <span className="block wrap-text text-sm text-muted-foreground">{d}</span>
      </span>
    </li>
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
