// 데모 영상 계획판 — 장면(캡처 전체 화면)을 노드로 잇고, 탭별로 누르는 흐름을 그 아래에 둔다.
// 왼쪽: 구간 목록(누르면 그 구간으로) · 가운데: React Flow · 오른쪽: 누른 장면의 자막·움직임·프레임 · 아래: 시간 막대.
import { Background, BackgroundVariant, BaseEdge, Controls, EdgeLabelRenderer, Handle, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, getBezierPath, useNodesState, useReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useMemo, useState } from "react";
import { ACTS, FPS, HEIGHT, SITE, SPARES, TOTAL_FRAMES, TOTAL_SEC, WIDTH, clock } from "../scenes";
import { CROSS, ROLE_FLOWS } from "../flows";
import { BODY, HEAD, build, type Card, type Frame, type Root } from "./graph";

const GRAPH = build();
const shot = (img: string) => `/shots/${img}.jpg`;

function ShotNode({ data: c, selected }: NodeProps<Node<Card>>) {
  return (
    <div className={`card ${c.kind}${c.dashed ? " dashed" : ""}${selected ? " on" : ""}`} style={{ borderColor: selected ? c.color : undefined }}>
      <Handle id="l" type="target" position={Position.Left} style={{ top: 15 }} />
      <Handle id="t" type="target" position={Position.Top} />
      <div className="card-head" style={{ height: HEAD }}>
        <span className="code" style={{ background: c.color }}>{c.code}</span>
        {c.tag && <span className="tag">{c.tag}</span>}
        {c.time && <span className="time">{c.time}</span>}
        {c.usedIn && <span className="time">영상 {c.usedIn}</span>}
        <span className="grow" />
        {c.sec != null && <span className="sec">{c.sec}초</span>}
        <span className="dev">{c.img ? (c.phone ? "폰" : "PC") : "글자"}</span>
      </div>
      <div className="card-img" style={{ height: c.imgH }}>
        {c.img ? (
          <img src={shot(c.img)} alt={`${c.title} 화면 전체`} loading="lazy" draggable={false} />
        ) : (
          <div className="big">
            {c.mascot && <img src={`/mascot/${c.mascot}.webp`} alt="" draggable={false} />}
            <strong>{c.big}</strong>
          </div>
        )}
      </div>
      <div className="card-body" style={{ height: BODY }}>
        <p className="title">{c.title}</p>
        {c.via && <p className="via">▸ {c.via}</p>}
        <p className="text">{c.text}</p>
      </div>
      <Handle id="r" type="source" position={Position.Right} style={{ top: 15 }} />
      <Handle id="b" type="source" position={Position.Bottom} />
    </div>
  );
}

function FrameNode({ data: f }: NodeProps<Node<Frame>>) {
  return (
    <div className="frame" style={{ borderColor: `${f.color}55`, background: `${f.color}0d` }}>
      <p className="frame-label">
        <i style={{ background: f.color }} />
        <b>{f.label}</b>
        <span>{f.meta}</span>
        <em>{f.note}</em>
      </p>
    </div>
  );
}

