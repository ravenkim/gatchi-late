// 약속 상태 동기화 — 두 모드. 설계: docs/design.md §4.4
//   로컬 모드 (주소에 room 없음): 예선과 같이 이 브라우저 localStorage에만. '우리 가게'는 데모 가게
//   방 모드 (#/...?room=K7QX): /api/room을 1.5초마다 폴링, 약속·취소는 낙관적으로 먼저 반영
import { useSyncExternalStore } from "react";
import type { Group, Pledge, Tier } from "./lib/match";
import { demo } from "./store";

export type RoomPledge = Pledge & { by?: "seed" | "guest" | "bot"; at?: number };
export type Status = "local" | "loading" | "ok" | "offline" | "missing" | "full" | "nostore";
export type SyncState = {
  room: string | null;
  pledges: RoomPledge[];
  you: string | null; // 내 가게 ID (로컬 모드는 데모 가게, 방 모드는 배정 전 null)
  locked: boolean;
  claims: number;
  /** 방 모드의 서울시 승인 — "대표|테마" → ok·no (서버가 기기끼리 맞춘다). 로컬 모드는 비어 있고 lib/approvals.ts가 이 기기에 둔다 */
  approvals: Record<string, "ok" | "no">;
  v: number;
  status: Status;
  lastOk: number | null;
  error: string | null; // 마지막 동작의 실패 이유 (한 줄)
};

export const POLL_MS = 1500;
const MAX_BACKOFF_MS = 6000;
const LOCAL_KEY = "gatchi-late-demo-v1";
const CLIENT_KEY = "gatchi-late-client";
const ME_KEY = "gatchi-late-me"; // 로컬 모드에서 사장님이 고른 '내 가게' (골목 가게 ID)

export const seedPledges: RoomPledge[] = demo.pledges.map((p, i) => ({ shop: p.shop, tiers: [{ until: p.until, minShops: p.minShops }], by: "seed", at: i }));

// ── 주소 ───────────────────────────────────────────────────────────────
export type Route = { path: string; room: string | null; tab: string | null; area: string | null; spot: string | null; notice: string | null; ev: string | null };
/** 지역 — 핫플 코드(POI066) · my(내 위치) · samcheong(같이 늦게 골목). 관제에서 추가한 동(D+상권 코드)·상권(S+상권 코드) */
export const AREA_RE = /^(POI\d{3}|my|samcheong|[DS]\d{6,8})$/;
/** 상권 코드 (서울시 상권분석서비스 TRDAR_CD) */
export const SPOT_RE = /^\d{6,8}$/;
/** 팝업 공고 id (lib/notices.ts) — 기업 공고 상세 #/biz?notice=demo-samcheong */
export const NOTICE_RE = /^[\w.-]{1,80}$/;
/** 행사 id (서울 문화행사) — 일반 사용자 지도에 그 행사장을 크게 띄운다 #/tonight?area=POI009&ev=160011 */
export const EV_RE = /^[\w.-]{1,40}$/;
export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "") || "/";
  const [path, q = ""] = h.split("?");
  const sp = new URLSearchParams(q);
  const room = sp.get("room");
  const tab = sp.get("tab");
  const area = sp.get("area");
  const spot = sp.get("spot");
  const notice = sp.get("notice");
  const ev = sp.get("ev");
  return {
    path: path || "/",
    room: room && /^[A-HJ-NP-Z2-9]{4}$/.test(room.toUpperCase()) ? room.toUpperCase() : null,
    tab: tab && /^[a-z]{2,10}$/.test(tab) ? tab : null,
    area: area && AREA_RE.test(area) ? area : null,
    spot: spot && SPOT_RE.test(spot) ? spot : null,
    notice: notice && NOTICE_RE.test(notice) ? notice : null,
    ev: ev && EV_RE.test(ev) ? ev : null,
  };
}
/** 화면 주소 — 기능 탭(tab)과 방(room), 일반 사용자 흐름의 지역·상권을 붙인다. #/tonight?area=POI066&spot=3110055 */
export function href(path: string, room: string | null, tab?: string | null, where?: { area?: string | null; spot?: string | null; notice?: string | null; ev?: string | null }): string {
  const q = new URLSearchParams();
  if (tab) q.set("tab", tab);
  if (where?.area) q.set("area", where.area);
  if (where?.spot) q.set("spot", where.spot);
  if (where?.notice) q.set("notice", where.notice);
  if (where?.ev) q.set("ev", where.ev);
  if (room) q.set("room", room);
  const s = q.toString();
  return `#${path}${s ? `?${s}` : ""}`;
}

// ── 기기 ID ────────────────────────────────────────────────────────────
export function clientId(): string {
  try {
    const old = localStorage.getItem(CLIENT_KEY);
    if (old && /^[A-Za-z0-9_-]{16,40}$/.test(old)) return old;
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("") + "-" + Date.now().toString(36);
    localStorage.setItem(CLIENT_KEY, id);
    return id;
  } catch {
    return "nostorage-" + Math.random().toString(36).slice(2, 14).padEnd(12, "0");
  }
}

