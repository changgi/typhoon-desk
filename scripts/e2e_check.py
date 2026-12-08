#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""화면 실조작 검증 (Playwright) — 표본 → 지점 변경 → 보간 간격 → 내보내기 → 영문판.

정적 서버를 이 프로세스 안에서 띄우고 실제 브라우저로 눌러 확인한다. 실패하면 종료코드 1.

사용법: python3 scripts/e2e_check.py [--headed] [--shots snapshots]
"""
from __future__ import annotations

import argparse
import functools
import http.server
import os
import pathlib
import socketserver
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parents[1]
for cand in (pathlib.Path("/workspace/pwlibs"), pathlib.Path.home() / "pwlibs"):
    if cand.exists():
        os.environ["LD_LIBRARY_PATH"] = str(cand) + ":" + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright  # noqa: E402

import re  # noqa: E402

HANGUL = re.compile(r"[\uac00-\ud7af]")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve(directory: pathlib.Path, port: int = 0):
    handler = functools.partial(Quiet, directory=str(directory))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", port), handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--shots", default="")
    args = ap.parse_args()

    shots = pathlib.Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)

    httpd = serve(ROOT)
    port = httpd.server_address[1]
    url = f"http://127.0.0.1:{port}/index.html"

    results: list[tuple[str, bool, str]] = []
    errors: list[str] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        results.append((name, bool(ok), detail))
        print(("  ✓ " if ok else "  ✗ ") + name + (f" — {detail}" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not args.headed, args=["--disable-gpu", "--disable-dev-shm-usage"])
        ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))

        resp = page.goto(url, wait_until="load")
        page.wait_for_function("document.querySelectorAll('#track-table tbody tr').length === 19", timeout=25000)

        check("응답 200", resp is not None and resp.status == 200, str(resp.status if resp else "none"))
        check("h1 하나", page.locator("h1").count() == 1)
        check("표본 자동 계산 — 19행", page.locator("#track-table tbody tr").count() == 19,
              str(page.locator("#track-table tbody tr").count()))
        check("상태 문구 — 오류 0", "오류 0" in page.inner_text("#input-status"), page.inner_text("#input-status"))
        check("최근접 거리 56km", page.inner_text("#kpi-closest-km") == "56", page.inner_text("#kpi-closest-km"))
        check("최근접 시각 08-27 04:30", page.inner_text("#kpi-closest-time") == "2026-08-27 04:30",
              page.inner_text("#kpi-closest-time"))
        check("300km 진입 08-26 16:00", page.inner_text("#kpi-enter") == "2026-08-26 16:00", page.inner_text("#kpi-enter"))
        check("접근 상태 — 스쳐 지나감", "스쳐" in page.inner_text("#kpi-state"), page.inner_text("#kpi-state"))
        check("최대 풍속 46", page.inner_text("#kpi-peak") == "46", page.inner_text("#kpi-peak"))
        check("최고 등급 — 강한 태풍", "강한 태풍" in page.inner_text("#kpi-class"), page.inner_text("#kpi-class"))
        check("최저 기압 958", page.inner_text("#kpi-pressure") == "958", page.inner_text("#kpi-pressure"))

        check("지도 경로 1개", page.locator("#map path.track-line").count() == 1)
        check("지도 관측점 19개", page.locator("#map circle.fix-dot").count() == 19,
              str(page.locator("#map circle.fix-dot").count()))
        check("지도 강풍반경 원", page.locator("#map circle.ring").count() >= 15,
              str(page.locator("#map circle.ring").count()))
        check("지도 최근접 표시", page.locator("#map circle.closest-mark").count() == 1)
        check("지도 범례 4항목", page.locator("#legend li").count() == 4, str(page.locator("#legend li").count()))
        check("등급 범례 6항목", page.locator("#class-legend li").count() == 6)

        check("거리 곡선 그려짐", page.locator("#dist-chart path.line-dist").count() == 1)
        check("강도 곡선 그려짐", page.locator("#wind-chart path.line-wind").count() == 1)
        check("강도 구간 5개", page.locator("#wind-chart rect").count() >= 5, str(page.locator("#wind-chart rect").count()))
        check("임계 표 4행", page.locator("#threshold-table tbody tr").count() == 4)
        check("100km 행에 진입 시각", "2026-08-27 01:30" in page.inner_text("#threshold-table"),
              page.inner_text("#threshold-table").replace("\n", " ")[:120])

        n_sent = page.locator("#report-body li").count()
        check("보고서 9문장 이상", n_sent >= 9, str(n_sent))
        report = page.inner_text("#report-body")
        check("보고서에 보간 간격 조건", "30분" in report, "")
        check("보고서에 합성 표본 표시", "합성" in report, "")

        # 지점 변경 — 부산
        page.select_option("#point-select", "busan")
        page.wait_for_timeout(600)
        busan_km = page.inner_text("#kpi-closest-km")
        check("부산 선택 — 거리 갱신", busan_km not in ("", "—", "56"), busan_km)
        check("부산 — 지도 지점 이름", "부산" in page.inner_text("#legend"), page.inner_text("#legend").replace("\n", " "))

        # 직접 입력
        page.fill("#point-lat", "33.4996")
        page.fill("#point-lon", "126.5312")
        page.dispatch_event("#point-lon", "change")
        page.wait_for_timeout(700)
        jeju_km = page.inner_text("#kpi-closest-km")
        check("제주 좌표 직접 입력 — 거리 갱신", jeju_km not in ("", "—", busan_km), jeju_km)

        # 보간 간격
        before = page.inner_text("#kpi-closest-time")
        page.select_option("#step-min", "120")
        page.wait_for_timeout(700)
        check("보간 120분 — 다시 계산", page.inner_text("#kpi-closest-time") != "", page.inner_text("#kpi-closest-time"))
        check("보고서에 120분 반영", "120분" in page.inner_text("#report-body"), "")
        page.select_option("#step-min", "30")
        page.wait_for_timeout(700)
        check("30분 복귀 — 시각 유지", page.inner_text("#kpi-closest-time") == before, page.inner_text("#kpi-closest-time"))

        # 새 표 — 3행, 한 행은 시각 오류
        page.fill("#track-text", "time,lat,lon,wind\n2026-09-01 00:00,20.0,130.0,20\n곧,21.0,129.0,25\n2026-09-01 12:00,22.0,128.0,30")
        page.click("#run-btn")
        page.wait_for_timeout(500)
        check("직접 입력 표 — 2행", page.locator("#track-table tbody tr").count() == 2,
              str(page.locator("#track-table tbody tr").count()))
        check("오류 1건 표시", page.locator("#parse-errors li").count() == 1,
              page.inner_text("#parse-errors") if page.locator("#parse-errors li").count() else "")

        # 비우기
        page.click("#clear-btn")
        page.wait_for_timeout(400)
        check("비우기 — 표 비움", page.locator("#track-table tbody tr").count() == 0)
        check("비우기 — 지도 비움", page.locator("#map path.track-line").count() == 0)

        # 표본 복귀
        page.click("#sample-again")
        page.wait_for_function("document.querySelectorAll('#track-table tbody tr').length === 19", timeout=20000)
        check("표본 다시 열기", page.locator("#track-table tbody tr").count() == 19)

        # 내보내기
        with page.expect_download() as dl:
            page.click("#export-md")
        md = dl.value
        check("Markdown 내려받기", md.suggested_filename.endswith(".md"), md.suggested_filename)
        with page.expect_download() as dl2:
            page.click("#export-csv")
        csv = dl2.value
        check("CSV 내려받기", csv.suggested_filename.endswith(".csv"), csv.suggested_filename)

        page.click("#copy-report")
        page.wait_for_timeout(500)
        check("복사 상태 문구", page.inner_text("#copy-status") != "", page.inner_text("#copy-status"))

        if shots:
            page.screenshot(path=str(shots / "e2e-01-result-1920.png"))
        check("넘침 0 (1920)", page.evaluate("document.documentElement.scrollWidth") <= 1920,
              f"{page.evaluate('document.documentElement.scrollWidth')}px")

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(600)
        check("넘침 0 (390)", page.evaluate("document.documentElement.scrollWidth") <= 390,
              f"{page.evaluate('document.documentElement.scrollWidth')}px")
        if shots:
            page.screenshot(path=str(shots / "e2e-02-result-390.png"), full_page=True)

        # 영문판
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.goto(url + "?lang=en", wait_until="load")
        page.wait_for_function("document.querySelectorAll('#track-table tbody tr').length === 19", timeout=25000)
        check("영문판 lang=en", page.evaluate("document.documentElement.lang") == "en")
        check("영문판 h1 하나", page.locator("h1").count() == 1)
        en_report = page.inner_text("#report-body")
        check("영문판 보고서에 한글 없음", not HANGUL.search(en_report), en_report[:70].replace("\n", " "))
        check("영문판 KPI 동일", page.inner_text("#kpi-closest-km") == "56", page.inner_text("#kpi-closest-km"))
        check("영문판 표 머리글", "Wind" in page.inner_text("#track-table thead") and "Class" in page.inner_text("#track-table thead"),
              page.inner_text("#track-table thead").replace("\n", " "))
        if shots:
            page.screenshot(path=str(shots / "e2e-03-en-1920.png"))

        check("콘솔 오류 0", not errors, "; ".join(errors[:2]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n  {passed}/{len(results)} 통과")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
