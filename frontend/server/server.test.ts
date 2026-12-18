import { describe, expect, it } from "vitest";
import demo from "../src/data/demo.json";
import { resolve, openAtLeast } from "../src/lib/match";
import { handleRoom, MATE_RADIUS_M, PERKS, THEMES, tooFar, type RoomState } from "./room";
import { MATE_RADIUS_M as CLIENT_RADIUS, PERKS as CLIENT_PERKS, THEMES as CLIENT_THEMES } from "../src/lib/theme";
import { extension, total, type Model } from "../src/lib/model";
import { CANDIDATES, DEMO_ME, SEED_PLEDGES, STORY_CATS } from "./seed.gen";
import { MemoryKv, RedisKv, hashOf, kvFromEnv } from "./store";

const BASE = "http://t/api/room";
const post = (kv: MemoryKv, body: unknown) => handleRoom(new Request(BASE, { method: "POST", body: JSON.stringify(body) }), kv);
const get = (kv: MemoryKv, q: string) => handleRoom(new Request(`${BASE}?${q}`), kv);
const C = (i: number) => `client-${String(i).padStart(12, "0")}`;

async function room(kv = new MemoryKv()) {
  const res = await post(kv, { op: "create" });
  expect(res.status).toBe(201);
  const s = (await res.json()) as RoomState & { hostKey: string };
  return { kv, s, id: s.id, hostKey: s.hostKey };
}

