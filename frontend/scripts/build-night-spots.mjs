// 서울시 야경명소 정보 → src/data/night-spots.json  (손님 화면 "야경" 탭)
//   npm run night   (레포 루트 .env의 SEOUL_API_KEY)
//
// 원천: 서울 열린데이터광장 OA-22579 「서울시 야경명소 정보」 Open API `viewNightSpot` (공공누리, 출처 표시)
// 장소·위치·운영시간·무료 여부·요금·지하철·설명을 받아 화면에 쓰는 만큼만 남긴다. 목록이 자주 바뀌지 않아 빌드 때 한 번 받는다.
// id는 NV + 원본 번호(NUM) 두 자리 — 사진(scripts/build-place-photos.mjs)도 이 id로 붙는다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "src/data/night-spots.json");

function readKey(file) {
  const line = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*SEOUL_API_KEY\s*=/.test(l)) : undefined;
  const v = line?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!v) throw new Error("SEOUL_API_KEY가 없습니다 — 레포 루트 .env");
  return v;
}
const KEY = readKey(path.join(root, "..", ".env"));

const r = await fetch(`http://openapi.seoul.go.kr:8088/${encodeURIComponent(KEY)}/json/viewNightSpot/1/1000/`, { signal: AbortSignal.timeout(30_000) });
const j = await r.json();
const rows = j.viewNightSpot?.row;
if (!Array.isArray(rows)) throw new Error(`viewNightSpot ${j.RESULT?.CODE ?? j.viewNightSpot?.RESULT?.CODE ?? r.status}`);

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", rarr: "→", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", times: "×", sim: "∼" };
const decode = (s) => s.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
const text = (html = "") =>
  decode(decode(html)) // 두 번 인코딩된 곳(&amp;lt;)이 있다

    .replace(/<br\s*\/?>|<\/p>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\(\s*출처[^)]*\)/g, "")
    .replace(/[○●■□◆◇※▶]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
/** 앞 두 문장, 160자 안 */
function short(s) {
  // 문장 끝: '다.' '요.' 같은 한글 뒤 마침표 (숫자 사이 소수점·약어에서 자르지 않게)
  const parts = s.split(/(?<=[가-힣)][.!?])\s+/);
  let out = "";
  for (const p of parts) {
    if ((out + p).length > 160 && out) break;
    out += (out ? " " : "") + p;
    if (out.length > 90) break;
  }
  out = out.trim();
  return out.length > 170 ? out.slice(0, 168).trim() + "…" : out;
}
const clean = (s = "") => text(s).replace(/\s*\/\s*$/, "");

const spots = rows
  .map((x) => ({
    id: `NV${String(Math.round(+x.NUM)).padStart(2, "0")}`,
    cat: x.SUBJECT_CD === "공공시설" ? "다리·분수·시설" : x.SUBJECT_CD,
    name: clean(x.TITLE),
    addr: clean(x.ADDR),
    lat: +(+x.LA).toFixed(6),
    lon: +(+x.LO).toFixed(6),
    hours: clean(x.OPERATING_TIME),
    free: x.FREE_YN === "무료",
    fee: clean(x.ENTR_FEE),
    subway: clean(x.SUBWAY),
    url: /^https?:\/\//.test(x.URL ?? "") ? x.URL.trim() : "",
    desc: short(text(x.CONTENTS)),
  }))
  .filter((s) => s.name && Number.isFinite(s.lat) && Number.isFinite(s.lon) && s.lat > 37 && s.lat < 38)
  .sort((a, b) => a.id.localeCompare(b.id));

const json = JSON.stringify({ source: "서울시 야경명소 정보 (서울 열린데이터광장 OA-22579)", fetched: new Date().toISOString().slice(0, 10), spots }, null, 1);
fs.writeFileSync(OUT, json + "\n");
const by = {};
for (const s of spots) by[s.cat] = (by[s.cat] ?? 0) + 1;
console.log(`야경명소 ${spots.length}곳 (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(", ")}, 무료 ${spots.filter((s) => s.free).length}) → ${path.relative(process.cwd(), OUT)} ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`);
