// 핫플 121곳·야경명소 51곳 사진 — 위키백과(한국어)에 실린 자유 이용 사진만 받아 출처·라이선스와 함께 저장한다.
// node scripts/build-place-photos.mjs  → build/places/raw/{code}.jpg + src/data/place-photos.json
// 이어서 python scripts/place-photos.py 가 640×400 WebP(public/places/)로 줄인다.
// 사진이 없거나 틀리게 잡힌 곳은 SKIP에 넣어 카테고리 그림으로 대신한다(가짜 사진은 쓰지 않음).
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const ROOT = new URL("..", import.meta.url);
// 핫플 121곳(POI…) + 야경명소 51곳(NV…, scripts/build-night-spots.mjs)
const places = [
  ...JSON.parse(await readFile(new URL("src/data/hotspots.json", ROOT), "utf8")),
  ...JSON.parse(await readFile(new URL("src/data/night-spots.json", ROOT), "utf8")).spots.map((s) => ({ code: s.id, name: s.name })),
];
const RAW = new URL("build/places/raw/", ROOT);
await mkdir(RAW, { recursive: true });

const API = "https://ko.wikipedia.org/w/api.php";
const UA = { "User-Agent": "gatchi-late-build/1.0 (Seoul night-economy hackathon demo; build-time photo lookup)" };

// 장소 이름 → 위키백과 문서 제목 (이름 그대로는 문서가 없거나 다른 문서로 잡히는 곳)
const TITLE = {
  "강남 MICE 관광특구": "코엑스", "동대문 관광특구": "동대문시장", "명동 관광특구": "명동", "이태원 관광특구": "이태원동",
  "잠실 관광특구": "롯데월드", "종로·청계 관광특구": "청계천", "홍대 관광특구": "홍대 앞",
  "광화문·덕수궁": "덕수궁", "창덕궁·종묘": "창덕궁", "서울식물원·마곡나루역": "서울식물원", "신논현역·논현역": "신논현역",
  "신촌·이대역": "신촌동", "오목교역·목동운동장": "목동종합운동장", "총신대입구(이수)역": "총신대입구역",
  "홍대입구역(2호선)": "홍대입구역", "광장(전통)시장": "광장시장", "덕수궁길·정동길": "정동길",
  "영등포 타임스퀘어": "타임스퀘어 (영등포)", "창동 신경제 중심지": "창동", "청담동 명품거리": "청담동",
  "청량리 제기동 일대 전통시장": "경동시장", "해방촌·경리단길": "해방촌", "DDP(동대문디자인플라자)": "동대문디자인플라자",
  "DMC(디지털미디어시티)": "디지털미디어시티", "국립중앙박물관·용산가족공원": "국립중앙박물관",
  "서리풀공원·몽마르뜨공원": "서리풀공원", "잠실롯데타워·석촌호수": "석촌호수", "송리단길·호수단길": "송파동",
  "신촌 스타광장": "신촌역 (경의선)", "고척돔": "고척 스카이돔", "시의회 앞": "서울특별시의회 의사당",
  "북창동 먹자골목": "북창동", "서울 암사동 유적": "서울 암사동 유적", "이태원 앤틱가구거리": "이태원 앤틱 가구 거리",
  "용리단길": "용산동2가", "성수카페거리": "성수동", "압구정로데오거리": "압구정 로데오 거리",
  // 야경명소
  "용양봉저정 공원": "용양봉저정", "서울어린이대공원 내 서울상상나라": "서울상상나라", "여의도한강공원 물빛광장": "여의도한강공원",
  "뚝섬 자벌레(한강이야기전시관)": "뚝섬 자벌레", "난지거울분수": "난지한강공원", "남산공원 백범광장- 서울한양도성 성곽": "백범광장",
  "광화문광장(광화문)": "광화문광장", "하늘공원(월드컵공원내)": "하늘공원", "서울로미디어캔버스": "서울로 7017",
  "반포대교 달빛무지개 분수": "달빛무지개 분수", "서울어린이대공원 팔각당 오름광장": "서울어린이대공원", "서울함 공원": "서울함공원",
  "낙산공원 - 한양도성 성곽길": "낙산공원", "아뜰리에 광화": "세종문화회관", "서울시립미술관 서소문본관": "서울시립미술관",
  "덕수궁 돌담길": "덕수궁 돌담길", "광진교 8번가": "광진교", "서울어린이대공원 후문 선형공원": "서울어린이대공원",
  "뚝섬 음악분수": "뚝섬한강공원", "석촌호수 루미나리에(송파나루공원)": "석촌호수", "노원불빛정원(화랑대철도공원 내)": "화랑대역",
  "서울어린이대공원 음악분수": "서울어린이대공원", "고척스카이돔": "고척 스카이돔", "노들섬복합문화공간": "노들섬",
};

