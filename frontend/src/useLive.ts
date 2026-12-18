// 실시간 도시데이터 (북촌한옥마을) — /api/live, 실패하면 번들된 스냅샷. 설계: docs/design.md §5.3
import { useEffect, useState } from "react";
import type { Live } from "./lib/live";
import snapshot from "./data/live-snapshot.json";

const REFRESH_MS = 5 * 60 * 1000;
let cached: Live | null = null;
let inflight: Promise<Live> | null = null;

async function load(): Promise<Live> {
  try {
    const r = await fetch("/api/live?area=POI066");
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as Live;
    if (!Array.isArray(j.series)) throw new Error("형식");
    return j;
  } catch {
    return { ...(snapshot as Live), source: "snapshot" };
  }
}

export function useLive(): Live | null {
  const [live, setLive] = useState<Live | null>(cached);
  useEffect(() => {
    let alive = true;
    const tick = () => {
      inflight ??= load().finally(() => (inflight = null));
      inflight.then((l) => {
        cached = l;
        if (alive) setLive(l);
      });
    };
    if (!cached) tick();
    const t = setInterval(tick, REFRESH_MS);
    return () => ((alive = false), clearInterval(t));
  }, []);
  return live;
}

/** "2026-12-15 11:00" → "12-15 11:00" */
export const liveTime = (t: string) => t.replace(/^\d{4}-/, "");
