// 3D·2D 골목 지도에 쓸 '아는 장소' 이름 — 처음 보는 사람이 "여기가 어디인지" 알게 (docs/screens.md §5.4)
// 입력: OpenStreetMap Overpass API — 골목 범위(src/data/demo.json alley.bbox)를 사방 PAD_M 넓혀
//       이름 있는 박물관·미술관·관광지·유적·공원·도서관·관공서·학교·종교시설을 받는다.
// 출력: src/data/landmarks.json { attribution, fetched, items: [{ name, kind, lat, lon }] }
// 저작권: © OpenStreetMap contributors (ODbL 1.0) — 화면 크레딧에 이미 표시한다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, "../src/data/demo.json");
const OUT = path.resolve(HERE, "../src/data/landmarks.json");
const PAD_M = 60;
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const { west, east, south, north } = JSON.parse(fs.readFileSync(DEMO, "utf8")).alley.bbox;
const midLat = (south + north) / 2;
const dLat = PAD_M / 111_320, dLon = PAD_M / (111_320 * Math.cos((midLat * Math.PI) / 180));
const bb = `${(south - dLat).toFixed(6)},${(west - dLon).toFixed(6)},${(north + dLat).toFixed(6)},${(east + dLon).toFixed(6)}`;

// 종류 → 화면 분류
const KINDS = [
  ["tourism", /^(museum|gallery|attraction|viewpoint)$/, "볼거리"],
  ["historic", /./, "유적"],
  ["leisure", /^park$/, "공원"],
  ["amenity", /^(library|townhall|place_of_worship|arts_centre|police|post_office|community_centre)$/, "시설"],
  ["office", /^government$/, "관공서"],
  ["amenity", /^(school|university)$/, "학교"],
];
const q = `[out:json][timeout:60];
(${KINDS.map(([k]) => `nwr["${k}"]["name"](${bb});`).join("\n")});
out center tags;`;

async function fetchOverpass() {
  for (const url of MIRRORS) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "gatchi-late-build/1.0" }, body: "data=" + encodeURIComponent(q) });
      if (r.ok) return await r.json();
      console.warn(`${url} → ${r.status}`);
    } catch (e) {
      console.warn(`${url} → ${e.message}`);
    }
  }
  throw new Error("Overpass 미러가 모두 실패");
}

// 화면에 올릴 곳만 (많이 알려진 곳 · 길 찾을 때 기준이 되는 곳) — OSM 이름 → 화면 이름
const PICK = {
  "경복궁": "경복궁",
  "국립민속박물관": "국립민속박물관",
  "삼청공원": "삼청공원",
  "서울특별시교육청 정독도서관": "정독도서관",
  "감사원": "감사원",
  "삼청동주민센터": "삼청동 주민센터",
  "삼청파출소": "삼청파출소",
  "북촌8경 : 삼청동돌계단길": "북촌8경 돌계단길",
  "뮤지엄한미 삼청": "뮤지엄한미",
  "가회동성당": "가회동성당",
  "북한대학원대학교": "북한대학원대학교",
  "세계 장신구 박물관": "세계장신구박물관",
};

const j = await fetchOverpass();
const seen = new Set();
const items = [];
for (const el of j.elements) {
  const t = el.tags ?? {};
  const name = (t["name:ko"] || t.name || "").trim();
  if (!name || !PICK[name] || seen.has(name)) continue;
  const kind = KINDS.find(([k, re]) => t[k] && re.test(t[k]))?.[2];
  if (!kind) continue;
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  if (typeof lat !== "number") continue;
  seen.add(name);
  items.push({ name: PICK[name], kind, lat: +lat.toFixed(6), lon: +lon.toFixed(6) });
}
const out = { attribution: "© OpenStreetMap contributors (ODbL)", fetched: new Date().toISOString().slice(0, 10), items };
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`${items.length}곳 → ${path.relative(process.cwd(), OUT)}`);
for (const i of items) console.log(`  ${i.kind}\t${i.name}`);
