// 데모 데이터 빌드 → src/data/demo.json
//   npm run data   (먼저 ../data/scripts/fetch.sh · analyze.py, 음식점 인허가·OSM 원자료가 ../data/raw/에 있어야 함)
//
// 입력
//   ../data/evidence.json            상권분석서비스 2026년 2분기 분석 결과 (analyze.py)
//   ../data/raw/food_jn.json         서울 종로구 일반음식점 인허가 (LOCALDATA_072404_JN)
//   ../data/raw/cafe_jn.json         서울 종로구 휴게음식점 인허가 (LOCALDATA_072405_JN)
//   ../data/raw/osm_samcheong.json   OpenStreetMap 도로 (Overpass, © OpenStreetMap contributors, ODbL)
// 인허가 좌표는 EPSG:5174 — 도로명주소가 '삼청로'인 가게 145곳이 OSM 삼청로 선에서 중앙값 15m(5181로 보면 81m)라 5174로 판정
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import proj4 from "proj4";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(HERE, "../../data");
const OUT = path.resolve(HERE, "../src/data/demo.json");
const read = (p) => JSON.parse(fs.readFileSync(path.join(DATA, p), "utf8"));

const EPSG5174 =
  "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m " +
  "+towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43 +no_defs";

const ev = read("evidence.json");
const ALLEY = "삼청동";
const alley = ev.demo.find((d) => d.name === ALLEY);
if (!alley) throw new Error(`${ALLEY} 상권이 evidence.json에 없습니다`);

// 인허가 업태 → 상권분석서비스 업종
const CAT = {
  한식: "한식음식점", 경양식: "양식음식점", 분식: "분식전문점", "호프/통닭": "호프-간이주점",
  커피숍: "커피-음료", 까페: "커피-음료", 다방: "커피-음료", 전통찻집: "커피-음료", "기타 휴게음식점": "커피-음료",
  제과점영업: "제과점", 패스트푸드: "패스트푸드점",
};
const SHORT = { 한식음식점: "한식", 양식음식점: "양식", 분식전문점: "분식", "호프-간이주점": "주점", "커피-음료": "카페", 제과점: "제과", 패스트푸드점: "패스트푸드", 기타: "기타 외식" };

// 업종별 점포당 시간당 매출 (원) — 삼청동 상권, 분기 ÷ 91일 ÷ 시간
const perStore = Object.fromEntries(
  Object.entries(alley.per_store).map(([k, v]) => [k, { stores: v.stores, eveHour: Math.round(v.eve_hour), nightHour: Math.round(v.night_hour) }]),
);
// 업종을 모르는 가게('기타')는 상권 외식 점포 가중 평균
{
  const all = Object.values(perStore);
  const n = all.reduce((s, v) => s + v.stores, 0);
  perStore["기타"] = {
    stores: 0,
    eveHour: Math.round(all.reduce((s, v) => s + v.eveHour * v.stores, 0) / n),
    nightHour: Math.round(all.reduce((s, v) => s + v.nightHour * v.stores, 0) / n),
  };
}

