// 전체 화면 흐름 — 대문의 [전체 화면 흐름 보러가기]로 여는 심사용 페이지 (#/flows)
// 2026-12-19에 화면 지도(React Flow)로 다시 짰다: 대문을 뺀 모든 화면을 역할마다 한 나무로 잇고, 캡처는 자르지 않은 전체 화면이다.
// 왼쪽: 역할 목록(누르면 그 역할로) · 가운데: 밀고 당겨 보는 지도 · 화면을 누르면 설명·넘어오는 동작·주소가 나온다.
// 화면 목록·누르는 동작은 flows/data.ts 한 곳, 자리 계산은 flows/graph.ts.
import { Background, BackgroundVariant, BaseEdge, Controls, EdgeLabelRenderer, Handle, MiniMap, Position, ReactFlow, ReactFlowProvider, getBezierPath, useNodesState, useReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowLeft, Building2, CornerDownRight, ExternalLink, Landmark, Maximize, MoonStar, Presentation, Search, Store, X, type LucideIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/theme";
import "./flows/flows.css";
import { BODY, HEAD, build, type Box, type Card, type Frame } from "./flows/graph";

const GRAPH = build();
const ICON: Record<string, LucideIcon> = { owner: Store, guest: MoonStar, city: Landmark, biz: Building2 };
const shot = (img: string) => `/shots/${img}.jpg`;
/** 역할 틀의 위쪽부터 가로에 맞춘 자리 — 긴 화면이 많아 전체를 맞추면 글씨가 안 보인다. 좁은 화면에서는 첫 화면 둘만 */
const head = (b: Box): Box => (window.innerWidth < 768 ? { x: b.x, y: b.y, width: Math.min(b.width, 620), height: 1100 } : { ...b, height: Math.min(b.height, b.width * 0.5) });

/** 화면 카드 — 캡처 전체가 위에서 아래로 다 보인다 */
function ShotNode({ data: c, selected }: NodeProps<Node<Card>>) {
  return (
    <div className={cn("flex size-full cursor-pointer flex-col overflow-hidden rounded-xl border-[1.5px] border-border bg-card", c.dashed && "border-dashed", selected && "border-foreground ring-4 ring-foreground/15")}>
      <Handle id="l" type="target" position={Position.Left} style={{ top: 15 }} />
      <Handle id="t" type="target" position={Position.Top} />
      <div className="flex shrink-0 items-center gap-1.5 px-2 text-[11px] tabular-nums" style={{ height: HEAD }}>
        <span className="rounded bg-foreground px-1.5 py-px font-extrabold text-background">{c.code}</span>
        {c.tag && <span className="rounded bg-secondary px-1.5 py-px font-bold">{c.tag}</span>}
        <span className="flex-1" />
        <span className="rounded border border-border px-1.5 text-muted-foreground">{c.phone ? "폰" : "PC"}</span>
      </div>
      <div className="shrink-0 overflow-hidden border-y border-border bg-black" style={{ height: c.imgH }}>
        <img src={shot(c.img)} alt={`${c.title} 화면 전체 캡처`} loading="lazy" draggable={false} className="block size-full" />
      </div>
      <div className="shrink-0 overflow-hidden px-2.5 py-2" style={{ height: BODY }}>
        <p className="line-clamp-2 wrap-text text-sm leading-snug font-bold">{c.title}</p>
        <p className="mt-1 line-clamp-2 wrap-text text-[11.5px] leading-snug text-muted-foreground">▸ {c.via}</p>
        <p className="mt-1.5 line-clamp-3 wrap-text text-xs leading-normal">{c.note}</p>
      </div>
      <Handle id="r" type="source" position={Position.Right} style={{ top: 15 }} />
      <Handle id="b" type="source" position={Position.Bottom} />
    </div>
  );
}

/** 역할 하나의 틀 */
function FrameNode({ data: f }: NodeProps<Node<Frame>>) {
  const Icon = ICON[f.section] ?? Presentation;
  return (
    <div className="size-full rounded-3xl border border-border bg-card/40">
      <p className="flex items-center gap-2.5 px-5 pt-4 whitespace-nowrap">
        <Icon className="size-5 shrink-0" aria-hidden />
        <b className="text-xl">{f.label}</b>
        <span className="text-[15px] font-semibold tabular-nums">{f.meta}</span>
        <span className="text-sm text-muted-foreground">{f.note}</span>
      </p>
    </div>
  );
}

/** 역할을 건너가는 흐름 — 선은 카드 뒤로 지나가고, 설명 딱지는 출발 카드 바로 아래에 둔다. 딱지를 누르면 도착 화면으로 간다 */
function CrossEdge({ id, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data }: EdgeProps<Edge<{ label: string; slot: number }>>) {
  const flow = useReactFlow();
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge id={id} path={path} style={style} />
      <EdgeLabelRenderer>
        <button
          type="button"
          className="nodrag nopan pointer-events-auto absolute inline-flex h-6 items-center gap-1 rounded-full border border-foreground/50 bg-background px-2.5 text-[11.5px] font-semibold whitespace-nowrap hover:bg-accent"
          style={{ transform: `translate(-50%, 0) translate(${sourceX}px, ${sourceY + 5 + (data?.slot ?? 0) * 27}px)` }}
          onClick={() => flow.fitView({ nodes: [{ id: target }], duration: 500, padding: 0.5, maxZoom: 1.2 })}
        >
          <CornerDownRight className="size-3 shrink-0" aria-hidden /> {data?.label}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { shot: ShotNode, frame: FrameNode };
const edgeTypes = { cross: CrossEdge };

/** 누른 화면의 설명 — 넓은 화면에서는 오른쪽, 폰에서는 아래에서 올라온다 */
function Detail({ c, onClose, onGo }: { c: Card; onClose: () => void; onGo: (id: string) => void }) {
  const rows: [string, React.ReactNode][] = [
    ["화면 설명", c.note],
    ["넘어오는 동작", c.via],
  ];
  if (c.route) rows.push(["주소", <span className="break-all tabular-nums">{c.route}</span>]);
  if (c.cut) rows.push(["참고", "목록이 아주 길어 캡처는 위쪽까지만 넣었어요"]);
  const links = [...c.out.map((l) => ({ ...l, dir: "이어지는 화면" })), ...c.from.map((l) => ({ ...l, dir: "여기로 이어지는 화면" }))];
  return (
    <aside aria-label={`${c.title} 화면 설명`} className="absolute inset-x-0 bottom-0 z-20 flex max-h-[72%] flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:max-h-none md:w-[380px] md:rounded-2xl">
      <header className="flex shrink-0 items-start gap-2 border-b border-border py-2 pr-2 pl-4">
        <span className="mt-2.5 rounded bg-foreground px-1.5 py-px text-[11px] font-extrabold text-background tabular-nums">{c.code}</span>
        <h2 className="min-w-0 flex-1 py-2 wrap-text text-base leading-snug font-bold">{c.title}</h2>
        <button type="button" onClick={onClose} aria-label="화면 설명 닫기" className="press grid size-11 shrink-0 place-items-center rounded-full hover:bg-accent">
          <X className="size-5" aria-hidden />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-2 border-b border-border/60 py-2.5">
              <dt className="wrap-text text-[13px] text-muted-foreground">{k}</dt>
              <dd className="min-w-0 wrap-text text-sm leading-relaxed">{v}</dd>
            </div>
          ))}
        </dl>
        {links.map((l) => (
          <button key={l.dir + l.id} type="button" onClick={() => onGo(l.id)} className="press mt-2 flex min-h-11 w-full items-center gap-2 rounded-xl border border-border px-3 py-2 text-left hover:bg-accent">
            <CornerDownRight className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block wrap-text text-xs text-muted-foreground">{l.dir} · {l.via}</span>
              <span className="block wrap-text text-sm font-semibold">{l.title}</span>
            </span>
          </button>
        ))}
        <div className="mt-3 flex flex-wrap gap-2">
          {c.route && !c.route.includes("…") && (
            <a href={c.route} target="_blank" rel="noreferrer" className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
              이 화면 열기 <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          <a href={shot(c.img)} target="_blank" rel="noreferrer" className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent">
            캡처 크게 보기 <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
        <img src={shot(c.img)} alt={`${c.title} 화면 전체 캡처`} className="mt-3 block w-full rounded-lg border border-border" />
      </div>
    </aside>
  );
}

function Board() {
  const flow = useReactFlow();
  const theme = useTheme();
  const [nodes, , onNodesChange] = useNodesState(GRAPH.nodes);
  const [focus, setFocus] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const word = q.trim().toLowerCase();
  const hit = useCallback(
    (n: Node) => {
      if (!word || n.type !== "shot") return true;
      const c = n.data as Card;
      return [c.code, c.title, c.note, c.via, c.route].some((v) => v?.toLowerCase().includes(word));
    },
    [word],
  );
  const shown = useMemo(() => nodes.map((n) => ({ ...n, className: hit(n) ? undefined : "dim" })), [nodes, hit]);
  const found = word ? nodes.filter((n) => n.type === "shot" && hit(n)) : [];

  const go = (key: string) => {
    setFocus(key);
    const s = GRAPH.sections.find((x) => x.key === key);
    if (s) flow.fitBounds(head(s.box), { duration: 500, padding: 0.03 });
  };
  const toNode = (id: string) => {
    setPicked(id);
    flow.fitView({ nodes: [{ id }], duration: 500, padding: 0.5, maxZoom: 1.2 });
  };
  const card = picked ? (GRAPH.nodes.find((n) => n.id === picked)?.data as Card | undefined) : undefined;

  const roles = GRAPH.sections.map((s) => {
    const Icon = ICON[s.key] ?? Presentation;
    return (
      <li key={s.key} className="max-md:shrink-0">
        <button
          type="button"
          onClick={() => go(s.key)}
          aria-pressed={focus === s.key}
          className={cn("press flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-left hover:bg-accent", focus === s.key && "border-foreground")}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0">
            <b className="block wrap-text text-sm">{s.name}</b>
            <small className="block wrap-text text-xs text-muted-foreground tabular-nums max-md:hidden">{s.meta}</small>
          </span>
        </button>
      </li>
    );
  });

  return (
    <main className="flows flex h-dvh flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border py-1.5 pr-16 pl-2 md:pl-4">
        <a href="#/" className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> 대문으로
        </a>
        <h1 className="wrap-text text-lg font-extrabold tracking-tight md:text-xl">전체 화면 흐름</h1>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[13px] font-semibold tabular-nums max-md:hidden">화면 {GRAPH.count}개</span>
        <span className="flex-1 max-md:hidden" />
        <label className="relative flex min-w-0 items-center max-md:order-last max-md:min-w-40 max-md:flex-1">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && found.length) flow.fitView({ nodes: found.map((n) => ({ id: n.id })), duration: 500, padding: 0.2, maxZoom: 1.2 });
            }}
            placeholder="화면 찾기"
            aria-label="화면 찾기 — 제목 · 설명 · 주소"
            className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-9 text-sm md:w-60"
          />
        </label>
        {word && <span className="text-[13px] text-muted-foreground tabular-nums" role="status">{found.length}개</span>}
        <button type="button" onClick={() => flow.fitView({ duration: 500, padding: 0.05 })} className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold hover:bg-accent max-md:order-last">
          <Maximize className="size-4" aria-hidden /> 전체 보기
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav aria-label="역할별 흐름" className="shrink-0 border-border max-md:border-b md:w-64 md:overflow-y-auto md:border-r md:p-3">
          <p className="mb-3 wrap-text text-[13px] leading-relaxed text-muted-foreground max-md:hidden">
            역할마다 실제 화면을 누르는 순서대로 이었어요. 화면을 누르면 설명과 주소가 나오고, 굵은 점선은 한 역할에서 한 일이 다른 역할의 화면에 나타나는 흐름이에요.
          </p>
          <ul className="no-scrollbar flex gap-2 max-md:overflow-x-auto max-md:px-2 max-md:py-2 md:flex-col">{roles}</ul>
          <p className="mt-3 wrap-text text-xs leading-relaxed text-muted-foreground max-md:hidden">캡처는 실서버를 직접 찍은 전체 화면이에요. 가게·신청은 예시예요. 점선 카드는 탭 줄에 없는 화면이에요.</p>
        </nav>

        <div className="relative min-h-0 min-w-0 flex-1">
          <ReactFlow
            nodes={shown}
            edges={GRAPH.edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onSelectionChange={({ nodes: sel }) => setPicked(sel.find((n) => n.type === "shot")?.id ?? null)}
            onInit={(inst) => inst.fitBounds(head(GRAPH.sections[0].box), { padding: 0.03 })}
            colorMode={theme.light ? "light" : "dark"}
            minZoom={0.03}
            maxZoom={2.5}
            nodesConnectable={false}
            onlyRenderVisibleElements
            aria-label="전체 화면 흐름 지도"
          >
            <Background variant={BackgroundVariant.Dots} gap={28} size={1.5} color="var(--border)" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable className="max-md:hidden" nodeColor={(n) => (n.type === "shot" ? "var(--muted-foreground)" : "transparent")} />
          </ReactFlow>
          {card && <Detail c={card} onClose={() => setPicked(null)} onGo={toNode} />}
        </div>
      </div>
    </main>
  );
}

export function Flows() {
  return (
    <ReactFlowProvider>
      <Board />
    </ReactFlowProvider>
  );
}
