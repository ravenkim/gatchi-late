// 팝업 공고와 기업 입찰 — 정의: docs/product-plan.md §12 (2026-12-18 바꿈)
//
// 두 가지 공고:
//   기간 공고(term) — 서울시·자치구가 골목을 추가하고 그 골목의 빈 점포와 기간(1주·1달)을 정해 올린다
//   오늘 밤(night)  — 늦게 여는(성립·동참) 사장님이 자기 가게 앞 자리를 그 밤 하루만 내놓는다. 매일 할 수 있다
// 기업은 기업 화면(#/biz)에서 공고를 보고 입찰한다. 높은 입찰 순으로 '기업 자리' 수만큼 낙찰(시장가, 낸 값 그대로).
// 빈 점포는 골목 가게 → 동네 마켓 셀러(추첨) → 기업 순으로 나누므로(lib/popup.ts), 공고에는 기업 몫 자리 수만 건다.
//
// 저장: 이 기기에만(localStorage). 서버로 보내지 않는다 — 방 모드도 공고는 기기마다 따로다.
// 처음 온 기기에도 화면이 비지 않게 예시 공고(demo)를 날마다 오늘 날짜 기준으로 깐다. 예시 입찰가도 예시다.
import { useSyncExternalStore } from "react";
import { fairSort } from "./fair";
import { demo } from "../store";

export type NoticeKind = "term" | "night";
/** lat·lon — 약도에 찍을 자리 (예시 공고만. 없으면 약도가 가운데 둘레에 둔다) */
export type Spot = { id: string; addr: string; floor?: string; size?: string; lat?: number; lon?: number };
export type Bid = { id: string; brand: string; amount: number; at: number; mine?: true };
export type Notice = {
  id: string;
  kind: NoticeKind;
  /** 3D 관제 지역 코드 (samcheong · POI… · D… · S…) */
  area: string;
  areaName: string;
  gu: string | null;
  /** 기간 공고: 빈 점포 / 오늘 밤: 가게 앞 자리 하나 */
  spots: Spot[];
  /** 기업 몫 자리 수 — 높은 입찰 순으로 이만큼 낙찰 */
  brandSlots: number;
  /** 첫 밤 · 마지막 밤 (YYYY-MM-DD) */
  from: string;
  to: string;
  nights: number;
  /** 최소 입찰가 — 기간 공고는 기간 전체, 오늘 밤은 그 밤 */
  minBid: number;
  /** 입찰 마감 (ms) */
  closes: number;
  /** 오늘 밤 공고를 낸 가게 */
  shop?: string;
  demo?: true;
  at: number;
};
export type NewTerm = { area: string; areaName: string; gu: string | null; spots: Omit<Spot, "id">[]; brandSlots: number; term: Term; from: string; perNight: number };

export const TERMS = { week: { label: "1주", nights: 7 }, month: { label: "1달", nights: 30 } } as const;
export type Term = keyof typeof TERMS;
/** 밤 기준가 (가정) — 빈 점포 한 곳 · 가게 앞 자리 하나. 최소 입찰가 = 기준가 × 밤 수 */
export const BASE = { shop: 200_000, front: 100_000 } as const;
/** 기간 공고 입찰 마감 — 첫 밤 며칠 전 18시 */
export const CLOSE_DAYS_BEFORE = 2;

const KEY = "gatchi.popup.v1";
/** 만 원 단위면 "900만 원", 아니면 "1,234원" */
const won = (v: number) => (v >= 10_000 && v % 10_000 === 0 ? `${(v / 10_000).toLocaleString("ko-KR")}만 원` : `${v.toLocaleString("ko-KR")}원`);

// ── 날짜 (이 기기 시각대) ─────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
/** 다음 월요일 (오늘이 월요일이면 1주 뒤) */
export const nextMonday = (now: Date) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  return ymd(d);
};
const at18 = (s: string) => fromYmd(s).getTime() + 18 * 3600_000;
const at19 = (s: string) => fromYmd(s).getTime() + 19 * 3600_000;

