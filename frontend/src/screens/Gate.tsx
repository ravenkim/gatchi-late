// 대문 — 누가 쓰는지 고르는 세 개의 문 + 관제 · 발표 소개
import { ArrowRight, Landmark, MoonStar, Presentation, Radar, Store } from "lucide-react";
import type { CSSProperties } from "react";
import Aurora from "@/components/Aurora";
import BlurText from "@/components/BlurText";
import CountUp from "@/components/CountUp";
import SpotlightCard from "@/components/SpotlightCard";
import { Mascot } from "@/app/Mascot";
import { resolve } from "@/lib/match";
import { demo } from "@/store";
import { href, useSync } from "@/sync";
import { useReducedMotion, useTheme } from "@/theme";

const DOORS = [
  { path: "/owner", icon: Store, who: "사장님", line: "같이 열면 남는지 보고 약속" },
  { path: "/tonight", icon: MoonStar, who: "손님", line: "핫플 · 축제 · 늦게 여는 곳" },
  { path: "/seoul", icon: Landmark, who: "서울시", line: "닫히는 골목 찾기" },
] as const;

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

      <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 md:px-6 md:pt-24 md:pb-14">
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

      <section aria-label="누구세요?" className="mx-auto grid max-w-6xl gap-3 px-4 md:grid-cols-3 md:gap-4 md:px-6">
        {DOORS.map(({ path, icon: Icon, who, line }, i) => (
          <a key={path} href={href(path, room)} className={`lift group block rounded-3xl focus-visible:outline-offset-4 enter${i ? `-${Math.min(i + 1, 3)}` : ""}`} aria-label={`${who} — ${line}`}>
            <SpotlightCard spotlightColor="var(--lit)" intensity={0.22} theme={theme.light ? "light" : "dark"} className="h-full border-0 p-5 md:p-7" style={cardVars}>
              <div className="flex items-center gap-4 md:block">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-lit transition-colors group-hover:bg-lit group-hover:text-lit-foreground md:size-14">
                  <Icon className="size-6 md:size-7" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 md:mt-12 md:block">
                  <span className="block text-xl font-bold tracking-tight md:text-2xl">{who}</span>
                  <span className="mt-0.5 block text-[15px] text-muted-foreground">{line}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-[3px] group-hover:text-foreground md:absolute md:top-7 md:right-7" aria-hidden />
              </div>
            </SpotlightCard>
          </a>
        ))}
      </section>

      <section aria-label="더 보기" className="mx-auto mt-3 grid max-w-6xl gap-3 px-4 sm:grid-cols-2 md:mt-4 md:gap-4 md:px-6">
        <a href={href("/twin", room)} className="lift press flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 hover:border-foreground/30">
          <Radar className="size-6 text-lit" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">3D 관제</span>
            <span className="block text-sm text-muted-foreground">삼청로 디지털 트윈</span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </a>
        <a href="#/about" className="lift press flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 hover:border-foreground/30">
          <Presentation className="size-6 text-lit" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">서비스 소개</span>
            <span className="block text-sm text-muted-foreground">데이터 · 구성 · 기술 — 발표 슬라이드</span>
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
