#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""해안선·육지 도해 생성 — Natural Earth 110m(퍼블릭 도메인)을 동아시아 상자로 잘라 assets/geo.js 로 굽는다.

빌드 시점 1회만 돌린다(제품은 외부 요청 0). 원본:
  https://github.com/nvkelso/natural-earth-vector — geojson/ne_110m_land.geojson, ne_110m_coastline.geojson
  Natural Earth — public domain (https://www.naturalearthdata.com/about/terms-of-use/)

사용법: python3 scripts/make_geo.py [land.geojson] [coastline.geojson]
"""
from __future__ import annotations

import json
import math
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
BOX = (104.0, 0.0, 161.0, 51.0)   # lon_min, lat_min, lon_max, lat_max
EPS = 0.05                        # 도 단위 단순화 허용오차(≈5km)


def clip_segment(a, b):
    """선분을 상자로 자른다(Liang–Barsky). 남는 구간을 돌려준다."""
    x0, y0, x1, y1 = BOX
    xa, ya = a
    xb, yb = b
    dx, dy = xb - xa, yb - ya
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, xa - x0), (dx, x1 - xa), (-dy, ya - y0), (dy, y1 - ya)):
        if p == 0:
            if q < 0:
                return None
            continue
        r = q / p
        if p < 0:
            if r > t1:
                return None
            if r > t0:
                t0 = r
        else:
            if r < t0:
                return None
            if r < t1:
                t1 = r
    return (xa + t0 * dx, ya + t0 * dy), (xa + t1 * dx, ya + t1 * dy)


def simplify(points, eps=EPS):
    """Douglas–Peucker (반복 구현)."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        ax, ay = points[i]
        bx, by = points[j]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy) or 1e-9
        best, bi = -1.0, -1
        for k in range(i + 1, j):
            px, py = points[k]
            d = abs(dy * (px - ax) - dx * (py - ay)) / norm
            if d > best:
                best, bi = d, k
        if best > eps:
            keep[bi] = True
            stack.append((i, bi))
            stack.append((bi, j))
    return [p for p, k in zip(points, keep) if k]


def clip_ring(ring):
    """링을 상자로 자른다 — 남는 조각을 돌려준다(폐곡선 후보)."""
    out = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        seg = clip_segment(a, b)
        if seg is not None:
            out.append(seg)
    if not out:
        return []
    polys, cur = [], list(out[0])
    for seg in out[1:]:
        if abs(cur[-1][0] - seg[0][0]) < 1e-9 and abs(cur[-1][1] - seg[0][1]) < 1e-9:
            cur.append(seg[1])
        else:
            polys.append(cur)
            cur = list(seg)
    polys.append(cur)
    return [p for p in polys if len(p) >= 3]


def clip_polyline(line):
    """열린 선을 상자로 자른다 — 경계를 따라 잇지 않고 조각으로 끊는다."""
    parts, cur = [], []
    for a, b in zip(line, line[1:]):
        seg = clip_segment(a, b)
        if seg is None:
            if len(cur) >= 2:
                parts.append(cur)
            cur = []
            continue
        (sx, sy), (ex, ey) = seg
        if not cur or abs(cur[-1][0] - sx) > 1e-9 or abs(cur[-1][1] - sy) > 1e-9:
            if len(cur) >= 2:
                parts.append(cur)
            cur = [(sx, sy)]
        cur.append((ex, ey))
    if len(cur) >= 2:
        parts.append(cur)
    return parts


def load(path):
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))


def main() -> int:
    land_src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / ".build/ne110land.json"
    coast_src = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / ".build/ne110coast.json"
    x0, y0, x1, y1 = BOX
    land, coast = [], []

    for feat in load(land_src)["features"]:
        geom = feat.get("geometry") or {}
        if geom.get("type") != "Polygon":
            continue
        for ring in geom["coordinates"][:1]:            # 외곽 링만(호수 등 제외)
            xs = [p[0] for p in ring]
            ys = [p[1] for p in ring]
            if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1:
                continue
            for part in clip_ring([(float(p[0]), float(p[1])) for p in ring]):
                pts = simplify(part)[:-1] if len(part) > 2 else part
                if len(pts) < 3:
                    continue
                area = abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1]
                               for i in range(len(pts)))) / 2
                if area < 0.08:
                    continue
                land.append([[round(px, 3), round(py, 3)] for px, py in pts])

    for feat in load(coast_src)["features"]:
        geom = feat.get("geometry") or {}
        lines = []
        if geom.get("type") == "LineString":
            lines = [geom["coordinates"]]
        elif geom.get("type") == "MultiLineString":
            lines = geom["coordinates"]
        for line in lines:
            pts = [(float(p[0]), float(p[1])) for p in line]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1:
                continue
            for part in clip_polyline(pts):
                simp = simplify(part)
                if len(simp) < 2:
                    continue
                coast.append([[round(px, 3), round(py, 3)] for px, py in simp])

    cities = [
        ["서울", "Seoul", 126.978, 37.566],
        ["부산", "Busan", 129.075, 35.179],
        ["제주", "Jeju", 126.532, 33.499],
        ["목포", "Mokpo", 126.392, 34.812],
        ["강릉", "Gangneung", 128.896, 37.752],
        ["세종", "Sejong", 127.289, 36.480],
        ["대구", "Daegu", 128.601, 35.871],
        ["여수", "Yeosu", 127.664, 34.760],
        ["울릉도", "Ulleung", 130.905, 37.484],
        ["도쿄", "Tokyo", 139.691, 35.689],
        ["오키나와", "Okinawa", 127.680, 26.212],
        ["타이베이", "Taipei", 121.565, 25.033],
        ["상하이", "Shanghai", 121.474, 31.230],
        ["마닐라", "Manila", 120.984, 14.599],
        ["홍콩", "Hong Kong", 114.169, 22.319],
    ]

    payload = (
        "/* Natural Earth 110m land + coastline (public domain) — clipped to 104–161E, 0–51N,\n"
        "   Douglas–Peucker simplified (ε=0.05°). Generated by scripts/make_geo.py. */\n"
        "export const LAND = " + json.dumps(land, ensure_ascii=False, separators=(",", ":")) + ";\n"
        "export const COAST = " + json.dumps(coast, ensure_ascii=False, separators=(",", ":")) + ";\n"
        "export const CITIES = " + json.dumps(cities, ensure_ascii=False, separators=(",", ":")) + ";\n"
    )
    out = ROOT / "assets" / "geo.js"
    out.write_text(payload, encoding="utf-8")
    print(f"geo.js — 육지 {len(land)}조각 · 해안 {len(coast)}조각 · {out.stat().st_size/1024:.1f}KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