export function termClose(from: string) {
  return at18(addDays(from, -CLOSE_DAYS_BEFORE));
}
/** 오늘 밤 공고 마감 — 오후 7시, 그 뒤에 냈으면 낸 때부터 1시간 */
export function nightClose(day: string, postedAt: number) {
  return Math.max(at19(day), postedAt + 3600_000);
}

// ── 예시 공고 — 날마다 오늘 기준으로 다시 깐다 ─────
const A = demo.alley;
type Row = (typeof demo.seoul.rows)[number];
const short = (n: string) => n.replace(/\(.*\)$/, "").trim();
/** 예시 기간 공고 둘째 골목 — 닫히는 골목 점수 1위(삼청동 말고). 기기마다 같게 시드 고정 */
const topClosing = (): Row | undefined => fairSort(demo.seoul.rows.filter((r) => r.closed && r.cd !== A.cd), (r) => r.score, (r) => r.cd, 10, "notice")[0];

/** 성수카페거리 핫플 코드 — 3D 지도(src/data/areas/seongsu.json)가 있는 지역 */
const SEONGSU_AREA = "POI068";

export function demoNotices(now: Date, frontShop?: { id: string; addr: string }): { notices: Notice[]; bids: Record<string, Bid[]> } {
  const today = ymd(now);
  const mon = nextMonday(now);
  const t0 = fromYmd(today).getTime();
  const ns: Notice[] = [
    {
      id: "demo-samcheong",
      kind: "term",
      area: "samcheong",
      areaName: A.name,
      gu: A.gu,
      spots: [
        { id: "s1", addr: "삼청로 북쪽 골목 빈 점포 (예시)", floor: "1층", size: "33㎡" },
        { id: "s2", addr: "삼청로 남쪽 골목 빈 점포 (예시)", floor: "1층", size: "26㎡" },
      ],
      brandSlots: 1,
      from: mon,
      to: addDays(mon, TERMS.month.nights - 1),
      nights: TERMS.month.nights,
      minBid: BASE.shop * TERMS.month.nights,
      closes: termClose(mon),
      demo: true,
      at: t0,
    },
  ];
  // 성수역 인근 — 오늘 밤 사장님들이 연 상권(lib/tonightDemo.ts)에 붙는 예시 공고. 도로 이름은 실제, 빈 점포와 그 좌표는 예시
  ns.push({
    id: "demo-seongsu",
    kind: "term",
    area: SEONGSU_AREA,
    areaName: "성수역 인근",
    gu: "성동구",
    spots: [
      { id: "s1", addr: "연무장7길 빈 점포 (예시)", floor: "1층", size: "46㎡", lat: 37.54353, lon: 127.05468 },
      { id: "s2", addr: "성수이로20길 빈 점포 (예시)", floor: "1층", size: "38㎡", lat: 37.54352, lon: 127.05745 },
      { id: "s3", addr: "아차산로7가길 빈 점포 (예시)", floor: "1층", size: "29㎡", lat: 37.5459, lon: 127.055 },
    ],
    brandSlots: 2,
    from: mon,
    to: addDays(mon, TERMS.week.nights - 1),
    nights: TERMS.week.nights,
    minBid: BASE.shop * TERMS.week.nights,
    closes: termClose(mon),
    demo: true,
    at: t0,
  });
  const r = topClosing();
  if (r) {
    ns.push({
      id: "demo-closing",
      kind: "term",
      area: `S${r.cd}`,
      areaName: short(r.name),
      gu: r.gu,
      spots: [{ id: "s1", addr: `${r.dong} 상권 안 빈 점포 (예시)`, floor: "1층", size: "40㎡" }],
      brandSlots: 1,
      from: mon,
      to: addDays(mon, TERMS.week.nights - 1),
      nights: TERMS.week.nights,
      minBid: BASE.shop * TERMS.week.nights,
      closes: termClose(mon),
      demo: true,
      at: t0,
    });
  }
  if (frontShop) {
    ns.push({
      id: "demo-front",
      kind: "night",
      area: "samcheong",
      areaName: A.name,
      gu: A.gu,
      spots: [{ id: "front", addr: `${frontShop.addr} 가게 앞` }],
      brandSlots: 1,
      from: today,
      to: today,
      nights: 1,
      minBid: BASE.front,
      closes: nightClose(today, t0),
      shop: frontShop.id,
      demo: true,
      at: t0,
    });
  }
  const b = (id: string, brand: string, amount: number): Bid => ({ id, brand, amount, at: t0 });
  return {
    notices: ns,
    bids: {
      "demo-samcheong": [b("e1", "음료 브랜드 체험관", 9_000_000), b("e2", "주류 브랜드 시음", 7_800_000)],
      "demo-seongsu": [b("e5", "스니커즈 브랜드 쇼룸", 2_600_000), b("e6", "향수 브랜드 시향", 2_100_000), b("e7", "제과 브랜드 시식", 1_700_000)],
      "demo-closing": [b("e3", "카드사 야간 라운지", 1_800_000)],
      "demo-front": [b("e4", "뷰티 브랜드 팝업", 120_000)],
    },
  };
}

