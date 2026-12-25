#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""e2e_ui.py — 다정이 화면을 실제 Chromium 으로 몰고 HITL·규칙·재생·테마·언어 흐름을 확인한다.

    python3 tests/e2e_ui.py --base http://127.0.0.1:8787 [--shots docs/screenshots]

확인 항목 (검사마다 PASS/FAIL 출력, 실패 시 종료코드 1):
  1) 첫 화면: h1 하나 · 콘솔 오류 0 · 시나리오 32개 목록 · 기본 S21 자동 점검(알림 3 + 조용히 통과 1)
  2) 승인(HITL): S21 의 알림을 "타당 · 재조율 계획 승인"하면 재조율 계획이 승인한 재조율 계획 목록으로 옮겨진다
  3) 거절 → 규칙 활성화: S21 의 남은 판단 갈림(선택 동행)을 "선택 동행·전화 동행은 알리지 않음" 으로 거절하면
     회귀시험을 통과해 규칙 R-5 가 활성화되고 알림이 줄어든다
  4) 거절 → 규칙 차단: S13 의 관절약 알림을 "이 알림만 넘어감" 으로 거절하면
     과거 정답 긴급 알림을 놓치게 되어(미탐 1건) 규칙 R-6 이 차단된다
  5) 재생 화면: 9단계 타임라인 · 다음 단계로 이동 · 스테이지 갱신
  6) 규칙 화면 · 벤치마크 화면 · 작동 방식 렌더
  7) 390px 좁은 화면 가로 넘침 없음
  8) 테마(다크/라이트) 전환 · 언어(KO/EN) 전환과 복귀 · EN 화면 한글 비율 5% 미만
  9) 측정할 때마다 종료 상태를 원래대로 되돌린다(localStorage 초기화)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

LS_KEY = "care-schedule-agent-state-v1"
LS_LANG = "care-schedule-lang"
LS_THEME = "care-schedule-theme"


def _browser_env() -> dict:
    """리눅스 샌드박스: Chromium 전용 공유 라이브러리 경로를 브라우저 프로세스에만 넘긴다."""
    env = dict(os.environ)
    for cand in (os.environ.get("CHROME_LIB_PATH"), "/workspace/.libs/chromerun", "/workspace/pwlibs"):
        if cand and os.path.isdir(cand):
            cur = env.get("LD_LIBRARY_PATH", "")
            if cand not in cur.split(os.pathsep):
                env["LD_LIBRARY_PATH"] = (cand + os.pathsep + cur).strip(os.pathsep)
            break
    return env


