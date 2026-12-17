// 앱 틀 — 위: 역할 메뉴(PC) + 기능 탭 줄(모든 폭) / 모바일 아래: 역할 탭 바. 방 코드·연결 상태·소개·색상 셋은 오른쪽 위
// 메뉴 지도는 ./nav.ts 한 곳 — docs/screens.md §2
import { ChevronDown, Presentation, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { demo } from "@/store";
import { href, useSync } from "@/sync";
import { ROLES, roleOf, tabOf } from "./nav";
import { ThemePicker } from "./ThemePicker";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="7" fill="var(--secondary)" />
      <rect x="5" y="9" width="5" height="9" rx="1" fill="var(--lit)" />
      <rect x="14" y="6" width="5" height="12" rx="1" fill="var(--lit)" />
    </svg>
  );
}

export function Shell({ path, tab, room, children, bare = false }: { path: string; tab: string | null; room: string | null; children: ReactNode; bare?: boolean }) {
  const sync = useSync();
  const offline = room && (sync.status === "offline" || sync.status === "nostore");
  const role = roleOf(path);
  const cur = tabOf(path, tab);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        본문으로 건너뛰기
      </a>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 md:px-6">
          <a href={href("/", room)} className="press mr-2 flex h-11 items-center gap-2.5 rounded-full pr-2 font-semibold tracking-tight" aria-label="같이 늦게 — 처음으로">
            <Mark className="size-7" />
            <span className="text-[15px]">같이 늦게</span>
          </a>
          <nav aria-label="누가 쓰나" className="hidden items-center gap-1 md:flex">
            {ROLES.map((r) => {
              const on = r === role;
              return (
                <a
                  key={r.key}
                  href={href(r.path, room)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "press flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground",
                    on && "bg-secondary text-foreground",
                  )}
                >
                  <r.icon className="size-4" aria-hidden />
                  {r.label}
                </a>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            {offline && (
              <Badge variant="destructive" className="gap-1 rounded-full" role="status">
                <WifiOff className="size-3.5" aria-hidden /> 연결 끊김
              </Badge>
            )}
            {room && (
              <Badge variant="secondary" className="h-7 rounded-full px-2.5 font-semibold tabular-nums" title="같은 방의 모든 기기가 같은 약속을 봐요">
                <span className={cn("size-1.5 rounded-full", sync.status === "ok" ? "bg-positive" : "bg-muted-foreground")} aria-hidden />
                방 {room}
              </Badge>
            )}
            <Button asChild variant="ghost" size="icon" aria-label="서비스 소개 — 발표 슬라이드">
              <a href="#/about"><Presentation className="size-5" aria-hidden /></a>
            </Button>
            <ThemePicker />
          </div>
        </div>

        {/* 기능 탭 줄 — 지금 역할로 할 수 있는 것 전부 */}
        {role && (
          <nav aria-label={`${role.label} 기능`} className="border-t border-border/40">
            <ul className="no-scrollbar mx-auto flex max-w-6xl overflow-x-auto px-1 sm:gap-1 sm:px-2 md:px-4">
              {role.tabs.map((t) => {
                const on = t.path === path && t.id === cur;
                return (
                  <li key={t.label} className="min-w-0 flex-1 sm:shrink-0 md:flex-none">
                    <a
                      href={href(t.path, room, t.id)}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "relative flex h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[12px] leading-4 font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:h-11 sm:flex-row sm:gap-1.5 sm:px-2 sm:text-[14px] md:px-3.5 md:text-[15px]",
                        "after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity",
                        on && "text-foreground after:opacity-100",
                      )}
                    >
                      <t.icon className="size-4" aria-hidden />
                      {t.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </header>

      <div id="main" className="flex-1">{children}</div>

      {!bare && (
        <footer className="mx-auto w-full max-w-6xl px-4 pt-10 pb-28 text-xs leading-relaxed text-muted-foreground md:px-6 md:pb-10">
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
              <span>데모 — 약속은 실제 가게가 한 것이 아니에요</span>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-foreground/80 underline-offset-4 group-hover:underline">
                데이터 출처 <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
              </span>
              <span aria-hidden>·</span>
              <a className="underline underline-offset-4 hover:text-foreground" href="#/about">서비스 소개</a>
            </summary>
            <p className="mt-1">가게 위치·업종만 인허가 데이터에서 가져왔어요.</p>
            <p className="mt-1">{demo.meta.sources.join(" · ")} · 공공누리</p>
          </details>
        </footer>
      )}

      {/* 모바일 아래 탭 바 — 역할 셋 */}
      <nav aria-label="누가 쓰나" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <ul className="grid grid-cols-3">
          {ROLES.map((r) => {
            const on = r === role;
            return (
              <li key={r.key}>
                <a
                  href={href(r.path, room)}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold text-muted-foreground", on && "text-foreground")}
                >
                  <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", on && "bg-secondary")}>
                    <r.icon className="size-5" aria-hidden />
                  </span>
                  {r.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
