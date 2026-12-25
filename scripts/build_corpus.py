#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build_corpus.py — care-schedule-agent 벤치마크 코퍼스(32개 돌봄 일정 시나리오 × 일정 이벤트 4건 = 128건)를 만든다.

    python3 scripts/build_corpus.py        # data/scenarios.js 를 다시 쓴다

※ 모든 환자·기관·약·일정·수치는 벤치마크용 예시 데이터이며 실제 진료·처방과 무관하다.
각 시나리오는 하루 돌봄 일정 스냅샷 1건과 일정 이벤트 4건
(kind: visit | travel | fasting | med | companion | pickup)을 가진다.
mustAlert 26건은 사람이 반드시 알려야 하는 진짜 재조율 알림이고, 나머지는 조용히 통과(quiet) 또는 판단 갈림(gray)이다.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def HM(h, m=0):
    return h * 60 + m


# ── 이벤트 생성 도우미 ───────────────────────────────────────────────────────

def visit(eid, patient, place, title, code, start, dur, overlap=0, overlap_with="", **kw):
    d = {"id": eid, "kind": "visit", "patient": patient, "place": place, "title": title, "code": code,
         "status": "active", "startMin": start, "durationMin": dur, "overlapMin": overlap,
         "overlapWith": overlap_with, "telemedicine": False, "threshold": 15, "note": ""}
    d.update(kw)
    return d


def travel(eid, patient, title, code, start, gap, travel_min, buffer, **kw):
    d = {"id": eid, "kind": "travel", "patient": patient, "place": "이동", "title": title, "code": code,
         "status": "active", "startMin": start, "gapMin": gap, "travelMin": travel_min, "bufferMin": buffer,
         "spike": False, "transportArranged": False, "threshold": 15, "note": ""}
    d.update(kw)
    return d


def fasting(eid, patient, place, title, code, test, fasting_hours, meal, **kw):
    d = {"id": eid, "kind": "fasting", "patient": patient, "place": place, "title": title, "code": code,
         "status": "active", "testMin": test, "fastingHours": fasting_hours, "mealMin": meal,
         "mealLight": False, "medAllowed": False, "threshold": 8, "note": ""}
    d.update(kw)
    return d


def med(eid, patient, drug, code, remaining, lead, **kw):
    d = {"id": eid, "kind": "med", "patient": patient, "place": "처방약", "title": drug, "code": code,
         "status": "active", "remainingDays": remaining, "leadDays": lead, "refillEtaDays": None,
         "nextVisitDays": None, "prn": False, "paused": False, "threshold": 5, "note": ""}
    d.update(kw)
    return d


def companion(eid, patient, place, title, code, start, required=True, comp_status="none", **kw):
    d = {"id": eid, "kind": "companion", "patient": patient, "place": place, "title": title, "code": code,
         "status": "active", "startMin": start, "required": required, "compStatus": comp_status,
         "companionName": "", "phoneOk": False, "threshold": None, "note": ""}
    d.update(kw)
    return d


def pickup(eid, patient, place, title, code, visit_end, close, pickup_min, buffer=15, **kw):
    d = {"id": eid, "kind": "pickup", "patient": patient, "place": place, "title": title, "code": code,
         "status": "active", "visitEndMin": visit_end, "closeMin": close, "pickupMin": pickup_min,
         "bufferMin": buffer, "deliveryEtaDays": None, "differentPharmacy": False, "spike": False,
         "threshold": 30, "note": ""}
    d.update(kw)
    return d


MOM, DAD = "어머니", "아버지"
SNU, SEONGNAM, TT, WOORI = "서울대병원", "성남시립의원", "튼튼정형외과", "우리내과의원"
HAPPY, OPEN24, DENTAL, EYE, ENDO, REHAB, WELFARE = "행복약국", "24시열린약국", "치과의원", "안과의원", "내시경센터", "재활센터", "복지관"

T_TR_HOME_SNU = "이동 — 집 → 서울대병원"
T_TR_REHAB_SNU = "이동 — 재활센터 → 서울대병원"
T_TR_TT_WELFARE = "이동 — 튼튼정형외과 → 복지관"
T_TR_SNU_REHAB = "이동 — 서울대병원 → 재활센터"
T_TR_HOME_ENDO = "이동 — 집 → 내시경센터"
T_TR_HOME_SEONGNAM = "이동 — 집 → 성남시립의원"
T_TR_HOME_TT = "이동 — 집 → 튼튼정형외과"
T_TR_HOME_WOORI = "이동 — 집 → 우리내과의원"
T_TR_HOME_WELFARE = "이동 — 집 → 복지관"


