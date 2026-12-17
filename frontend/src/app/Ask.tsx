// 반디가 묻는 말풍선 — 일반 사용자 '오늘 밤'(집·지역)과 사장님 첫 방문(지역·가게)이 같이 쓴다.
import type { ReactNode } from "react";
import { Mascot, type Pose } from "@/app/Mascot";
import { cn } from "@/lib/utils";

/** 반디가 묻는다 — 마스코트 + 말풍선 */
export function Ask({ pose, title, children, compact = false }: { pose: Pose; title: ReactNode; children?: ReactNode; compact?: boolean }) {
  return (
    <section className={cn("flex items-start gap-3 md:gap-4", !compact && "py-2")}>
      <Mascot pose={pose} eager className={cn("shrink-0", compact ? "w-16 md:w-20" : "w-20 sm:w-28 md:w-32")} />
      <div className="relative min-w-0 flex-1 rounded-3xl rounded-tl-md border border-border bg-card p-4 md:p-5">
        <h2 className={cn("wrap-text font-bold tracking-tight", compact ? "text-lg" : "text-xl md:text-2xl")}>{title}</h2>
        {children}
      </div>
    </section>
  );
}
