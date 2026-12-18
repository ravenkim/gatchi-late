// Vercel 함수 — 오늘 축제·문화행사 (서울시 문화행사 정보). 로직은 server/events.ts
import { handleEvents } from "../server/events.js";

export const GET = (req: Request) => handleEvents(req, process.env.SEOUL_API_KEY);
