// 대문 — 기능 지도: 역할 세 문 안에 그 역할의 기능 탭을 칩으로 다 보여 준다 + 발표 소개
// 메뉴 지도는 src/app/nav.ts 한 곳
import { ArrowRight, Info, Presentation } from "lucide-react";
import type { CSSProperties } from "react";
import Aurora from "@/components/Aurora";
import BlurText from "@/components/BlurText";
import CountUp from "@/components/CountUp";
import SpotlightCard from "@/components/SpotlightCard";
import { Mascot } from "@/app/Mascot";
import { ROLES } from "@/app/nav";
import { resolve } from "@/lib/match";
import { demo } from "@/store";
import { href, useSync } from "@/sync";
import { useReducedMotion, useTheme } from "@/theme";

const cardVars = { "--spotlight-card-surface": "var(--card)", "--spotlight-card-border": "var(--border)", "--spotlight-card-shadow": "none" } as CSSProperties;

export function Gate({ room }: { room: string | null }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const sync = useSync();
  const lit = resolve(sync.pledges).size;

  return (
    <main className="relative isolate overflow-hidden">
      {theme.id !== "contrast" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden>
          <Aurora colorStops={theme.aurora} amplitude={0.8} blend={0.6} speed={0.4} lightMode={!!theme.light} paused={still} />
        </div>
      )}

      <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 md:px-6 md:pt-16 md:pb-12">
        <Mascot pose="wave" eager className="enter-3 absolute top-6 right-2 w-28 drop-shadow-[0_0_32px_var(--lit-soft)] sm:w-36 md:top-14 md:right-6 md:w-56" />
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
        <h1 className="mt-5 text-5xl leading-[1.05] font-extrabold tracking-[-0.04em] md:text-7xl">
          <BlurText text="같이 늦게" animateBy="letters" delay={60} trigger="load" className="inline-flex" />
        </h1>
        <p className="enter-2 mt-4 max-w-xl text-lg text-muted-foreground md:text-xl">
          혼자 열면 손해, <span className="text-lit font-semibold">같이 열면</span> 골목이 켜져요.
        </p>
      </section>

      <aside aria-label="이 화면 안내" className="enter-2 mx-auto mb-3 max-w-6xl px-4 md:mb-4 md:px-6">
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-4 py-3 backdrop-blur md:px-5">
          <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="wrap-text text-[15px] text-muted-foreground">
            <b className="font-semibold text-foreground">이 첫 화면은 해커톤 심사용이에요.</b> 세 역할을 한곳에서 둘러보게 모아 두었어요. 실제
            서비스에서는 <b className="font-semibold text-foreground">일반 사용자 · 사장님 · 서울시 공무원</b>이 각자 자기 역할의 화면만 따로 보게 됩니다.
          </p>
        </div>
      </aside>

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
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-lit transition-colors group-hover:bg-lit group-hover:text-lit-foreground">
                <r.icon className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-bold tracking-tight md:text-2xl">{r.label}</span>
                <span className="mt-0.5 block text-[15px] text-muted-foreground">{r.line}</span>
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

      <section aria-label="더 보기" className="mx-auto mt-3 max-w-6xl px-4 md:mt-4 md:px-6">
        <a href="#/about" className="lift press flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 hover:border-foreground/30">
          <Presentation className="size-6 text-lit" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">서비스 소개</span>
            <span className="block text-sm text-muted-foreground">문제 · 해결 · 마스코트 · 데이터 · 사업성 — 발표 슬라이드</span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </a>
      </section>

      <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted-foreground md:px-6">
        서울 저녁 외식 상권 {demo.seoul.dinner}곳 분석 · {demo.meta.quarter}
      </p>
    </main>
  );
}
