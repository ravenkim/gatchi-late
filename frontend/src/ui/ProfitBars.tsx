// 연장 시간대별 이익 — 혼자 열 때(회색)와 함께 열 때(불빛 색), 0을 기준으로 위아래
import type { HourRow } from "../lib/model";
import { hourLabel } from "../lib/model";

type Props = { alone: HourRow[]; together: HourRow[]; width?: number; height?: number };

function niceStep(span: number) {
  const raw = span / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
}

export function ProfitBars({ alone, together, width = 600, height = 220 }: Props) {
  const vals = [...alone, ...together].map((r) => r.profit);
  const step = niceStep(Math.max(...vals.map(Math.abs), 10000) * 2);
  const max = Math.ceil(Math.max(0, ...vals) / step) * step || step;
  const min = Math.floor(Math.min(0, ...vals) / step) * step;
  const left = 48, right = 8, top = 8, bottom = 28;
  const ph = height - top - bottom, pw = width - left - right;
  const y = (v: number) => top + ((max - v) / (max - min)) * ph;
  const ticks: number[] = [];
  for (let v = min; v <= max + 1; v += step) ticks.push(v);
  const n = alone.length, band = pw / n, bw = Math.min(44, band * 0.3), gap = 4;

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="연장 시간대별 예상 이익, 혼자 열 때와 함께 열 때">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--axis)" : "var(--grid)"} strokeWidth={v === 0 ? 1.5 : 1} />
          <text x={left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle">
            {v === 0 ? "0" : `${v > 0 ? "+" : "−"}${Math.abs(v / 10000)}만`}
          </text>
        </g>
      ))}
      {alone.map((a, i) => {
        const t = together[i];
        const cx = left + band * i + band / 2;
        const bar = (v: number, x: number, fill: string) => (
          <rect x={x} width={bw} y={Math.min(y(v), y(0))} height={Math.max(1, Math.abs(y(v) - y(0)))} fill={fill} />
        );
        return (
          <g key={a.from}>
            {bar(a.profit, cx - bw - gap / 2, "var(--alone)")}
            {bar(t.profit, cx + gap / 2, "var(--lit)")}
            <text x={cx} y={height - 8} textAnchor="middle">{`${hourLabel(a.from)}–${hourLabel(a.from + 1)}`}</text>
          </g>
        );
      })}
    </svg>
  );
}
