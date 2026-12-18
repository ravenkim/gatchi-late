#!/usr/bin/env python3
"""핫플 사진 — 위키 사진을 640×400 WebP로 줄이고, 사진이 없는 곳에 쓸 분류별 그림을 그린다.

  python scripts/place-art.py photos   # build/places/raw/{code}.jpg → public/places/{code}.webp (Pillow 필요)
  COMFY_URL=http://<사내 ComfyUI> python scripts/place-art.py art   # 분류별 그림 5장 → build/places/art/
  python scripts/place-art.py artcut   # → public/places/cat-{slug}.webp

분류 그림은 '그 장소의 사진'이 아니라 분류를 나타내는 일러스트다(화면에 '그림'으로 표시). 실제 장소처럼 보이게 그리지 않는다.
"""
import json
import sys
import time
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import mascot  # noqa: E402 — ComfyUI 호출·워크플로 재사용

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "build/places/raw"
ART = ROOT / "build/places/art"
OUT = ROOT / "public/places"

STYLE = (
    "Anime background art, hand-painted, soft warm evening light just after sunset, deep blue sky with first stars, "
    "warm amber street lights and paper lanterns, gentle and inviting mood, no people in focus, no text, no signs with letters, "
    "wide establishing shot, rich detail, cinematic composition. Absolutely no lettering, no characters, no writing on anything"
)
CATS = {
    "park": "a quiet city park in Seoul at dusk with lush trees, a winding path, benches and soft lamp light, a river in the distance",
    "palace": "a traditional Korean palace gate and courtyard with curved tiled roofs and colorful dancheong eaves, lit softly at dusk",
    "tour": "a wide pedestrian shopping street in modern Seoul, Korea at dusk with glass storefronts, street food carts with warm lights and string lights overhead, gentle rounded green hills and a slim broadcasting tower on a hill far behind, all shop signs plain blank colored panels",
    "station": "a modern Seoul boulevard at dusk with glass office towers, a wide zebra crosswalk, a blue city bus and a subway entrance stairway under a simple glass canopy, all signs blank",
    "street": "a cozy narrow alley in Seoul, Korea with small restaurants and cafes, warm window light, string lights, potted plants and outdoor plastic stools, all signs plain blank panels",
}
SLUG = {"공원": "park", "고궁·문화유산": "palace", "관광특구": "tour", "인구밀집지역": "station", "발달상권": "street"}


def photos():
    from PIL import Image, ImageOps

    OUT.mkdir(parents=True, exist_ok=True)
    keep = set(json.loads((ROOT / "src/data/place-photos.json").read_text()))
    for old in [*OUT.glob("POI*.webp"), *OUT.glob("NV*.webp")]:
        if old.stem not in keep:
            old.unlink()  # 목록에서 빠진(틀린·역명판) 사진은 지운다
    for src in sorted([*RAW.glob("POI*.jpg"), *RAW.glob("NV*.jpg")]):
        if src.stem not in keep:
            continue
        im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        im = ImageOps.fit(im, (640, 400), Image.LANCZOS, centering=(0.5, 0.45))
        dst = OUT / (src.stem + ".webp")
        im.save(dst, "WEBP", quality=76, method=6)
    print(f"{len(list(OUT.glob('POI*.webp')))}+{len(list(OUT.glob('NV*.webp')))}장 → {OUT}")


def art():
    import os

    base = os.environ.get("COMFY_URL", "").rstrip("/")
    if not base:
        sys.exit("COMFY_URL 환경변수가 필요해요")
    ART.mkdir(parents=True, exist_ok=True)
    only = sys.argv[2:]
    for slug, scene in CATS.items():
        if only and slug not in only:
            continue
        wf = mascot.workflow("wave", int(os.environ.get("ART_SEED", "20261218")))
        wf["6"]["inputs"]["text"] = f"{scene}. {STYLE}"
        wf["8"]["inputs"].update(width=1216, height=768)
        wf["11"]["inputs"]["filename_prefix"] = f"gatchi-place-{slug}"
        pid = json.loads(mascot.call(base, "/prompt", {"prompt": wf}))["prompt_id"]
        while True:
            time.sleep(2)
            h = json.loads(mascot.call(base, f"/history/{pid}"))
            if pid in h:
                break
        img = [i for n in h[pid]["outputs"].values() for i in n.get("images", [])][0]
        q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img["subfolder"], "type": img["type"]})
        (ART / f"{slug}.png").write_bytes(mascot.call(base, f"/view?{q}"))
        print(slug)


def artcut():
    from PIL import Image, ImageOps

    OUT.mkdir(parents=True, exist_ok=True)
    for src in sorted(ART.glob("*.png")):
        im = ImageOps.fit(Image.open(src).convert("RGB"), (640, 400), Image.LANCZOS)
        im.save(OUT / f"cat-{src.stem}.webp", "WEBP", quality=78, method=6)
    print("ok")


if __name__ == "__main__":
    {"photos": photos, "art": art, "artcut": artcut}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()
