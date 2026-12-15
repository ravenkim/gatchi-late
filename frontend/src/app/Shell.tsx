// 앱 틀 — PC: 위 내비 / 모바일: 아래 탭 바. 방 코드·연결 상태·색상 셋은 오른쪽 위
import { Landmark, MoonStar, Radar, Store, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { demo } from "@/store";
import { href, useSync } from "@/sync";
import { ThemePicker } from "./ThemePicker";

export const NAV = [
  { path: "/owner", label: "사장님", icon: Store },
  { path: "/tonight", label: "손님", icon: MoonStar },
  { path: "/seoul", label: "서울시", icon: Landmark },
  { path: "/twin", label: "관제", icon: Radar },
] as const;

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="7" fill="var(--secondary)" />
      <rect x="5" y="9" width="5" height="9" rx="1" fill="var(--lit)" />
      <rect x="14" y="6" width="5" height="12" rx="1" fill="var(--lit)" />
    </svg>
  );
}

export function Shell({ path, room, children, bare = false }: { path: string; room: string | null; children: ReactNode; bare?: boolean }) {
  const sync = useSync();
  const offline = room && (sync.status === "offline" || sync.status === "nostore");
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        본문으로 건너뛰기
      </a>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 md:px-6">
          <a href={href("/", room)} className="press mr-2 flex h-11 items-center gap-2.5 rounded-full pr-2 font-semibold tracking-tight" aria-label="같이 늦게 — 처음으로">
            <Mark className="size-7" />
            <span className="text-[15px]">같이 늦게</span>
          </a>
          <nav aria-label="화면" className="hidden items-center gap-1 md:flex">
            {NAV.map(({ path: p, label, icon: Icon }) => {
              const on = p === path;
              return (
                <a
                  key={p}
                  href={href(p, room)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "press flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground",
                    on && "bg-secondary text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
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
            <ThemePicker />
          </div>
        </div>
      </header>

      <div id="main" className={cn("flex-1", !bare && "pb-24 md:pb-0")}>{children}</div>

      {!bare && (
        <footer className="mx-auto w-full max-w-6xl px-4 pt-10 pb-28 text-xs leading-relaxed text-muted-foreground md:px-6 md:pb-10">
          <p>데모 — 약속은 실제 가게가 한 것이 아니에요. 가게 위치·업종만 인허가 데이터에서 가져왔어요.</p>
          <p className="mt-1">출처: {demo.meta.sources.join(" · ")} · 공공누리</p>
          <p className="mt-1">
            <a className="underline underline-offset-4 hover:text-foreground" href="#/about">
              서비스 소개
            </a>
          </p>
        </footer>
      )}

      {/* 모바일 아래 탭 바 */}
      <nav aria-label="화면" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <ul className="grid grid-cols-4">
          {NAV.map(({ path: p, label, icon: Icon }) => {
            const on = p === path;
            return (
              <li key={p}>
                <a
                  href={href(p, room)}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold text-muted-foreground", on && "text-foreground")}
                >
                  <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", on && "bg-secondary")}>
                    <Icon className={cn("size-5", on && "text-lit")} aria-hidden />
                  </span>
                  {label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
