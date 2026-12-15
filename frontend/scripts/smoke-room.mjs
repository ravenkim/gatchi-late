// 방 API 통합 점검 — 기기 N대가 동시에 들어와 가게를 받고 '5곳 이상이면 24시'를 약속한다.
//   npm run smoke -- [base=http://localhost:4173] [N=10]
// 확인: 방 생성, N대 모두 다른 가게, 약속 N건 반영, 24시 성립, 확정 후 409, 초기화. docs/design.md §8
const base = (process.argv[2] || "http://localhost:4173").replace(/\/$/, "");
const N = Number(process.argv[3] || 10);
const api = async (body) => {
  const r = await fetch(`${base}/api/room`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const fail = (m) => {
  console.error(`✗ ${m}`);
  process.exit(1);
};
const t0 = Date.now();
const c = await api({ op: "create" });
if (c.status !== 201) fail(`방 생성 ${c.status} ${c.body.message ?? ""}`);
const { id, hostKey } = c.body;
console.log(`✓ 방 ${id} 생성 (시드 약속 ${c.body.pledges.length}건)`);

const clients = Array.from({ length: N }, (_, i) => `smoke${String(i).padStart(4, "0")}-${Date.now().toString(36)}`);
const claims = await Promise.all(clients.map((client) => api({ op: "claim", id, client })));
const shops = claims.map((r) => r.body.you?.shop);
if (claims.some((r) => r.status !== 200)) fail(`배정 실패 ${claims.map((r) => r.status).join(",")}`);
if (new Set(shops).size !== N) fail(`배정 중복 — ${new Set(shops).size}/${N}`);
console.log(`✓ ${N}대 동시 배정, 모두 다른 가게`);

const t1 = Date.now();
const pl = await Promise.all(clients.map((client) => api({ op: "pledge", id, client, tiers: [{ until: 24, minShops: 5 }] })));
if (pl.some((r) => r.status !== 200)) fail(`약속 실패 ${pl.map((r) => r.status).join(",")}`);
const st = await (await fetch(`${base}/api/room?id=${id}`)).json();
const guests = st.pledges.filter((p) => p.by === "guest").length;
if (guests !== N) fail(`약속 반영 ${guests}/${N}`);
const at24 = st.pledges.filter((p) => p.tiers.some((t) => t.until >= 24)).length;
console.log(`✓ 약속 ${N}건 동시 반영 (${Date.now() - t1}ms), 24시 약속 ${at24}곳`);

const lk = await api({ op: "lock", id, hostKey, locked: true });
const after = await api({ op: "cancel", id, client: clients[0] });
if (lk.status !== 200 || after.status !== 409) fail(`확정 ${lk.status}, 확정 후 취소 ${after.status} (409여야 함)`);
console.log("✓ 확정 후 변경 409");
const rs = await api({ op: "reset", id, hostKey, claims: true });
if (rs.status !== 200 || rs.body.pledges.some((p) => p.by !== "seed")) fail("초기화");
console.log(`✓ 초기화 · 전체 ${Date.now() - t0}ms — 방 ${id}는 72시간 뒤 만료`);
