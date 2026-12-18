// 방 저장소 — Redis 명령 몇 개(HSET·HSETNX·HDEL·HGETALL·GET·INCR·DEL·EXPIRE)만 쓴다.
// 운영: Upstash Redis REST (/pipeline, 의존성 없이 fetch). 로컬·테스트: 같은 명령을 흉내 내는 메모리 구현.
// 방 로직(room.ts)은 명령을 한 벌만 쓰고, 어느 저장소든 같은 결과를 받는다. 설계: docs/design.md §4.2

export type Cmd = (string | number)[];
export interface Kv {
  /** 명령들을 순서대로 실행하고 각 결과를 돌려준다. 명령 하나는 원자적이고 묶음 전체는 아니다. */
  exec(cmds: Cmd[]): Promise<unknown[]>;
}

/** Upstash REST. 오류 항목이 하나라도 있으면 던진다. */
export class RedisKv implements Kv {
  constructor(
    private url: string,
    private token: string,
    private fetchFn: typeof fetch = fetch,
  ) {}
  async exec(cmds: Cmd[]): Promise<unknown[]> {
    const res = await this.fetchFn(`${this.url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmds.map((c) => c.map(String))),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`redis ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    return out.map((o) => {
      if (o.error) throw new Error(`redis: ${o.error}`);
      return o.result ?? null;
    });
  }
}

/** 메모리 — 프로세스 하나 안에서만 공유된다. 로컬 시연(vite preview)과 테스트용. 만료는 무시. */
export class MemoryKv implements Kv {
  private data = new Map<string, string | Map<string, string>>();
  async exec(cmds: Cmd[]): Promise<unknown[]> {
    return cmds.map((c) => this.one(c.map(String)));
  }
  private hash(key: string, create: boolean): Map<string, string> | undefined {
    const v = this.data.get(key);
    if (v instanceof Map) return v;
    if (v !== undefined) throw new Error("WRONGTYPE");
    if (!create) return undefined;
    const h = new Map<string, string>();
    this.data.set(key, h);
    return h;
  }
  private one([cmd, key, ...a]: string[]): unknown {
    switch (cmd.toUpperCase()) {
      case "HSET": {
        const h = this.hash(key, true)!;
        let n = 0;
        for (let i = 0; i < a.length; i += 2) (n += h.has(a[i]) ? 0 : 1), h.set(a[i], a[i + 1]);
        return n;
      }
      case "HSETNX": {
        const h = this.hash(key, true)!;
        if (h.has(a[0])) return 0;
        h.set(a[0], a[1]);
        return 1;
      }
      case "HDEL": {
        const h = this.hash(key, false);
        let n = 0;
        if (h) for (const f of a) n += h.delete(f) ? 1 : 0;
        if (h && h.size === 0) this.data.delete(key);
        return n;
      }
      case "HGETALL": {
        const h = this.hash(key, false);
        return h ? [...h.entries()].flat() : [];
      }
      case "GET": {
        const v = this.data.get(key);
        if (v instanceof Map) throw new Error("WRONGTYPE");
        return v ?? null;
      }
      case "INCR": {
        const v = this.data.get(key);
        if (v instanceof Map) throw new Error("WRONGTYPE");
        const n = Number(v ?? 0) + 1;
        this.data.set(key, String(n));
        return n;
      }
      case "DEL": {
        let n = 0;
        for (const k of [key, ...a]) n += this.data.delete(k) ? 1 : 0;
        return n;
      }
      case "EXPIRE":
        return this.data.has(key) ? 1 : 0;
      default:
        throw new Error(`MemoryKv: ${cmd} 미지원`);
    }
  }
}

/** HGETALL 결과(평평한 배열 또는 객체) → 객체 */
export function hashOf(v: unknown): Record<string, string> {
  if (Array.isArray(v)) {
    const o: Record<string, string> = {};
    for (let i = 0; i + 1 < v.length; i += 2) o[String(v[i])] = String(v[i + 1]);
    return o;
  }
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)]));
  return {};
}

/** 환경변수로 Upstash를 고른다 (Vercel Marketplace는 KV_REST_API_*, Upstash 직접 연결은 UPSTASH_REDIS_REST_*). 없으면 null */
export function kvFromEnv(env: Record<string, string | undefined>): Kv | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new RedisKv(url, token) : null;
}
