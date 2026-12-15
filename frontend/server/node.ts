// vite dev/preview 서버에서 같은 /api 핸들러를 쓰기 위한 어댑터 (Node req/res ↔ Request/Response)
// 로컬 시연: npm run build && npm run preview -- --host → 폰이 노트북 IP로 접속. docs/design.md §9.3
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import { handleEvents } from "./events.js";
import { handleLive } from "./live.js";
import { handleRoom } from "./room.js";
import { MemoryKv, kvFromEnv, type Kv } from "./store.js";

type Next = (err?: unknown) => void;

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  if (req.method !== "GET" && req.method !== "HEAD") for await (const c of req) chunks.push(c as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  return new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
}

async function send(res: ServerResponse, r: Response) {
  res.statusCode = r.status;
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await r.arrayBuffer()));
}

/** 노트북의 LAN IPv4 — 발표 화면 QR 주소용 */
export function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i!.address);
}

/** env: 레포 루트 .env + frontend/.env.local (vite loadEnv). Upstash 변수가 있으면 Redis, 없으면 메모리.
 *  GATCHI_STORE=memory면 Upstash 변수가 있어도 메모리 — 인터넷 없는 핫스팟 시연용 (npm run preview:offline) */
export function apiMiddleware(env: Record<string, string | undefined>) {
  const kv: Kv = (env.GATCHI_STORE !== "memory" && kvFromEnv(env)) || new MemoryKv();
  const store = kv instanceof MemoryKv ? "메모리 (서버를 끄면 방이 사라져요)" : "Upstash Redis";
  console.log(`  ➜  /api: 방 저장소 ${store}, 서울 API 키 ${env.SEOUL_API_KEY ? "있음" : "없음 (스냅샷 사용)"}`);
  return async (req: IncomingMessage, res: ServerResponse, next: Next) => {
    const path = (req.url ?? "").split("?")[0];
    try {
      if (path === "/api/room") return await send(res, await handleRoom(await toRequest(req), kv));
      if (path === "/api/live") return await send(res, await handleLive(await toRequest(req), env.SEOUL_API_KEY));
      if (path === "/api/events") return await send(res, await handleEvents(await toRequest(req), env.SEOUL_API_KEY));
      if (path === "/api/lan") {
        const port = (req.headers.host ?? "").split(":")[1] ?? "";
        return await send(res, Response.json({ origins: lanAddresses().map((a) => `http://${a}${port ? `:${port}` : ""}`) }));
      }
    } catch (e) {
      return next(e);
    }
    next();
  };
}