// ── 상태 저장소 ─────────────────────────────────────────────────────────
function loadLocal(): RoomPledge[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) return JSON.parse(raw) as RoomPledge[];
  } catch {
    /* 못 읽으면 시드 */
  }
  return seedPledges;
}
/** 로컬 모드의 내 가게 — 고른 적 없거나 골목에 없는 ID면 데모 가게 */
function loadMe(): string {
  try {
    const id = localStorage.getItem(ME_KEY);
    if (id && demo.alley.shops.some((x) => x.id === id)) return id;
  } catch {
    /* 못 읽으면 데모 가게 */
  }
  return demo.me;
}
const localState = (): SyncState => ({ room: null, pledges: typeof localStorage === "undefined" ? seedPledges : loadLocal(), you: typeof localStorage === "undefined" ? demo.me : loadMe(), locked: false, claims: 0, approvals: {}, v: 0, status: "local", lastOk: null, error: null });

let state: SyncState = localState();
let overlay: { shop: string; pledge: RoomPledge | null } | null = null; // 응답 오기 전 내 변경
let view: SyncState = state;
const listeners = new Set<() => void>();

function emit() {
  view = overlay ? { ...state, pledges: [...state.pledges.filter((p) => p.shop !== overlay!.shop), ...(overlay.pledge ? [overlay.pledge] : [])] } : state;
  listeners.forEach((l) => l());
}
function set(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  emit();
}

type Wire = { id: string; v: number; locked: boolean; pledges: RoomPledge[]; claims: number; approvals?: Record<string, "ok" | "no">; you?: { shop: string }; same?: true };
function apply(w: Wire) {
  if (w.id !== state.room) return; // 그 사이 방이 바뀜
  if (w.same) return set({ status: "ok", lastOk: Date.now() });
  if (w.v < state.v) return; // 늦게 도착한 옛 응답
  set({ v: w.v, locked: w.locked, pledges: w.pledges, claims: w.claims, approvals: w.approvals ?? {}, you: w.you?.shop ?? state.you, status: "ok", lastOk: Date.now() });
}

// ── 폴링 ───────────────────────────────────────────────────────────────
let timer: ReturnType<typeof setTimeout> | null = null;
let delay = POLL_MS;
let gen = 0; // 방이 바뀌면 이전 폴링 루프를 버린다

function schedule(g: number, ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void poll(g), ms);
}

async function poll(g: number) {
  if (g !== gen || !state.room) return;
  if (typeof document !== "undefined" && document.hidden) return; // visibilitychange에서 다시 시작
  try {
    const r = await fetch(`/api/room?id=${state.room}&v=${state.v}&client=${clientId()}`, { cache: "no-store" });
    if (g !== gen) return;
    if (r.status === 404) return set({ status: "missing" });
    if (r.status === 503) throw new Error("nostore");
    if (!r.ok) throw new Error(String(r.status));
    apply((await r.json()) as Wire);
    delay = POLL_MS;
  } catch (e) {
    if (g !== gen) return;
    set({ status: e instanceof Error && e.message === "nostore" ? "nostore" : "offline" });
    delay = Math.min(delay * 2, MAX_BACKOFF_MS);
  }
  schedule(g, delay);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.room) void poll(gen);
  });
}

/** 주소의 방에 맞춘다 (main.tsx가 해시가 바뀔 때마다 부른다) */
export function enterRoom(room: string | null) {
  if (room === state.room) return;
  gen++;
  if (timer) clearTimeout(timer);
  overlay = null;
  delay = POLL_MS;
  if (!room) {
    state = localState();
    return emit();
  }
  state = { room, pledges: [], you: null, locked: false, claims: 0, approvals: {}, v: -1, status: "loading", lastOk: null, error: null };
  emit();
  void poll(gen);
}