// 검토해서 틀린 사진으로 판명된 곳 (카테고리 그림으로 대신)
// 2026-12-15 검토: 역 이름판·승강장(한글 파일명), 지도, 다른 장소 사진, 여러 공원에 같은 한강 사진
const SKIP = new Set([
  "POI035", "POI036", "POI045", "POI046", "POI048", "POI056", "POI084", "POI098", "POI119", // 역 이름판·승강장
  "POI067", // 지도 그림
  "POI085", "POI121", "POI128", "POI129", // 다른 장소 사진
  "POI094", "POI103", "POI110", // 같은 한강 파노라마
  // 2026-12-16 야경명소 검토: 인물 사진(백범 김구), 다른 박물관·다리·빌딩, 다른 장소와 같은 사진
  "NV14", "NV48", "NV51", "NV07", "NV33", "NV43", "NV50",
  ...JSON.parse(process.env.PLACE_SKIP ?? "[]"),
]);

const strip = (html = "") => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
async function api(params) {
  const u = new URL(API);
  for (const [k, v] of Object.entries({ action: "query", format: "json", formatversion: "2", ...params })) u.searchParams.set(k, v);
  for (let t = 0; t < 6; t++) {
    const r = await fetch(u, { headers: UA });
    if (r.status === 429) { await sleep(5000 * (t + 1)); continue; }
    if (!r.ok) throw new Error(`${r.status} ${u}`);
    return r.json();
  }
  throw new Error("429 계속됨");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function download(url, dest) {
  for (let t = 0; t < 6; t++) {
    const r = await fetch(url, { headers: UA });
    if (r.status === 429) { await sleep(5000 * (t + 1)); continue; }
    if (!r.ok) return r.status;
    await writeFile(dest, Buffer.from(await r.arrayBuffer()));
    return 200;
  }
  return 429;
}

async function pageImage(title) {
  const j = await api({ titles: title, redirects: "1", prop: "pageimages", piprop: "name", pilicense: "free" });
  const p = j.query?.pages?.[0];
  return p && !p.missing && p.pageimage ? { page: p.title, file: p.pageimage } : null;
}

async function searchImage(q) {
  const j = await api({ generator: "search", gsrsearch: q, gsrlimit: "3", prop: "pageimages", piprop: "name", pilicense: "free" });
  const pages = (j.query?.pages ?? []).sort((a, b) => a.index - b.index);
  const p = pages.find((x) => x.pageimage);
  return p ? { page: p.title, file: p.pageimage } : null;
}

async function fileInfo(file) {
  const j = await api({ titles: `File:${file}`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960" });
  const ii = j.query?.pages?.[0]?.imageinfo?.[0];
  if (!ii) return null;
  const m = ii.extmetadata ?? {};
  const license = strip(m.LicenseShortName?.value) || "";
  if (!/CC|public domain|퍼블릭|PD|KOGL|공공누리|GFDL/i.test(license) || /fair use|non-free|비자유/i.test(license)) return null;
  return {
    thumb: ii.thumburl ?? ii.url,
    credit: strip(m.Artist?.value).slice(0, 80) || "위키미디어 공용",
    license,
    source: ii.descriptionurl,
  };
}

// 1) 제목 50개씩 한 번에 대표 사진 찾기
const PHOTOS = new URL("src/data/place-photos.json", ROOT);
const out = existsSync(PHOTOS) ? JSON.parse(await readFile(PHOTOS, "utf8")) : {};
const todo = places.filter((p) => !SKIP.has(p.code) && !(out[p.code] && existsSync(new URL(`${p.code}.jpg`, RAW))));
const titleOf = (p) => TITLE[p.name] ?? p.name.replace(/\s*관광특구$/, "").replace(/\(.*?\)/g, "").split("·")[0].trim();
const found = {};
for (let k = 0; k < todo.length; k += 50) {
  const chunk = todo.slice(k, k + 50);
  const j = await api({ titles: chunk.map(titleOf).join("|"), redirects: "1", prop: "pageimages", piprop: "name", pilicense: "free" });
  const alias = new Map();
  for (const r of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) alias.set(r.from, r.to);
  const byTitle = new Map((j.query?.pages ?? []).filter((x) => x.pageimage).map((x) => [x.title, x]));
  for (const p of chunk) {
    let t = titleOf(p);
    for (let n = 0; n < 3 && alias.has(t); n++) t = alias.get(t);
    const pg = byTitle.get(t);
    if (pg) found[p.code] = { page: pg.title, file: pg.pageimage };
  }
  await sleep(1000);
}
// 2) 못 찾은 곳만 검색으로 (천천히)
for (const p of todo) {
  if (found[p.code]) continue;
  const hit = await searchImage(titleOf(p)).catch(() => null);
  if (hit) found[p.code] = hit;
  await sleep(1200);
}
// 3) 라이선스 확인(50장씩 한 번에) → 내려받기(이미 받은 건 다시 안 받음)
const BAD = /\.svg$|logo|로고|map|지도|노선도|위치|역명판|승강장|플랫폼|platform|station-sign|_sign|Seoul_Metro|Line_?\d/i;
const want = todo.filter((p) => found[p.code] && !BAD.test(found[p.code].file));
for (const p of todo) if (!want.includes(p)) console.log(`- ${p.code} ${p.name}: 사진 없음${found[p.code] ? ` (${found[p.code].file})` : ""}`);
const infos = {};
for (let k = 0; k < want.length; k += 50) {
  const files = [...new Set(want.slice(k, k + 50).map((p) => found[p.code].file))];
  const j = await api({ titles: files.map((f) => `File:${f}`).join("|"), prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960" });
  const alias = new Map((j.query?.normalized ?? []).map((r) => [r.to, r.from]));
  for (const pg of j.query?.pages ?? []) {
    const ii = pg.imageinfo?.[0];
    if (!ii) continue;
    const m = ii.extmetadata ?? {};
    const license = strip(m.LicenseShortName?.value) || "";
    if (!/CC|public domain|퍼블릭|PD|KOGL|공공누리|GFDL/i.test(license) || /fair use|non-free|비자유/i.test(license)) continue;
    const name = (alias.get(pg.title) ?? pg.title).replace(/^(File|파일):/, "");
    infos[name] = { thumb: ii.thumburl ?? ii.url, credit: strip(m.Artist?.value).slice(0, 80) || "위키미디어 공용", license, source: ii.descriptionurl };
    infos[pg.title.replace(/^(File|파일):/, "")] = infos[name];
  }
  await sleep(1000);
}
for (const p of want) {
  const hit = found[p.code];
  const norm = (f) => f.replace(/_/g, " ").normalize("NFC");
  const info = infos[hit.file] ?? infos[norm(hit.file)] ?? Object.entries(infos).find(([k]) => norm(k) === norm(hit.file))?.[1];
  if (!info) { console.log(`- ${p.code} ${p.name}: 자유 라이선스 아님 (${hit.file})`); continue; }
  const raw = new URL(`${p.code}.jpg`, RAW);
  if (!existsSync(raw)) {
    const st = await download(info.thumb, raw);
    if (st !== 200) { console.log(`- ${p.code}: 내려받기 실패 ${st}`); continue; }
    await sleep(800);
  }
  out[p.code] = { page: hit.page, file: hit.file, credit: info.credit, license: info.license, source: info.source };
  console.log(`✓ ${p.code} ${p.name} ← ${hit.page} · ${hit.file.slice(0, 50)} · ${info.license}`);
  await writeFile(PHOTOS, JSON.stringify(out, null, 1) + "\n");
}
for (const c of SKIP) delete out[c];
await writeFile(PHOTOS, JSON.stringify(out, null, 1) + "\n");
console.log(`\n${Object.keys(out).length} / ${places.length}곳 사진`);