def korean_ratio(text: str) -> float:
    hangul = len(re.findall(r"[\uac00-\ud7a3]", text))
    latin = len(re.findall(r"[A-Za-z]", text))
    return hangul / max(1, hangul + latin)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=os.environ.get("BASE", "http://127.0.0.1:8787"))
    ap.add_argument("--shots", default="")
    ap.add_argument("--json", default="")
    args = ap.parse_args()
    base = args.base.rstrip("/")
    shots = Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)

    results = []

    def note(ok: bool, name: str, detail: str = ""):
        results.append({"ok": bool(ok), "name": name, "detail": detail})
        print(("PASS  " if ok else "FAIL  ") + name + (f" — {detail}" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--font-render-hinting=none"], env=_browser_env())
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1, locale="ko-KR", color_scheme="dark")
        page = ctx.new_page()
        console_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append("pageerror: " + str(e)))

        page.goto(base + "/#triage", wait_until="networkidle")
        page.wait_for_function("window.__UIA_READY__ && window.__UIA_READY__.scenarios === 32", timeout=15000)
        page.evaluate(f"localStorage.removeItem('{LS_KEY}'); localStorage.removeItem('{LS_LANG}'); localStorage.removeItem('{LS_THEME}');")
        page.reload(wait_until="networkidle")
        page.wait_for_function("window.__UIA_READY__ && window.__UIA_READY__.scenarios === 32", timeout=15000)
        page.wait_for_timeout(300)

        # 1) 첫 화면 — 기본 S21 자동 점검
        note(page.locator("h1").count() == 1, "단일 h1", f"h1={page.locator('h1').count()}")
        note(len(console_errors) == 0, "콘솔 오류 없음", "; ".join(console_errors[:3]))
        note(page.evaluate("window.__UIA_READY__.scenarios") == 32, "코퍼스 32개 돌봄 시나리오 로드")
        note(page.evaluate("window.__UIA_READY__.activeRules") == 3, "초기 학습 규칙 3건 활성", str(page.evaluate("window.__UIA_READY__.activeRules")))
        note(page.locator(".scenario-item").count() == 32, "시나리오 목록 32개")
        note(page.locator(".line").count() == 4, "S21 일정 이벤트 카드 4건", str(page.locator(".line").count()))
        note(page.locator("#result-root .finding").count() == 4, "기본 S21: 알림 3 + 조용히 통과 1", str(page.locator("#result-root .finding").count()))
        note(page.locator("#result-root .finding:not(.quiet-item)").count() == 3, "S21 알림 카드 3건")
        alert_txt = " ".join(page.locator("#result-root .finding:not(.quiet-item)").all_inner_texts())
        note("일정 시간 겹침" in alert_txt, "알림 카드에 일정 시간 겹침")
        note("선택 동행" in alert_txt, "알림 카드에 판단 갈림(선택 동행·전화 동행)")
        note(page.locator("#result-root .patch-box").count() == 3, "알림 카드마다 재조율 계획 표시", str(page.locator("#result-root .patch-box").count()))
        note("확인 방법" in alert_txt and "캘린더" in alert_txt, "재조율 계획마다 확인 방법 표시")
        note("09:40" in alert_txt, "겹침 이동 제안 시각 계산 표시(09:40)")
        if shots:
            page.screenshot(path=str(shots / "01-triage-desktop.png"), full_page=True)

        # 2) 승인(HITL): S21 첫 알림 승인
        page.click('#result-root [data-action="approve"]')
        page.wait_for_timeout(120)
        txt = page.inner_text("#result-root")
        note("승인한 재조율 계획" in txt and "승인됨" in txt, "승인하면 승인한 재조율 계획 목록으로 이동")
        note("재조율 계획" in txt and "확인 방법" in txt, "승인 카드에 재조율 계획이 함께 남는다")
        note(page.locator('#result-root [data-action="approve"]').count() == 2, "승인 후 남은 알림 2건", str(page.locator('#result-root [data-action="approve"]').count()))
        if shots:
            page.screenshot(path=str(shots / "02-hitl-approved.png"), full_page=True)

        # 3) 거절 → 규칙 활성화: S21 남은 판단 갈림(선택 동행)
        gray = page.locator("#result-root .finding.gray-item").first
        note(gray.count() == 1, "S21 남은 판단 갈림 1건(선택 동행·전화 동행)")
        gray.locator('[data-action="open-reject"]').click()
        page.wait_for_timeout(120)
        if shots:
            page.screenshot(path=str(shots / "03-reject-reasons.png"), full_page=True)
        box = page.locator(".reject-box").first
        box.locator('input[type="radio"][value="optional_companion_ok"]').check()
        box.locator('input[type="text"]').fill("전화 동행이 가능해 지켜봅니다")
        box.locator('[data-action="submit-reject"]').click()
        page.wait_for_timeout(200)
        body = page.inner_text("#result-root")
        note("규칙 활성화" in body and "미탐 0" in body, "S21 거절 → 회귀시험 통과 · 규칙 활성화", body[body.find("과거"):body.find("과거") + 56].replace("\n", " "))
        note(page.locator("#result-root .finding.gray-item").count() == 0, "활성화 후 판단 갈림 0건")
        note("학습 규칙" in body and "R-5" in body, "조용히 내려간 카드에 학습 규칙 R-5 표시")
        if shots:
            page.screenshot(path=str(shots / "04-rule-activated.png"), full_page=True)

        # 4) 거절 → 규칙 차단: S13 (관절약 2일 · 리드타임 5일 — 진짜 긴급 알림)
        page.click('[data-scenario="S13"]')
        page.click("#run-btn")
        page.wait_for_timeout(150)
        note(page.locator("#result-root .finding:not(.quiet-item)").count() == 1, "S13 알림 1건(관절약 소진 임박)")
        page.locator('#result-root .finding:not(.quiet-item) [data-action="open-reject"]').first.click()
        page.wait_for_timeout(120)
        box = page.locator(".reject-box").first
        box.locator('input[type="radio"][value="this_only"]').check()
        box.locator('[data-action="submit-reject"]').click()
        page.wait_for_timeout(200)
        body = page.inner_text("#result-root")
        note("규칙 차단" in body and "미탐 1" in body, "S13 거절 → 미탐 발생으로 규칙 차단")
        note("S13" in body and "관절약" in body, "차단 사유에 놓친 긴급 알림 표시")
        if shots:
            page.screenshot(path=str(shots / "05-rule-blocked.png"), full_page=True)

        # 5) 재생 화면 — S21 결과로 재생
        page.click('[data-scenario="S21"]')
        page.click("#run-btn")
        page.wait_for_timeout(150)
        page.click('[data-view-link="replay"]')
        page.wait_for_timeout(200)
        note(page.locator(".tl-step").count() == 9, "재생 타임라인 9단계", str(page.locator(".tl-step").count()))
        page.locator('[data-step="5"]').click()
        page.wait_for_timeout(100)
        note("match_runbook" in page.inner_text("#replay-stage"), "6번째 단계(런북 매칭) 스테이지 표시")
        page.click("#replay-next")
        page.wait_for_timeout(100)
        note("classify_event" in page.inner_text("#replay-stage"), "다음 단계(classify_event) 이동")
        if shots:
            page.screenshot(path=str(shots / "06-replay.png"), full_page=True)

        # 6) 규칙 · 벤치마크 · 작동 방식 화면
        page.click('[data-view-link="rules"]')
        page.wait_for_timeout(200)
        rules_txt = page.inner_text("#view-rules")
        note(all(r in rules_txt for r in ["R-1", "R-2", "R-3", "R-4", "R-5", "R-6"]), "규칙 화면: 활성 R-1·R-2·R-3·R-5 + 차단 R-4·R-6")
        note(page.locator("#active-rules .rule").count() == 4, "활성 규칙 4건", str(page.locator("#active-rules .rule").count()))
        note(page.locator("#blocked-rules .rule").count() == 2, "차단 후보 2건", str(page.locator("#blocked-rules .rule").count()))
        note(page.locator("#learning-log .rule").count() == 4, "스크립트 학습 기록 4건")
        if shots:
            page.screenshot(path=str(shots / "07-rules.png"), full_page=True)

        page.click('[data-view-link="benchmark"]')
        page.wait_for_timeout(200)
        bench_txt = page.inner_text("#view-benchmark")
        note("0.981" in bench_txt and "0.347" in bench_txt, "벤치마크 표: F1 0.981 vs 0.347")
        note(page.locator("#bench-root table").first.locator("tbody tr").count() == 3, "벤치마크 비교표 3개 시스템")
        if shots:
            page.screenshot(path=str(shots / "08-benchmark.png"), full_page=True)

        page.click('[data-view-link="how"]')
        page.wait_for_timeout(150)
        note(page.locator("#view-how .step-card").count() == 5, "작동 방식 카드 5개")
        note(page.locator("#view-how .kv li").count() == 14, "파이프라인 9단계 + 읽는 법 5줄")
        if shots:
            page.screenshot(path=str(shots / "09-how.png"), full_page=True)

        # 7) 390px 좁은 화면
        page.click('[data-view-link="triage"]')
        page.click('[data-scenario="S21"]')
        page.click("#run-btn")
        page.wait_for_timeout(200)
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(250)
        ov = page.evaluate("({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
        note(ov["sw"] <= ov["cw"] + 1, "390px 가로 넘침 없음", json.dumps(ov))
        if shots:
            page.screenshot(path=str(shots / "10-triage-390.png"), full_page=True)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_timeout(100)
        ov2 = page.evaluate("({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
        note(ov2["sw"] <= ov2["cw"] + 1, "1440px 가로 넘침 없음", json.dumps(ov2))

        # 8) 테마·언어 전환
        note(page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark", "기본 테마 dark")
        page.click("#theme-toggle")
        page.wait_for_timeout(120)
        note(page.evaluate("document.documentElement.getAttribute('data-theme')") == "light", "테마 버튼 → light 전환")
        note(page.evaluate("getComputedStyle(document.body).backgroundColor") != "rgb(15, 22, 24)", "라이트 테마 배경색 적용")
        if shots:
            page.screenshot(path=str(shots / "11-triage-light.png"), full_page=True)
        page.click("#theme-toggle")
        page.wait_for_timeout(120)
        note(page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark", "테마 버튼 → dark 복귀")

        page.click("#lang-toggle")
        page.wait_for_timeout(250)
        en_h1 = page.inner_text("#view-triage .hero h1")
        note(page.evaluate("document.documentElement.lang") == "en", "언어 버튼 → html lang=en")
        note("Only what needs rescheduling" in en_h1, "영문 전환: h1 영문 표시", en_h1[:48])
        note("Schedule check" in page.inner_text(".nav"), "영문 전환: 내비 영문 표시")
        note("Alert" in page.inner_text("#result-root") or "alert" in page.inner_text("#result-root"), "영문 전환: 결과 영역 영문 라벨")
        if shots:
            page.screenshot(path=str(shots / "12-triage-en.png"), full_page=True)
        ratio = korean_ratio(page.inner_text("body"))
        note(ratio < 0.05, "EN 화면 한글 비율 5% 미만", f"ratio={ratio:.3f}")
        page.click("#lang-toggle")
        page.wait_for_timeout(250)
        ko_h1 = page.inner_text("#view-triage .hero h1")
        note(page.evaluate("document.documentElement.lang") == "ko" and "일정이 엉킬" in ko_h1, "KO 복귀: h1 국문 복원", ko_h1[:24])

        note(len(console_errors) == 0, "전체 흐름 콘솔 오류 없음", "; ".join(console_errors[:3]))

        # 9) 초기화
        page.evaluate(f"localStorage.removeItem('{LS_KEY}'); localStorage.removeItem('{LS_LANG}'); localStorage.removeItem('{LS_THEME}');")
        page.reload(wait_until="networkidle")
        page.wait_for_function("window.__UIA_READY__ && window.__UIA_READY__.activeRules === 3", timeout=15000)
        note(page.evaluate("window.__UIA_READY__.activeRules") == 3, "초기화 후 학습 규칙 3건으로 복귀")

        browser.close()

    if args.json:
        Path(args.json).write_text(json.dumps({"base": base, "results": results, "passed": sum(r["ok"] for r in results), "total": len(results)}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    failed = [r for r in results if not r["ok"]]
    print(f"\n{len(results) - len(failed)}/{len(results)} 통과")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