const lic = [...read("raw/food_jn.json"), ...read("raw/cafe_jn.json")];
const shops = lic
  .filter((r) => r.TRDSTATENM.startsWith("영업") && r.SITEWHLADDR.includes(`종로구 ${ALLEY} `) && r.X.trim() && r.Y.trim())
  .map((r) => {
    const [lon, lat] = proj4(EPSG5174, "WGS84", [Number(r.X), Number(r.Y)]);
    const road = (r.RDNWHLADDR.match(/종로구 ([^ (,]+ [0-9-]+)/) || [])[1] || r.SITEWHLADDR.replace(/.*종로구 /, "").trim();
    const cat = CAT[r.UPTAENM.trim()] && perStore[CAT[r.UPTAENM.trim()]] ? CAT[r.UPTAENM.trim()] : "기타";
    return { id: r.MGTNO, addr: road, cat, kind: SHORT[cat], lon: +lon.toFixed(6), lat: +lat.toFixed(6) };
  })
  // 인허가 원자료에 같은 관리번호가 여러 줄(변경 이력) 있는 가게가 있다 — 한 곳으로
  .filter((s, i, all) => all.findIndex((o) => o.id === s.id) === i)
  .sort((a, b) => b.lat - a.lat);

// 지도 범위: 가게들 + 여백 60m
const lat0 = shops.reduce((s, p) => s + p.lat, 0) / shops.length;
const mLat = 111320, mLon = 111320 * Math.cos((lat0 * Math.PI) / 180), pad = 60;
const bbox = {
  west: Math.min(...shops.map((s) => s.lon)) - pad / mLon,
  east: Math.max(...shops.map((s) => s.lon)) + pad / mLon,
  south: Math.min(...shops.map((s) => s.lat)) - pad / mLat,
  north: Math.max(...shops.map((s) => s.lat)) + pad / mLat,
};
const inBox = (g) => g.lon >= bbox.west && g.lon <= bbox.east && g.lat >= bbox.south && g.lat <= bbox.north;
const MAJOR = new Set(["primary", "secondary", "tertiary", "residential", "unclassified", "living_street"]);
const streets = read("raw/osm_samcheong.json")
  .elements.filter((w) => w.geometry && w.geometry.some(inBox) && w.tags?.highway !== "steps")
  .map((w) => ({
    name: w.tags?.name || "",
    major: MAJOR.has(w.tags.highway),
    pts: w.geometry.map((g) => [+g.lon.toFixed(6), +g.lat.toFixed(6)]),
  }));

// 데모 약속 — 실제 가게가 한 약속이 아니다. 위치·업종만 실제 인허가 데이터에서 가져오고 이름 대신 도로명주소로 표시한다.
// 이야기: 23시 약속 4곳은 성립, 24시 약속 4곳은 조건(5곳 이상)을 못 채워 대기 → 사장님 한 곳이 24시를 약속하면 5곳으로 성립
const onMain = shops.filter((s) => /^삼청로 /.test(s.addr));
// 한 주소에 인허가가 여럿인 건물은 한 곳만 (같은 주소 두 곳이 따로 약속하는 것처럼 보이지 않게)
const pick = (pred, n, taken) => {
  const out = [];
  for (const s of onMain) if (out.length < n && pred(s) && !taken.has(s.id) && !taken.has(s.addr) && !out.some((o) => o.addr === s.addr)) out.push(s);
  return out;
};
const taken = new Set();
const me = onMain.find((s) => s.cat === "양식음식점" && s.addr.startsWith("삼청로 1"));
taken.add(me.id);
taken.add(me.addr);
const p24 = [...pick((s) => s.cat === "양식음식점", 2, taken)];
p24.forEach((s) => (taken.add(s.id), taken.add(s.addr)));
p24.push(...pick((s) => s.cat === "한식음식점" || s.cat === "기타", 1, taken));
p24.forEach((s) => (taken.add(s.id), taken.add(s.addr)));
const p23 = pick((s) => s.cat === "커피-음료" || s.cat === "한식음식점", 4, taken);
p23.forEach((s) => (taken.add(s.id), taken.add(s.addr)));
const pledges = [
  // 같이 여는 조건은 모두 나 포함 4곳(MIN_TEAMS). 24시는 3곳이 대기 중 → 데모 가게가 약속하면 4곳이 돼 성립한다
  ...p24.map((s) => ({ shop: s.id, until: 24, minShops: 4 })),
  ...p23.map((s) => ({ shop: s.id, until: 23, minShops: 4 })),
];

// 상권 중심 좌표 — 상권 영역(data/raw/relm.json)의 XCNTS/YDNTS는 EPSG:5181 (중부원점 GRS80, 가산 500000)
//   일반 사용자 '지역 추천'에서 핫플·내 위치 근처 상권을 고를 때 쓴다.
const EPSG5181 = "+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs";
const relm = new Map(read("raw/relm.json").map((r) => [r.TRDAR_CD, r]));
const r5 = (v) => Math.round(v * 1e5) / 1e5;
const seoulRows = ev.rows
  .filter((r) => r.dinner)
  .map((r) => {
    const g = relm.get(r.cd);
    const [lon, lat] = g ? proj4(EPSG5181, "WGS84", [Number(g.XCNTS_VALUE), Number(g.YDNTS_VALUE)]) : [];
    return { cd: r.cd, name: r.name, type: r.type, gu: r.gu, dong: r.dong, stores: r.stores, popRet: r.pop_ret, salesRet: r.sales_ret, conv: r.conv, closed: r.closed, missedQ: r.missed_q, score: r.score, nightPop: r.night_pop_h, parts: r.score_parts, ...(g && { lat: r5(lat), lon: r5(lon) }) };
  });

const s = ev.seoul;
const out = {
  meta: {
    quarter: s["기준 분기"],
    built: new Date().toISOString().slice(0, 10),
    sources: [
      "서울시 상권분석서비스 추정매출·점포·길단위인구 2026년 2분기, 상권 영역 (서울 열린데이터광장)",
      "서울시 종로구 일반·휴게음식점 인허가 정보 (서울 열린데이터광장)",
      "서울시 실시간 도시데이터 · 문화행사 정보 · 야경명소 정보 · 서울교통공사 막차 시각 (서울 열린데이터광장)",
      "도로: © OpenStreetMap contributors (ODbL)",
    ],
  },
  model: {
    // 가정 — 화면에 그대로 밝힌다
    foodCostRate: 0.35, // 외식업 식재료 원가율
    wage: 10320, // 2026년 최저시급(원)
    nightPremiumFrom: 22, // 22시 이후 야간근로 1.5배 (상시 5인 이상 사업장 기준)
    utilityPerHour: 6000, // 연장 1시간 전기·가스 등 (원)
    convAlone: +alley.conv.toFixed(4), // 지금 삼청동 밤 전환 비율 — 혼자 열 때
    convTogether: +s["밤 전환 비율 (저녁 외식 상권 중앙값)"].toFixed(4), // 함께 열면 서울 저녁 외식 상권 중앙값까지 오른다고 가정
    togetherAt: 8, // 8곳 이상 함께 열면 convTogether에 도달 (선형)
    popRet: +alley.pop_ret.toFixed(4),
  },
  alley: {
    cd: alley.cd, name: ALLEY, gu: alley.gu, popRet: alley.pop_ret, salesRet: alley.sales_ret, conv: alley.conv,
    storesFood: alley.stores, perStore, bbox, shops, streets,
  },
  me: me.id,
  pledges,
  seoul: {
    analysed: s["분석 상권 수 (외식 점포 30곳 이상)"],
    dinner: s["저녁 외식 상권 수"],
    closed: s["'닫히는 골목' 수"],
    closedAlley: s["'닫히는 골목' 중 골목상권"],
    closedStores: s["'닫히는 골목' 외식 점포 수"],
    popRetMedian: s["밤 인구 유지율 (상권 중앙값)"],
    salesRetMedian: s["밤 매출 유지율 (상권 중앙값)"],
    salesRetDinnerMedian: s["밤 매출 유지율 (저녁 외식 상권 중앙값)"],
    missedYear: s["놓친 밤 외식 매출 (연, 원)"],
    rows: seoulRows,
  },
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`demo.json: 가게 ${shops.length}곳, 도로 ${streets.length}개, 약속 ${pledges.length}건, 서울 저녁 외식 상권 ${seoulRows.length}곳, ${(fs.statSync(OUT).size / 1024).toFixed(0)}KB`);
console.log("나:", me.addr, me.kind, "| 24시:", p24.map((x) => x.addr + " " + x.kind).join(", "), "| 23시:", p23.map((x) => x.addr + " " + x.kind).join(", "));
