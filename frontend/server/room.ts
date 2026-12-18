// 방 API — GET/POST /api/room. 표준 Request → Response라 Vercel 함수와 vite 미들웨어가 같이 쓴다.
// 설계: docs/design.md §4 (데이터 모델·검증 규칙·오류 코드)
import { ALLEY, CANDIDATES, SEED_PLEDGES } from "./seed.gen.js";
import { hashOf, type Cmd, type Kv } from "./store.js";

export type Tier = { until: number; minShops: number };
/** 테마 신청 — 대표 가게(lead)와 테마·혜택 한 줄(theme). 발표 화면에 다 같이 보이므로 테마는 THEMES 가운데서만 받는다 */
/** to: 그 테마로 여는 마지막 날(YYYY-MM-DD). 없으면 오늘 하루 */
export type Group = { lead: string; theme: string; to?: string };
export type RoomPledge = { shop: string; tiers: Tier[]; by: "seed" | "guest" | "bot"; at: number; group?: Group };
/** src/lib/theme.ts THEMES와 같아야 한다 (server.test.ts가 확인) */
export const THEMES = ["맥주의 거리", "사이드 안주 서비스", "모든 클럽 동시 입장", "하이볼 첫 잔 서비스", "심야 해장 골목"];
export type RoomState = {
  id: string;
  v: number;
  locked: boolean;
  createdAt: string;
  pledges: RoomPledge[];
  claims: number;
  you?: { shop: string };
};

export const TTL_S = 72 * 3600;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ID_RE = /^[A-HJ-NP-Z2-9]{4}$/;
const CLIENT_RE = /^[A-Za-z0-9_-]{16,40}$/;
export const UNTILS = [22, 23, 24, 25, 26, 27];
const MAX_BODY = 2048;

const k = (room: string, part: "meta" | "pledges" | "claims" | "ver") => `gl:${room}:${part}`;
const touch = (room: string): Cmd[] => (["meta", "pledges", "claims", "ver"] as const).map((p) => ["EXPIRE", k(room, p), TTL_S]);

