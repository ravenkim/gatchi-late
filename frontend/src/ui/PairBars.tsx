// 사람(흰색) · 외식 매출(빨강) 두 막대를 칸마다 나란히 — 사장님 첫 페이지 '이 동네의 밤'의 시간대 · 요일 · 연령 그림.
// 두 값은 같은 눈금(가장 큰 값 = 가득)으로 그린다. hot 칸만 진하게 하고 그 칸에만 숫자를 적는다.
import { cn } from "@/lib/utils";

export function PairBars({ labels, pop, sales, hot, only, fmt, label }: { labels: readonly string[]; /** 사람 */ pop: readonly number[]; /** 외식 매출 */ sales: readonly number[]; /** 진하게 할 칸 */ hot: readonly number[]; /** 좁은 칸(요일 · 연령)은 매출 숫자만 적는다 — 두 숫자가 겹치지 않게 */ only?: "sales"; fmt(v: number): string; /** 그림 전체를 읽어 주는 말 */ label: string }) {
  const max = Math.max(1, ...pop, ...sales);
  const on = new Set(hot);
  const bar = (v: number, cls: string, show: boolean) => (
    <span className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
      {show && <span className="text-[11px] leading-none font-bold whitespace-nowrap tabular-nums">{fmt(v)}</span>}
      <span className={cn("block w-full max-w-5 shrink-0 rounded-t-sm", cls)} style={{ height: `${Math.max(1.5, (v / max) * 100)}%` }} />
    </span>
  );
  return (
    <div role="img" aria-label={label} className="flex gap-1.5 sm:gap-2">
      {labels.map((t, i) => (
        <div key={t} className="min-w-0 flex-1">
          <div className={cn("flex h-36 items-end justify-center gap-0.5 border-b border-border pt-4 sm:gap-1", !on.has(i) && "opacity-45")}>
            {bar(pop[i], "bg-foreground", on.has(i) && !only)}
            {bar(sales[i], "bg-negative", on.has(i))}
          </div>
          <p className={cn("mt-1.5 text-center text-[11px] leading-tight tabular-nums sm:text-xs", on.has(i) ? "font-bold text-foreground" : "text-muted-foreground")}>{t}</p>
        </div>
      ))}
    </div>
  );
}
