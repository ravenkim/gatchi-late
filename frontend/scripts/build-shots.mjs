// 전체 화면 흐름(#/flows)의 화면 캡처 — 원본(레포 루트 screenshots/<날짜>/*.png, git에 없음) → public/shots/*.jpg + src/screens/flows/shots.json(크기)
// 화면을 자르지 않고 처음부터 끝까지 넣는다. PC는 너비 1600, 폰은 780 그대로.
// 이 기기 ffmpeg에 webp 인코더가 없어 JPEG로 만든다. 목록이 아주 긴 축제·야경 탭(4만 px 이상)만 위 12000px에서 끊는다(cut).
//   npm run shots  (= node scripts/build-shots.mjs [screenshots/2026-12-19], ffmpeg · ffprobe 필요)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../..", process.argv[2] || "screenshots/2026-12-19");
const OUT = path.resolve(here, "../public/shots");
const CUT = 12000;

const MAP = {
  "g-1-home": "10-사용자-처음-집묻기", "g-2-where": "11-사용자-지역고르기", "g-3-browse": "12a-사용자-핫플둘러보기-여는상권",
  "g-3b-events": "12-사용자-지역-행사목록", "g-3c-night": "13-사용자-지역-야경목록", "g-4-recs": "15-사용자-추천-성수",
  "g-4a-recs-samcheong": "14-사용자-추천-삼청동", "g-5-spot": "16-사용자-상권지도", "g-4b-venue": "17-사용자-행사장지도",
  "g-t-train": "18-사용자-탭-막차", "g-t-hot": "18-사용자-탭-핫플", "g-t-fest": "18-사용자-탭-축제", "g-t-night": "18-사용자-탭-야경",
  "o-1-area": "20-사장님-동고르기", "o-2-hub": "21-사장님-삼청동-한장", "o-2b-hub-no": "22-사장님-성수2가1동-한장",
  "o-3-apply": "23-사장님-신청화면", "o-4-addshop": "24-사장님-가게추가모달", "o-3b-join": "25-사장님-이벤트참여",
  "o-t-near": "26-사장님-탭-근처행사", "o-t-alley": "26-사장님-탭-우리골목", "o-t-why": "26-사장님-탭-계산근거", "o-t-shop": "26-사장님-탭-내가게",
  "o-3m-apply-phone": "27-사장님-신청화면-mobile",
  "c-1-twin": "30-서울시-3D관제-성수", "c-3-twin-lit": "31-서울시-3D관제-삼청로", "c-1b-analysis": "32-서울시-상권분석",
  "c-2-approve": "33-서울시-신청승인", "c-4-popup": "34-서울시-팝업공고-현황", "c-6-detail": "35-서울시-팝업공고-상세",
  "c-5-post": "36-서울시-공고추가", "c-t-add": "37-서울시-골목추가",
  "b-1-notices": "40-기업-열린공고", "b-2-detail": "41-기업-공고상세", "b-3-mine": "42-기업-내입찰",
};

const probe = (f) => execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", f]).toString().trim().split(",").map(Number);

fs.mkdirSync(OUT, { recursive: true });
const sizes = {};
for (const [name, src] of Object.entries(MAP)) {
  const from = path.join(SRC, `${src}.png`);
  const to = path.join(OUT, `${name}.jpg`);
  const [w, h] = probe(from);
  const phone = w < 1000;
  const cut = h > 30000;
  const vf = [cut ? `crop=${w}:${CUT}:0:0` : null, phone ? null : "scale=1600:-2"].filter(Boolean).join(",");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", from, ...(vf ? ["-vf", vf] : []), "-pix_fmt", "yuvj420p", "-q:v", "4", to]);
  const [ow, oh] = probe(to);
  sizes[name] = { w: ow, h: oh, phone, ...(cut ? { cut: true } : {}) };
  console.log(name, ow, oh, cut ? "(cut)" : "");
}
fs.writeFileSync(path.resolve(here, "../src/screens/flows/shots.json"), JSON.stringify(sizes, null, 1) + "\n");