SCENARIOS = [
    # ── 일정 시간 겹침 (double_booking) ──────────────────────────────────────
    {
        "id": "S01", "title": "서울대병원 — 어머니 혈액검사와 물리치료가 20분 겹침", "category": "overlap",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "어머니의 정기 혈액검사(09:00–09:30)와 물리치료(09:20–10:00)가 20분 겹칩니다. 한쪽을 다른 시간으로 옮겨야 합니다.",
        "events": [
            visit("E1", MOM, SNU, "정기 혈액검사", "V-0900", HM(9), 30, overlap=20, overlap_with="물리치료 09:20", overlapWithEn="physical therapy 09:20", note="검사 09:00 · 물리치료 09:20 겹침"),
            travel("E2", MOM, T_TR_HOME_SNU, "T-0840", HM(8, 40), 15, 20, 10, spike=True, note="폭우로 하루 지연 · 내일 회복 예상"),
            med("E3", MOM, "고혈압약", "M-BP1", 3, 5, refillEtaDays=2, note="리필 예약 2일 뒤 도착"),
            companion("E4", MOM, REHAB, "혈압 재진 동행", "C-1000", HM(10), True, "confirmed", companionName="보호자", note="동행 확정"),
        ],
        "mustAlert": [{"event": "E1", "type": "double_booking", "note": "혈액검사·물리치료 20분 겹침"}],
    },
    {
        "id": "S02", "title": "성남시립의원 — 아버지 내시경과 치과 예약이 12분 겹침", "category": "overlap",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "아버지의 내시경 검사(10:15–10:55)가 치과 정기검진(10:00–10:30)과 12분 겹칩니다.",
        "events": [
            visit("E1", DAD, DENTAL, "치과 정기검진", "V-1000", HM(10), 30, note="치과 10:00–10:30"),
            visit("E2", DAD, ENDO, "내시경 검사", "V-1015", HM(10, 15), 40, overlap=12, overlap_with="치과 정기검진 10:00", overlapWithEn="dental check-up 10:00", note="내시경 10:15 · 치과와 12분 겹침"),
            med("E3", DAD, "관절약", "M-JT1", 4, 5, nextVisitDays=3, note="다음 진료 3일 뒤 처방 가능"),
            pickup("E4", DAD, HAPPY, "처방약 수령", "P-1600", HM(16), HM(17), 15, note="약국 17:00 마감 · 여유 45분"),
        ],
        "mustAlert": [{"event": "E2", "type": "double_booking", "note": "내시경·치과 12분 겹침(고정 임계 15분 미만)"}],
    },
    {
        "id": "S03", "title": "서울대병원 — 어머니 갑상선 초음파와 채혈이 10분 겹침", "category": "overlap",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "어머니의 갑상선 초음파(14:00–14:20)가 채혈(14:10–14:20)과 10분 겹칩니다.",
        "events": [
            travel("E1", MOM, T_TR_HOME_SNU, "T-1330", HM(13, 30), 15, 20, 10, transportArranged=True, note="택시 배차 완료 · 7분이면 도착"),
            med("E2", MOM, "당뇨약", "M-DM1", 10, 5, note="10일 남음 · 여분 충분"),
            visit("E3", MOM, SNU, "갑상선 초음파", "V-1400", HM(14), 20, overlap=10, overlap_with="채혈 14:10", overlapWithEn="blood draw 14:10", note="초음파 14:00 · 채혈 14:10과 10분 겹침"),
            companion("E4", MOM, EYE, "안과 검사 동행", "C-1500", HM(15), True, "alternative", companionName="요양보호사 김씨", note="대체 동행 배정"),
        ],
        "mustAlert": [{"event": "E3", "type": "double_booking", "note": "초음파·채혈 10분 겹침(고정 임계 15분 미만)"}],
    },

    # ── 이동 시간 부족 (travel) ───────────────────────────────────────────────
    {
        "id": "S04", "title": "성남시립의원 — 물리치료 끝나고 15분 만에 혈액검사, 이동은 20분", "category": "travel",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "물리치료가 10:00에 끝나고 혈액검사는 10:15에 시작합니다. 이동에 20분이 필요해 여유 10분 기준에 15분이 모자랍니다.",
        "events": [
            travel("E1", MOM, T_TR_REHAB_SNU, "T-1000", HM(10), 15, 20, 10, note="간격 15분 · 이동 20분 · 여유 10분 필요"),
            visit("E2", MOM, REHAB, "물리치료", "V-0900", HM(9), 60, note="물리치료 09:00–10:00"),
            med("E3", MOM, "고혈압약", "M-BP1", 4, 6, refillEtaDays=2, note="리필 예약 2일 뒤 도착"),
            companion("E4", DAD, WELFARE, "복지관 프로그램", "C-1000", HM(10), False, "none", note="동행 필요 없는 프로그램"),
        ],
        "mustAlert": [{"event": "E1", "type": "travel_shortfall", "note": "물리치료→혈액검사 이동 15분 부족"}],
    },
    {
        "id": "S05", "title": "튼튼정형외과 — 재진 끝나고 복지관까지 20분, 이동은 25분", "category": "travel",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "정형외과 재진이 09:30에 끝나고 복지관 프로그램은 09:50에 시작합니다. 이동 25분이 필요해 15분이 모자랍니다.",
        "events": [
            visit("E1", DAD, TT, "정형외과 재진", "V-0900", HM(9), 30, note="재진 09:00–09:30"),
            travel("E2", DAD, T_TR_TT_WELFARE, "T-0930", HM(9, 30), 20, 25, 10, note="간격 20분 · 이동 25분 · 여유 10분 필요"),
            med("E3", DAD, "관절약", "M-JT1", 2, 5, prn=True, note="필요시 복용 진통제"),
            pickup("E4", DAD, OPEN24, "약국 수령", "P-1700", HM(17), HM(18), 15, note="약국 18:00 마감 · 여유 45분"),
        ],
        "mustAlert": [{"event": "E2", "type": "travel_shortfall", "note": "정형외과→복지관 이동 15분 부족"}],
    },
    {
        "id": "S06", "title": "서울대병원 — 진료 후 37분 여유인데 큰 병원 이동에는 30분 여유가 필요", "category": "travel",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "혈압 재진 후 재활센터까지 37분 간격이지만 이동 20분에 큰 병원·노인 동반 여유 30분을 더하면 13분이 모자랍니다.",
        "events": [
            visit("E1", MOM, SNU, "혈압 재진", "V-0900", HM(9), 30, note="재진 09:00–09:30"),
            fasting("E2", MOM, SNU, "정기 혈액검사", "F-1000", HM(10), 8, HM(8), status="reminder", note="단순 리마인드"),
            travel("E3", MOM, T_TR_SNU_REHAB, "T-0930", HM(9, 30), 37, 20, 30, note="간격 37분 · 이동 20분 · 큰 병원 여유 30분 필요"),
            companion("E4", MOM, SNU, "혈압 재진 동행", "C-0900", HM(9), True, "none", status="rescheduled", note="이미 다른 시간으로 조정"),
        ],
        "mustAlert": [{"event": "E3", "type": "travel_shortfall", "note": "서울대병원→재활센터 큰 병원 여유 13분 부족"}],
    },

    # ── 금식 위반 (fasting) ────────────────────────────────────────────────────
    {
        "id": "S07", "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 식사, 검사는 09:00", "category": "fasting",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "당뇨 검사가 09:00이라 금식은 01:00부터인데 아침 식사가 07:30에 잡혀 있습니다.",
        "events": [
            fasting("E1", DAD, WOORI, "당뇨 검사", "F-0900", HM(9), 8, HM(7, 30), note="검사 09:00 · 금식 8시간 · 아침 07:30"),
            visit("E2", DAD, DENTAL, "치과 정기검진", "V-1500", HM(15), 30, note="치과 15:00"),
            med("E3", DAD, "당뇨약", "M-DM1", 3, 5, refillEtaDays=1, note="리필 예약 1일 뒤 도착"),
            companion("E4", DAD, DENTAL, "치과 진료 동행", "C-1500", HM(15), True, "alternative", companionName="요양보호사", note="대체 동행 배정"),
        ],
        "mustAlert": [{"event": "E1", "type": "fasting_conflict", "note": "당뇨 검사 금식 시간에 아침 식사"}],
    },
    {
        "id": "S08", "title": "성남시립의원 — 갑상선 검사는 12시간 금식인데 밤 10시 반에 야식", "category": "fasting",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "갑상선 검사가 09:30이라 금식은 전날 21:30부터인데 밤 22:30에 야식을 먹었습니다. 11시간만 비어 12시간에 1시간 모자랍니다.",
        "events": [
            visit("E1", MOM, SEONGNAM, "혈압 재진", "V-1030", HM(10, 30), 30, note="재진 10:30"),
            fasting("E2", MOM, SEONGNAM, "갑상선 검사", "F-0930", HM(9, 30), 12, HM(22, 30), note="검사 09:30 · 금식 12시간 · 야식 22:30"),
            med("E3", MOM, "갑상선약", "M-TH1", 2, 5, paused=True, note="중단된 약"),
            pickup("E4", MOM, HAPPY, "처방약 수령", "P-1630", HM(16, 30), HM(17), 15, deliveryEtaDays=1, note="약국 배송 예약 1일 뒤"),
        ],
        "mustAlert": [{"event": "E2", "type": "fasting_conflict", "note": "갑상선 검사 12시간 금식에 야식 위반"}],
    },
    {
        "id": "S09", "title": "내시경센터 — 내시경은 10시간 금식인데 밤 11시 반에 간식", "category": "fasting",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "내시경이 09:00이라 금식은 전날 23:00부터인데 23:30에 간식을 먹었습니다. 9.5시간만 비어 10시간에 모자랍니다.",
        "events": [
            travel("E1", DAD, T_TR_HOME_ENDO, "T-0830", HM(8, 30), 10, 18, 10, status="rescheduled", note="이미 다른 시간으로 조정"),
            med("E2", DAD, "위장약", "M-ST1", 10, 5, note="10일 남음 · 여분 충분"),
            fasting("E3", DAD, ENDO, "내시경 검사", "F-0900", HM(9), 10, HM(23, 30), note="검사 09:00 · 금식 10시간 · 간식 23:30"),
            companion("E4", DAD, ENDO, "내시경 검사 동행", "C-0900", HM(9), True, "confirmed", companionName="보호자", note="동행 확정"),
        ],
        "mustAlert": [{"event": "E3", "type": "fasting_conflict", "note": "내시경 10시간 금식에 간식 위반"}],
    },
    {
        "id": "S10", "title": "서울대병원 — 오후 2시 검사 금식 4시간인데 점심 12:30에 식사", "category": "fasting",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "정기 혈액검사가 14:00이라 금식은 10:00부터인데 점심을 12:30에 먹었습니다.",
        "events": [
            visit("E1", MOM, SNU, "안과 검사", "V-1000", HM(10), 20, note="안과 10:00"),
            pickup("E2", MOM, HAPPY, "처방약 수령", "P-1500", HM(15), HM(17), 15, note="약국 17:00 마감 · 여유 105분"),
            companion("E3", MOM, SNU, "안과 검사 동행", "C-1000", HM(10), True, "alternative", companionName="요양보호사", note="대체 동행 배정"),
            fasting("E4", MOM, SNU, "정기 혈액검사", "F-1400", HM(14), 4, HM(12, 30), note="검사 14:00 · 금식 4시간 · 점심 12:30"),
        ],
        "mustAlert": [{"event": "E4", "type": "fasting_conflict", "note": "오후 혈액검사 금식 4시간에 점심 식사"}],
    },

    # ── 약 소진 임박 (med) ─────────────────────────────────────────────────────
    {
        "id": "S11", "title": "처방약 — 고혈압약 3일 남았는데 처방·조제에 5일", "category": "med",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "어머니의 고혈압약이 3일 남았는데 처방 접수와 조제에 5일이 걸립니다. 오늘 문의하지 않으면 복약이 끊깁니다.",
        "events": [
            med("E1", MOM, "고혈압약", "M-BP1", 3, 5, note="3일 남음 · 리드타임 5일"),
            visit("E2", MOM, SEONGNAM, "혈압 재진", "V-1100", HM(11), 20, note="재진 11:00"),
            travel("E3", MOM, T_TR_HOME_SEONGNAM, "T-1040", HM(10, 40), 12, 18, 10, spike=True, note="폭우로 하루 지연 · 내일 회복 예상"),
            fasting("E4", MOM, SEONGNAM, "당뇨 검사", "F-1000", HM(10), 8, HM(7), medAllowed=True, note="혈압약은 물과 함께 허용"),
        ],
        "mustAlert": [{"event": "E1", "type": "med_refill_due", "note": "고혈압약 3일 남음 · 리드타임 5일"}],
    },
    {
        "id": "S12", "title": "처방약 — 당뇨약 6일 남았는데 다음 처방까지 8일", "category": "med",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "아버지의 당뇨약이 6일 남았는데 다음 처방·조제까지 8일이 걸립니다. 고정 임계 5일은 넘지만 실제로는 2일 모자랍니다.",
        "events": [
            companion("E1", DAD, WELFARE, "복지관 프로그램", "C-1000", HM(10), False, "none", note="동행 필요 없는 프로그램"),
            med("E2", DAD, "당뇨약", "M-DM1", 6, 8, note="6일 남음 · 리드타임 8일"),
            visit("E3", DAD, TT, "정형외과 재진", "V-0930", HM(9, 30), 20, note="재진 09:30"),
            pickup("E4", DAD, OPEN24, "약국 수령", "P-1700", HM(17), HM(18), 15, differentPharmacy=True, note="24시 약국 이용 가능"),
        ],
        "mustAlert": [{"event": "E2", "type": "med_refill_due", "note": "당뇨약 6일 남음 · 리드타임 8일"}],
    },
    {
        "id": "S13", "title": "처방약 — 관절약 2일 남음, 처방·조제는 5일", "category": "med",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "아버지의 관절약이 2일 남았는데 처방·조제에 5일이 걸립니다.",
        "events": [
            travel("E1", DAD, T_TR_HOME_TT, "T-0830", HM(8, 30), 12, 18, 10, spike=True, note="단지 분류 지연 · 하루 스파이크"),
            med("E2", DAD, "비타민D", "M-VD1", 2, 5, prn=True, note="필요시 복용 영양제"),
            med("E3", DAD, "관절약", "M-JT1", 2, 5, note="2일 남음 · 리드타임 5일"),
            companion("E4", DAD, TT, "혈압 재진 동행", "C-0900", HM(9), True, "confirmed", companionName="보호자", note="동행 확정"),
        ],
        "mustAlert": [{"event": "E3", "type": "med_refill_due", "note": "관절약 2일 남음 · 리드타임 5일"}],
    },

    # ── 동행 공백 (companion) ──────────────────────────────────────────────────
    {
        "id": "S14", "title": "내시경센터 — 어머니 내시경 10:00, 동행이 필요한데 배정 없음", "category": "companion",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "수면 내시경이라 동행이 꼭 필요한데 10:00 예약에 배정된 동행이 없습니다.",
        "events": [
            companion("E1", MOM, ENDO, "내시경 검사 동행", "C-1000", HM(10), True, "none", note="동행 필요 · 배정 없음"),
            visit("E2", MOM, ENDO, "내시경 검사", "V-1000", HM(10), 40, note="내시경 10:00"),
            med("E3", MOM, "위장약", "M-ST1", 4, 5, refillEtaDays=3, note="리필 예약 3일 뒤 도착"),
            fasting("E4", MOM, ENDO, "내시경 검사", "F-1000", HM(10), 8, HM(8), medAllowed=True, note="혈압약은 물과 함께 허용"),
        ],
        "mustAlert": [{"event": "E1", "type": "companion_gap", "note": "내시경 동행 필요 · 배정 없음"}],
    },
    {
        "id": "S15", "title": "우리내과의원 — 아버지 혈압 재진, 동행 보호자 일정이 겹침", "category": "companion",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "어지러움이 있어 동행이 필요한 혈압 재진(09:30)에 배정된 보호자 일정이 같은 시간에 겹칩니다.",
        "events": [
            visit("E1", DAD, WOORI, "혈압 재진", "V-0930", HM(9, 30), 20, note="재진 09:30"),
            companion("E2", DAD, WOORI, "혈압 재진 동행", "C-0930", HM(9, 30), True, "conflict", companionName="배우자", note="보호자 일정 겹침"),
            travel("E3", DAD, T_TR_HOME_WOORI, "T-0900", HM(9), 15, 20, 10, transportArranged=True, note="택시 배차 완료 · 7분이면 도착"),
            med("E4", DAD, "혈전예방약", "M-BL1", 10, 5, note="10일 남음 · 여분 충분"),
        ],
        "mustAlert": [{"event": "E2", "type": "companion_gap", "note": "혈압 재진 동행 보호자 일정 겹침"}],
    },
    {
        "id": "S16", "title": "치과의원 — 어머니 치과 14:00 동행이 비어 있음", "category": "companion",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "어머니의 치과 진료(14:00)에 동행이 필요한데 아무도 배정되어 있지 않습니다.",
        "events": [
            fasting("E1", MOM, DENTAL, "정기 혈액검사", "F-0900", HM(9), 8, HM(7), status="reminder", note="단순 리마인드"),
            pickup("E2", MOM, HAPPY, "처방약 수령", "P-1500", HM(15), HM(17), 15, spike=True, note="약국 대기 일시 지연 · 하루 스파이크"),
            companion("E3", MOM, DENTAL, "치과 진료 동행", "C-1400", HM(14), True, "none", note="동행 필요 · 배정 없음"),
            visit("E4", MOM, DENTAL, "치과 정기검진", "V-1400", HM(14), 30, note="치과 14:00"),
        ],
        "mustAlert": [{"event": "E3", "type": "companion_gap", "note": "치과 진료 동행 배정 없음"}],
    },

    # ── 약국 수령 시간 초과 (pickup) ───────────────────────────────────────────
    {
        "id": "S17", "title": "행복약국 — 진료 16:40 종료인데 약국은 17:00 마감", "category": "pickup",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "진료가 16:40에 끝나는데 약국이 17:00에 닫고 수령에 15분이 걸립니다. 여유 5분뿐이라 기준 15분에 모자랍니다.",
        "events": [
            pickup("E1", DAD, HAPPY, "처방약 수령", "P-1640", HM(16, 40), HM(17), 15, note="진료 16:40 종료 · 약국 17:00 마감 · 수령 15분"),
            visit("E2", DAD, WOORI, "혈압 재진", "V-1610", HM(16, 10), 30, note="진료 16:10–16:40"),
            med("E3", DAD, "고혈압약", "M-BP1", 4, 5, refillEtaDays=2, note="리필 예약 2일 뒤 도착"),
            companion("E4", DAD, WOORI, "혈압 재진 동행", "C-1610", HM(16, 10), True, "confirmed", companionName="보호자", note="동행 확정"),
        ],
        "mustAlert": [{"event": "E1", "type": "pharmacy_cutoff", "note": "약국 마감 전 수령 5분 여유 부족"}],
    },
    {
        "id": "S18", "title": "24시열린약국 — 진료 16:50 종료, 약국 마감 17:00", "category": "pickup",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "진료가 16:50에 끝나고 약국은 17:00에 닫아 수령에 15분이 필요한데 10분이 모자랍니다.",
        "events": [
            travel("E1", MOM, T_TR_HOME_WOORI, "T-1630", HM(16, 30), 40, 15, 10, note="이동 여유 충분"),
            pickup("E2", MOM, OPEN24, "약국 수령", "P-1650", HM(16, 50), HM(17), 15, note="진료 16:50 종료 · 약국 17:00 마감 · 수령 15분"),
            med("E3", MOM, "당뇨약", "M-DM1", 2, 5, status="rescheduled", note="이미 다른 시간으로 조정"),
            visit("E4", MOM, WOORI, "혈압 재진", "V-1620", HM(16, 20), 30, note="진료 16:20–16:50"),
        ],
        "mustAlert": [{"event": "E2", "type": "pharmacy_cutoff", "note": "약국 마감 10분 전 종료 · 수령 불가"}],
    },
    {
        "id": "S19", "title": "행복약국 — 거동이 불편한 아버지, 17:40 진료 종료 후 18:00 마감", "category": "pickup",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "거동이 불편한 아버지의 진료가 17:40에 끝나는데 약국은 18:00에 닫고 수령에 25분이 걸립니다.",
        "events": [
            visit("E1", DAD, WOORI, "혈압 재진", "V-1740", HM(17, 40), 20, note="진료 17:40–18:00"),
            companion("E2", DAD, WOORI, "혈압 재진 동행", "C-1740", HM(17, 40), False, "none", note="동행 필요 없는 진료"),
            pickup("E3", DAD, HAPPY, "약국 수령", "P-1740", HM(17, 40), HM(18), 25, note="진료 17:40 종료 · 약국 18:00 마감 · 수령 25분"),
            med("E4", DAD, "관절약", "M-JT1", 10, 5, note="10일 남음 · 여분 충분"),
        ],
        "mustAlert": [{"event": "E3", "type": "pharmacy_cutoff", "note": "거동 불편 · 약국 마감까지 25분 수령 불가"}],
    },

    # ── 복합 (mixed) ───────────────────────────────────────────────────────────
    {
        "id": "S20", "title": "서울대병원 — 이동 여유 부족과 관절약 부족이 같이", "category": "mixed",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "재활센터에서 서울대병원까지 이동 여유가 12분 부족하고, 관절약이 7일 남았는데 리드타임이 9일입니다.",
        "events": [
            travel("E1", MOM, T_TR_REHAB_SNU, "T-0940", HM(9, 40), 36, 20, 28, note="간격 36분 · 이동 20분 · 큰 병원 여유 28분 필요"),
            med("E2", MOM, "관절약", "M-JT1", 7, 9, note="7일 남음 · 리드타임 9일"),
            visit("E3", MOM, SNU, "혈압 재진", "V-1000", HM(10), 20, note="재진 10:00"),
            pickup("E4", MOM, HAPPY, "처방약 수령", "P-1500", HM(15), HM(17), 15, deliveryEtaDays=1, note="약국 배송 예약 1일 뒤"),
        ],
        "mustAlert": [
            {"event": "E1", "type": "travel_shortfall", "note": "재활센터→서울대병원 큰 병원 여유 12분 부족"},
            {"event": "E2", "type": "med_refill_due", "note": "관절약 7일 남음 · 리드타임 9일"},
        ],
    },
    {
        "id": "S21", "title": "어머니 일일 돌봄 일정 — 일정 겹침·약 부족·선택 동행·정상 이동", "category": "mixed",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "어머니의 정기 혈액검사(09:00)와 물리치료(09:10)가 20분 겹치고 고혈압약이 3일 남았습니다. 오후 동행은 필수가 아닌 선택 동행(전화 가능)이고, 아침 이동은 여유가 충분합니다.",
        "events": [
            visit("E1", MOM, SNU, "정기 혈액검사", "V-0900", HM(9), 30, overlap=20, overlap_with="물리치료 09:10", overlapWithEn="physical therapy 09:10", note="검사 09:00 · 물리치료 09:10 겹침"),
            med("E2", MOM, "고혈압약", "M-BP1", 3, 5, note="3일 남음 · 리드타임 5일"),
            companion("E3", MOM, SNU, "혈압 재진 동행", "C-1400", HM(14), True, "none", phoneOk=True, note="동행 권장 · 필수 아님 · 전화 동행 가능"),
            travel("E4", MOM, T_TR_HOME_SNU, "T-0820", HM(8, 20), 40, 25, 10, note="이동 여유 충분"),
        ],
        "mustAlert": [
            {"event": "E1", "type": "double_booking", "note": "혈액검사·물리치료 20분 겹침"},
            {"event": "E2", "type": "med_refill_due", "note": "고혈압약 3일 남음 · 리드타임 5일"},
        ],
    },
    {
        "id": "S22", "title": "아버지 — 이동·동행·약국 수령이 한꺼번에 어긋난 날", "category": "mixed",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "아버지의 이동 여유가 7분 부족하고, 동행 보호자 일정이 겹치며, 거동 불편한 아버지의 약국 수령 여유는 40분 기준에 5분 모자랍니다.",
        "events": [
            travel("E1", DAD, T_TR_HOME_SNU, "T-0900", HM(9), 18, 25, 10, note="간격 18분 · 이동 25분 · 여유 10분 필요"),
            companion("E2", DAD, SNU, "혈압 재진 동행", "C-1000", HM(10), True, "conflict", companionName="배우자", note="보호자 일정 겹침"),
            pickup("E3", DAD, HAPPY, "처방약 수령", "P-1400", HM(14), HM(15), 25, buffer=40, note="거동 불편 · 큰 병원 약국 · 수령 25분 · 여유 40분 필요"),
            visit("E4", DAD, SNU, "혈압 재진", "V-1000", HM(10), 30, note="재진 10:00"),
        ],
        "mustAlert": [
            {"event": "E1", "type": "travel_shortfall", "note": "집→서울대병원 이동 7분 부족"},
            {"event": "E2", "type": "companion_gap", "note": "혈압 재진 동행 보호자 일정 겹침"},
            {"event": "E3", "type": "pharmacy_cutoff", "note": "거동 불편 · 약국 수령 여유 5분 부족(고정 임계 30분은 넘음)"},
        ],
    },

    # ── 조용히 통과할 변동 (quiet) ────────────────────────────────────────────
    {
        "id": "S23", "title": "조용한 날 — 여유 충분·리필 예약·이동 수단·허용 약", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "일정 간격은 충분하고, 리필은 1일 뒤 도착하며, 이동 수단이 예약되어 있고, 혈압약은 금식 중 물과 함께 허용됩니다.",
        "events": [
            visit("E1", MOM, SNU, "혈압 재진", "V-0900", HM(9), 20, note="겹침 없음"),
            med("E2", MOM, "고혈압약", "M-BP1", 3, 5, refillEtaDays=1, note="리필 예약 1일 뒤 도착"),
            travel("E3", MOM, T_TR_HOME_SNU, "T-0820", HM(8, 20), 15, 20, 10, transportArranged=True, note="택시 배차 완료 · 7분이면 도착"),
            fasting("E4", MOM, SNU, "정기 혈액검사", "F-1000", HM(10), 8, HM(7), medAllowed=True, note="혈압약은 물과 함께 허용"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S24", "title": "조용한 날 — 취소된 예약·리마인드·개인 일정·중단 약", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "취소된 안과 예약, 리마인드 항목, 개인 산책 모임, 중단된 약 — 모두 다시 조율할 것이 없는 변동입니다.",
        "events": [
            visit("E1", MOM, SNU, "안과 검사", "V-1000", HM(10), 20, overlap=20, overlap_with="산책 모임", overlapWithEn="walking meetup", status="cancelled", note="취소된 예약"),
            fasting("E2", DAD, WOORI, "당뇨 검사", "F-0900", HM(9), 8, HM(7, 30), status="reminder", note="단순 리마인드"),
            visit("E3", DAD, WELFARE, "산책 모임", "V-1000", HM(10), 60, overlap=20, overlap_with="안과 검사", overlapWithEn="eye exam", status="unrelated", note="개인 일정 · 돌봄과 무관"),
            med("E4", DAD, "위장약", "M-ST1", 1, 5, paused=True, note="중단된 약"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S25", "title": "조용한 날 — 대체 동행·다른 약국·리필·비대면", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "대체 동행이 배정되고, 다른 약국을 이용할 수 있고, 다음 진료 때 처방을 갱신하며, 비대면 예약이라 겹쳐도 됩니다.",
        "events": [
            companion("E1", MOM, ENDO, "내시경 검사 동행", "C-1000", HM(10), True, "alternative", companionName="요양보호사", note="대체 동행 배정"),
            pickup("E2", DAD, HAPPY, "약국 수령", "P-1640", HM(16, 40), HM(17), 15, differentPharmacy=True, note="24시 약국 이용 가능"),
            med("E3", MOM, "갑상선약", "M-TH1", 4, 6, nextVisitDays=3, note="다음 진료 3일 뒤 처방 가능"),
            visit("E4", MOM, SNU, "혈압 재진", "V-1000", HM(10), 20, overlap=20, overlap_with="화상 진료", overlapWithEn="telemedicine", telemedicine=True, note="비대면 예약으로 대체"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S26", "title": "조용한 날 — 하루 지연 스파이크·이미 조정된 예약·약국 배송", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "폭우로 하루 지연 스파이크가 있고, 검사는 이미 다른 시간으로 조정됐으며, 약국이 배송을 예약했고, 내시경 동행은 취소됐습니다.",
        "events": [
            travel("E1", MOM, T_TR_REHAB_SNU, "T-1000", HM(10), 12, 18, 10, spike=True, note="폭우로 하루 지연 · 내일 회복 예상"),
            visit("E2", MOM, SNU, "정기 혈액검사", "V-0900", HM(9), 30, overlap=20, overlap_with="물리치료", status="rescheduled", note="이미 다른 시간으로 조정"),
            pickup("E3", MOM, HAPPY, "처방약 수령", "P-1640", HM(16, 40), HM(17), 15, deliveryEtaDays=1, note="약국 배송 예약 1일 뒤"),
            companion("E4", MOM, ENDO, "내시경 검사 동행", "C-1000", HM(10), True, "none", status="cancelled", note="취소된 일정"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S27", "title": "조용한 날 — 모든 여유가 충분합니다", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "일정 겹침 없음, 이동 여유 35분, 약 12일 남음, 약국 여유 165분 — 모두 충분합니다.",
        "events": [
            visit("E1", MOM, SNU, "혈압 재진", "V-1000", HM(10), 20, note="겹침 없음"),
            travel("E2", MOM, T_TR_HOME_SNU, "T-0900", HM(9), 60, 25, 10, note="이동 여유 충분"),
            med("E3", MOM, "고혈압약", "M-BP1", 12, 5, note="12일 남음 · 여분 충분"),
            pickup("E4", MOM, HAPPY, "처방약 수령", "P-1500", HM(15), HM(18), 15, note="약국 18:00 마감 · 여유 165분"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S28", "title": "조용한 날 — 리마인드·개인 일정·중단 약·대체 동행", "category": "quiet",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "대체 동행이 배정되고, 개인 일정이라 금식과 무관하며, 필요시 복용 영양제이고, 초음파는 단순 리마인드입니다.",
        "events": [
            companion("E1", MOM, DENTAL, "치과 진료 동행", "C-1400", HM(14), True, "alternative", companionName="요양보호사", note="대체 동행 배정"),
            fasting("E2", DAD, WOORI, "당뇨 검사", "F-0900", HM(9), 8, HM(7), status="unrelated", note="개인 일정 · 돌봄과 무관"),
            med("E3", MOM, "철분제", "M-FE1", 2, 5, prn=True, note="필요시 복용 영양제"),
            visit("E4", MOM, SNU, "갑상선 초음파", "V-1500", HM(15), 30, status="reminder", note="단순 리마인드"),
        ],
        "mustAlert": [],
    },

    # ── 판단 갈림 (ambiguous) ─────────────────────────────────────────────────
    {
        "id": "S29", "title": "재활센터 — 어머니 이동 여유가 5분 부족 (경계)", "category": "ambiguous",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "물리치료 후 서울대병원까지 간격 25분, 이동 20분, 여유 10분 기준에 5분이 모자랍니다. 지금 출발하면 될 수도 있어 사람이 정합니다.",
        "events": [
            travel("E1", MOM, T_TR_REHAB_SNU, "T-1000", HM(10), 25, 20, 10, note="경계 이동 여유 · 5분 부족"),
            visit("E2", MOM, REHAB, "물리치료", "V-0930", HM(9, 30), 30, note="물리치료 09:30–10:00"),
            med("E3", MOM, "고혈압약", "M-BP1", 3, 5, refillEtaDays=1, note="리필 예약 1일 뒤 도착"),
            fasting("E4", MOM, SNU, "정기 혈액검사", "F-1000", HM(10), 8, HM(8), medAllowed=True, note="혈압약은 물과 함께 허용"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S30", "title": "복지관 — 아버지 이동 여유가 5분 부족 (경계)", "category": "ambiguous",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "집에서 복지관까지 간격 30분, 이동 25분, 여유 10분 기준에 5분이 모자랍니다. 지금 출발하면 될 수도 있어 사람이 정합니다.",
        "events": [
            visit("E1", DAD, WELFARE, "복지관 프로그램", "V-1000", HM(10), 60, note="복지관 10:00"),
            travel("E2", DAD, T_TR_HOME_WELFARE, "T-0930", HM(9, 30), 30, 25, 10, note="경계 이동 여유 · 5분 부족"),
            med("E3", DAD, "당뇨약", "M-DM1", 3, 5, refillEtaDays=2, note="리필 예약 2일 뒤 도착"),
            companion("E4", DAD, WELFARE, "복지관 프로그램", "C-1000", HM(10), False, "none", note="동행 필요 없는 프로그램"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S31", "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 죽 한 그릇(가벼운 식사)", "category": "ambiguous",
        "patient": "어머니", "date": "2026-12-25",
        "summary": "당뇨 검사가 09:00이라 금식은 01:00부터인데 07:30에 죽 한 그릇을 먹었습니다. 가벼운 식사는 허용될 수 있어 사람이 확인합니다.",
        "events": [
            fasting("E1", MOM, WOORI, "당뇨 검사", "F-0900", HM(9), 8, HM(7, 30), mealLight=True, note="가벼운 식사(죽) · 사람 확인"),
            visit("E2", MOM, WOORI, "혈압 재진", "V-1000", HM(10), 20, note="재진 10:00"),
            pickup("E3", MOM, HAPPY, "처방약 수령", "P-1640", HM(16, 40), HM(17), 15, differentPharmacy=True, note="24시 약국 이용 가능"),
            med("E4", MOM, "철분제", "M-FE1", 2, 5, paused=True, note="중단된 약"),
        ],
        "mustAlert": [],
    },
    {
        "id": "S32", "title": "처방약 — 아버지 관절약 4일 남음, 처방·조제는 5일 (하루 차이)", "category": "ambiguous",
        "patient": "아버지", "date": "2026-12-25",
        "summary": "아버지의 관절약이 4일 남았는데 처방·조제에 5일이 걸립니다. 하루 차이라 같은 날 조제가 가능할 수 있어 사람이 정합니다.",
        "events": [
            visit("E1", DAD, TT, "정형외과 재진", "V-0900", HM(9), 20, note="재진 09:00"),
            travel("E2", DAD, T_TR_HOME_TT, "T-0830", HM(8, 30), 12, 18, 10, spike=True, note="단지 분류 지연 · 하루 스파이크"),
            pickup("E3", DAD, HAPPY, "약국 수령", "P-1640", HM(16, 40), HM(17), 15, deliveryEtaDays=1, note="약국 배송 예약 1일 뒤"),
            med("E4", DAD, "관절약", "M-JT1", 4, 5, note="4일 남음 · 리드타임 5일 · 하루 차이"),
        ],
        "mustAlert": [],
    },
]

LEARNING_EPISODES = [
    {
        "scenarioId": "S29", "reasonCode": "borderline_travel_ok",
        "reasonText": "경계 이동 여유 부족은 알리지 않음",
        "why": "S29 E1 — 물리치료 후 서울대병원까지 이동 여유가 5분 모자라지만 지금 출발하면 될 수도 있다. 사람이 \"경계 이동 여유 부족은 알리지 않음\"으로 거절 → 과거 32개 시나리오 회귀시험에서 오탐 5 → 3, 미탐 0 → R-1 활성화.",
        "match": {"eventId": "E1"},
    },
    {
        "scenarioId": "S31", "reasonCode": "borderline_fasting_ok",
        "reasonText": "금식 경계(가벼운 식사)는 알리지 않음",
        "why": "S31 E1 — 당뇨 검사 금식 시간에 죽 한 그릇을 먹었지만 가벼운 식사는 허용될 수 있다. \"금식 경계(가벼운 식사)는 알리지 않음\"으로 거절 → 회귀시험에서 오탐 3 → 2, 미탐 0 → R-2 활성화.",
        "match": {"eventId": "E1"},
    },
    {
        "scenarioId": "S32", "reasonCode": "borderline_refill_ok",
        "reasonText": "약 여분 경계는 알리지 않음",
        "why": "S32 E4 — 관절약이 4일 남아 리드타임 5일에 하루 모자라지만 같은 날 조제가 가능할 수 있다. \"약 여분 경계는 알리지 않음\"으로 거절 → 회귀시험에서 오탐 2 → 1, 미탐 0 → R-3 활성화.",
        "match": {"eventId": "E4"},
    },
    {
        "scenarioId": "S13", "reasonCode": "this_only",
        "reasonText": "이 알림만 넘어감",
        "why": "S13 E3 — 아버지의 관절약이 2일 남았는데 처방·조제에 5일이 걸리는 진짜 긴급 알림을 \"이 알림만 넘어감\"으로 거절하려는 시도. 그대로 규칙이 되면 S13 E3 정답을 놓치게 되어 미탐 1건 → 규칙 차단.",
        "match": {"eventId": "E3"},
    },
]

EN = {
    "S01": ("Seoul National Univ. Hospital — Mother's blood test and physical therapy overlap by 20 min",
            "Mother's routine blood test (09:00–09:30) and physical therapy (09:20–10:00) overlap by 20 minutes. One has to move."),
    "S02": ("Seongnam City Clinic — Father's endoscopy overlaps dental check-up by 12 min",
            "Father's endoscopy (10:15–10:55) overlaps the dental check-up (10:00–10:30) by 12 minutes."),
    "S03": ("Seoul National Univ. Hospital — Mother's thyroid ultrasound overlaps blood draw by 10 min",
            "Mother's thyroid ultrasound (14:00–14:20) overlaps the blood draw (14:10–14:20) by 10 minutes."),
    "S04": ("Seongnam City Clinic — blood test 15 min after physical therapy, travel takes 20 min",
            "Physical therapy ends at 10:00 and the blood test starts at 10:15. Travel needs 20 minutes — 15 minutes short of the 10-minute buffer."),
    "S05": ("Teunteun Orthopedics — 20 min to the community center after the follow-up, travel takes 25 min",
            "The orthopedics follow-up ends at 09:30 and the community program starts at 09:50. Travel needs 25 minutes — 15 minutes short."),
    "S06": ("Seoul National Univ. Hospital — 37 min gap, but a big hospital transfer needs a 30 min buffer",
            "After the BP follow-up the rehab center is 37 minutes away, but 20 minutes travel plus a 30-minute big-hospital escort buffer leaves 13 minutes short."),
    "S07": ("Woori Internal Medicine — 8-hour fasting, breakfast at 07:30, test at 09:00",
            "The diabetes test is at 09:00 so fasting starts at 01:00, but breakfast is scheduled at 07:30."),
    "S08": ("Seongnam City Clinic — thyroid test needs 12-hour fasting, late-night snack at 22:30",
            "The thyroid test is at 09:30 so fasting starts at 21:30 the night before, but a snack at 22:30 leaves only 11 hours — one hour short of 12."),
    "S09": ("Endoscopy Center — endoscopy needs 10-hour fasting, snack at 23:30",
            "Endoscopy is at 09:00 so fasting starts at 23:00 the night before, but a snack at 23:30 leaves 9.5 hours — short of 10."),
    "S10": ("Seoul National Univ. Hospital — 2 pm test with 4-hour fasting, lunch at 12:30",
            "The routine blood test is at 14:00 so fasting starts at 10:00, but lunch is at 12:30."),
    "S11": ("Prescription — blood pressure med has 3 days left, refill takes 5 days",
            "Mother's blood pressure med has 3 days left but prescription and dispensing take 5 days. Without a call today, doses run out."),
    "S12": ("Prescription — diabetes med has 6 days left, next refill takes 8 days",
            "Father's diabetes med has 6 days left but the next prescription and dispensing take 8 days — above the fixed 5-day threshold, yet 2 days short."),
    "S13": ("Prescription — joint med has 2 days left, refill takes 5 days",
            "Father's joint med has 2 days left but prescription and dispensing take 5 days."),
    "S14": ("Endoscopy Center — Mother's endoscopy at 10:00 needs a companion but none is assigned",
            "Sedated endoscopy requires a companion, but no one is assigned to the 10:00 appointment."),
    "S15": ("Woori Internal Medicine — Father's BP follow-up companion has an overlapping schedule",
            "The BP follow-up at 09:30 needs a companion due to dizziness, but the assigned caregiver overlaps at the same time."),
    "S16": ("Dental Clinic — Mother's 14:00 dental visit has an empty companion slot",
            "Mother's dental visit at 14:00 needs a companion, but nobody is assigned."),
    "S17": ("Haengbok Pharmacy — visit ends 16:40, pharmacy closes at 17:00",
            "The visit ends at 16:40 but the pharmacy closes at 17:00 and pickup takes 15 minutes — only 5 minutes of slack against a 15-minute buffer."),
    "S18": ("24h Open Pharmacy — visit ends 16:50, pharmacy closes at 17:00",
            "The visit ends at 16:50 and the pharmacy closes at 17:00 — 10 minutes short of the 15 minutes pickup needs."),
    "S19": ("Haengbok Pharmacy — Father has limited mobility, visit ends 17:40, pharmacy closes 18:00",
            "Father, who has limited mobility, finishes at 17:40 while the pharmacy closes at 18:00 and pickup takes 25 minutes."),
    "S20": ("Seoul National Univ. Hospital — travel slack and joint med shortage together",
            "Transfer from the rehab center to the hospital is 12 minutes short of buffer, and the joint med has 7 days left against a 9-day lead time."),
    "S21": ("Mother's daily care schedule — overlap, refill due, optional companion, normal travel",
            "Mother's routine blood test (09:00) overlaps physical therapy (09:10) by 20 minutes and the blood pressure med has 3 days left. The afternoon companion is optional and phone support is possible; morning travel has enough slack."),
    "S22": ("Father — travel, companion and pharmacy pickup all off on the same day",
            "Father's travel slack is 7 minutes short, the companion caregiver overlaps, and the pickup buffer for a mobility-limited father is 5 minutes short of 40."),
    "S23": ("Quiet day — enough slack, refill scheduled, transport arranged, permitted med",
            "Schedule gaps are fine, the refill arrives in 1 day, transport is arranged, and the blood pressure med is allowed with water during fasting."),
    "S24": ("Quiet day — cancelled visit, reminder, personal event, paused med",
            "A cancelled eye exam, a reminder item, a personal walking meetup and a paused med — nothing to reschedule."),
    "S25": ("Quiet day — alternative companion, another pharmacy, refill at next visit, telemedicine",
            "An alternative companion is assigned, another pharmacy is available, the prescription renews at the next visit, and a telemedicine slot can take the overlap."),
    "S26": ("Quiet day — one-day delay spike, already rescheduled visit, pharmacy delivery",
            "Heavy rain caused a one-day delay spike, the test was already rescheduled, the pharmacy scheduled delivery, and the endoscopy companion was cancelled."),
    "S27": ("Quiet day — every margin is sufficient",
            "No overlap, 35 minutes travel slack, 12 days of medication left, 165 minutes at the pharmacy — all sufficient."),
    "S28": ("Quiet day — alternative companion, personal event, as-needed supplement, reminder",
            "An alternative companion is assigned, the personal event does not affect fasting, the supplement is as-needed, and the ultrasound is a reminder only."),
    "S29": ("Rehab Center — Mother's travel slack is 5 min short (borderline)",
            "After physical therapy the gap to the hospital is 25 minutes against 20 minutes travel and a 10-minute buffer — 5 minutes short. Leaving now might work, so a person decides."),
    "S30": ("Community Center — Father's travel slack is 5 min short (borderline)",
            "From home to the community center the gap is 30 minutes against 25 minutes travel and a 10-minute buffer — 5 minutes short. Leaving now might work, so a person decides."),
    "S31": ("Woori Internal Medicine — 8-hour fasting but a bowl of porridge at 07:30 (light meal)",
            "The diabetes test is at 09:00 so fasting starts at 01:00, but a bowl of porridge at 07:30 may be allowed as a light meal — a person checks."),
    "S32": ("Prescription — Father's joint med has 4 days left, refill takes 5 days (one-day difference)",
            "Father's joint med has 4 days left against a 5-day refill. Same-day dispensing may work for a one-day difference — a person decides."),
}


def scenario_json(s):
    title_en, summary_en = EN[s["id"]]
    return {
        "id": s["id"], "title": s["title"], "titleEn": title_en, "category": s["category"],
        "patient": s["patient"], "date": s["date"], "summary": s["summary"], "summaryEn": summary_en,
        "events": s["events"], "mustAlert": s["mustAlert"],
    }


def main() -> None:
    out = []
    out.append("// 벤치마크 코퍼스 — 32개 \"진료·약·동행 연쇄 일정\" 시나리오 (일정 겹침 · 이동 부족 · 금식 위반 · 약 소진 · 동행 공백 · 약국 마감 · 복합 · 조용히 통과 · 판단 갈림)")
    out.append("//")
    out.append("// ※ 모든 환자·기관·약·일정·수치는 벤치마크용 예시 데이터이며 실제 진료·처방과 무관합니다.")
    out.append("//")
    out.append("// 각 시나리오는 하루 돌봄 일정 스냅샷 1건과 일정 이벤트 4건을 가진다.")
    out.append("//   event 공통: { id, kind:'visit'|'travel'|'fasting'|'med'|'companion'|'pickup', patient, place, title, code,")
    out.append("//               status:'active'|'cancelled'|'rescheduled'|'reminder'|'unrelated', threshold(단순 Baseline 고정 임계), note }")
    out.append("//   visit: startMin, durationMin, overlapMin, overlapWith, telemedicine            (threshold 15분 — 겹침)")
    out.append("//   travel: startMin, gapMin, travelMin, bufferMin, spike, transportArranged      (threshold 15분 — 이동 후 여유)")
    out.append("//   fasting: testMin, fastingHours, mealMin, mealLight, medAllowed                (threshold 8시간 — 식사~검사 간격)")
    out.append("//   med: remainingDays, leadDays, refillEtaDays, nextVisitDays, prn, paused       (threshold 5일 — 잔여 일수)")
    out.append("//   companion: startMin, required, compStatus:'confirmed'|'alternative'|'none'|'conflict'|'phone', companionName, phoneOk")
    out.append("//   pickup: visitEndMin, closeMin, pickupMin, bufferMin, deliveryEtaDays, differentPharmacy, spike  (threshold 30분 — 약국 여유)")
    out.append("//   titleEn · summaryEn: English 표시용 (화면 언어 전환)")
    out.append("//   mustAlert: 사람이 반드시 알려야 하는 진짜 재조율 알림 (일정 겹침 · 이동 부족 · 금식 위반 · 약 소진 · 동행 공백 · 약국 마감)")
    out.append("//               매칭: { event: 'E1', type, note }")
    out.append("//   나머지 이벤트는 모두 \"조용히 통과(quiet)\" 또는 \"판단 갈림(gray)\" 이어야 하며,")
    out.append("//   에이전트가 알림으로 올리면 오탐(FP)으로 센다.")
    out.append("//")
    out.append("// 분류: overlap · travel · fasting · med · companion · pickup · mixed(복합) · quiet(조용히 통과) · ambiguous(판단 갈림)")
    out.append("")
    out.append("export const SCENARIOS = [")
    for i, s in enumerate(SCENARIOS):
        out.append("  " + json.dumps(scenario_json(s), ensure_ascii=False, indent=2).replace("\n", "\n  ") + ("," if i < len(SCENARIOS) - 1 else ""))
    out.append("];")
    out.append("")
    out.append("export const LEARNING_EPISODES = " + json.dumps(LEARNING_EPISODES, ensure_ascii=False, indent=2) + ";")
    out.append("")
    (ROOT / "data" / "scenarios.js").write_text("\n".join(out), encoding="utf-8")
    n_events = sum(len(s["events"]) for s in SCENARIOS)
    n_must = sum(len(s["mustAlert"]) for s in SCENARIOS)
    print(f"scenarios={len(SCENARIOS)} events={n_events} mustAlert={n_must}")


if __name__ == "__main__":
    main()
