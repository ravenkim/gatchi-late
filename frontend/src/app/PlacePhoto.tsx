// 핫플·야경명소 사진 — 위키백과의 자유 이용 사진(출처·라이선스 표기). 없으면 분류 그림(사진이 아니라고 표시).
// 사진 모으기: scripts/build-place-photos.mjs → scripts/place-art.py photos. 분류 그림: place-art.py art.
import photos from "@/data/place-photos.json";
import { cn } from "@/lib/utils";

type Photo = { page: string; file: string; credit: string; license: string; source: string };
const PHOTOS = photos as Record<string, Photo>;

const ART: Record<string, string> = {
  공원: "park", "고궁·문화유산": "palace", 관광특구: "tour", 인구밀집지역: "station", 발달상권: "street",
  // 야경명소 분류 (src/data/night-spots.json)
  "공원/광장": "park", "문화/체육": "palace", "다리·분수·시설": "tour", "가로/마을": "street",
};

export function placePhoto(code: string, cat?: string) {
  const p = PHOTOS[code];
  if (p) return { src: `/places/${code}.webp`, photo: p };
  return { src: `/places/cat-${ART[cat ?? ""] ?? "street"}.webp`, photo: null };
}

/** 썸네일·머리 그림. alt는 장식이면 "" (이름이 옆에 이미 있음) */
export function PlacePhoto({ code, cat, className, eager = false }: { code: string; cat?: string; className?: string; eager?: boolean }) {
  const { src } = placePhoto(code, cat);
  return (
    <img
      src={src}
      alt=""
      width={640}
      height={400}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cn("bg-secondary object-cover", className)}
    />
  );
}

/** 사진 출처 한 줄 — 사진이면 작가·라이선스(원본 링크), 그림이면 '분류 그림' */
export function PhotoCredit({ code, cat, className }: { code: string; cat?: string; className?: string }) {
  const { photo } = placePhoto(code, cat);
  return (
    <p className={cn("relative wrap-text text-[11px] leading-4", className)}>
      {photo ? (
        <a href={photo.source} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          사진 {photo.credit} · {photo.license} · 위키미디어 공용<span className="sr-only"> (새 창)</span>
        </a>
      ) : (
        <>{cat ?? "장소"} 분류 그림 — 실제 사진 아님</>
      )}
    </p>
  );
}
