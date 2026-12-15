// 색상 셋 고르기 — 헤더 오른쪽. 고른 셋은 이 브라우저에 저장된다
import { Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { THEMES, setTheme, useTheme } from "@/theme";

export function ThemePicker({ className }: { className?: string }) {
  const cur = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={className} aria-label={`색상 셋: ${cur.name} — 바꾸기`}>
          <Palette className="size-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">색상</DropdownMenuLabel>
        {THEMES.map((t) => (
          <DropdownMenuItem
            key={t.id}
            onSelect={() => setTheme(t.id)}
            className="h-11 gap-3 rounded-lg text-[15px]"
            aria-checked={t.id === cur.id}
            role="menuitemradio"
          >
            <span className="relative size-6 shrink-0 overflow-hidden rounded-full border border-border" style={{ background: t.bg }} aria-hidden>
              <span className="absolute right-0.5 bottom-0.5 size-2.5 rounded-full" style={{ background: t.lit }} />
            </span>
            <span className="flex-1">{t.name}</span>
            {t.id === cur.id && <Check className="size-4 text-foreground!" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
