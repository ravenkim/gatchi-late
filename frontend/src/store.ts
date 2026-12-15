// 데모 데이터 (빌드 타임 JSON) — 약속 상태는 sync.ts
import demo from "./data/demo.json";

export type Shop = (typeof demo.alley.shops)[number];
export const shopById = new Map<string, Shop>(demo.alley.shops.map((s) => [s.id, s]));
/** 로컬 모드(방 없이)의 '우리 가게' */
export const demoMe = shopById.get(demo.me)!;
export { demo };