// ── 저장 ─────────────────────────────────────
type Saved = { notices: Notice[]; bids: Record<string, Bid[]>; brand?: string };
const empty = (): Saved => ({ notices: [], bids: {} });
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!v || !Array.isArray(v.notices) || typeof v.bids !== "object") return empty();
    return { notices: v.notices.filter((n: Notice) => n && typeof n.id === "string" && Array.isArray(n.spots)), bids: v.bids ?? {}, brand: typeof v.brand === "string" ? v.brand : undefined };
  } catch {
    return empty();
  }
}
let saved: Saved = typeof localStorage === "undefined" ? empty() : load();
const subs = new Set<() => void>();
let snap: { key: string; value: Board } | null = null;
function write(next: Saved) {
  saved = next;
  snap = null;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 이번 화면에서만 */
  }
  subs.forEach((f) => f());
}

export type Board = { notices: Notice[]; bids: Record<string, Bid[]>; brand: string };

/** 예시 + 이 기기에서 올린 공고. 지난 오늘 밤 공고는 뺀다 */
export function board(now = new Date(), frontShop?: { id: string; addr: string }): Board {
  const today = ymd(now);
  const d = demoNotices(now, frontShop);
  const mine = saved.notices.filter((n) => n.to >= today);
  const notices = [...mine.filter((n) => n.kind === "term"), ...d.notices.filter((n) => n.kind === "term"), ...mine.filter((n) => n.kind === "night"), ...d.notices.filter((n) => n.kind === "night")];
  const bids: Record<string, Bid[]> = {};
  for (const n of notices) bids[n.id] = [...(d.bids[n.id] ?? []), ...(saved.bids[n.id] ?? [])];
  return { notices, bids, brand: saved.brand ?? "" };
}

/** 예시 '오늘 밤' 공고를 낼 가게 — 오늘 켜진 가게 중 첫째 (화면이 넘겨준다) */
export function useBoard(frontShop?: { id: string; addr: string }): Board {
  const key = `${ymd(new Date())}|${frontShop?.id ?? ""}`;
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => {
      if (!snap || snap.key !== key) snap = { key, value: board(new Date(), frontShop) };
      return snap.value;
    },
    () => board(new Date(), frontShop),
  );
}

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;

/** 서울시 — 기간 공고 올리기 */
export function postTerm(t: NewTerm, now = Date.now()): Notice {
  const nights = TERMS[t.term].nights;
  const spots = t.spots.filter((s) => s.addr.trim()).map((s, i) => ({ id: `s${i + 1}`, addr: s.addr.trim(), floor: s.floor?.trim() || undefined, size: s.size?.trim() || undefined }));
  if (!spots.length) throw new Error("빈 점포를 한 곳 이상 적어 주세요");
  const n: Notice = {
    id: uid("t"),
    kind: "term",
    area: t.area,
    areaName: t.areaName,
    gu: t.gu,
    spots,
    brandSlots: Math.max(1, Math.min(spots.length, Math.floor(t.brandSlots))),
    from: t.from,
    to: addDays(t.from, nights - 1),
    nights,
    minBid: Math.max(0, Math.round(t.perNight)) * nights,
    closes: termClose(t.from),
    at: now,
  };
  write({ ...saved, notices: [...saved.notices, n] });
  return n;
}