type Deps = { now?: () => number; random?: (n: number) => Uint8Array };
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function handleRoom(req: Request, kv: Kv | null, deps: Deps = {}): Promise<Response> {
  try {
    if (!kv) throw new HttpError(503, "no-store", "공유 서버 저장소가 설정되지 않았어요");
    const r = new Room(kv, deps);
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      return json(200, await r.get(id(q.get("id")), q.get("v"), optClient(q.get("client"))));
    }
    if (req.method !== "POST") throw new HttpError(405, "method", "GET·POST만 받아요");
    const body = await readBody(req);
    switch (body.op) {
      case "create":
        return json(201, await r.create());
      case "claim":
        return json(200, await r.claim(id(body.id), client(body.client)));
      case "pledge":
        return json(200, await r.pledge(id(body.id), client(body.client), tiers(body.tiers), group(body.group)));
      case "cancel":
        return json(200, await r.cancel(id(body.id), client(body.client)));
      case "reset":
        return json(200, await r.reset(id(body.id), str(body.hostKey), body.claims === true));
      case "lock":
        return json(200, await r.lock(id(body.id), str(body.hostKey), body.locked === true));
      case "bot":
        return json(200, await r.bot(id(body.id), str(body.hostKey)));
      default:
        throw new HttpError(400, "op", "알 수 없는 요청이에요");
    }
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message });
    console.error("room", e);
    return json(503, { error: "store", message: "공유 서버에 잠시 문제가 있어요" });
  }
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new HttpError(413, "size", "요청이 너무 커요");
  try {
    const v = JSON.parse(text || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch {
    /* 아래에서 400 */
  }
  throw new HttpError(400, "json", "JSON 본문이 필요해요");
}

function id(v: unknown): string {
  if (typeof v !== "string" || !ID_RE.test(v)) throw new HttpError(400, "id", "방 코드가 올바르지 않아요");
  return v;
}
function client(v: unknown): string {
  if (typeof v !== "string" || !CLIENT_RE.test(v)) throw new HttpError(400, "client", "기기 ID가 올바르지 않아요");
  return v;
}
const optClient = (v: string | null) => (v === null || v === "" ? undefined : client(v));
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function tiers(v: unknown): Tier[] {
  if (!Array.isArray(v) || v.length < 1 || v.length > 3) throw new HttpError(400, "tiers", "약속 단계는 1~3개예요");
  const out = v.map((t) => {
    const until = (t as Tier)?.until, minShops = (t as Tier)?.minShops;
    if (!UNTILS.includes(until)) throw new HttpError(400, "until", "마감 시각은 22~27시(새벽 3시) 중 하나예요");
    if (!Number.isInteger(minShops) || minShops < 1 || minShops > 20) throw new HttpError(400, "minShops", "함께 열 가게 수는 1~20곳이에요");
    return { until, minShops };
  });
  if (new Set(out.map((t) => t.until)).size !== out.length) throw new HttpError(400, "dup", "같은 마감 시각을 두 번 걸 수 없어요");
  return out.sort((a, b) => b.until - a.until);
}

const SHOPS = new Set([...CANDIDATES, ...SEED_PLEDGES.map((p) => p.shop)]);
/** 테마 신청 묶음 — 없으면 undefined. 대표는 이 골목 가게, 테마는 THEMES 중 하나 */
export function group(v: unknown): Group | undefined {
  if (v === undefined || v === null) return undefined;
  const lead = (v as Group)?.lead, theme = (v as Group)?.theme;
  if (typeof lead !== "string" || !SHOPS.has(lead)) throw new HttpError(400, "lead", "대표 가게가 이 골목 가게가 아니에요");
  if (typeof theme !== "string" || !THEMES.includes(theme)) throw new HttpError(400, "theme", "테마는 보기 가운데서 골라 주세요");
  // 기간(to) — 그 테마로 여는 마지막 날. 날짜 꼴이 아니면 버린다(오늘 하루)
  const to = (v as Group)?.to;
  return { lead, theme, ...(typeof to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(to) ? { to } : {}) };
}

class Room {
  private now: () => number;
  private random: (n: number) => Uint8Array;
  constructor(
    private kv: Kv,
    deps: Deps,
  ) {
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? rand;
  }

  private async read(room: string, you?: string): Promise<RoomState> {
    const [meta, pl, cl, ver] = await this.kv.exec([["HGETALL", k(room, "meta")], ["HGETALL", k(room, "pledges")], ["HGETALL", k(room, "claims")], ["GET", k(room, "ver")]]);
    const m = hashOf(meta);
    if (!m.hostKey) throw new HttpError(404, "missing", "방이 없거나 만료됐어요");
    const claims = hashOf(cl);
    const pledges = Object.entries(hashOf(pl))
      .map(([shop, raw]) => ({ shop, ...(JSON.parse(raw) as Omit<RoomPledge, "shop">) }))
      .sort((a, b) => a.at - b.at || a.shop.localeCompare(b.shop));
    const mine = you ? Object.entries(claims).find(([, c]) => c === you)?.[0] : undefined;
    return { id: room, v: Number(ver ?? 0), locked: m.locked === "1", createdAt: m.createdAt, pledges, claims: Object.values(claims).filter((c) => !c.startsWith("bot-")).length, ...(mine ? { you: { shop: mine } } : {}) };
  }

  private async meta(room: string) {
    const [meta, cl] = await this.kv.exec([["HGETALL", k(room, "meta")], ["HGETALL", k(room, "claims")]]);
    const m = hashOf(meta);
    if (!m.hostKey) throw new HttpError(404, "missing", "방이 없거나 만료됐어요");
    return { m, claims: hashOf(cl) };
  }

  private async write(room: string, cmds: Cmd[]) {
    await this.kv.exec([...cmds, ["INCR", k(room, "ver")], ...touch(room)]);
  }

  private seedFields(): (string | number)[] {
    const at = this.now();
    return SEED_PLEDGES.flatMap((p, i) => [p.shop, JSON.stringify({ tiers: p.tiers, by: "seed", at: at - (SEED_PLEDGES.length - i) })]);
  }

  async get(room: string, v: string | null, you?: string) {
    if (v !== null) {
      const [cur, host] = await this.kv.exec([["GET", k(room, "ver")], ["HGETALL", k(room, "meta")]]);
      if (!hashOf(host).hostKey) throw new HttpError(404, "missing", "방이 없거나 만료됐어요");
      if (String(cur ?? 0) === v) return { id: room, v: Number(v), same: true };
    }
    return this.read(room, you);
  }

  async create() {
    const hostKey = [...this.random(24)].map((b) => b.toString(36).padStart(2, "0")).join("").slice(0, 32);
    for (let attempt = 0; attempt < 8; attempt++) {
      const room = [...this.random(4)].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
      const [ok] = await this.kv.exec([["HSETNX", k(room, "meta"), "hostKey", hostKey]]);
      if (Number(ok) !== 1) continue;
      await this.write(room, [
        ["HSET", k(room, "meta"), "createdAt", new Date(this.now()).toISOString(), "locked", "0", "alley", ALLEY],
        ["HSET", k(room, "pledges"), ...this.seedFields()],
      ]);
      return { ...(await this.read(room)), hostKey };
    }
    throw new HttpError(503, "code", "방 코드를 만들지 못했어요");
  }

  async claim(room: string, client: string) {
    const { claims } = await this.meta(room);
    if (Object.values(claims).includes(client)) return this.read(room, client);
    const taken = new Set(Object.keys(claims));
    for (const shop of CANDIDATES) {
      if (taken.has(shop)) continue;
      const [ok] = await this.kv.exec([["HSETNX", k(room, "claims"), shop, client]]);
      if (Number(ok) === 1) {
        await this.write(room, []);
        return this.read(room, client);
      }
    }
    throw new HttpError(409, "full", "가게가 다 찼어요 — 손님 화면으로 구경해 주세요");
  }

  private async owned(room: string, client: string) {
    const { m, claims } = await this.meta(room);
    if (m.locked === "1") throw new HttpError(409, "locked", "오후 5시에 확정돼서 약속을 바꿀 수 없어요");
    const shop = Object.entries(claims).find(([, c]) => c === client)?.[0];
    if (!shop) throw new HttpError(403, "unclaimed", "배정받은 가게가 없어요 — QR로 다시 들어와 주세요");
    return shop;
  }

  async pledge(room: string, client: string, t: Tier[], g?: Group) {
    const shop = await this.owned(room, client);
    await this.write(room, [["HSET", k(room, "pledges"), shop, JSON.stringify({ tiers: t, by: "guest", at: this.now(), ...(g ? { group: g } : {}) })]]);
    return this.read(room, client);
  }

  async cancel(room: string, client: string) {
    const shop = await this.owned(room, client);
    await this.write(room, [["HDEL", k(room, "pledges"), shop]]);
    return this.read(room, client);
  }

  private async host(room: string, hostKey: string) {
    const { m, claims } = await this.meta(room);
    if (!hostKey || m.hostKey !== hostKey) throw new HttpError(403, "host", "발표 화면에서만 할 수 있어요");
    return { m, claims };
  }

  async reset(room: string, hostKey: string, clearClaims: boolean) {
    await this.host(room, hostKey);
    await this.write(room, [
      ["DEL", k(room, "pledges"), ...(clearClaims ? [k(room, "claims")] : [])],
      ["HSET", k(room, "pledges"), ...this.seedFields()],
      ["HSET", k(room, "meta"), "locked", "0"],
    ]);
    return this.read(room);
  }

  async lock(room: string, hostKey: string, locked: boolean) {
    await this.host(room, hostKey);
    await this.write(room, [["HSET", k(room, "meta"), "locked", locked ? "1" : "0"]]);
    return this.read(room);
  }

  /** 심사위원이 QR을 안 찍을 때의 마지막 수단: 빈 가게 하나를 '24시까지, 나 포함 4곳 이상이면'으로 대신 약속 */
  async bot(room: string, hostKey: string) {
    const { m, claims } = await this.host(room, hostKey);
    if (m.locked === "1") throw new HttpError(409, "locked", "확정된 방이에요");
    const [pl] = await this.kv.exec([["HGETALL", k(room, "pledges")]]);
    const pledged = new Set(Object.keys(hashOf(pl)));
    for (const shop of CANDIDATES) {
      if (shop in claims || pledged.has(shop)) continue;
      const [ok] = await this.kv.exec([["HSETNX", k(room, "claims"), shop, `bot-${shop}`]]);
      if (Number(ok) !== 1) continue;
      await this.write(room, [["HSET", k(room, "pledges"), shop, JSON.stringify({ tiers: [{ until: 24, minShops: 4 }], by: "bot", at: this.now() })]]);
      return this.read(room);
    }
    throw new HttpError(409, "full", "남은 가게가 없어요");
  }
}
