// 공공 데이터 가게 — 성수동 음식점 전체 (2026-12-19 요청 "성수도 전체 가게 데이터 들고와바")
//   npm run public-shops   (먼저 ../data/raw/food_sd.json · cafe_sd.json — bash data/scripts/fetch.sh 아래 '성동구 인허가' 두 줄)
//
// 입력: 서울 성동구 일반음식점 인허가(LOCALDATA_072404_SD) · 휴게음식점 인허가(LOCALDATA_072405_SD), 서울 열린데이터광장
// 출력: src/data/public-shops/seongsu.json — 지금 영업 중인 성수동1가·2가 가게의 위치·업종·도로명주소. 상호는 넣지 않는다
//       (삼청동 83곳과 같다 — 이름 대신 도로명주소로 보인다).
// 쓰는 곳: 3D '공공 데이터 가게' 층(기본 꺼짐) · 사장님이 적은 주소의 자리 찾기(lib/publicShops.ts)
// 인허가 좌표는 EPSG:5174 (scripts/build-data.mjs 머리말과 같은 판정)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import proj4 from "proj4";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.resolve(HERE, "../../data/raw");
const OUT = path.resolve(HERE, "../src/data/public-shops/seongsu.json");
const EPSG5174 =
  "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m " +
  "+towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43 +no_defs";

// 인허가 업태 → 화면에 보일 짧은 업종
const KIND = {
  한식: "한식", "식육(숯불구이)": "한식", 냉면집: "한식", 횟집: "한식", "김밥(도시락)": "분식", 분식: "분식",
  경양식: "양식", 패밀리레스트랑: "양식", 일식: "일식", 중국식: "중식", "외국음식전문점(인도,태국등)": "외국 음식",
  "호프/통닭": "주점", "정종/대포집/소주방": "주점", 감성주점: "주점", "통닭(치킨)": "치킨",
  커피숍: "카페", 까페: "카페", 다방: "카페", 전통찻집: "카페", 떡카페: "카페", "기타 휴게음식점": "카페",
  제과점영업: "제과", 아이스크림: "디저트", 패스트푸드: "패스트푸드", 편의점: "편의점", 일반조리판매: "조리 판매", 뷔페식: "뷔페",
};

const read = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8"));
const rows = [...read("food_sd.json"), ...read("cafe_sd.json")];
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const shops = rows
  .filter((r) => r.TRDSTATENM.startsWith("영업") && /성동구 성수동[12]가 /.test(r.SITEWHLADDR) && r.X.trim() && r.Y.trim())
  .map((r) => {
    const [lon, lat] = proj4(EPSG5174, "WGS84", [Number(r.X), Number(r.Y)]);
    // "서울특별시 성동구 성수이로 78, 1층 (성수동2가)" → "성수이로 78"
    const road = (r.RDNWHLADDR.match(/성동구 ([^ (,]+ [0-9-]+)/) || [])[1] || r.SITEWHLADDR.replace(/.*성동구 /, "").trim();
    return { id: r.MGTNO, addr: road, kind: KIND[r.UPTAENM.trim()] ?? "음식점", lat: r6(lat), lon: r6(lon) };
  })
  // 같은 관리번호가 여러 줄(변경 이력)이면 한 곳으로
  .filter((s, i, all) => all.findIndex((o) => o.id === s.id) === i)
  .sort((a, b) => b.lat - a.lat || a.lon - b.lon);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  JSON.stringify({
    area: "seongsu",
    name: "성수동",
    source: "서울시 성동구 일반·휴게음식점 인허가 정보 (서울 열린데이터광장, LOCALDATA_072404_SD · LOCALDATA_072405_SD)",
    built: new Date().toISOString().slice(0, 10),
    shops,
  }),
);
// 화면 글자(소개 슬라이드 '데이터' 장 등)에 쓸 가게 수만 따로 — 큰 파일을 번들에 넣지 않게
fs.writeFileSync(path.join(path.dirname(OUT), "index.json"), JSON.stringify({ seongsu: { name: "성수동", n: shops.length } }));
console.log(`성수동 공공 데이터 가게 ${shops.length}곳 → ${path.relative(process.cwd(), OUT)}`);
