// Vercel 함수 — 실시간 도시데이터 프록시. 로직은 server/live.ts
import { handleLive } from "../server/live.js";

export const GET = (req: Request) => handleLive(req, process.env.SEOUL_API_KEY);
