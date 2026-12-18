// 같은 점수대 안의 순서를 기기마다 다르게 — 늘 같은 상권·가게가 맨 위에 오지 않게(노출 공정성)
//   점수대가 다르면 점수 순서를 지킨다. 같은 점수대 안에서만 섞는다.
//   한 기기에서는 새로고침해도 같은 순서다(이 기기에만 둔 무작위 시드). 서버로 보내지 않는다.
const SEED_KEY = "gatchi-late-seed";
let memo: string | null = null;

/** 이 기기의 무작위 시드 — 처음 한 번 만들어 localStorage에 둔다 (막혀 있으면 이번 화면에서만) */
export function deviceSeed(): string {
  if (memo) return memo;
  const fresh = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    const old = localStorage.getItem(SEED_KEY);
    if (old && /^[0-9a-f]{16}$/.test(old)) return (memo = old);
    const s = fresh();
    localStorage.setItem(SEED_KEY, s);
    return (memo = s);
  } catch {
    return (memo = fresh());
  }
}

/** 문자열 → 32비트 (FNV-1a) */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 점수대 — band 단위로 내림 (예: band 10이면 87.4 → 80, '80점대') */
export const bandOf = (score: number, band: number) => Math.floor(score / band + 1e-9);

/**
 * 점수가 높은 점수대부터, 같은 점수대 안에서는 기기 시드로 섞은 순서.
 * score: 높을수록 위 · key: 항목마다 다른 값(상권 코드·가게 ID) · band: 점수대 폭
 */
export function fairSort<T>(items: readonly T[], score: (t: T) => number, key: (t: T) => string, band: number, seed = deviceSeed()): T[] {
  return items
    .map((t) => ({ t, b: bandOf(score(t), band), h: hash32(`${seed}:${key(t)}`) }))
    .sort((a, b) => b.b - a.b || a.h - b.h)
    .map((x) => x.t);
}
