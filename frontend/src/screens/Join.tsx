// QR로 들어온 심사위원 — 가게 하나를 배정받고 사장님 화면으로. 설계: docs/design.md §6
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Page } from "@/app/bits";
import { Mascot } from "@/app/Mascot";
import { hourLabel } from "../lib/model";
import { shopById } from "../store";
import { claim, href, useSync } from "../sync";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";
import { useApprovals } from "../lib/approvals";
import { litOf } from "../lib/lit";

export function Join() {
  const sync = useSync();
  const approvals = useApprovals();
  const [mapRef, mapW] = useWidth<HTMLDivElement>(480);
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);

  if (!sync.room) {
    return (
      <Page className="max-w-xl">
        <Empty pose="map" title="방 코드가 없어요">발표 화면의 QR을 찍거나, 화면에 보이는 4자리 코드를 넣어 주세요.</Empty>
        <RoomEntry />
      </Page>
    );
  }
  const me = sync.you ? shopById.get(sync.you) : undefined;
  // 켜짐 = 성립 + 서울시 승인 (lib/lit.ts)
  const now = litOf(sync.pledges, approvals);
  const seeded = sync.pledges.map((p) => p.shop);

  if (!me) {
    const [pose, title, body] =
      sync.status === "full" ? (["map", "가게가 다 찼어요", "일반 사용자 화면에서 골목이 켜지는 걸 봐 주세요."] as const)
      : sync.status === "missing" ? (["sleep", "방이 없거나 만료됐어요", "발표 화면의 QR을 다시 찍어 주세요."] as const)
      : sync.status === "offline" || sync.status === "nostore" ? (["sleep", "연결하지 못했어요", "와이파이를 확인해 주세요. 연결되면 이어져요."] as const)
      : (["wave", "가게를 배정받는 중…", null] as const);
    return (
      <Page className="max-w-xl">
        <Empty pose={pose} title={title}>
          {body}
          {sync.status === "missing" && <RoomEntry />}
          {sync.status === "full" && (
            <div className="mt-4">
              <Button asChild variant="outline"><a href={href("/tonight", sync.room)}>일반 사용자 화면</a></Button>
            </div>
          )}
        </Empty>
      </Page>
    );
  }

  return (
    <Page className="max-w-xl">
      <section className="enter rounded-3xl border border-border bg-card p-5 md:p-7">
        <div className="flex items-center gap-4">
          <Mascot pose="wave" eager className="w-20 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">방 {sync.room} · 종로구 삼청동</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">오늘 밤, 이 가게 사장님</h1>
          </div>
        </div>
        <p className="mt-5 text-xl font-semibold">
          {me.addr} <span className="font-normal text-muted-foreground">· {me.kind}</span>
        </p>
        <p className="mt-1 text-[15px] text-muted-foreground">평소 {hourLabel(21)} 마감 · 혼자 늦게 열면 손해일 수 있어요</p>
        <div ref={mapRef} className="mt-4 overflow-hidden rounded-2xl">
          <AlleyMap result={now} width={mapW} height={Math.round(mapW * 0.6)} focus={[...seeded, me.id]} meId={me.id} label="삼청로 지도 — 흰 고리가 배정받은 가게" />
        </div>
        <Button asChild size="lg" className="mt-5 w-full">
          <a href={href("/owner", sync.room)}>
            같이 열지 정하러 가기 <ArrowRight className="size-5" aria-hidden />
          </a>
        </Button>
      </section>
    </Page>
  );
}

/** QR 없이 들어온 사람도 막히지 않게 — 방 코드 입력, 또는 방 없이 혼자 체험 */
const ROOM_RE = /^[A-HJ-NP-Z2-9]{4}$/;
function RoomEntry() {
  const [code, setCode] = useState("");
  const ok = ROOM_RE.test(code);
  return (
    <div className="mx-auto mt-2 grid w-full max-w-sm gap-3 text-left">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) location.hash = href("/join", code);
        }}
      >
        <label htmlFor="room-code" className="sr-only">방 코드 4자리</label>
        <Input
          id="room-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4))}
          placeholder="방 코드 (예: K7QX)"
          autoComplete="off"
          autoCapitalize="characters"
          inputMode="text"
          className="h-12 min-w-0 flex-1 rounded-2xl text-center font-mono text-lg tracking-[0.3em] placeholder:font-sans placeholder:text-base placeholder:tracking-normal"
        />
        <Button type="submit" size="lg" className="h-12" disabled={!ok}>들어가기</Button>
      </form>
      <Button asChild variant="outline" size="lg" className="h-12">
        <a href={href("/owner", null)}>
          방 없이 사장님 체험하기 <ArrowRight className="size-5" aria-hidden />
        </a>
      </Button>
    </div>
  );
}
