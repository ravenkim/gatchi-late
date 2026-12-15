// 발표 화면 (프로젝터 1920×1080) — QR로 심사위원을 받고, 조건이 채워지는 순간 골목에 불이 켜진다.
// 설계: docs/design.md §6 · 무대 흐름 §9.1
import { useEffect, useMemo, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { groups, openAtLeast, resolve, waiting } from "../lib/match";
import { hourLabel } from "../lib/model";
import { shopById } from "../store";
import { createRoom, hostOp, href, savedHost, useSync, type Host } from "../sync";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

const PULSE_MS = 900;

export function Stage({ room }: { room: string | null }) {
  const sync = useSync();
  const [host, setHost] = useState<Host | null>(() => {
    const h = savedHost();
    return h && (!room || h.id === room) ? h : null;
  });
  const [err, setErr] = useState<string | null>(null);

  const newRoom = () => {
    setErr(null);
    createRoom()
      .then((h) => {
        setHost(h);
        location.hash = href("/stage", h.id);
      })
      .catch((e: Error) => setErr(`방을 만들지 못했어요 — ${e.message}. 로컬 시연은 docs/design.md §9.3`));
  };

  // 주소에 방이 없으면: 저장된 발표자 방으로, 없으면 새로 만든다
  useEffect(() => {
    if (room) {
      const h = savedHost();
      setHost(h && h.id === room ? h : null);
      return;
    }
    const h = savedHost();
    if (h) location.hash = href("/stage", h.id);
    else newRoom();
  }, [room]); // eslint-disable-line react-hooks/exhaustive-deps

  // QR 주소: localhost로 띄웠으면 노트북 LAN IP로 (vite 미들웨어 /api/lan)
  const [origin, setOrigin] = useState(location.origin);
  useEffect(() => {
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    fetch("/api/lan")
      .then((r) => r.json())
      .then((j: { origins?: string[] }) => j.origins?.[0] && setOrigin(j.origins[0]))
      .catch(() => {});
  }, []);
  const joinUrl = room ? `${origin}/${href("/join", room)}` : "";
  const qr = useMemo(() => (joinUrl ? renderSVG(joinUrl, { border: 2, whiteColor: "#ffffff", blackColor: "#000000" }) : ""), [joinUrl]);

  const now = resolve(sync.pledges);
  const n24 = openAtLeast(now, 24);
  const wait24 = waiting(sync.pledges, now, 24).length;
  const gs = groups(now);

  // 방금 켜진 가게 → 한 번 커졌다 돌아옴, 24시 골목이 켜지는 순간 → 제목 강조
  const prevLit = useRef<Set<string> | null>(null);
  const prev24 = useRef(0);
  const [pulse, setPulse] = useState<Set<string>>(new Set());
  const [moment, setMoment] = useState(false);
  const litKey = [...now.keys()].sort().join(",");
  useEffect(() => {
    const lit = new Set(now.keys());
    if (prevLit.current && sync.status === "ok") {
      const fresh = [...lit].filter((s) => !prevLit.current!.has(s));
      if (fresh.length) {
        setPulse(new Set(fresh));
        setTimeout(() => setPulse(new Set()), PULSE_MS);
      }
      if (prev24.current === 0 && n24 > 0) {
        setMoment(true);
        setTimeout(() => setMoment(false), 4000);
      }
    }
    if (sync.status === "ok") {
      prevLit.current = lit;
      prev24.current = n24;
    }
  }, [litKey, sync.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // 키보드: A = 자동 진행 (심사위원이 QR을 안 찍을 때)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (host && (e.key === "a" || e.key === "A")) void hostOp(host, "bot");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [host]);

  const [mapRef, mapW] = useWidth<HTMLDivElement>(1200);
  const guests = sync.pledges.filter((p) => p.by !== "seed").sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const newest = guests[0]?.at ?? 0;

  return (
    <main className="stage">
      <section className="stage-side">
        <div className="stage-brand">같이 늦게 · 종로구 삼청동</div>
        <h1 className="stage-ask">QR을 찍어 삼청동 사장님이 되어 주세요</h1>
        <div className="stage-qr" aria-label={`참여 주소 ${joinUrl}`} dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="stage-code">
          방 <b className="num">{room ?? "…"}</b>
        </p>
        <label className="stage-url">
          <span className="faint small">QR 주소</span>
          <input value={origin} onChange={(e) => setOrigin(e.target.value.replace(/\/$/, ""))} spellCheck={false} />
        </label>
        <div className="stage-stats">
          <div>
            <p className="kpi-label">참여</p>
            <p className="stage-num num">{sync.claims}<span className="unit">명</span></p>
          </div>
          <div>
            <p className="kpi-label">함께 늦게 여는 가게</p>
            <p className="stage-num num lit">{now.size}<span className="unit">곳</span></p>
          </div>
        </div>
        {host ? (
          <div className="stage-controls">
            <button className="btn btn-ghost" onClick={() => void hostOp(host, "bot")} title="단축키 A">자동 진행</button>
            <button className="btn btn-ghost" onClick={() => void hostOp(host, "lock", { locked: !sync.locked })}>{sync.locked ? "확정 풀기" : "오후 5시 확정"}</button>
            <button className="btn btn-ghost" onClick={() => confirm("약속을 처음 상태로 되돌릴까요? (배정된 가게는 유지)") && void hostOp(host, "reset")}>초기화</button>
            <button className="btn-text" onClick={() => confirm("새 방을 만들면 지금 참여자는 QR을 다시 찍어야 해요.") && newRoom()}>새 방</button>
          </div>
        ) : (
          room && <p className="small faint">이 기기엔 발표자 키가 없어 보기만 할 수 있어요. <button className="btn-text" onClick={newRoom}>새 방 만들기</button></p>
        )}
        {(err || sync.error) && <p className="small neg" role="alert">{err ?? sync.error}</p>}
        {sync.status === "missing" && <p className="small neg">방이 만료됐어요. <button className="btn-text" onClick={newRoom}>새 방 만들기</button></p>}
        {(sync.status === "offline" || sync.status === "nostore") && <p className="small neg">공유 서버 연결이 끊겼어요 — 다시 시도 중</p>}
      </section>

      <section className="stage-main">
        <h2 className={`stage-head${moment ? " moment" : ""}`} aria-live="polite">
          {n24 > 0 ? (
            <span><span className="lit">{hourLabel(24)}까지 {n24}곳</span>, 골목에 불이 켜졌어요</span>
          ) : wait24 > 0 ? (
            <span>{hourLabel(24)} 약속 <span className="num">{wait24}</span>곳이 조건을 기다려요</span>
          ) : (
            <span>오늘 밤 삼청로</span>
          )}
          {sync.locked && <span className="pill pill-neutral stage-locked">오후 5시 확정</span>}
        </h2>
        <p className="stage-sub">
          {gs.length ? gs.map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(now, g.until)}곳`).join(" · ") : "아직 성립한 약속이 없어요"}
        </p>
        <div ref={mapRef} className="stage-map">
          <AlleyMap result={now} width={mapW} height={Math.round(Math.min(mapW * 0.56, 640))} focus={[...sync.pledges.map((p) => p.shop)]} pulse={pulse} label="삼청로 지도 — 불빛 색이 오늘 밤 함께 늦게 여는 가게" />
        </div>
        <div className="stage-feed" aria-label="최근 약속">
          {guests.slice(0, 5).map((p) => {
            const s = shopById.get(p.shop);
            const on = now.has(p.shop);
            return (
              <div key={p.shop} className={`stage-feed-row${p.at === newest ? " fresh" : ""}`}>
                <span>
                  {s?.addr ?? p.shop} <span className="faint">· {s?.kind}{p.by === "bot" ? " · 자동" : ""}</span>
                </span>
                <span className="muted num">
                  {p.tiers.map((t) => `${t.minShops}곳 이상이면 ${hourLabel(t.until)}`).join(" / ")}
                </span>
                <span className={`pill ${on ? "pill-lit" : "pill-neutral"}`}>{on ? "성립" : "대기"}</span>
              </div>
            );
          })}
          {!guests.length && <p className="faint">심사위원 약속이 여기에 올라와요</p>}
        </div>
      </section>
    </main>
  );
}