describe("시드", () => {
  it("server/seed.gen.ts가 demo.json과 같다 (npm run data 후 build-seed 재실행 확인)", () => {
    expect(SEED_PLEDGES).toEqual(demo.pledges.map((p) => ({ shop: p.shop, tiers: [{ until: p.until, minShops: p.minShops }] })));
    expect(DEMO_ME).toBe(demo.me);
    const ids = new Set(demo.alley.shops.map((s) => s.id));
    expect(CANDIDATES.every((c) => ids.has(c))).toBe(true);
    expect(CANDIDATES).not.toContain(demo.me);
    expect(new Set(CANDIDATES).size).toBe(CANDIDATES.length);
  });

  it("먼저 배정하는 업종은 사장님 혼자 연장할 때 '혼자면 손해(또는 적게), 5곳 함께면 이익'", () => {
    const m = demo.model as Model;
    const ps = demo.alley.perStore as Record<string, { eveHour: number; nightHour: number }>;
    for (const c of STORY_CATS) {
      const alone = total(extension(m, ps[c], 21, 24, 1, 0)), together = total(extension(m, ps[c], 21, 24, 5, 0));
      expect(together).toBeGreaterThan(0);
      expect(together).toBeGreaterThan(alone);
    }
    // 배정 순서: 이 업종 가게가 모두 앞에
    const cat = new Map(demo.alley.shops.map((s) => [s.id, s.cat]));
    const firstOther = CANDIDATES.findIndex((id) => !STORY_CATS.includes(cat.get(id)!));
    expect(CANDIDATES.slice(firstOther).every((id) => !STORY_CATS.includes(cat.get(id)!))).toBe(true);
    expect(firstOther).toBeGreaterThan(30);
    // 주소가 겹치지 않는다 (시드·데모 가게 포함)
    const addr = new Map(demo.alley.shops.map((s) => [s.id, s.addr]));
    const all = [...CANDIDATES, ...SEED_PLEDGES.map((p) => p.shop), DEMO_ME].map((id) => addr.get(id));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("방 API", () => {
  it("만들면 시드 약속이 들어가고 23시 4곳 성립, 24시는 대기", async () => {
    const { s } = await room();
    expect(s.id).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(s.hostKey.length).toBeGreaterThanOrEqual(24);
    expect(s.pledges).toHaveLength(SEED_PLEDGES.length);
    expect(s.pledges.every((p) => p.by === "seed")).toBe(true);
    const r = resolve(s.pledges);
    expect(openAtLeast(r, 23)).toBe(4);
    expect(openAtLeast(r, 24)).toBe(0);
  });

  it("버전이 같으면 same, 쓰면 버전이 오른다", async () => {
    const { kv, s, id } = await room();
    const same = await (await get(kv, `id=${id}&v=${s.v}`)).json();
    expect(same).toEqual({ id, v: s.v, same: true });
    await post(kv, { op: "claim", id, client: C(1) });
    const next = (await (await get(kv, `id=${id}&v=${s.v}`)).json()) as RoomState;
    expect(next.v).toBeGreaterThan(s.v);
    expect(next.pledges).toBeDefined();
  });

  it("없는 방은 404", async () => {
    const kv = new MemoryKv();
    expect((await get(kv, "id=ABCD")).status).toBe(404);
    expect((await get(kv, "id=ABCD&v=1")).status).toBe(404);
    expect((await post(kv, { op: "claim", id: "ABCD", client: C(1) })).status).toBe(404);
  });

  it("같은 기기는 같은 가게를 돌려받고, 기기 ID는 내보내지 않는다", async () => {
    const { kv, id } = await room();
    const a = (await (await post(kv, { op: "claim", id, client: C(1) })).json()) as RoomState;
    const b = (await (await post(kv, { op: "claim", id, client: C(1) })).json()) as RoomState;
    expect(a.you?.shop).toBe(CANDIDATES[0]);
    expect(b.you?.shop).toBe(a.you?.shop);
    expect(b.claims).toBe(1);
    expect(JSON.stringify(b)).not.toContain(C(1));
  });

  it("동시에 20대가 들어와도 모두 다른 가게", async () => {
    const { kv, id } = await room();
    const res = await Promise.all(Array.from({ length: 20 }, (_, i) => post(kv, { op: "claim", id, client: C(i) }).then((r) => r.json() as Promise<RoomState>)));
    const shops = res.map((r) => r.you!.shop);
    expect(new Set(shops).size).toBe(20);
  });

  it("약속은 배정받은 가게에만, 검증 규칙을 지킨다", async () => {
    const { kv, id } = await room();
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 24, minShops: 5 }] })).status).toBe(403);
    await post(kv, { op: "claim", id, client: C(1) });
    const bad = [[], [{ until: 21, minShops: 5 }], [{ until: 24, minShops: 0 }], [{ until: 24, minShops: 21 }], [{ until: 24, minShops: 2.5 }], [{ until: 24, minShops: 5 }, { until: 24, minShops: 6 }], "x"];
    for (const tiers of bad) expect((await post(kv, { op: "pledge", id, client: C(1), tiers })).status).toBe(400);
    const ok = (await (await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 23, minShops: 3 }, { until: 24, minShops: 5 }] })).json()) as RoomState;
    const mine = ok.pledges.find((p) => p.shop === ok.you!.shop)!;
    expect(mine.by).toBe("guest");
    expect(mine.tiers.map((t) => t.until)).toEqual([24, 23]);
  });

  it("행사 지역 동참(minShops 1)은 기다리지 않고 바로 켜진다", async () => {
    const { kv, id } = await room();
    await post(kv, { op: "claim", id, client: C(1) });
    const s = (await (await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 26, minShops: 1 }] })).json()) as RoomState;
    const mine = s.pledges.find((p) => p.shop === s.you!.shop)!;
    expect(mine.tiers).toEqual([{ until: 26, minShops: 1 }]);
  });

  it("심사위원 한 명의 '나 포함 4곳이면 24시'가 3곳이 대기 중이던 24시 골목을 성립시킨다", async () => {
    const { kv, id } = await room();
    await post(kv, { op: "claim", id, client: C(1) });
    expect(openAtLeast(resolve(SEED_PLEDGES), 24)).toBe(0);
    const s = (await (await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 24, minShops: 4 }] })).json()) as RoomState;
    expect(openAtLeast(resolve(s.pledges), 24)).toBe(4);
  });

  it("취소하면 내 약속만 빠진다", async () => {
    const { kv, id } = await room();
    await post(kv, { op: "claim", id, client: C(1) });
    await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 24, minShops: 5 }] });
    const s = (await (await post(kv, { op: "cancel", id, client: C(1) })).json()) as RoomState;
    expect(s.pledges).toHaveLength(SEED_PLEDGES.length);
  });

  it("확정하면 약속·취소가 409, 발표자 키 없이는 확정·초기화 403", async () => {
    const { kv, id, hostKey } = await room();
    await post(kv, { op: "claim", id, client: C(1) });
    expect((await post(kv, { op: "lock", id, hostKey: "nope", locked: true })).status).toBe(403);
    expect((await post(kv, { op: "lock", id, hostKey, locked: true })).status).toBe(200);
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 24, minShops: 5 }] })).status).toBe(409);
    expect((await post(kv, { op: "reset", id, hostKey: "" })).status).toBe(403);
  });

  it("초기화는 약속을 시드로 되돌리고 확정을 푼다. claims:true면 배정도 비운다", async () => {
    const { kv, id, hostKey } = await room();
    await post(kv, { op: "claim", id, client: C(1) });
    await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 24, minShops: 5 }] });
    await post(kv, { op: "lock", id, hostKey, locked: true });
    let s = (await (await post(kv, { op: "reset", id, hostKey })).json()) as RoomState;
    expect(s.pledges).toHaveLength(SEED_PLEDGES.length);
    expect(s.locked).toBe(false);
    expect(s.claims).toBe(1);
    s = (await (await post(kv, { op: "reset", id, hostKey, claims: true })).json()) as RoomState;
    expect(s.claims).toBe(0);
  });

  it("자동 진행(bot)은 빈 가게를 24시 5곳 조건으로 약속하고 참여 수에 세지 않는다", async () => {
    const { kv, id, hostKey } = await room();
    const s = (await (await post(kv, { op: "bot", id, hostKey })).json()) as RoomState;
    const bot = s.pledges.find((p) => p.by === "bot")!;
    expect(bot.shop).toBe(CANDIDATES[0]);
    expect(s.claims).toBe(0);
    const g = (await (await post(kv, { op: "claim", id, client: C(1) })).json()) as RoomState;
    expect(g.you!.shop).toBe(CANDIDATES[1]);
  });

  it("잘못된 요청", async () => {
    const kv = new MemoryKv();
    expect((await handleRoom(new Request(BASE, { method: "POST", body: "{" }), kv)).status).toBe(400);
    expect((await post(kv, { op: "zzz" })).status).toBe(400);
    expect((await post(kv, { op: "claim", id: "abcd", client: C(1) })).status).toBe(400);
    expect((await post(kv, { op: "claim", id: "ABCD", client: "short" })).status).toBe(400);
    expect((await handleRoom(new Request(BASE, { method: "POST", body: JSON.stringify({ op: "create", pad: "x".repeat(3000) }) }), kv)).status).toBe(413);
    expect((await handleRoom(new Request(BASE, { method: "DELETE" }), kv)).status).toBe(405);
    expect((await handleRoom(new Request(BASE, { method: "POST", body: '{"op":"create"}' }), null)).status).toBe(503);
  });
});

