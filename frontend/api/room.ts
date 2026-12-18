// Vercel 함수 — 방 API. 로직은 server/room.ts (vite 미들웨어와 같이 씀)
import { handleRoom } from "../server/room.js";
import { kvFromEnv } from "../server/store.js";

const kv = kvFromEnv(process.env);
export const GET = (req: Request) => handleRoom(req, kv);
export const POST = (req: Request) => handleRoom(req, kv);