function RootNode({ data: r }: NodeProps<Node<Root>>) {
  return (
    <div className="root">
      <p className="root-title">{r.title}</p>
      {r.lines.map((l) => (
        <p key={l} className="root-line">{l}</p>
      ))}
      {r.img && <img src={shot(r.img)} alt="대문 화면 전체" loading="lazy" draggable={false} style={{ height: r.imgH }} />}
      <Handle id="r" type="source" position={Position.Right} style={{ top: 22 }} />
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
          className="cross-chip nodrag nopan"
          style={{ transform: `translate(-50%, 0) translate(${sourceX}px, ${sourceY + 5 + (data?.slot ?? 0) * 25}px)` }}
          onClick={() => flow.fitView({ nodes: [{ id: target }], duration: 500, padding: 0.5, maxZoom: 1.2 })}
        >
          ↪ {data?.label}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { shot: ShotNode, frame: FrameNode, root: RootNode };
const edgeTypes = { cross: CrossEdge };
/** 구간 틀의 위쪽부터 가로에 맞춘 자리 — 긴 화면이 많아 구간 전체를 맞추면 글씨가 안 보인다 */
const head = (b: { x: number; y: number; width: number; height: number }) => ({ ...b, height: Math.min(b.height, b.width * 0.5) });
const SCREENS = GRAPH.sections.filter((s) => s.group === "flows").reduce((a, s) => a + s.ids.length - 1, 0);

function Detail({ c, onClose }: { c: Card; onClose: () => void }) {
  const rows: [string, React.ReactNode][] = [];
  if (c.time) rows.push(["시간", `${c.time} (${c.sec}초)`]);
  if (c.frames) rows.push(["프레임", `${c.frames[0]}–${c.frames[1]} · durationInFrames ${c.frames[1] - c.frames[0]}`]);
  rows.push([c.textLabel, c.text]);
  if (c.motion) rows.push(["움직임", c.motion]);
  if (c.via) rows.push(["넘어오는 동작", c.via]);
  if (c.usedIn) rows.push(["영상에서", `${c.usedIn} 장면과 같은 캡처`]);
  if (c.route) rows.push(["화면 주소", <a href={`${SITE}${c.route}`} target="_blank" rel="noreferrer">{c.route}</a>]);
  if (c.img && c.src) rows.push(["캡처", `public/shots/${c.img}.jpg · ${c.src[0]}×${c.src[1]}${c.cut ? " · 목록이 아주 길어 위 12000px까지만" : ""}`]);
  if (c.kind === "scene" && c.src && !c.phone && c.src[1] > c.src[0]) rows.push(["참고", `화면(${WIDTH}×${HEIGHT})보다 길어 위에서 아래로 내리며 보여 줌`]);
  return (
    <aside className="detail">
      <header>
        <span className="code" style={{ background: c.color }}>{c.code}</span>
        <h2>{c.title}</h2>
        <button type="button" onClick={onClose} aria-label="닫기">×</button>
      </header>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {c.img && (
        <a className="detail-img" href={shot(c.img)} target="_blank" rel="noreferrer" title="새 탭에서 원본 크기로 보기">
          <img src={shot(c.img)} alt={`${c.title} 화면 전체`} />
        </a>
      )}
    </aside>
  );
}

function Canvas() {
  const flow = useReactFlow();
  const [nodes, , onNodesChange] = useNodesState(GRAPH.nodes);
  const [focus, setFocus] = useState<string | null>(null);
  const [only, setOnly] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const sectionOf = useMemo(() => new Map(GRAPH.nodes.map((n) => [n.id, (n.data as { section?: string }).section])), []);
  const word = q.trim().toLowerCase();
  const hit = useCallback(
    (n: Node) => {
      if (!word || n.type !== "shot") return true;
      const c = n.data as Card;
      return [c.code, c.title, c.text, c.via, c.motion, c.route, n.id].some((v) => v?.toLowerCase().includes(word));
    },
    [word],
  );
  const shown = useMemo(
    () => nodes.map((n) => ({ ...n, hidden: only && !!focus && !!sectionOf.get(n.id) && sectionOf.get(n.id) !== focus, className: hit(n) ? undefined : "dim" })),
    [nodes, only, focus, sectionOf, hit],
  );
  const edges = useMemo(
    () => GRAPH.edges.map((e) => ({ ...e, hidden: only && !!focus && sectionOf.get(e.target) !== focus })),
    [only, focus, sectionOf],
  );

  const fit = (ids: string[], padding = 0.08) => flow.fitView({ nodes: ids.map((id) => ({ id })), duration: 500, padding, maxZoom: 1.2 });
  const go = (key: string) => {
    setFocus(key);
    const s = GRAPH.sections.find((x) => x.key === key);
    if (s) flow.fitBounds(head(s.box), { duration: 500, padding: 0.03 });
  };
  const pick = (id: string) => {
    setPicked(id);
    fit([id], 0.5);
  };
  const reset = () => {
    onNodesChange(GRAPH.nodes.map((n) => ({ id: n.id, type: "position" as const, position: n.position })));
    setTimeout(() => flow.fitView({ duration: 500, padding: 0.05 }), 0);
  };
  const json = () => {
    const data = {
      fps: FPS, width: WIDTH, height: HEIGHT, totalFrames: TOTAL_FRAMES,
      scenes: GRAPH.timed.map(({ index: _i, start, end, sec, ...s }) => ({ ...s, startSec: start, endSec: end, durationInFrames: s.frames, img: s.img ? `shots/${s.img}.jpg` : undefined })),
      spares: SPARES,
      flows: ROLE_FLOWS,
      cross: CROSS,
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "gatchi-late-video-plan.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pickedCard = picked ? (GRAPH.nodes.find((n) => n.id === picked)?.data as Card | undefined) : undefined;
  const group = (g: "flows" | "video") => GRAPH.sections.filter((s) => s.group === g);
  const rows = (g: "flows" | "video") =>
    group(g).map((s) => (
      <button key={s.key} type="button" className={`sec-row${focus === s.key ? " on" : ""}`} onClick={() => go(s.key)}>
        <i style={{ background: s.color }} />
        <span>
          <b>{s.name}</b>
          <small>{s.meta}</small>
        </span>
      </button>
    ));

  return (
    <div className="app">
      <header className="top">
        <h1>같이 늦게 · 화면 흐름도 · 영상 계획</h1>
        <span className="pill">{clock(TOTAL_SEC)}</span>
        <span className="muted">화면 {SCREENS} · 영상 장면 {GRAPH.timed.length} · 예비 {SPARES.length} · {WIDTH}×{HEIGHT} {FPS}fps</span>
        <span className="grow" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !word) return;
            const ids = nodes.filter((n) => n.type === "shot" && hit(n)).map((n) => n.id);
            if (ids.length) fit(ids, 0.2);
          }}
          placeholder="화면 찾기 (제목 · 설명 · 주소)"
          aria-label="화면 찾기"
        />
        <button type="button" onClick={() => flow.fitView({ duration: 500, padding: 0.05 })}>전체 보기</button>
        <button type="button" onClick={reset}>자리 되돌리기</button>
        <button type="button" onClick={json}>JSON</button>
      </header>

      <nav className="side" aria-label="구간">
        <label className="only">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> 고른 구간만 보기
        </label>
        <p className="side-h">전체 화면 흐름 <span>화면 {SCREENS}개</span></p>
        {rows("flows")}
        <p className="side-h">영상 장면 <span>{clock(TOTAL_SEC)}</span></p>
        {rows("video")}
        <p className="side-note">카드를 누르면 설명 · 넘어오는 동작 · 주소가 오른쪽에 나와요. 흰 점선은 역할을 건너가는 흐름, 점선 카드는 숨은 탭과 영상 예비 컷이에요.</p>
      </nav>

      <main className="canvas">
        <ReactFlow
          nodes={shown}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onNodeClick={(_, n) => n.type === "shot" && setPicked(n.id)}
          onPaneClick={() => setPicked(null)}
          colorMode="dark"
          minZoom={0.02}
          maxZoom={2.5}
          nodesConnectable={false}
          onInit={(inst) => inst.fitBounds(head(GRAPH.sections[0].box), { padding: 0.03 })}
          proOptions={{ hideAttribution: false }}
        >
          <Background variant={BackgroundVariant.Dots} gap={28} size={1.5} color="#2e2b28" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor={(n) => (n.type === "shot" ? (n.data as Card).color : n.type === "frame" ? "#1d1b1a" : "#fafaf9")} maskColor="rgba(0,0,0,.6)" bgColor="#141312" />
          <Panel position="bottom-center" className="strip-wrap">
            <div className="strip" role="list" aria-label="영상 시간 막대">
              {GRAPH.timed.map((s) => {
                const color = ACTS.find((a) => a.key === s.act)?.color;
                return (
                  <button key={s.id} type="button" role="listitem" className={picked === s.id ? "on" : ""} style={{ flexGrow: s.sec, background: color }} title={`${s.id} ${s.title} · ${clock(s.start)}–${clock(s.end)}`} onClick={() => pick(s.id)}>
                    {s.id.slice(1)}
                  </button>
                );
              })}
            </div>
            <div className="strip-marks">
              <span>0:00</span>
              <span>{clock(Math.round(TOTAL_SEC / 2))}</span>
              <span>{clock(TOTAL_SEC)}</span>
            </div>
          </Panel>
        </ReactFlow>
        {pickedCard && <Detail c={pickedCard} onClose={() => setPicked(null)} />}
      </main>
    </div>
  );
}

export function Board() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}