describe("저장소", () => {
  it("RedisKv는 Upstash /pipeline 형식으로 보내고 결과를 푼다", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      sent = { url, init };
      return new Response(JSON.stringify([{ result: 1 }, { result: ["a", "1", "b", "2"] }]));
    }) as unknown as typeof fetch;
    const kv = new RedisKv("https://x.upstash.io/", "tok", fake);
    const out = await kv.exec([["HSETNX", "k", "f", 1], ["HGETALL", "k"]]);
    expect(sent!.url).toBe("https://x.upstash.io/pipeline");
    expect((sent!.init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(sent!.init.body as string)).toEqual([["HSETNX", "k", "f", "1"], ["HGETALL", "k"]]);
    expect(hashOf(out[1])).toEqual({ a: "1", b: "2" });
  });

  it("RedisKv는 오류 항목이 있으면 던진다", async () => {
    const fake = (async () => new Response(JSON.stringify([{ error: "WRONGTYPE" }]))) as unknown as typeof fetch;
    await expect(new RedisKv("https://x", "t", fake).exec([["GET", "k"]])).rejects.toThrow(/WRONGTYPE/);
  });

  it("환경변수 이름 두 가지를 다 받는다", () => {
    expect(kvFromEnv({})).toBeNull();
    expect(kvFromEnv({ KV_REST_API_URL: "u", KV_REST_API_TOKEN: "t" })).toBeInstanceOf(RedisKv);
    expect(kvFromEnv({ UPSTASH_REDIS_REST_URL: "u", UPSTASH_REDIS_REST_TOKEN: "t" })).toBeInstanceOf(RedisKv);
  });
});

