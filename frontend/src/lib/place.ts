// 사장님 화면이 서 있는 곳 — 삼청동(지원 지역, 가게 목록·지도·예시 약속이 있다) 또는 그 밖의 서울 저녁 외식 상권.
// 그 밖 상권은 따로 준비할 것 없이 고르는 순간 열린다(2026-12-18, 요청 "없으면 자동으로 신청되게"):
//   손익 계산은 같은 식(lib/model.ts)에 그 상권의 밤 인구 유지율·전환 비율(demo.seoul.rows)과
//   업종별 점포당 시간당 매출(data/regions.json, scripts/build-regions.mjs)을 넣는다.
import regions from "../data/regions.json";
import { demo, type Shop } from "../store";
import type { Model, PerStore } from "./model";
import { alleyCenter, type LatLon } from "./nearby";
import { ownerAddr, PUB_CAT, regionShopId, type Owner } from "./owner";

export type Place = {
  cd: string;
  /** 상권 이름 (삼청동, 문래예술촌 …) */
  name: string;
  /** 화면에서 부르는 골목 이름 — 삼청동은 삼청로, 그 밖은 상권 이름 */
  street: string;
  /** 구·동 */
  where: string;
  /** 가게 목록·지도·예시 약속이 있는 시범 골목(삼청동)인가 */
  pilot: boolean;
  center: LatLon;
  model: Model;
  perStore: PerStore;
};

/** 업종 짧은 이름 (scripts/build-data.mjs SHORT + 삼청동에 없는 업종) */
export const KIND: Record<string, string> = {
  한식음식점: "한식", 중식음식점: "중식", 일식음식점: "일식", 양식음식점: "양식", 제과점: "제과", 패스트푸드점: "패스트푸드",
  치킨전문점: "치킨", 분식전문점: "분식", "호프-간이주점": "주점", "커피-음료": "카페", 기타: "기타 외식",
};

export const PILOT: Place = {
  cd: demo.alley.cd,
  name: demo.alley.name,
  street: "삼청로",
  where: `${demo.alley.gu} ${demo.alley.name}`,
  pilot: true,
  center: alleyCenter,
  model: demo.model as Model,
  perStore: demo.alley.perStore as PerStore,
};

const table = regions as unknown as Record<string, Record<string, [number, number, number]>>;

/** 삼청동 밖 상권 — 모르는 상권이거나 업종 매출이 없으면 null */
export function placeOf(cd: string): Place | null {
  const r = demo.seoul.rows.find((x) => x.cd === cd);
  const per = table[cd];
  if (!r || !per || typeof (r as Partial<LatLon>).lat !== "number") return null;
  return {
    cd,
    name: r.name,
    street: r.name,
    where: `${r.gu} ${r.dong}`,
    pilot: false,
    center: { lat: (r as unknown as LatLon).lat, lon: (r as unknown as LatLon).lon },
    // 가정(원가율·전기·가스·최저시급·같이 열면 오르는 상한)은 삼청동과 같고, 이 상권의 밤 인구 유지율·전환 비율만 바꾼다
    model: { ...(demo.model as Model), convAlone: r.conv, popRet: r.popRet },
    perStore: Object.fromEntries(Object.entries(per).map(([k, [stores, eveHour, nightHour]]) => [k, { stores, eveHour, nightHour }])),
  };
}

/** 그 상권에서 고를 수 있는 업종 — 점포 많은 순, 맨 끝에 기타 */
export const catsOf = (p: Place) =>
  Object.entries(p.perStore)
    .sort((a, b) => b[1].stores - a[1].stores)
    .map(([k]) => k);

/** 그 상권을 대표하는 업종 — 점포가 가장 많은 업종(기타 제외) */
export const topCat = (p: Place) => catsOf(p).find((c) => c !== "기타" && p.perStore[c].eveHour > 0) ?? "기타";

/** 동만 고르고 가게는 아직 안 정한 사장님의 예시 가게 — 그 상권의 대표 업종, 위치는 상권 가운데 (2026-12-18 밤) */
export function areaShop(p: Place): Shop {
  const cat = topCat(p);
  return { id: regionShopId(p.cd), addr: p.where, cat, kind: KIND[cat] ?? cat, lon: p.center.lon, lat: p.center.lat };
}

/** 삼청동 밖 상권에 등록한 가게 — 주소 대신 구·동, 위치는 상권 가운데 */
export function regionShop(owner: Owner, p: Place): Shop {
  const cat = owner.region && p.perStore[owner.region.cat] ? owner.region.cat : "기타";
  return { id: regionShopId(p.cd), addr: ownerAddr(owner, p.where), cat, kind: owner.pub ? "술집" : (KIND[cat] ?? cat), lon: p.center.lon, lat: p.center.lat };
}

/** 삼청동 가게에 사장님이 적은 것을 덧입힌다 — 고친 주소·상세 주소, 술집이면 주점 업종 평균으로 손익 계산 */
export function withOwner(shop: Shop, owner: Owner | null, p: Place): Shop {
  if (!owner || owner.shop !== shop.id) return shop;
  const pub = owner.pub && p.perStore[PUB_CAT] ? { cat: PUB_CAT } : {};
  return { ...shop, addr: ownerAddr(owner, shop.addr), ...pub, ...(owner.pub ? { kind: "술집" } : {}) };
}
