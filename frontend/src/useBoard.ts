// 팝업 공고판 (lib/notices.ts) — 서울시 기간 공고만 ('오늘 밤' 가게 앞 공고는 2026-12-18 밤에 뺐다)
import { useBoard, type Board } from "./lib/notices";

export function useLiveBoard(): Board {
  return useBoard();
}