describe("테마 신청 (대표·테마 묶음)", () => {
  it("서버와 화면의 테마 보기가 같다", () => {
    expect(THEMES).toEqual([...CLIENT_THEMES]);
    expect(PERKS).toEqual([...CLIENT_PERKS]);
    expect(MATE_RADIUS_M).toBe(CLIENT_RADIUS);
  });

  it("대표 가게에서 걸어갈 수 없는 거리의 테마에는 함께할 수 없다 (400 far)", async () => {
    const { kv, id } = await room();
    const me = ((await (await post(kv, { op: "claim", id, client: C(1) })).json()) as RoomState).you!.shop;
    const tiers = [{ until: 24, minShops: 4 }];
    const far = CANDIDATES.find((c) => tooFar(c, me))!;
    const near = CANDIDATES.find((c) => c !== me && !tooFar(c, me))!;
    expect(far).toBeTruthy();
    const res = await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: far, theme: THEMES[0] } });
    expect(res.status).toBe(400);
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: near, theme: THEMES[0] } })).status).toBe(200);
    // 예시 시드 묶음은 모두 대표 가게에서 걸어갈 수 있는 거리다
    for (const p of SEED_PLEDGES) expect(tooFar(SEED_PLEDGES.find((x) => x.tiers[0].until === p.tiers[0].until)!.shop, p.shop)).toBe(false);
  });

  it("대표·테마를 붙여 약속하면 그대로 돌려주고, 보기 밖 테마·모르는 대표는 400", async () => {
    const { kv, id } = await room();
    const me = ((await (await post(kv, { op: "claim", id, client: C(1) })).json()) as RoomState).you!.shop;
    const tiers = [{ until: 24, minShops: 4 }];
    const ok = (await (await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: me, theme: THEMES[0] } })).json()) as RoomState;
    expect(ok.pledges.find((p) => p.shop === me)!.group).toEqual({ lead: me, theme: THEMES[0] });
    // 기간(to)은 날짜 꼴일 때만 남긴다. 마감은 새벽 3시(27)까지
    const ranged = (await (await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 27, minShops: 4 }], group: { lead: me, theme: THEMES[0], to: "2026-12-24" } })).json()) as RoomState;
    expect(ranged.pledges.find((p) => p.shop === me)).toMatchObject({ tiers: [{ until: 27, minShops: 4 }], group: { lead: me, theme: THEMES[0], to: "2026-12-24" } });
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 28, minShops: 4 }] })).status).toBe(400);
    const bad = (await (await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: me, theme: THEMES[0], to: "내일" } })).json()) as RoomState;
    expect(bad.pledges.find((p) => p.shop === me)!.group).toEqual({ lead: me, theme: THEMES[0] });
    // 다른 참가자가 그 테마에 함께한다
    const other = ((await (await post(kv, { op: "claim", id, client: C(2) })).json()) as RoomState).you!.shop;
    const joined = (await (await post(kv, { op: "pledge", id, client: C(2), tiers, group: { lead: me, theme: THEMES[0] } })).json()) as RoomState;
    expect(joined.pledges.find((p) => p.shop === other)!.group?.lead).toBe(me);
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: me, theme: "아무 말" } })).status).toBe(400);
    expect((await post(kv, { op: "pledge", id, client: C(1), tiers, group: { lead: "nobody", theme: THEMES[0] } })).status).toBe(400);
    // 묶음 없이도 그대로 된다 (행사 지역 동참)
    const plain = (await (await post(kv, { op: "pledge", id, client: C(1), tiers: [{ until: 23, minShops: 1 }] })).json()) as RoomState;
    expect(plain.pledges.find((p) => p.shop === me)!.group).toBeUndefined();
  });
});

describe("서울시 승인 (2026-12-18 밤 — 승인해야 켜진다)", () => {
  it("승인·반려·되돌리기가 방에 남고 모든 기기가 같은 값을 받는다. 초기화하면 지워진다", async () => {
    const { kv, id, hostKey } = await room();
    const key = `${SEED_PLEDGES[0].shop}|${THEMES[0]}`;
    let s = (await (await post(kv, { op: "approve", id, key, state: "ok" })).json()) as RoomState;
    expect(s.approvals).toEqual({ [key]: "ok" });
    s = (await (await get(kv, `id=${id}`)).json()) as RoomState;
    expect(s.approvals[key]).toBe("ok");
    s = (await (await post(kv, { op: "approve", id, key, state: "no" })).json()) as RoomState;
    expect(s.approvals[key]).toBe("no");
    s = (await (await post(kv, { op: "approve", id, key, state: null })).json()) as RoomState;
    expect(s.approvals).toEqual({});
    await post(kv, { op: "approve", id, key, state: "ok" });
    s = (await (await post(kv, { op: "reset", id, hostKey })).json()) as RoomState;
    expect(s.approvals).toEqual({});
  });

  it("잘못된 승인 요청은 400, 없는 방은 404", async () => {
    const { kv, id } = await room();
    expect((await post(kv, { op: "approve", id, key: `nobody|${THEMES[0]}`, state: "ok" })).status).toBe(400);
    expect((await post(kv, { op: "approve", id, key: `${SEED_PLEDGES[0].shop}|아무 말`, state: "ok" })).status).toBe(400);
    expect((await post(kv, { op: "approve", id, key: `${SEED_PLEDGES[0].shop}|${THEMES[0]}`, state: "maybe" })).status).toBe(400);
    expect((await post(kv, { op: "approve", id: "ZZZZ", key: `${SEED_PLEDGES[0].shop}|${THEMES[0]}`, state: "ok" })).status).toBe(404);
  });
});
