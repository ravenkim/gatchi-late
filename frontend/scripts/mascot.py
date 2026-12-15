"""마스코트 '반디'(반딧불이) 생성 — ComfyUI(FLUX.1 schnell, 4스텝)로 그리고, 흰 바탕을 지워 투명 PNG로.
설계: docs/design-system.md §2.2

  COMFY_URL=http://<comfyui-host>:<port> python scripts/mascot.py gen [포즈 ...]   # → ../build/mascot/raw/*.png
  python scripts/mascot.py cut                                                   # → public/mascot/*.webp (투명, 512px)

필요: Python 3.10+, cut에는 Pillow. 서버 주소는 코드에 넣지 않는다(사내망).
Qwen-Image 2512는 이 서버에서 검은 이미지(NaN)만 나와(2026-12-15, LoRA·정밀도 바꿔도 같음) FLUX schnell을 쓴다.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT.parent / "build" / "mascot" / "raw"
OUT = ROOT / "public" / "mascot"

STYLE = (
    "Drawn like a frame from a 1990s hand-drawn Japanese animated feature film: hand-painted cel animation, "
    "soft watercolor and gouache textures, simple clean thin ink outlines, flat soft shading, warm natural muted colors, "
    "gentle nostalgic storybook feeling. Not 3D, not glossy, not plastic, not vector, not chibi sticker. "
    "Full body, centered, plain pure white background, no ground, no shadow, no text"
)
CHARACTERS = {
    # A: 둥근 숲 정령 반딧불이
    "a": (
        "an original small forest spirit named Bandi, a little round firefly creature. "
        "Soft fluffy body of deep indigo blue, a pale cream face, small simple black bead eyes with a tiny white highlight, "
        "a small gentle mouth, faint rosy cheeks. Its round rear abdomen glows like a warm amber paper lantern with soft golden light. "
        "Two thin antennae with tiny glowing tips, delicate translucent wings, tiny stubby arms and feet."
    ),
    # B: 조금 더 벌레다운, 수줍은 작은 생물
    "b": (
        "an original shy little firefly creature named Bandi, about the size of a teacup, with natural insect-like charm. "
        "Slender soft dark blue-grey body with a small rounded head, big dark gentle eyes, a tiny mouth, "
        "a plump abdomen that glows warm amber-gold from inside like a lantern, two long thin antennae, "
        "two pairs of delicate veined translucent wings, six thin little legs, curious and kind expression."
    ),
}
CHARACTER = CHARACTERS[os.environ.get("MASCOT_LOOK", "a")] + " " + STYLE
POSES = {
    "wave": "waving one hand hello with a big friendly smile",
    "think": "holding a single gold coin in both hands, looking at it thoughtfully, one eyebrow raised",
    "cheer": "jumping with both arms raised in celebration, glowing brightly with small light sparkles around",
    "map": "holding an open paper map with both hands, curious happy look",
    "watch": "looking through a small brass telescope, focused",
    "sleep": "sitting and dozing off with closed eyes, its glow dim and soft, a small 'z' shape made of light",
}
SEED = int(os.environ.get("MASCOT_SEED", "41"))  # 손그림 시안 8장 비교로 고른 시드 (2026-12-15, 모양 A)
SUFFIX = os.environ.get("MASCOT_SUFFIX", "")


def workflow(pose: str, seed: int) -> dict:
    text = f"{CHARACTER}. Pose: {POSES[pose]}."
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux1-schnell.safetensors", "weight_dtype": "default"}},
        "4": {"class_type": "DualCLIPLoader", "inputs": {"clip_name1": "t5xxl_fp16.safetensors", "clip_name2": "clip_l.safetensors", "type": "flux"}},
        "5": {"class_type": "VAELoader", "inputs": {"vae_name": "ae.safetensors"}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["4", 0], "text": text}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["4", 0], "text": ""}},
        "8": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "9": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["8", 0],
                                                   "seed": seed, "steps": 4, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "10": {"class_type": "VAEDecode", "inputs": {"samples": ["9", 0], "vae": ["5", 0]}},
        "11": {"class_type": "SaveImage", "inputs": {"images": ["10", 0], "filename_prefix": f"gatchi-bandi-{pose}"}},
    }


def call(base: str, path: str, data: dict | None = None):
    req = urllib.request.Request(base + path, data=json.dumps(data).encode() if data else None, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def gen(poses: list[str]):
    base = os.environ.get("COMFY_URL", "").rstrip("/")
    if not base:
        sys.exit("COMFY_URL 환경변수가 필요해요")
    RAW.mkdir(parents=True, exist_ok=True)
    for pose in poses:
        pid = json.loads(call(base, "/prompt", {"prompt": workflow(pose, SEED)}))["prompt_id"]
        t0 = time.time()
        while True:
            time.sleep(2)
            h = json.loads(call(base, f"/history/{pid}"))
            if pid in h:
                break
            if time.time() - t0 > 600:
                sys.exit(f"{pose}: 시간 초과")
        outs = [img for node in h[pid]["outputs"].values() for img in node.get("images", [])]
        if not outs:
            sys.exit(f"{pose}: 결과 없음 — {json.dumps(h[pid].get('status'))[:300]}")
        img = outs[0]
        q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img["subfolder"], "type": img["type"]})
        (RAW / f"bandi-{pose}{SUFFIX}.png").write_bytes(call(base, f"/view?{q}"))
        print(f"{pose}{SUFFIX}: {time.time() - t0:.0f}s")


def cut():
    """가장자리에서 이어진 흰 바탕만 지운다(캐릭터 안쪽의 흰색은 남김) + 가장자리 부드럽게 → 512px"""
    from collections import deque

    from PIL import Image, ImageFilter

    OUT.mkdir(parents=True, exist_ok=True)
    for src in sorted(RAW.glob("bandi-*.png")):
        if "-s" in src.stem.split("bandi-")[1]:
            continue  # 시드 비교용 시안은 건너뜀
        im = Image.open(src).convert("RGBA")
        w, h = im.size
        px = im.load()
        near_white = lambda p: p[0] > 232 and p[1] > 232 and p[2] > 232 and max(p[:3]) - min(p[:3]) < 18
        bg = bytearray(w * h)
        dq = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
        while dq:
            x, y = dq.popleft()
            i = y * w + x
            if bg[i] or not near_white(px[x, y]):
                continue
            bg[i] = 1
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h and not bg[ny * w + nx]:
                    dq.append((nx, ny))
        # 바탕과 떨어진 덩어리 중 연한 회색(공중에 뜬 그림자)도 지운다
        seen = bytearray(w * h)
        for start in range(w * h):
            if bg[start] or seen[start]:
                continue
            comp, dq2 = [], deque([start])
            seen[start] = 1
            while dq2:
                i = dq2.popleft()
                comp.append(i)
                x, y = i % w, i // w
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    j = ny * w + nx
                    if 0 <= nx < w and 0 <= ny < h and not bg[j] and not seen[j]:
                        seen[j] = 1
                        dq2.append(j)
            rs = [px[i % w, i // w] for i in comp[:: max(1, len(comp) // 400)]]
            light = sum(sum(p[:3]) / 3 for p in rs) / len(rs)
            chroma = sum(max(p[:3]) - min(p[:3]) for p in rs) / len(rs)
            if light > 150 and chroma < 48:
                for i in comp:
                    bg[i] = 1
        # 발밑에 붙은 옅은 바닥 타원 — 아래쪽 22%에서 밝고 색이 거의 없는 픽셀은 바탕으로 본다
        rows = [y for y in range(h) if any(not bg[y * w + x] for x in range(0, w, 4))]
        top, bottom = rows[0], rows[-1]
        cut_from = bottom - int((bottom - top) * 0.22)
        for y in range(cut_from, bottom + 1):
            for x in range(w):
                i = y * w + x
                if bg[i]:
                    continue
                r, g, b_, *_ = px[x, y]
                if (r + g + b_) / 3 > 175 and max(r, g, b_) - min(r, g, b_) < 30:
                    bg[i] = 1
        alpha = Image.frombytes("L", (w, h), bytes(0 if b else 255 for b in bg)).filter(ImageFilter.GaussianBlur(1.2))
        im.putalpha(alpha)
        box = alpha.point(lambda a: 255 if a > 16 else 0).getbbox()
        if box:
            pad = 24
            im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad)))
        side = max(im.size)
        sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        sq = sq.resize((512, 512), Image.LANCZOS)
        dst = OUT / (src.stem + ".webp")
        sq.save(dst, "WEBP", quality=88, method=6)
        print(f"{src.name} → {dst} ({dst.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "gen":
        gen(sys.argv[2:] or list(POSES))
    elif cmd == "cut":
        cut()
    else:
        sys.exit(__doc__)
