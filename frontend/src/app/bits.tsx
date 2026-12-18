// 화면들이 같이 쓰는 작은 부품 — docs/design-system.md §6
import { ArrowDown, ArrowUp, ExternalLink, Map as MapIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { Mascot, type Pose } from "./Mascot";

/** 페이지 폭·여백 */
export function Page({ children, className, wide = false }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <main className={cn("mx-auto w-full px-4 pt-6 md:px-6 md:pt-10", wide ? "max-w-7xl" : "max-w-6xl", className)}>{children}</main>;
}

/** 화면 제목 줄 — 제목 + 한 줄(선택) + 오른쪽 동작 */
export function PageHead({ icon, title, sub, right }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-7">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight md:text-[28px]">
          {icon}
          {title}
        </h1>
        {sub && <p className="mt-1.5 text-[15px] text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** 판 — 카드보다 가벼운 기본 상자 */
export function Panel({ children, className, title, meta, id }: { children: ReactNode; className?: string; title?: ReactNode; meta?: ReactNode; id?: string }) {
  return (
    <section aria-labelledby={title && id ? id : undefined} className={cn("rounded-3xl border border-border bg-card p-5 md:p-6", className)}>
      {(title || meta) && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          {title && (
            <h2 id={id} className="text-[17px] font-semibold">
              {title}
            </h2>
          )}
          {meta && <span className="text-sm text-muted-foreground tabular-nums">{meta}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** 이익·손해 숫자 — 색 + ▲▼ (색만으로 말하지 않기) */
export function Money({ value, text, size = "lg", label }: { value: number; text: string; size?: "xl" | "lg" | "md"; label?: string }) {
  const up = value >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-1 font-bold tabular-nums tracking-tight", up ? "text-positive" : "text-negative", size === "xl" ? "text-[36px] leading-[40px] min-[400px]:text-[40px] min-[400px]:leading-[44px] md:text-[56px] md:leading-[60px]" : size === "lg" ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl", "whitespace-nowrap")}>
      <Icon className={size === "xl" ? "size-8 md:size-10" : size === "lg" ? "size-5 sm:size-6" : "size-4"} strokeWidth={2.6} aria-hidden />
      <span>{text}</span>
      {label && <span className="sr-only">{up ? "이익" : "손해"} {label}</span>}
    </span>
  );
}

/** 칩 고르기 — shadcn ToggleGroup(single), 44px */
/** cols: 폰에서 칸 수를 고르게 나눈다(3·6). 640px부터는 한 줄 */
export function Chips<T extends string | number>({ value, options, format, onChange, label, disabled, cols }: { value: T; options: readonly T[]; format: (v: T) => string; onChange: (v: T) => void; label: string; disabled?: boolean; cols?: 3 | 6 }) {
  return (
    <ToggleGroup
      type="single"
      value={String(value)}
      onValueChange={(v) => {
        if (!v) return;
        const hit = options.find((o) => String(o) === v);
        if (hit !== undefined) onChange(hit);
      }}
      aria-label={label}
      disabled={disabled}
      spacing={1.5}
      className={cols === 6 ? "grid w-full grid-cols-6 sm:flex sm:w-auto" : cols === 3 ? "grid w-full grid-cols-3 sm:flex sm:w-auto" : "flex w-full flex-wrap sm:w-auto"}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={String(o)}
          value={String(o)}
          aria-label={format(o)}
          className={`h-11 flex-1 shrink rounded-full border border-border bg-transparent text-[15px] font-semibold text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:flex-none ${cols ? "min-w-0 px-1 sm:min-w-14 sm:px-4" : "min-w-14 px-4"}`}
        >
          {format(o)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** 라벨 + 내용 */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/** 새 창 링크 — 아이콘 + 스크린리더 안내 */
export function OutLink({ href, children, className, label }: { href: string; children: ReactNode; className?: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" aria-label={label ? `${label} (새 창)` : undefined} className={cn("inline-flex min-h-11 items-center gap-1.5 font-medium underline-offset-4 hover:underline", className)}>
      {children}
      <ExternalLink className="size-3.5 shrink-0 opacity-70" aria-hidden />
      <span className="sr-only">(새 창)</span>
    </a>
  );
}

/** 네이버 지도 검색으로 — 메뉴·사진은 거기서 (긁어오지 않음, docs/product-plan.md §1) */
export const naverUrl = (q: string) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
export function NaverLink({ query, className, label = "네이버 지도" }: { query: string; className?: string; label?: string }) {
  return (
    <OutLink href={naverUrl(query)} label={label ? undefined : `${query} — 네이버 지도`} className={cn("min-w-11 text-sm text-muted-foreground hover:text-foreground", className)}>
      <MapIcon className="size-4" aria-hidden />
      {label}
    </OutLink>
  );
}

/** 빈 상태 — 반디 + 한 줄 + 동작 */
export function Empty({ pose = "sleep", title, children }: { pose?: Pose; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center" role="status">
      <Mascot pose={pose} className="w-28 md:w-32" />
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="text-[15px] text-muted-foreground">{children}</div>}
    </div>
  );
}

/** 색 점 범례 */
export function Dot({ className }: { className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} aria-hidden />;
}
