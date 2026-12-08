#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""배포본 실조작 점검 — 라이브 주소에서 표본을 돌려 결과·넘침·허브 내비·영문판을 확인한다.

사용법: python3 scripts/live_check.py [URL]
"""
from __future__ import annotations

import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
for cand in (pathlib.Path("/workspace/pwlibs"), pathlib.Path.home() / "pwlibs"):
    if cand.exists():
        os.environ["LD_LIBRARY_PATH"] = str(cand) + ":" + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright  # noqa: E402

URL = sys.argv[1] if len(sys.argv) > 1 else "https://changgi.github.io/typhoon-desk/"
SHOTS = ROOT / "snapshots"


def main() -> int:
    SHOTS.mkdir(exist_ok=True)
    errors: list[str] = []
    results: list[tuple[str, bool, str]] = []

    def check(name, ok, detail=""):
        results.append((name, bool(ok), detail))
        print(("  ✓ " if ok else "  ✗ ") + name + (f" — {detail}" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--disable-gpu", "--disable-dev-shm-usage"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        resp = page.goto(URL, wait_until="load")
        page.wait_for_function("document.querySelectorAll('#track-table tbody tr').length === 19", timeout=30000)
        check("라이브 응답 200", resp is not None and resp.status == 200, str(resp.status if resp else "no response"))
        check("라이브 h1", page.locator("h1").count() == 1)
        check("라이브 표본 19행", page.locator("#track-table tbody tr").count() == 19)
        check("라이브 최근접 56km", page.inner_text("#kpi-closest-km") == "56", page.inner_text("#kpi-closest-km"))
        check("라이브 최근접 시각", page.inner_text("#kpi-closest-time") == "2026-08-27 04:30", page.inner_text("#kpi-closest-time"))
        check("라이브 지도 관측점", page.locator("#map circle.fix-dot").count() == 19, str(page.locator("#map circle.fix-dot").count()))
        check("라이브 지도 반경 원", page.locator("#map circle.ring").count() >= 15, str(page.locator("#map circle.ring").count()))
        check("라이브 보고서 9+", page.locator("#report-body li").count() >= 9, str(page.locator("#report-body li").count()))
        check("라이브 넘침 0 (1920)", page.evaluate("document.documentElement.scrollWidth") <= 1920)
        check("라이브 허브 내비", page.evaluate("!!document.querySelector('script[src*=\"hub-nav\"]')"))
        page.screenshot(path=str(SHOTS / "live-result-1920.png"))

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(500)
        check("라이브 넘침 0 (390)", page.evaluate("document.documentElement.scrollWidth") <= 390,
              f"{page.evaluate('document.documentElement.scrollWidth')}px")
        page.screenshot(path=str(SHOTS / "live-result-390.png"), full_page=True)

        page.set_viewport_size({"width": 1920, "height": 1080})
        page.goto(URL + "?lang=en", wait_until="load")
        page.wait_for_function("document.querySelectorAll('#track-table tbody tr').length === 19", timeout=30000)
        check("라이브 영문판 — h1", page.locator("h1").count() == 1)
        check("라이브 영문판 — lang=en", page.evaluate("document.documentElement.lang") == "en")
        en = page.inner_text("#report-body")
        check("라이브 영문판 — 한글 0", not any("\uac00" <= c <= "\ud7af" for c in en), en[:60].replace("\n", " "))
        page.screenshot(path=str(SHOTS / "live-en-1920.png"))

        check("라이브 콘솔 오류 0", not errors, "; ".join(errors[:2]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n  {passed}/{len(results)} 통과")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
