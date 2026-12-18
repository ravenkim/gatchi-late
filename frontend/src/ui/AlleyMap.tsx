// 골목 불빛 지도 — 실제 도로(OSM)와 실제 음식점 위치(인허가) 위에, 오늘 밤 함께 여는 가게만 불빛 색으로
// 지도는 정해진 상자(W×H, 화면 픽셀 단위)에 맞춘다: focus 가게들이 다 들어오는 범위를 상자 비율로 넓혀 가운데에 놓는다.
import { useMemo } from "react";
import landmarks from "../data/landmarks.json";
import { demo, type Shop } from "../store";
import type { Result } from "../lib/match";

type Props = {
  result: Result;
  width: number;
  height: number;
  focus?: string[]; // 이 가게들이 보이게 확대 (없으면 골목 전체)
  meId?: string | null; // 흰 고리로 표시할 '우리 가게'
  pulse?: Set<string>; // 방금 불이 켜진 가게 — 한 번 커졌다 돌아온다 (발표 화면)
  selected?: string | null;
  label?: string;
  onPick?: (id: string) => void; // 가게 고르기 (내 가게 화면) — 점마다 손가락 크기의 누름 영역
};

const PAD_M = 90; // focus 범위 바깥 여백 (m)

export function AlleyMap({ result, width: W, height: H, focus, meId = null, pulse, selected = null, label, onPick }: Props) {
  const { bbox, streets, shops } = demo.alley;
  const geo = useMemo(() => {
    const lat0 = (bbox.north + bbox.south) / 2;
    const mx = 111320 * Math.cos((lat0 * Math.PI) / 180), my = 111320; // m per degree
    const pts = (focus?.length ? shops.filter((s) => focus.includes(s.id)) : shops).map((s) => [s.lon, s.lat]);
    let x0 = Math.min(...pts.map((p) => p[0])) * mx - PAD_M, x1 = Math.max(...pts.map((p) => p[0])) * mx + PAD_M;
    let y0 = Math.min(...pts.map((p) => p[1])) * my - PAD_M, y1 = Math.max(...pts.map((p) => p[1])) * my + PAD_M;
    // 상자 비율에 맞춰 짧은 쪽을 넓힌다
    const k = Math.min(W / (x1 - x0), H / (y1 - y0));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    x0 = cx - W / k / 2; x1 = cx + W / k / 2; y0 = cy - H / k / 2; y1 = cy + H / k / 2;
    const x = (lon: number) => (lon * mx - x0) * k;
    const y = (lat: number) => (y1 - lat * my) * k;
    const d = (p: number[][]) => p.map((q, i) => `${i ? "L" : "M"}${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`).join("");
    const paths = streets.map((s) => ({ major: s.major, d: d(s.pts) }));
    // 거리 이름: 화면 안에 보이는 가장 긴 삼청로 구간의 가운데
    const inView = (q: number[]) => x(q[0]) > 40 && x(q[0]) < W - 80 && y(q[1]) > 20 && y(q[1]) < H - 20;
    const sam = streets.filter((s) => s.name === "삼청로").map((s) => s.pts.filter(inView)).sort((a, b) => b.length - a.length)[0];
    const mid = sam?.length ? sam[Math.floor(sam.length / 2)] : null;
    // 아는 장소 이름 — 화면 안, 서로·삼청로 이름과 겹치지 않는 것만 (한 글자 ≈ 11px)
    const boxes: number[][] = mid ? [[x(mid[0]) + 10, y(mid[1]) - 8, x(mid[0]) + 60, y(mid[1]) + 8]] : [];
    const marks: { name: string; x: number; y: number }[] = [];
    for (const l of landmarks.items) {
      const px = x(l.lon), py = y(l.lat), w = l.name.length * 11;
      if (px < 6 || px + w + 8 > W || py < 14 || py > H - 6) continue;
      const b = [px - 3, py - 9, px + w + 8, py + 7];
      if (boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      boxes.push(b);
      marks.push({ name: l.name, x: px, y: py });
    }
    return { x, y, paths, labelAt: mid ? { x: x(mid[0]), y: y(mid[1]) } : null, scale: k, marks };
  }, [bbox, streets, shops, focus, W, H]);

  const lit = (s: Shop) => result.has(s.id);
  const order = [...shops].sort((a, b) => Number(lit(a)) - Number(lit(b)));
  const nLit = shops.filter(lit).length;
  const big = geo.scale > 1.5; // 확대된 지도는 점을 조금 크게

  return (
    <svg className="map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label ?? `삼청동 지도 — 음식점 ${shops.length}곳 중 오늘 밤 함께 여는 가게 ${nLit}곳`}>
      <defs>
        <clipPath id={`clip-${W}-${H}`}>
          <rect width={W} height={H} rx={12} />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${W}-${H})`}>
        {geo.paths.map((p, i) => (
          <path key={i} d={p.d} fill="none" stroke={p.major ? "var(--street)" : "var(--street-minor)"} strokeWidth={p.major ? 2 : 1.2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {geo.labelAt && (
          <text className="map-label" x={geo.labelAt.x + 14} y={geo.labelAt.y} dominantBaseline="middle">
            삼청로
          </text>
        )}
        {geo.marks.map((m) => (
          <g key={m.name} className="map-label" opacity={0.75}>
            <circle cx={m.x} cy={m.y} r={1.8} fill="currentColor" />
            <text x={m.x + 5} y={m.y} dominantBaseline="middle" fontSize={11}>{m.name}</text>
          </g>
        ))}
        {order.map((s) => {
          const on = lit(s);
          const ring = (meId !== null && s.id === meId) || selected === s.id;
          return (
            <g key={s.id} transform={`translate(${geo.x(s.lon).toFixed(1)},${geo.y(s.lat).toFixed(1)})`} onClick={onPick ? () => onPick(s.id) : undefined} style={onPick ? { cursor: "pointer" } : undefined}>
              {onPick && <circle r={11} fill="transparent" />}
              {ring && <circle r={big ? 11 : 9} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />}
              <circle className={pulse?.has(s.id) ? "pulse" : undefined} r={on ? (big ? 6 : 5) : big ? 3.5 : 2.6} fill={on ? "var(--lit)" : "var(--dot)"}>
                <title>{`${s.addr} · ${s.kind}${on ? ` · ${result.get(s.id)}시까지` : ""}`}</title>
              </circle>
            </g>
          );
        })}
      </g>
      <g transform={`translate(${W - 20},20)`} aria-hidden>
        <path d="M0,-9 L4,3 L0,1.5 L-4,3 Z" fill="var(--foreground)" opacity={0.7} />
        <text y={13} textAnchor="middle" fontSize={9} fontWeight={700} fill="var(--muted-foreground)">N</text>
      </g>
    </svg>
  );
}