export function removeNotice(id: string) {
  const { [id]: _drop, ...bids } = saved.bids;
  write({ ...saved, notices: saved.notices.filter((n) => n.id !== id), bids });
}

/** 사장님 — 오늘 밤 가게 앞 자리 (가게·날짜마다 하나) */
const nightId = (shop: string, day: string) => `n-${shop}-${day}`;
export function tonightOffer(shop: string, now = new Date()): Notice | undefined {
  return saved.notices.find((n) => n.id === nightId(shop, ymd(now)));
}
export function offerTonight(shop: { id: string; addr: string }, now = new Date()): Notice {
  const day = ymd(now);
  const t = now.getTime();
  const n: Notice = {
    id: nightId(shop.id, day),
    kind: "night",
    area: "samcheong",
    areaName: A.name,
    gu: A.gu,
    spots: [{ id: "front", addr: `${shop.addr} 가게 앞` }],
    brandSlots: 1,
    from: day,
    to: day,
    nights: 1,
    minBid: BASE.front,
    closes: nightClose(day, t),
    shop: shop.id,
    at: t,
  };
  write({ ...saved, notices: [...saved.notices.filter((x) => x.id !== n.id), n] });
  return n;
}
export function withdrawTonight(shop: string, now = new Date()) {
  removeNotice(nightId(shop, ymd(now)));
}

// ── 입찰 ─────────────────────────────────────
export const MAX_BRAND = 40;
export function bidError(n: Notice, brand: string, amount: number, now = Date.now()): string | null {
  if (now >= n.closes) return "입찰이 마감됐어요";
  if (!brand.trim()) return "브랜드 이름을 적어 주세요";
  if (brand.trim().length > MAX_BRAND) return `브랜드 이름은 ${MAX_BRAND}자까지예요`;
  if (!Number.isFinite(amount) || amount <= 0) return "입찰가를 적어 주세요";
  if (amount < n.minBid) return `최소 입찰가 ${won(n.minBid)}보다 높게 적어 주세요`;
  if (amount % 10_000) return "입찰가는 만 원 단위로 적어 주세요";
  return null;
}
/** 기업 — 입찰. 같은 공고에 다시 내면 내 입찰을 바꾼다 */
export function placeBid(n: Notice, brand: string, amount: number, now = Date.now()): string | null {
  const err = bidError(n, brand, amount, now);
  if (err) return err;
  const mine: Bid = { id: uid("b"), brand: brand.trim(), amount, at: now, mine: true };
  const prev = (saved.bids[n.id] ?? []).filter((b) => !b.mine);
  write({ ...saved, brand: brand.trim(), bids: { ...saved.bids, [n.id]: [...prev, mine] } });
  return null;
}
export function withdrawBid(id: string) {
  write({ ...saved, bids: { ...saved.bids, [id]: (saved.bids[id] ?? []).filter((b) => !b.mine) } });
}

/** 높은 입찰 순(같으면 먼저 낸 쪽). 위에서 brandSlots곳이 낙찰 */
export function standing(n: Notice, bids: readonly Bid[]) {
  const sorted = [...bids].sort((a, b) => b.amount - a.amount || a.at - b.at || (a.id < b.id ? -1 : 1));
  const i = sorted.findIndex((b) => b.mine);
  const cut = sorted[n.brandSlots - 1]?.amount;
  return {
    sorted,
    top: sorted[0]?.amount ?? null,
    /** 지금 낙찰권에 들려면 넘어야 할 값 (자리가 남아 있으면 최소 입찰가) */
    toWin: sorted.length < n.brandSlots ? n.minBid : (cut ?? n.minBid) + 10_000,
    mine: i < 0 ? null : { bid: sorted[i], rank: i + 1, win: i < n.brandSlots },
  };
}

