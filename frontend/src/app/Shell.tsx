// 앱 틀 — 위: 기능 탭 한 줄(역할마다 따로 나눠 주는 사이트라 로고·역할 메뉴 없음. 일반 사용자만 탭 대신 한 단계 뒤로). 방 코드·연결 상태·색상 셋은 그 줄 오른쪽
// 메뉴 지도는 ./nav.ts 한 곳 — docs/screens.md §2
import { ArrowLeft, ChevronDown, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { demo } from "@/store";
import { useOwner, useOwnerArea, useStart } from "@/lib/owner";
import { href, useSync } from "@/sync";
import { useLitRegionMap } from "@/lib/regionMap";
import { useWaitingCount } from "@/lib/waiting";
import { roleOf, shown, tabOf, underOf } from "./nav";
import { SeoulBasis } from "../screens/Seoul";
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
  const waitN = useWaitingCount();
  // 승인으로 켜진 내 상권(삼청동 밖)의 3D 지도 — 어느 화면에 있든 만든다(서울시 승인 직후 관제에서 바로 보이게)
  useLitRegionMap();
  const offline = room && (sync.status === "offline" || sync.status === "nostore");
  const role = roleOf(path);
  // 역할마다 자기 화면만 쓰므로 다른 역할로 가는 메뉴는 두지 않는다.
  // 사장님 화면은 모바일에서 약속 버튼이 아래에 붙으므로 푸터 아래를 그만큼 비운다.
  const cur = tabOf(path, tab);
  // 사장님 첫 페이지(로컬 모드, 동을 묻는 화면과 그 동의 한 장)에서는 기능 탭을 숨긴다 —
  // 눌러도 그 묻는 화면뿐이라 헷갈린다(2026-12-18). 고르면 탭이 나온다. 방 모드는 서버가 가게를 배정하므로 처음부터 보인다
  const owner = useOwner();
  const start = useStart();
  // 첫 페이지는 두 걸음이다 — 동을 아직 안 골랐거나(1), 그 동의 한 장에서 아직 안 골랐거나(2)
  const area = useOwnerArea();
  const setup = role?.key === "owner" && !room && (!start || (!area && !owner)) && !["near", "alley", "why", "shop"].includes(cur ?? "");
  const actionBar = role?.key === "owner" && cur !== "shop" && !setup;
  // 신청 화면(약속하기 탭)에서도 기능 탭 줄을 두지 않는다(2026-12-18 밤 요청 "신청하기일 때 메뉴 이동 헤더 필요 없어") —
  // 뒤로는 본문 맨 위 [← 뒤로 · 우리 동네 정보]. 다른 탭(근처 행사·우리 골목·계산 근거·내 가게)으로 주소로 들어오면 탭이 보인다
  const noTabs = setup || (role?.key === "owner" && !room && !cur);
  return (
    <div className="relative flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        본문으로 건너뛰기
      </a>
      {/* 기능 탭 한 줄 — 역할마다 따로 나눠 주는 사이트라 역할 메뉴·로고 없이 이 역할의 기능만. 대문(역할 없음)에는 줄 없이 오른쪽 위 버튼만 */}
      {role ? (
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
          {/* 서울시는 3D 관제가 화면을 꽉 채우므로 탭도 화면 끝까지, 나머지 역할은 본문(1152px)과 가장자리를 맞춘다 */}
          <div className={cn("flex w-full items-center gap-1 pr-2 md:pr-4", role.key !== "city" && "mx-auto max-w-6xl md:pr-6")}>
            {role.key === "guest" ? (
              // 일반 사용자는 단계 흐름이라 기능 탭 줄 없이 한 단계 뒤로만 둔다(2026-12-18). 역할마다 따로 나눠 주는 사이트라 홈(대문)으로 가는 버튼도 없다(2026-12-18 밤).
              // 뒤로 갈 곳은 화면이 정해 #flow-back에 그린다(screens/tonight/Flow.tsx FlowBar). 막차·핫플·축제·야경 탭은 주소·본문 링크로 열리고 여기서 '오늘 밤'으로 돌아간다
              <nav aria-label="일반 사용자 이동" className="flex h-14 min-w-0 flex-1 items-center gap-1 px-2 md:px-4">
                {cur ? (
                  <a href={href("/tonight", room)} className="press flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="size-4 shrink-0" aria-hidden /> 오늘 밤
                  </a>
                ) : (
                  <div id="flow-back" className="flex min-w-0 items-center" />
                )}
              </nav>
            ) : noTabs ? (
              <div className="h-14 min-w-0 flex-1" />
            ) : (
            <nav aria-label={`${role.label} 기능`} className="min-w-0 flex-1">
              <ul className={cn("no-scrollbar flex overflow-x-auto px-1 sm:gap-1 sm:px-2", role.key === "city" ? "md:px-4" : "md:px-2.5")}>
                {shown(role).map((t) => {
                  const on = t.path === path && t.id === underOf(path, cur);
                  return (
                    <li key={t.label} className="min-w-0 flex-1 sm:shrink-0 md:flex-none">
                      <a
                        href={href(t.path, room, t.id)}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "relative flex h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[12px] leading-4 font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:flex-row sm:gap-1.5 sm:px-2 sm:text-[14px] md:px-3.5 md:text-[15px]",
                          "after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity",
                          on && "text-foreground after:opacity-100",
                        )}
                      >
                        <t.icon className="size-4" aria-hidden />
                        {t.label}
                        {t.path === "/seoul" && t.id === "approve" && waitN > 0 && (
                          // 승인 대기 수 — 빨간 동그라미 (2026-12-19, lib/waiting.ts)
                          <>
                            <span aria-hidden className="absolute top-1.5 right-0 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] leading-5 font-bold text-background tabular-nums sm:static sm:ml-0.5">
                              {waitN}
                            </span>
                            <span className="sr-only">승인 대기 {waitN}건</span>
                          </>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
            )}
            <div className="flex shrink-0 items-center gap-1.5">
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
      ) : (
        <div className="absolute top-2 right-2 z-40 flex items-center gap-1.5 md:right-4">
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
      )}

      <div id="main" className="flex-1">{children}</div>

      {!bare && (
        <footer className={cn("mx-auto w-full max-w-6xl px-4 pt-10 text-xs leading-relaxed text-muted-foreground md:px-6 md:pb-10", actionBar ? "pb-[calc(6.5rem+env(safe-area-inset-bottom))]" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]")}>
          {path === "/seoul" && !cur && <SeoulBasis />}
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
              <span>데모 — 약속은 실제 가게가 한 것이 아니에요</span>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-foreground/80 underline-offset-4 group-hover:underline">
                데이터 출처 <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
              </span>
            </summary>
            <p className="mt-1">가게 위치·업종만 인허가 데이터에서 가져왔어요.</p>
            <p className="mt-1">{demo.meta.sources.join(" · ")} · 공공누리</p>
          </details>
        </footer>
      )}

    </div>
  );
}
