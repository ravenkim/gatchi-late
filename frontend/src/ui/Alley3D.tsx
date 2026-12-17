// 손님 화면 3D — 관제와 같은 삼청로 디오라마(src/twin/scene.ts)에 열린 가게·근처 지하철역 막차·오늘 행사·야경명소를 같이 띄운다.
// three는 동적 import라 이 화면을 열 때만 받는다. 모바일은 페이지 스크롤을 막지 않도록 '눌러서 돌려 보기' 뒤에만 조작된다.
import { Hand } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { POI, ShopView, TwinScene } from "../twin/scene";
import { readTheme, webglOK } from "../twin/theme";

export function Alley3D({
  views,
  pois,
  shops = true,
  selected,
  onPick,
  className,
  fallback,
}: {
  views: Map<string, ShopView>;
  pois: POI[];
  /** 끄면 가게 점·빛기둥을 숨긴다 */
  shops?: boolean;
  selected: string | null;
  onPick(id: string | null): void;
  className?: string;
  /** WebGL이 없을 때 대신 보여 줄 것 (2D 지도) */
  fallback: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const credits = useRef<HTMLDivElement>(null);
  const twin = useRef<TwinScene | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "nogl">(() => (webglOK() ? "loading" : "nogl"));
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const [active, setActive] = useState(!touch);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (state === "nogl" || !box.current || !credits.current) return;
    let disposed = false;
    import("../twin/scene")
      .then((m) => {
        if (disposed || !box.current || !credits.current) return;
        try {
          twin.current = m.createTwin(box.current, {
            credits: credits.current,
            mobile: window.innerWidth < 768,
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
            onPick: (id) => pick.current(id),
            onOrbit: () => {},
          });
          setState("ready");
        } catch (e) {
          console.error(e);
          setState("nogl");
        }
      })
      .catch((e) => {
        console.error(e);
        if (!disposed) setState("nogl");
      });
    return () => {
      disposed = true;
      twin.current?.destroy();
      twin.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state !== "ready") return;
    const apply = () => twin.current?.setTheme(readTheme());
    apply();
    const mo = new MutationObserver(() => requestAnimationFrame(apply));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    twin.current?.fly("alley", true);
    return () => mo.disconnect();
  }, [state]);
  useEffect(() => void twin.current?.setShops(views, 22), [views, state]);
  useEffect(() => void twin.current?.setPOIs(pois), [pois, state]);
  useEffect(() => void twin.current?.setLayers({ buildings: true, shops, pillars: shops, streets: true, fireflies: true }), [shops, state]);
  useEffect(() => void twin.current?.setSelected(selected), [selected, state]);
  useEffect(() => void twin.current?.setInteractive(active), [active, state]);

  if (state === "nogl") return <>{fallback}</>;
  return (
    <div className={cn("relative overflow-hidden rounded-3xl border border-border bg-card", className)}>
      <div ref={box} className="absolute inset-0" role="img" aria-label="삼청로 3D — 불빛 기둥이 같이 늦게 여는 가게, 가장자리 표지판이 근처 지하철역 막차·오늘 행사·야경명소" />
      {state === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">3D 골목 불러오는 중…</div>}
      {!active && state === "ready" && (
        <button type="button" onClick={() => setActive(true)} className="absolute inset-x-0 bottom-3 mx-auto flex w-max items-center gap-1.5 rounded-full bg-background/80 px-4 py-2 text-sm font-semibold backdrop-blur">
          <Hand className="size-4" aria-hidden /> 눌러서 돌려 보기
        </button>
      )}
      {active && touch && (
        <button type="button" onClick={() => setActive(false)} className="absolute top-2 right-2 rounded-full bg-background/80 px-3 py-1.5 text-xs font-semibold backdrop-blur">
          스크롤로 돌아가기
        </button>
      )}
      <div ref={credits} className="pointer-events-none absolute right-3 bottom-1 left-3 wrap-text text-right text-[9px] leading-3 text-muted-foreground opacity-70" />
    </div>
  );
}
