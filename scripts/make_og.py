#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""공유 카드(og.png 1200×630)와 아이콘을 만든다.

화면과 같은 팔레트(모눈종이·남색·신호 주홍)를 쓰고, 외부 이미지 없이 Pillow 로만 그린다.
실행: python3 scripts/make_og.py
"""
from __future__ import annotations

import json
import math
import pathlib
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
ASSETS.mkdir(exist_ok=True)

FONT_SANS = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
]
FONT_SANS_B = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
]
FONT_SERIF_B = [
    "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Bold.otf",
    "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf",
    "/usr/share/fonts/truetype/nanum/NanumMyeongjoBold.ttf",
]
FONT_MONO = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]

PAPER = (246, 243, 234)
CARD = (255, 253, 247)
INK = (23, 32, 44)
INK2 = (44, 54, 68)
MUT = (70, 80, 94)
FAINT = (99, 92, 77)
RULE = (214, 208, 191)
NAVY = (28, 50, 71)
SIGNAL = (168, 65, 15)
SEA = (223, 233, 239)
LAND = (236, 227, 207)

CLASS_COLORS = [(93, 107, 122), (21, 125, 120), (138, 106, 11), (180, 83, 15), (165, 42, 28), (107, 47, 143)]


def _font(paths, size):
    for p in paths:
        if pathlib.Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def sans(size): return _font(FONT_SANS, size)
def sans_b(size): return _font(FONT_SANS_B, size)
def serif_b(size): return _font(FONT_SERIF_B, size)
def mono(size): return _font(FONT_MONO, size)



def load_geo():
    """assets/geo.js 에서 육지 링을 읽는다(빌드 산출물 — 외부 요청 없음)."""
    txt = (ASSETS / "geo.js").read_text(encoding="utf-8")
    m = re.search(r"export const LAND = (\[.*?\]);\n", txt, re.S)
    return json.loads(m.group(1)) if m else []

def og_card() -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # 모눈종이
    for x in range(0, W, 40):
        d.line([x, 0, x, H], fill=(240, 236, 224), width=1)
    for y in range(0, H, 40):
        d.line([0, y, W, y], fill=(240, 236, 224), width=1)
    d.rectangle([0, 0, W, 10], fill=NAVY)

    d.rounded_rectangle([64, 54, 118, 108], radius=12, fill=NAVY)
    d.text((76, 70), "TD", font=mono(24), fill=(240, 246, 249))
    d.text((132, 62), "Typhoon Desk", font=sans_b(30), fill=INK)
    d.text((132, 96), "태풍 경로 한 장", font=sans(20), fill=MUT)

    d.text((64, 158), "태풍 한 줄,", font=serif_b(60), fill=INK)
    d.text((64, 230), "경로 한 장", font=serif_b(56), fill=NAVY)
    d.line([64, 310, 210, 310], fill=SIGNAL, width=5)
    d.text((64, 330), "경로 · 강도 · 최근접 시각을 붙여넣은 표에서 계산", font=sans(22), fill=INK2)
    d.text((64, 368), "예보가 아니라 기록 — 붙여넣은 자료는 브라우저를 떠나지 않습니다", font=sans(20), fill=MUT)

    # 지도 카드
    x, y, w, h = 660, 150, 476, 340
    d.rounded_rectangle([x, y, x + w, y + h], radius=16, fill=CARD, outline=RULE, width=2)
    d.line([x, y + 46, x + w, y + 46], fill=RULE, width=1)
    d.text((x + 20, y + 12), "합성 표본 · HANUL", font=sans_b(18), fill=INK)
    d.text((x + w - 132, y + 15), "19 지점 · 108시간", font=sans(13), fill=FAINT)

    # 바다·땅 도해(단순화)
    mx0, my0, mx1, my1 = x + 16, y + 58, x + w - 16, y + h - 16
    d.rounded_rectangle([mx0, my0, mx1, my1], radius=10, fill=SEA)
    # 실제 해안선 도해(geo.js) — 122~136E, 20~42N 상자
    b = (122.0, 20.0, 136.0, 42.0)
    k = math.cos(math.radians((b[1] + b[3]) / 2))
    gw, gh = (b[2] - b[0]) * k, (b[3] - b[1])
    sc = min((mx1 - mx0) / gw, (my1 - my0) / gh)
    ox = mx0 + ((mx1 - mx0) - gw * sc) / 2
    oy = my0 + ((my1 - my0) - gh * sc) / 2
    def px(lon, lat):
        return (ox + (lon - b[0]) * k * sc, oy + (b[3] - lat) * sc)
    for ring in load_geo():
        pts = [px(lo, la) for lo, la in ring]
        if len(pts) > 2:
            d.polygon(pts, fill=LAND, outline=(176, 166, 141))

    # 경로(표본 HANUL) — 경도·위도 그대로
    track = [(132.4, 19.8), (130.8, 21.1), (129.2, 22.7), (127.8, 24.6), (126.8, 27.9),
             (126.2, 31.6), (126.4, 34.1), (126.8, 35.3), (127.2, 36.5)]
    xy = [px(lo, la) for lo, la in track]
    d.line(xy, fill=NAVY, width=4, joint="curve")
    classes = [0, 1, 1, 2, 3, 4, 2, 1, 0]
    for i, (qx, qy) in enumerate(xy):
        r = 7 if i == 5 else 5
        d.ellipse([qx - r, qy - r, qx + r, qy + r], fill=CLASS_COLORS[classes[i]], outline=CARD, width=2)
    # 최근접 표시
    cx, cy = px(126.9, 37.2)
    d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], outline=SIGNAL, width=3)
    d.text((cx + 26, cy - 8), "56km", font=mono(16), fill=SIGNAL)

    # 아래 KPI
    d.rounded_rectangle([x, y + h + 18, x + w, y + h + 110], radius=14, fill=CARD, outline=RULE, width=2)
    d.text((x + 22, y + h + 30), "56", font=serif_b(40), fill=NAVY)
    d.text((x + 96, y + h + 44), "km · 서울 최근접", font=sans_b(17), fill=INK2)
    d.text((x + 22, y + h + 86), "최대 46 m/s · 300km 진입 08-26 16:00", font=sans(16), fill=MUT)

    img.save(ROOT / "og.png", optimize=True)
    print("og.png", img.size)


def typhoon_icon(size: int) -> Image.Image:
    im = Image.new("RGB", (size, size), NAVY)
    d = ImageDraw.Draw(im)
    c = size / 2
    for k, col in enumerate(((226, 235, 242), (150, 178, 197), (240, 200, 170))):
        r0 = size * (0.10 + 0.10 * k)
        r1 = size * (0.20 + 0.10 * k)
        start = 20 + 40 * k
        for a in range(start, start + 250, 4):
            t = math.radians(a)
            rr = r0 + (r1 - r0) * ((a - start) / 250)
            x = c + rr * math.cos(t)
            y = c + rr * math.sin(t)
            d.ellipse([x - size * 0.022, y - size * 0.022, x + size * 0.022, y + size * 0.022], fill=col)
    d.ellipse([c - size * 0.03, c - size * 0.03, c + size * 0.03, c + size * 0.03], fill=(255, 253, 247))
    return im


def icons() -> None:
    im = typhoon_icon(180)
    im.save(ASSETS / "apple-touch-icon.png", optimize=True)
    im.resize((32, 32), Image.LANCZOS).save(ASSETS / "favicon-32.png", optimize=True)
    im.resize((192, 192), Image.LANCZOS).save(ASSETS / "icon-192.png", optimize=True)
    print("icons ok")


def favicon_svg() -> None:
    (ASSETS / "favicon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Typhoon Desk">'
        '<rect width="64" height="64" rx="13" fill="#1c3247"/>'
        '<path d="M32 32c9-2 14 4 11 12-2 6-9 9-15 6" fill="none" stroke="#e2ebf2" stroke-width="3.4" stroke-linecap="round"/>'
        '<path d="M32 32c-9 2-13-5-9-12 3-6 10-8 16-4" fill="none" stroke="#9ab6c9" stroke-width="3.4" stroke-linecap="round"/>'
        '<circle cx="32" cy="32" r="3.2" fill="#f5e2d2"/>'
        "</svg>\n",
        encoding="utf-8",
    )
    print("favicon.svg ok")


if __name__ == "__main__":
    og_card()
    icons()
    favicon_svg()