export const isOpen = (n: Notice, now = Date.now()) => now < n.closes;

/**
 * 내 입찰의 상태 (기업 '내 입찰' 탭의 세 묶음, 2026-12-18)
 *   open 진행 중 — 입찰 마감 전
 *   won  낙찰    — 마감 뒤 낙찰권 안, 팝업 기간이 아직 안 끝남
 *   done 완료    — 팝업 기간이 끝났거나(낙찰이면 영수증), 낙찰 못 함
 */
export type BidState = "open" | "won" | "done";
export function bidState(n: Notice, bids: readonly Bid[], now = Date.now()): BidState {
  if (isOpen(n, now)) return "open";
  return standing(n, bids).mine?.win && n.to >= ymd(new Date(now)) ? "won" : "done";
}
/** 낙찰받은 팝업 기간이 끝났는지 — 끝났으면 영수증을 뽑을 수 있다 */
export const isSettled = (n: Notice, bids: readonly Bid[], now = Date.now()) => !isOpen(n, now) && !!standing(n, bids).mine?.win && n.to < ymd(new Date(now));

/**
 * '내 입찰' 예시 이력 — 낙찰 한 건(이번 주 운영 중) · 완료 한 건(지난주에 끝남).
 * 처음 온 기기에서도 낙찰·완료 묶음과 영수증 버튼이 어떻게 보이는지 알 수 있게 깐다. 공고판(board)에는 넣지 않는다 — 기업 '내 입찰'에서만 쓴다.
 */
export function demoHistory(now: Date): { notices: Notice[]; bids: Record<string, Bid[]> } {
  const today = ymd(now);
  const thisMon = addDays(today, -((now.getDay() + 6) % 7));
  const week = TERMS.week.nights;
  const r = topClosing();
  const mk = (id: string, from: string, areaName: string, gu: string | null, area: string, addr: string): Notice => ({
    id,
    kind: "term",
    area,
    areaName,
    gu,
    spots: [{ id: "s1", addr, floor: "1층", size: "30㎡" }],
    brandSlots: 1,
    from,
    to: addDays(from, week - 1),
    nights: week,
    minBid: BASE.shop * week,
    closes: termClose(from),
    demo: true,
    at: fromYmd(from).getTime(),
  });
  const won = mk("demo-won", thisMon, A.name, A.gu, "samcheong", "삼청로 가운데 골목 빈 점포 (예시)");
  const done = mk("demo-done", addDays(thisMon, -14), r ? short(r.name) : A.name, r ? r.gu : A.gu, r ? `S${r.cd}` : "samcheong", `${r ? r.dong : A.name} 상권 안 빈 점포 (예시)`);
  const b = (id: string, brand: string, amount: number, at: number, mine?: true): Bid => ({ id, brand, amount, at, ...(mine ? { mine } : {}) });
  return {
    notices: [won, done],
    bids: {
      [won.id]: [b("h1", "우리 브랜드 (예시)", 1_600_000, won.at, true), b("h2", "음료 브랜드 체험관", 1_500_000, won.at)],
      [done.id]: [b("h3", "우리 브랜드 (예시)", 1_700_000, done.at, true), b("h4", "뷰티 브랜드 팝업", 1_450_000, done.at)],
    },
  };
}

// ── 화면 글자 ────────────────────────────────
const md = (s: string) => {
  const d = fromYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
export const periodText = (n: Notice) => (n.kind === "night" ? `오늘 밤 하루 (${md(n.from)})` : `${md(n.from)} ~ ${md(n.to)} · ${n.nights}밤`);
export function closeText(n: Notice, now = Date.now()) {
  if (now >= n.closes) return "입찰 마감";
  const d = new Date(n.closes);
  const h = d.getHours(), mi = d.getMinutes();
  const t = `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${mi ? ` ${mi}분` : ""}`;
  return ymd(d) === ymd(new Date(now)) ? `오늘 ${t} 마감` : `${d.getMonth() + 1}월 ${d.getDate()}일 ${t} 마감`;
}
export const wonText = won;