// ── 동작 ───────────────────────────────────────────────────────────────
async function call(body: Record<string, unknown>): Promise<Wire> {
  const r = await fetch("/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message ?? "공유 서버에 연결하지 못했어요"), { code: j.error as string | undefined, status: r.status });
  return j as Wire;
}

/** 방 모드에서 가게 배정 (이미 있으면 같은 가게) */
export async function claim(): Promise<void> {
  const room = state.room;
  if (!room) return;
  try {
    apply(await call({ op: "claim", id: room, client: clientId() }));
  } catch (e) {
    const code = (e as { code?: string }).code;
    set({ status: code === "full" ? "full" : code === "missing" ? "missing" : state.status, error: (e as Error).message });
  }
}

/** 내가 대표로 묶어 신청한 다른 가게의 약속인가 (로컬 모드 — 다시 신청·취소하면 묶음째 바뀐다) */
const ledBy = (p: RoomPledge, me: string) => p.shop !== me && p.by === "guest" && p.group?.lead === me;

/**
 * 약속·동참. group을 주면 테마 신청이다 — 내가 대표면 mates(미리 합의한 가게)까지 한 번에 올리고, 남의 테마면 그 테마에 함께한다.
 * 방 모드는 기기마다 가게가 하나라 mates를 보내지 않는다(다른 참가자가 '함께하기'로 합류).
 */
export async function pledge(tiers: Tier[], group?: Group, mates: string[] = []): Promise<void> {
  const me = state.you;
  if (!me) return;
  const g = group ? { group } : {};
  if (!state.room) {
    const at = Date.now();
    const lead = group?.lead === me;
    const add = lead ? mates.filter((id) => id !== me && demo.alley.shops.some((x) => x.id === id)) : [];
    const next = [
      ...state.pledges.filter((p) => p.shop !== me && !ledBy(p, me) && !add.includes(p.shop)),
      { shop: me, tiers, by: "guest" as const, at, ...g },
      ...add.map((shop, i) => ({ shop, tiers, by: "guest" as const, at: at + 1 + i, ...g })),
    ];
    saveLocal(next);
    return set({ pledges: next, error: null });
  }
  overlay = { shop: me, pledge: { shop: me, tiers, by: "guest", at: Date.now(), ...g } };
  set({ error: null });
  try {
    const w = await call({ op: "pledge", id: state.room, client: clientId(), tiers, ...g });
    overlay = null;
    apply(w);
  } catch (e) {
    overlay = null;
    set({ error: (e as Error).message, locked: (e as { code?: string }).code === "locked" ? true : state.locked });
  }
}

export async function cancel(): Promise<void> {
  const me = state.you;
  if (!me) return;
  if (!state.room) {
    const next = state.pledges.filter((p) => p.shop !== me && !ledBy(p, me));
    saveLocal(next);
    return set({ pledges: next, error: null });
  }
  overlay = { shop: me, pledge: null };
  set({ error: null });
  try {
    const w = await call({ op: "cancel", id: state.room, client: clientId() });
    overlay = null;
    apply(w);
  } catch (e) {
    overlay = null;
    set({ error: (e as Error).message });
  }
}

/** 방 모드 서울시 승인 — key는 "대표|테마", state가 null이면 처리 전으로 되돌린다. 응답 전에 먼저 반영한다 */
export async function approveRoom(key: string, decision: "ok" | "no" | null): Promise<void> {
  const room = state.room;
  if (!room) return;
  const next = { ...state.approvals };
  if (decision) next[key] = decision;
  else delete next[key];
  set({ approvals: next, error: null });
  try {
    apply(await call({ op: "approve", id: room, key, state: decision }));
  } catch (e) {
    set({ error: (e as Error).message });
  }
}

function saveLocal(p: RoomPledge[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(p));
  } catch {
    /* 저장 못 해도 화면은 동작 */
  }
}
/** 내 가게 바꾸기 — 로컬 모드만. 방 모드는 서버가 겹치지 않게 배정하므로 바꾸지 않는다 */
export function setMyShop(id: string): boolean {
  if (state.room || !demo.alley.shops.some((x) => x.id === id)) return false;
  try {
    localStorage.setItem(ME_KEY, id);
  } catch {
    /* 저장 못 해도 이번 화면에서는 바뀐다 */
  }
  set({ you: id, error: null });
  return true;
}

export function resetLocal() {
  saveLocal(seedPledges);
  set({ pledges: seedPledges, error: null });
}

// ── 발표자 ─────────────────────────────────────────────────────────────
const HOST_KEY = "gatchi-late-host";
export type Host = { id: string; hostKey: string };
export function savedHost(): Host | null {
  try {
    return JSON.parse(localStorage.getItem(HOST_KEY) ?? "null");
  } catch {
    return null;
  }
}
export async function createRoom(): Promise<Host> {
  const w = (await call({ op: "create" })) as Wire & { hostKey: string };
  const h = { id: w.id, hostKey: w.hostKey };
  try {
    localStorage.setItem(HOST_KEY, JSON.stringify(h));
  } catch {
    /* 새로고침하면 발표자 키를 잃는다 — 화면에 그대로 진행 가능 */
  }
  return h;
}
/** 발표자 동작: reset · lock · bot */
export async function hostOp(h: Host, op: "reset" | "lock" | "bot", extra: Record<string, unknown> = {}) {
  try {
    apply(await call({ op, id: h.id, hostKey: h.hostKey, ...extra }));
    set({ error: null });
  } catch (e) {
    set({ error: (e as Error).message });
  }
}

// ── React ──────────────────────────────────────────────────────────────
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useSync = () => useSyncExternalStore(subscribe, () => view, () => view);
