// 발표 화면 (프로젝터 1920×1080) — QR로 심사위원을 받고, 조건이 채워지는 순간 골목에 불이 켜진다.
// 설계: docs/design.md §6 · 무대 흐름 §9.1
import { Bot, Lock, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mascot } from "@/app/Mascot";
import { Mark } from "@/app/Shell";
import { ThemePicker } from "@/app/ThemePicker";
import { cn } from "@/lib/utils";
import { renderSVG } from "uqr";
import { groups, openAtLeast, resolve, waiting } from "../lib/match";
import { groupOf, THEMES } from "../lib/theme";
import { hourLabel } from "../lib/model";
import { shopById } from "../store";
import { createRoom, hostOp, href, savedHost, useSync, type Host } from "../sync";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";
import { useApprovals } from "../lib/approvals";
import { litOf } from "../lib/lit";

const PULSE_MS = 900;

export function Stage({ room }: { room: string | null }) {
  const sync = useSync();
  const approvals = useApprovals();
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

  // 켜짐 = 성립 + 서울시 승인 (lib/lit.ts)
  const now = litOf(sync.pledges, approvals);
  const n24 = openAtLeast(now, 24);
  const wait24 = waiting(sync.pledges, now, 24).length;
  // 4곳이 모였지만(성립) 서울시 승인 전인 가게
  const formed = resolve(sync.pledges);
  const held24 = openAtLeast(formed, 24) - n24;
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
    <main className="grid min-h-dvh gap-7 p-5 md:p-9 lg:grid-cols-[minmax(420px,30%)_1fr]">
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <a href="#/" className="flex items-center gap-2.5 text-xl font-semibold text-muted-foreground"><Mark className="size-8" />같이 늦게 · 삼청동</a>
          <ThemePicker />
        </div>
        <h1 className="text-[34px] leading-[44px] font-bold tracking-tight">QR을 찍어 삼청동 사장님이 되어 주세요</h1>
        <div className="flex items-end gap-5">
          <div className="aspect-square w-[min(100%,340px)] rounded-3xl bg-white p-3" aria-label={`참여 주소 ${joinUrl}`} role="img" dangerouslySetInnerHTML={{ __html: qr }} />
          <Mascot pose={n24 > 0 ? "cheer" : "wave"} eager className="hidden w-28 xl:block" />
        </div>
        <p className="text-[28px] text-muted-foreground">
          방 <b className="ml-2 text-[44px] tracking-[0.12em] text-foreground tabular-nums">{room ?? "…"}</b>
        </p>
        <label className="grid gap-1">
          <span className="text-xs text-muted-foreground">QR 주소</span>
          <Input value={origin} onChange={(e) => setOrigin(e.target.value.replace(/\/$/, ""))} spellCheck={false} className="h-10 rounded-xl text-sm" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl border border-border bg-card px-5 py-4">
            <p className="text-lg text-muted-foreground">참여</p>
            <p className="text-[56px] leading-[64px] font-bold tabular-nums">{sync.claims}<span className="ml-1 text-2xl text-muted-foreground">명</span></p>
          </div>
          <div className="rounded-3xl border border-border bg-card px-5 py-4">
            <p className="text-lg text-muted-foreground">켜진 가게</p>
            <p className="text-[56px] leading-[64px] font-bold text-lit tabular-nums">{now.size}<span className="ml-1 text-2xl text-muted-foreground">곳</span></p>
          </div>
        </div>
        {host ? (
          <div className="mt-auto flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => void hostOp(host, "bot")} title="단축키 A"><Bot className="size-4" aria-hidden />자동 진행</Button>
            <Button variant="outline" onClick={() => void hostOp(host, "lock", { locked: !sync.locked })}><Lock className="size-4" aria-hidden />{sync.locked ? "확정 풀기" : "오후 5시 확정"}</Button>
            <Button variant="outline" onClick={() => confirm("약속을 처음 상태로 되돌릴까요? (배정된 가게는 유지)") && void hostOp(host, "reset")}><RotateCcw className="size-4" aria-hidden />초기화</Button>
            <Button variant="ghost" onClick={() => confirm("새 방을 만들면 지금 참여자는 QR을 다시 찍어야 해요.") && newRoom()}>새 방</Button>
          </div>
        ) : (
          room && <p className="text-sm text-muted-foreground">이 기기엔 발표자 키가 없어 보기만 해요. <Button variant="link" className="h-auto p-0" onClick={newRoom}>새 방 만들기</Button></p>
        )}
        {(err || sync.error) && <p className="text-sm text-negative" role="alert">{err ?? sync.error}</p>}
        {sync.status === "missing" && <p className="text-sm text-negative">방이 만료됐어요. <Button variant="link" className="h-auto p-0" onClick={newRoom}>새 방 만들기</Button></p>}
        {(sync.status === "offline" || sync.status === "nostore") && <p className="text-sm text-negative" role="status">공유 서버 연결이 끊겼어요 — 다시 시도 중</p>}
      </section>

      <section className="flex min-w-0 flex-col gap-4">
        <h2 className={cn("flex flex-wrap items-center gap-4 text-[44px] leading-[56px] font-bold tracking-tight transition-transform duration-300", moment && "moment")} style={{ transformOrigin: "left center" }} aria-live="polite">
          {n24 > 0 ? (
            <span><span className="text-lit">{hourLabel(24)}까지 {n24}곳</span>, 골목에 불이 켜졌어요</span>
          ) : held24 > 0 ? (
            <span>&lsquo;{THEMES[0]}&rsquo; <span className="tabular-nums">{held24}</span>곳이 모였어요 · 서울시 승인 대기</span>
          ) : wait24 > 0 ? (
            <span>{hourLabel(24)} 이벤트 &lsquo;{THEMES[0]}&rsquo; <span className="tabular-nums">{wait24}</span>곳이 기다려요</span>
          ) : (
            <span>오늘 밤 삼청로</span>
          )}
          {sync.locked && <Badge variant="outline" className="h-9 rounded-full px-4 text-lg"><Lock className="size-4" aria-hidden />확정</Badge>}
        </h2>
        <p className="text-[26px] leading-[34px] text-muted-foreground">
          {gs.length ? gs.map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(now, g.until)}곳`).join(" · ") : "아직 성립한 약속이 없어요"}
        </p>
        <div ref={mapRef} className="rounded-3xl border border-border bg-card p-3">
          <AlleyMap result={now} width={mapW - 24} height={Math.round(Math.min((mapW - 24) * 0.56, 640))} focus={[...sync.pledges.map((p) => p.shop)]} pulse={pulse} label="삼청로 지도 — 불빛 색이 오늘 밤 함께 늦게 여는 가게" />
        </div>
        <ul className="grid text-[22px] leading-[30px]" aria-label="최근 약속">
          {guests.slice(0, 5).map((p) => {
            const s = shopById.get(p.shop);
            const on = now.has(p.shop);
            const held = !on && formed.has(p.shop);
            return (
              <li key={p.shop} className={cn("grid grid-cols-[1fr_auto_auto] items-center gap-5 border-b border-border px-1 py-2.5", p.at === newest && "feed-fresh")}>
                <span className="truncate">
                  {s?.addr ?? p.shop} <span className="text-muted-foreground">· {s?.kind}{p.by === "bot" ? " · 자동" : ""}</span>
                </span>
                <span className="text-muted-foreground tabular-nums">{groupOf(p) ? `${groupOf(p)!.theme} · ` : ""}{p.tiers.map((t) => hourLabel(t.until)).join(" / ")}</span>
                <Badge className={cn("h-8 rounded-full px-3 text-base", on ? "bg-lit text-lit-foreground" : "bg-secondary text-secondary-foreground")}>{on ? "켜짐" : held ? "승인 대기" : "대기"}</Badge>
              </li>
            );
          })}
          {!guests.length && <li className="text-muted-foreground">심사위원 약속이 여기에 올라와요</li>}
        </ul>
      </section>
    </main>
  );
}
