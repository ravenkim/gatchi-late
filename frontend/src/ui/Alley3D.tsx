// 일반 사용자 화면 3D — 관제와 같은 디오라마(src/twin/scene.ts)에 열린 가게·근처 지하철역 막차·오늘 행사·야경명소를 같이 띄운다.
// area를 주면 삼청동 대신 그 핫플 지역(src/data/areas/)을 그린다 — 가게·빛기둥·반딧불은 없다. focus는 처음 바라볼 곳(상권 가운데).
// three는 동적 import라 이 화면을 열 때만 받는다. 모바일은 페이지 스크롤을 막지 않도록 '눌러서 돌려 보기' 뒤에만 조작된다.
import { Hand } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Layers, POI, ShopView, TwinScene, Zone } from "../twin/scene";
import { readTheme, webglOK } from "../twin/theme";
import { loadArea3D } from "../twin/areas";

export function Alley3D({
  views,
  pois,
  zones,
  shops = true,
  selected,
  onPick,
  className,
  fallback,
  area,
  areaName = "삼청로",
  focus,
  interactive = false,
  inPage = false,
  inset = 0,
  hour = 22,
  layers,
  onScene,
  onOrbit,
  publicShops,
  addedShops,
}: {
  views: Map<string, ShopView>;
  pois: POI[];
  /** 같은 이벤트(테마 묶음) 가게들의 바닥 구역 (twin/pois.ts eventLayer) */
  zones?: Zone[];
  /** 끄면 가게 점·빛기둥을 숨긴다 */
  shops?: boolean;
  selected: string | null;
  onPick(id: string | null): void;
  className?: string;
  /** WebGL이 없을 때 대신 보여 줄 것 (2D 지도) */
  fallback: React.ReactNode;
  /** 핫플 지역 키 (src/data/areas/<key>.json). 없으면 삼청동 골목 */
  area?: string;
  areaName?: string;
  focus?: { lat: number; lon: number };
  /** 전체 화면(관제)처럼 페이지 스크롤과 겹치지 않으면 처음부터 조작 */
  interactive?: boolean;
  /** 긴 페이지 맨 위에 놓인 지도 (대문) — 천천히 돌다가(4분에 한 바퀴) 사용자가 잡으면 멈추고, 마우스가 지도를 떠나면 다시 돈다.
   *  드래그는 바로 되지만 휠 확대는 지도를 한 번 누른 뒤에만 받아(포인터가 나가면 다시 끔) 지나가던 페이지 스크롤이 지도에 걸리지 않고,
   *  화면 밖으로 나가면 그리기를 쉰다. 지도 오른쪽 아래 출처 줄도 숨긴다(출처는 대문 맨 아래 '데이터 출처' 장에) */
  inPage?: boolean;
  /** 오른쪽 패널이 가리는 폭(px) — 장면 가운데를 그만큼 옮긴다 */
  inset?: number;
  /** 시각(21~26) — 하늘·창 불빛 분위기 (관제 시간 막대) */
  hour?: number;
  /** 관제 레이어 버튼 — 주면 기본값(건물·도로 켬, 가게·기둥은 shops, 반딧불은 삼청동만) 대신 이 값 */
  layers?: Partial<Layers>;
  /** 관제 도구(시점·회전)가 장면을 직접 움직일 수 있게 — 만들면 장면, 없애면 null */
  onScene?(t: TwinScene | null): void;
  onOrbit?(on: boolean): void;
  /** 공공 데이터 가게(음식점 인허가, 회색 점) — '공공 데이터' 층 (layers.public) */
  publicShops?: { lat: number; lon: number }[];
  /** 사장님이 넣어 더한 가게(밝은 점) — 같은 층 */
  addedShops?: { lat: number; lon: number }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const credits = useRef<HTMLDivElement>(null);
  const twin = useRef<TwinScene | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "nogl">(() => (webglOK() ? "loading" : "nogl"));
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const [active, setActive] = useState(interactive || !touch);
  const pick = useRef(onPick);
  pick.current = onPick;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const sceneCb = useRef({ onScene, onOrbit });
  sceneCb.current = { onScene, onOrbit };

  useEffect(() => {
    if (state === "nogl" || !box.current || !credits.current) return;
    let disposed = false;
    setState("loading");
    Promise.all([import("../twin/scene"), area ? loadArea3D(area) : Promise.resolve(undefined)])
      .then(([m, data]) => {
        if (disposed || !box.current || !credits.current) return;
        try {
          twin.current = m.createTwin(box.current, {
            area: data,
            credits: credits.current,
            mobile: window.innerWidth < 768,
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
            onPick: (id) => pick.current(id),
            onOrbit: (on) => sceneCb.current.onOrbit?.(on),
          });
          sceneCb.current.onScene?.(twin.current);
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
      sceneCb.current.onScene?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

  useEffect(() => {
    if (state !== "ready") return;
    const apply = () => twin.current?.setTheme(readTheme());
    apply();
    const mo = new MutationObserver(() => requestAnimationFrame(apply));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    twin.current?.fly(focusRef.current ?? "alley", true);
    return () => mo.disconnect();
  }, [state]);
  useEffect(() => {
    if (state === "ready" && focus) twin.current?.fly(focus);
  }, [focus?.lat, focus?.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  // 긴 페이지 맨 위 지도 — 처음 자리를 잡은 뒤(위 fly가 회전을 끈다) 천천히 돌린다. 잡으면 장면이 회전을 끄고, 마우스가 떠나면 다시 켠다
  // (손가락은 뗄 때마다 다시 돌면 거슬려서 그대로 둔다). 휠 확대는 지도를 누른 뒤에만, 포인터가 나가면 다시 끈다. 화면 밖이면 쉰다
  useEffect(() => {
    const el = box.current, t = twin.current;
    if (!inPage || state !== "ready" || !el || !t) return;
    t.setOrbitSpeed(0.25);
    t.setOrbit(true);
    t.setZoom(false);
    const on = () => t.setZoom(true);
    const off = (e: PointerEvent) => {
      t.setZoom(false);
      if (e.pointerType === "mouse") t.setOrbit(true);
    };
    const onVis = () => !document.hidden && t.setOrbit(true);
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerleave", off);
    document.addEventListener("visibilitychange", onVis);
    const io = new IntersectionObserver(([e]) => t.setPaused(!e.isIntersecting));
    io.observe(el);
    return () => {
      el.removeEventListener("pointerdown", on);
      el.removeEventListener("pointerleave", off);
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
    };
  }, [inPage, state, focus?.lat, focus?.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void twin.current?.setShops(views, hour), [views, hour, state]);
  useEffect(() => void twin.current?.setPOIs(pois), [pois, state]);
  useEffect(() => void twin.current?.setZones(zones ?? []), [zones, state]);
  useEffect(() => void twin.current?.setPublic(publicShops ?? [], addedShops ?? []), [publicShops, addedShops, state]);
  const lk = layers ? JSON.stringify(layers) : "";
  useEffect(() => void twin.current?.setLayers({ buildings: true, shops, pillars: shops, streets: true, fireflies: !area, public: false, ...layers }), [shops, state, area, lk]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void twin.current?.setSelected(selected), [selected, state]);
  useEffect(() => void twin.current?.setInteractive(active), [active, state]);
  useEffect(() => void twin.current?.setInset(inset), [inset, state]);

  if (state === "nogl") return <>{fallback}</>;
  return (
    <div className={cn("relative overflow-hidden rounded-3xl border border-border bg-card", className)}>
      <div ref={box} className="absolute inset-0" role="img" aria-label={area ? `${areaName} 3D — 실제 건물·지형·도로, 표지판이 근처 지하철역 막차·오늘 행사·야경명소` : "삼청로 3D — 불빛 기둥이 같이 늦게 여는 가게, 가장자리 표지판이 근처 지하철역 막차·오늘 행사·야경명소"} />
      {state === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">3D {area ? areaName : "골목"} 불러오는 중…</div>}
      {!active && state === "ready" && (
        <button type="button" onClick={() => setActive(true)} className="absolute inset-x-0 bottom-12 mx-auto flex min-h-11 w-max items-center gap-1.5 rounded-full bg-background/80 px-4 py-2 text-sm font-semibold backdrop-blur">
          <Hand className="size-4" aria-hidden /> 눌러서 돌려 보기
        </button>
      )}
      {active && touch && !interactive && (
        <button type="button" onClick={() => setActive(false)} className="absolute top-2 right-2 rounded-full bg-background/80 px-3 py-1.5 text-xs font-semibold backdrop-blur">
          스크롤로 돌아가기
        </button>
      )}
      {/* 대문(inPage)은 지도 위 출처 줄을 숨긴다(2026-12-19 요청) — 같은 출처가 대문 맨 아래 '데이터 출처' 장에 있다 */}
      <div ref={credits} className={cn("pointer-events-none absolute right-3 bottom-1 left-3 wrap-text text-right text-[9px] leading-3 text-muted-foreground opacity-70", inPage && "hidden")} />
    </div>
  );
}
