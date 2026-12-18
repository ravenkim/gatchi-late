// 핫플(실시간 도시데이터 장소) 검색 — 띄어쓰기·대소문자·가운뎃점 무시, 초성("ㄱㄴ" → 강남), 치는 중인 마지막 글자("강나" → 강남)
import hotspotList from "../data/hotspots.json";

export type Hotspot = { code: string; name: string; cat: string; lat?: number; lon?: number };
export const hotspots = hotspotList as Hotspot[];

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const SYL0 = 0xac00, SYL1 = 0xd7a3;
const isCho = (c: string) => CHO.includes(c);
const decompose = (c: string) => {
  const n = c.charCodeAt(0);
  if (n < SYL0 || n > SYL1) return null;
  const i = n - SYL0;
  return { cho: CHO[Math.floor(i / 588)], jung: Math.floor((i % 588) / 28), jong: i % 28 };
};

/** 비교용: NFC, 소문자, 공백·가운뎃점·문장부호 제거 */
export const normalize = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s·‧・.,\-_/()[\]{}'"!?&]+/g, "");

/** 한 글자 비교: 같거나, 검색 글자가 초성이면 대상 글자의 초성이 같거나, (마지막 글자) 받침 없는 음절이면 초·중성이 같거나 */
function charMatch(q: string, t: string, last: boolean): boolean {
  if (q === t) return true;
  if (isCho(q)) return decompose(t)?.cho === q;
  if (last) {
    const a = decompose(q), b = decompose(t);
    return !!a && !!b && a.jong === 0 && a.cho === b.cho && a.jung === b.jung;
  }
  return false;
}

/** q가 t 안에 어디서 시작하는지 (없으면 -1) */
export function findIn(t: string, q: string): number {
  const T = [...t], Q = [...q];
  for (let i = 0; i + Q.length <= T.length; i++) {
    let ok = true;
    for (let j = 0; j < Q.length && ok; j++) ok = charMatch(Q[j], T[i + j], j === Q.length - 1);
    if (ok) return i;
  }
  return -1;
}

/** 점수가 낮을수록 앞. 맞지 않으면 null */
function score(item: { name: string; cat?: string }, q: string): number | null {
  const name = normalize(item.name);
  if (name === q) return 0;
  const at = findIn(name, q);
  if (at === 0) return 1;
  if (at > 0) {
    // 띄어쓰기로 나뉜 단어의 첫머리면 가운데 일치보다 앞 ("관광" → "강남 MICE 관광특구")
    const words = item.name.split(/\s+/).map(normalize);
    let pos = 0;
    for (const w of words) {
      if (pos === at) return 2;
      pos += [...w].length;
    }
    return 3;
  }
  if (item.cat && findIn(normalize(item.cat), q) >= 0) return 4;
  return null;
}

/** 이름·분류에서 찾는다. 빈 검색어면 목록 그대로 */
export function search<T extends { name: string; cat?: string }>(query: string, items: readonly T[], limit = Infinity): T[] {
  const q = normalize(query);
  if (!q) return items.slice(0, limit);
  return items
    .map((item, i) => ({ item, i, s: score(item, q) }))
    .filter((x): x is { item: T; i: number; s: number } => x.s !== null)
    .sort((a, b) => a.s - b.s || [...a.item.name].length - [...b.item.name].length || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.item);
}

/** 실시간 도시데이터 121장소 검색 */
export const searchHotspots = (query: string, limit?: number) => search(query, hotspots, limit);
