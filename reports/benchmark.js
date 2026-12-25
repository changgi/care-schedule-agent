export const BENCHMARK = {
  "generatedAt": "2026-12-25T13:52:57.205Z",
  "corpus": {
    "scenarios": 32,
    "mustAlert": 26,
    "events": 128,
    "quietEvents": 97,
    "grayAlerts": 5,
    "byCategory": {
      "overlap": 3,
      "travel": 3,
      "fasting": 4,
      "med": 3,
      "companion": 3,
      "pickup": 3,
      "mixed": 3,
      "quiet": 6,
      "ambiguous": 4
    },
    "byKind": {
      "visit": 32,
      "travel": 19,
      "med": 28,
      "companion": 20,
      "pickup": 16,
      "fasting": 13
    },
    "mustByType": {
      "double_booking": 4,
      "travel_shortfall": 5,
      "fasting_conflict": 4,
      "med_refill_due": 5,
      "companion_gap": 4,
      "pharmacy_cutoff": 4
    },
    "quietByClass": {
      "transient_spike": 6,
      "resupply_scheduled": 14,
      "covered": 16,
      "within_range": 39,
      "not_scheduled": 6,
      "reminder_only": 4,
      "already_adjusted": 4,
      "fasting_allowed": 4,
      "cancelled": 2,
      "unrelated": 2
    },
    "grayByClass": {
      "optional_companion": 1,
      "borderline_travel": 2,
      "borderline_fasting": 1,
      "borderline_refill": 1
    }
  },
  "repeat": 7,
  "systems": {
    "baseline": {
      "name": "baseline",
      "runs": 7,
      "scenarios": 32,
      "mustAlert": 26,
      "tp": 17,
      "fp": 55,
      "fn": 9,
      "precision": 0.236,
      "recall": 0.654,
      "f1": 0.347,
      "falseAlarmRate": 0.764,
      "falseAlarmPerScenario": 1.719,
      "scenariosWithFalseAlarm": 27,
      "latencyMs": {
        "n": 224,
        "mean": 0.02,
        "sd": 0.272,
        "min": 0,
        "median": 0,
        "p95": 0,
        "max": 4.07
      },
      "precisionRange": [
        0.236,
        0.236
      ],
      "recallRange": [
        0.654,
        0.654
      ],
      "f1Range": [
        0.347,
        0.347
      ],
      "perRun": [
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0.133
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0.008
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0
        },
        {
          "tp": 17,
          "fp": 55,
          "fn": 9,
          "precision": 0.236,
          "recall": 0.654,
          "f1": 0.347,
          "meanLatencyMs": 0
        }
      ],
      "perScenario": [
        {
          "id": "S01",
          "title": "서울대병원 — 어머니 혈액검사와 물리치료가 20분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "이동 이동 — 집 → 서울대병원 — 이동 후 여유 -5분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 고혈압약 — 남은 약 3일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S02",
          "title": "성남시립의원 — 아버지 내시경과 치과 예약이 12분 겹침",
          "category": "overlap",
          "tp": 0,
          "fp": 1,
          "fn": 1,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 관절약 — 남은 약 4일 (잔여 < 5일)"
            }
          ],
          "misses": [
            {
              "event": "E2",
              "type": "double_booking",
              "note": "내시경·치과 12분 겹침(고정 임계 15분 미만)"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S03",
          "title": "서울대병원 — 어머니 갑상선 초음파와 채혈이 10분 겹침",
          "category": "overlap",
          "tp": 0,
          "fp": 2,
          "fn": 1,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "이동 이동 — 집 → 서울대병원 — 이동 후 여유 -5분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "안과의원 안과 검사 동행 — 동행 alternative (동행 미확정)"
            }
          ],
          "misses": [
            {
              "event": "E3",
              "type": "double_booking",
              "note": "초음파·채혈 10분 겹침(고정 임계 15분 미만)"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S04",
          "title": "성남시립의원 — 물리치료 끝나고 15분 만에 혈액검사, 이동은 20분",
          "category": "travel",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 고혈압약 — 남은 약 4일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S05",
          "title": "튼튼정형외과 — 재진 끝나고 복지관까지 20분, 이동은 25분",
          "category": "travel",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 관절약 — 남은 약 2일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S06",
          "title": "서울대병원 — 진료 후 37분 여유인데 큰 병원 이동에는 30분 여유가 필요",
          "category": "travel",
          "tp": 0,
          "fp": 2,
          "fn": 1,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "서울대병원 정기 혈액검사 — 식사~검사 간격 2시간 (식사 후 8시간 미만)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "서울대병원 혈압 재진 동행 — 동행 배정 없음 (동행 미확정)"
            }
          ],
          "misses": [
            {
              "event": "E3",
              "type": "travel_shortfall",
              "note": "서울대병원→재활센터 큰 병원 여유 13분 부족"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S07",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 식사, 검사는 09:00",
          "category": "fasting",
          "tp": 1,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 당뇨약 — 남은 약 3일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "치과의원 치과 진료 동행 — 동행 alternative (동행 미확정)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S08",
          "title": "성남시립의원 — 갑상선 검사는 12시간 금식인데 밤 10시 반에 야식",
          "category": "fasting",
          "tp": 0,
          "fp": 2,
          "fn": 1,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 갑상선약 — 남은 약 2일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "행복약국 처방약 수령 — 약국 여유 15분 (약국 여유 < 30분)"
            }
          ],
          "misses": [
            {
              "event": "E2",
              "type": "fasting_conflict",
              "note": "갑상선 검사 12시간 금식에 야식 위반"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S09",
          "title": "내시경센터 — 내시경은 10시간 금식인데 밤 11시 반에 간식",
          "category": "fasting",
          "tp": 0,
          "fp": 1,
          "fn": 1,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "이동 이동 — 집 → 내시경센터 — 이동 후 여유 -8분 (이동 후 여유 < 15분)"
            }
          ],
          "misses": [
            {
              "event": "E3",
              "type": "fasting_conflict",
              "note": "내시경 10시간 금식에 간식 위반"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S10",
          "title": "서울대병원 — 오후 2시 검사 금식 4시간인데 점심 12:30에 식사",
          "category": "fasting",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "서울대병원 안과 검사 동행 — 동행 alternative (동행 미확정)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S11",
          "title": "처방약 — 고혈압약 3일 남았는데 처방·조제에 5일",
          "category": "med",
          "tp": 1,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "이동 이동 — 집 → 성남시립의원 — 이동 후 여유 -6분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "성남시립의원 당뇨 검사 — 식사~검사 간격 3시간 (식사 후 8시간 미만)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S12",
          "title": "처방약 — 당뇨약 6일 남았는데 다음 처방까지 8일",
          "category": "med",
          "tp": 0,
          "fp": 0,
          "fn": 1,
          "falsePositives": [],
          "misses": [
            {
              "event": "E2",
              "type": "med_refill_due",
              "note": "당뇨약 6일 남음 · 리드타임 8일"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S13",
          "title": "처방약 — 관절약 2일 남음, 처방·조제는 5일",
          "category": "med",
          "tp": 1,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "이동 이동 — 집 → 튼튼정형외과 — 이동 후 여유 -6분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "처방약 비타민D — 남은 약 2일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S14",
          "title": "내시경센터 — 어머니 내시경 10:00, 동행이 필요한데 배정 없음",
          "category": "companion",
          "tp": 1,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 위장약 — 남은 약 4일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "내시경센터 내시경 검사 — 식사~검사 간격 2시간 (식사 후 8시간 미만)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S15",
          "title": "우리내과의원 — 아버지 혈압 재진, 동행 보호자 일정이 겹침",
          "category": "companion",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "이동 이동 — 집 → 우리내과의원 — 이동 후 여유 -5분 (이동 후 여유 < 15분)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S16",
          "title": "치과의원 — 어머니 치과 14:00 동행이 비어 있음",
          "category": "companion",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "치과의원 정기 혈액검사 — 식사~검사 간격 2시간 (식사 후 8시간 미만)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S17",
          "title": "행복약국 — 진료 16:40 종료인데 약국은 17:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 고혈압약 — 남은 약 4일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S18",
          "title": "24시열린약국 — 진료 16:50 종료, 약국 마감 17:00",
          "category": "pickup",
          "tp": 1,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 당뇨약 — 남은 약 2일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S19",
          "title": "행복약국 — 거동이 불편한 아버지, 17:40 진료 종료 후 18:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S20",
          "title": "서울대병원 — 이동 여유 부족과 관절약 부족이 같이",
          "category": "mixed",
          "tp": 0,
          "fp": 0,
          "fn": 2,
          "falsePositives": [],
          "misses": [
            {
              "event": "E1",
              "type": "travel_shortfall",
              "note": "재활센터→서울대병원 큰 병원 여유 12분 부족"
            },
            {
              "event": "E2",
              "type": "med_refill_due",
              "note": "관절약 7일 남음 · 리드타임 9일"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S21",
          "title": "어머니 일일 돌봄 일정 — 일정 겹침·약 부족·선택 동행·정상 이동",
          "category": "mixed",
          "tp": 2,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "서울대병원 혈압 재진 동행 — 동행 배정 없음 (동행 미확정)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S22",
          "title": "아버지 — 이동·동행·약국 수령이 한꺼번에 어긋난 날",
          "category": "mixed",
          "tp": 2,
          "fp": 0,
          "fn": 1,
          "falsePositives": [],
          "misses": [
            {
              "event": "E3",
              "type": "pharmacy_cutoff",
              "note": "거동 불편 · 약국 수령 여유 5분 부족(고정 임계 30분은 넘음)"
            }
          ],
          "latencyMs": 0
        },
        {
          "id": "S23",
          "title": "조용한 날 — 여유 충분·리필 예약·이동 수단·허용 약",
          "category": "quiet",
          "tp": 0,
          "fp": 3,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "처방약 고혈압약 — 남은 약 3일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "이동 이동 — 집 → 서울대병원 — 이동 후 여유 -5분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "서울대병원 정기 혈액검사 — 식사~검사 간격 3시간 (식사 후 8시간 미만)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S24",
          "title": "조용한 날 — 취소된 예약·리마인드·개인 일정·중단 약",
          "category": "quiet",
          "tp": 0,
          "fp": 4,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "서울대병원 안과 검사 — 겹침 20분 (겹침 ≥ 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "우리내과의원 당뇨 검사 — 식사~검사 간격 1.5시간 (식사 후 8시간 미만)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "복지관 산책 모임 — 겹침 20분 (겹침 ≥ 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "처방약 위장약 — 남은 약 1일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S25",
          "title": "조용한 날 — 대체 동행·다른 약국·리필·비대면",
          "category": "quiet",
          "tp": 0,
          "fp": 4,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "내시경센터 내시경 검사 동행 — 동행 alternative (동행 미확정)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "행복약국 약국 수령 — 약국 여유 5분 (약국 여유 < 30분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 갑상선약 — 남은 약 4일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "서울대병원 혈압 재진 — 겹침 20분 (겹침 ≥ 15분)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S26",
          "title": "조용한 날 — 하루 지연 스파이크·이미 조정된 예약·약국 배송",
          "category": "quiet",
          "tp": 0,
          "fp": 4,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "이동 이동 — 재활센터 → 서울대병원 — 이동 후 여유 -6분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "서울대병원 정기 혈액검사 — 겹침 20분 (겹침 ≥ 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "행복약국 처방약 수령 — 약국 여유 5분 (약국 여유 < 30분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "내시경센터 내시경 검사 동행 — 동행 배정 없음 (동행 미확정)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S27",
          "title": "조용한 날 — 모든 여유가 충분합니다",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S28",
          "title": "조용한 날 — 리마인드·개인 일정·중단 약·대체 동행",
          "category": "quiet",
          "tp": 0,
          "fp": 3,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "치과의원 치과 진료 동행 — 동행 alternative (동행 미확정)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "우리내과의원 당뇨 검사 — 식사~검사 간격 2시간 (식사 후 8시간 미만)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 철분제 — 남은 약 2일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S29",
          "title": "재활센터 — 어머니 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 3,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "이동 이동 — 재활센터 → 서울대병원 — 이동 후 여유 5분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 고혈압약 — 남은 약 3일 (잔여 < 5일)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "서울대병원 정기 혈액검사 — 식사~검사 간격 2시간 (식사 후 8시간 미만)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S30",
          "title": "복지관 — 아버지 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 2,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "이동 이동 — 집 → 복지관 — 이동 후 여유 5분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "처방약 당뇨약 — 남은 약 3일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S31",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 죽 한 그릇(가벼운 식사)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 3,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E1",
              "text": "우리내과의원 당뇨 검사 — 식사~검사 간격 1.5시간 (식사 후 8시간 미만)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "행복약국 처방약 수령 — 약국 여유 5분 (약국 여유 < 30분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "처방약 철분제 — 남은 약 2일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        },
        {
          "id": "S32",
          "title": "처방약 — 아버지 관절약 4일 남음, 처방·조제는 5일 (하루 차이)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 3,
          "fn": 0,
          "falsePositives": [
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E2",
              "text": "이동 이동 — 집 → 튼튼정형외과 — 이동 후 여유 -6분 (이동 후 여유 < 15분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E3",
              "text": "행복약국 약국 수령 — 약국 여유 5분 (약국 여유 < 30분)"
            },
            {
              "type": "any",
              "grayClass": null,
              "eventId": "E4",
              "text": "처방약 관절약 — 남은 약 4일 (잔여 < 5일)"
            }
          ],
          "misses": [],
          "latencyMs": 0
        }
      ]
    },
    "agentBase": {
      "name": "agent-base",
      "runs": 7,
      "scenarios": 32,
      "mustAlert": 26,
      "tp": 26,
      "fp": 5,
      "fn": 0,
      "precision": 0.839,
      "recall": 1,
      "f1": 0.912,
      "falseAlarmRate": 0.161,
      "falseAlarmPerScenario": 0.156,
      "scenariosWithFalseAlarm": 5,
      "latencyMs": {
        "n": 224,
        "mean": 0.091,
        "sd": 0.24,
        "min": 0.05,
        "median": 0.05,
        "p95": 0.11,
        "max": 2.59
      },
      "precisionRange": [
        0.839,
        0.839
      ],
      "recallRange": [
        1,
        1
      ],
      "f1Range": [
        0.912,
        0.912
      ],
      "perRun": [
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.086
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.095
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.156
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.056
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.133
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.061
        },
        {
          "tp": 26,
          "fp": 5,
          "fn": 0,
          "precision": 0.839,
          "recall": 1,
          "f1": 0.912,
          "meanLatencyMs": 0.051
        }
      ],
      "perScenario": [
        {
          "id": "S01",
          "title": "서울대병원 — 어머니 혈액검사와 물리치료가 20분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S02",
          "title": "성남시립의원 — 아버지 내시경과 치과 예약이 12분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S03",
          "title": "서울대병원 — 어머니 갑상선 초음파와 채혈이 10분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S04",
          "title": "성남시립의원 — 물리치료 끝나고 15분 만에 혈액검사, 이동은 20분",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S05",
          "title": "튼튼정형외과 — 재진 끝나고 복지관까지 20분, 이동은 25분",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S06",
          "title": "서울대병원 — 진료 후 37분 여유인데 큰 병원 이동에는 30분 여유가 필요",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S07",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 식사, 검사는 09:00",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S08",
          "title": "성남시립의원 — 갑상선 검사는 12시간 금식인데 밤 10시 반에 야식",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S09",
          "title": "내시경센터 — 내시경은 10시간 금식인데 밤 11시 반에 간식",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S10",
          "title": "서울대병원 — 오후 2시 검사 금식 4시간인데 점심 12:30에 식사",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S11",
          "title": "처방약 — 고혈압약 3일 남았는데 처방·조제에 5일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S12",
          "title": "처방약 — 당뇨약 6일 남았는데 다음 처방까지 8일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S13",
          "title": "처방약 — 관절약 2일 남음, 처방·조제는 5일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S14",
          "title": "내시경센터 — 어머니 내시경 10:00, 동행이 필요한데 배정 없음",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S15",
          "title": "우리내과의원 — 아버지 혈압 재진, 동행 보호자 일정이 겹침",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S16",
          "title": "치과의원 — 어머니 치과 14:00 동행이 비어 있음",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S17",
          "title": "행복약국 — 진료 16:40 종료인데 약국은 17:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S18",
          "title": "24시열린약국 — 진료 16:50 종료, 약국 마감 17:00",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S19",
          "title": "행복약국 — 거동이 불편한 아버지, 17:40 진료 종료 후 18:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S20",
          "title": "서울대병원 — 이동 여유 부족과 관절약 부족이 같이",
          "category": "mixed",
          "tp": 2,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S21",
          "title": "어머니 일일 돌봄 일정 — 일정 겹침·약 부족·선택 동행·정상 이동",
          "category": "mixed",
          "tp": 2,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "optional_companion",
              "eventId": "E3",
              "text": "혈압 재진 동행 — 선택 동행·전화 동행 서울대병원 혈압 재진 동행 서울대병원 · C-1400 혈압 재진 동행 14:00 — 동행이 권장되지만 필수는 아니고 전화 동행도 가능합니다 — 사람이 정합니다"
            }
          ],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S22",
          "title": "아버지 — 이동·동행·약국 수령이 한꺼번에 어긋난 날",
          "category": "mixed",
          "tp": 3,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S23",
          "title": "조용한 날 — 여유 충분·리필 예약·이동 수단·허용 약",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S24",
          "title": "조용한 날 — 취소된 예약·리마인드·개인 일정·중단 약",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S25",
          "title": "조용한 날 — 대체 동행·다른 약국·리필·비대면",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S26",
          "title": "조용한 날 — 하루 지연 스파이크·이미 조정된 예약·약국 배송",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S27",
          "title": "조용한 날 — 모든 여유가 충분합니다",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S28",
          "title": "조용한 날 — 리마인드·개인 일정·중단 약·대체 동행",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S29",
          "title": "재활센터 — 어머니 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "borderline_travel",
              "eventId": "E1",
              "text": "이동 — 재활센터 → 서울대병원 — 경계 이동 여유 부족 이동 이동 — 재활센터 → 서울대병원 이동 · T-1000 이동 — 재활센터 → 서울대병원 간격 25분 · 이동 20분 · 여유 10분 기준에 5분 모자랍니다"
            }
          ],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S30",
          "title": "복지관 — 아버지 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "borderline_travel",
              "eventId": "E2",
              "text": "이동 — 집 → 복지관 — 경계 이동 여유 부족 이동 이동 — 집 → 복지관 이동 · T-0930 이동 — 집 → 복지관 간격 30분 · 이동 25분 · 여유 10분 기준에 5분 모자랍니다 — 경계 사례로 지금 출발"
            }
          ],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S31",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 죽 한 그릇(가벼운 식사)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "borderline_fasting",
              "eventId": "E1",
              "text": "당뇨 검사 — 금식 경계 (가벼운 식사·경계 시각) 우리내과의원 당뇨 검사 우리내과의원 · F-0900 당뇨 검사 금식 8시간 창(01:00~)에 가벼운 식사 07:30가 있습니다 — 가벼운 식사는 허용될 수 있어 "
            }
          ],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S32",
          "title": "처방약 — 아버지 관절약 4일 남음, 처방·조제는 5일 (하루 차이)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "borderline_refill",
              "eventId": "E4",
              "text": "관절약 — 약 여분 경계 (하루 차이) 처방약 관절약 처방약 · M-JT1 관절약 4일 남아 리드타임 5일에 하루 모자랍니다 — 같은 날 조제가 가능할 수 있어 사람이 정합니다"
            }
          ],
          "misses": [],
          "latencyMs": 0.05
        }
      ]
    },
    "agentLearned": {
      "name": "agent-learned",
      "runs": 7,
      "scenarios": 32,
      "mustAlert": 26,
      "tp": 26,
      "fp": 1,
      "fn": 0,
      "precision": 0.963,
      "recall": 1,
      "f1": 0.981,
      "falseAlarmRate": 0.037,
      "falseAlarmPerScenario": 0.031,
      "scenariosWithFalseAlarm": 1,
      "latencyMs": {
        "n": 224,
        "mean": 0.08,
        "sd": 0.265,
        "min": 0.04,
        "median": 0.05,
        "p95": 0.14,
        "max": 3.98
      },
      "precisionRange": [
        0.963,
        0.963
      ],
      "recallRange": [
        1,
        1
      ],
      "f1Range": [
        0.981,
        0.981
      ],
      "perRun": [
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.061
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.192
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.062
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.064
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.063
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.06
        },
        {
          "tp": 26,
          "fp": 1,
          "fn": 0,
          "precision": 0.963,
          "recall": 1,
          "f1": 0.981,
          "meanLatencyMs": 0.061
        }
      ],
      "perScenario": [
        {
          "id": "S01",
          "title": "서울대병원 — 어머니 혈액검사와 물리치료가 20분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S02",
          "title": "성남시립의원 — 아버지 내시경과 치과 예약이 12분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S03",
          "title": "서울대병원 — 어머니 갑상선 초음파와 채혈이 10분 겹침",
          "category": "overlap",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S04",
          "title": "성남시립의원 — 물리치료 끝나고 15분 만에 혈액검사, 이동은 20분",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S05",
          "title": "튼튼정형외과 — 재진 끝나고 복지관까지 20분, 이동은 25분",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S06",
          "title": "서울대병원 — 진료 후 37분 여유인데 큰 병원 이동에는 30분 여유가 필요",
          "category": "travel",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S07",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 식사, 검사는 09:00",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S08",
          "title": "성남시립의원 — 갑상선 검사는 12시간 금식인데 밤 10시 반에 야식",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S09",
          "title": "내시경센터 — 내시경은 10시간 금식인데 밤 11시 반에 간식",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.14
        },
        {
          "id": "S10",
          "title": "서울대병원 — 오후 2시 검사 금식 4시간인데 점심 12:30에 식사",
          "category": "fasting",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S11",
          "title": "처방약 — 고혈압약 3일 남았는데 처방·조제에 5일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S12",
          "title": "처방약 — 당뇨약 6일 남았는데 다음 처방까지 8일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S13",
          "title": "처방약 — 관절약 2일 남음, 처방·조제는 5일",
          "category": "med",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S14",
          "title": "내시경센터 — 어머니 내시경 10:00, 동행이 필요한데 배정 없음",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S15",
          "title": "우리내과의원 — 아버지 혈압 재진, 동행 보호자 일정이 겹침",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S16",
          "title": "치과의원 — 어머니 치과 14:00 동행이 비어 있음",
          "category": "companion",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S17",
          "title": "행복약국 — 진료 16:40 종료인데 약국은 17:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S18",
          "title": "24시열린약국 — 진료 16:50 종료, 약국 마감 17:00",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.17
        },
        {
          "id": "S19",
          "title": "행복약국 — 거동이 불편한 아버지, 17:40 진료 종료 후 18:00 마감",
          "category": "pickup",
          "tp": 1,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S20",
          "title": "서울대병원 — 이동 여유 부족과 관절약 부족이 같이",
          "category": "mixed",
          "tp": 2,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S21",
          "title": "어머니 일일 돌봄 일정 — 일정 겹침·약 부족·선택 동행·정상 이동",
          "category": "mixed",
          "tp": 2,
          "fp": 1,
          "fn": 0,
          "falsePositives": [
            {
              "type": "gray",
              "grayClass": "optional_companion",
              "eventId": "E3",
              "text": "혈압 재진 동행 — 선택 동행·전화 동행 서울대병원 혈압 재진 동행 서울대병원 · C-1400 혈압 재진 동행 14:00 — 동행이 권장되지만 필수는 아니고 전화 동행도 가능합니다 — 사람이 정합니다"
            }
          ],
          "misses": [],
          "latencyMs": 0.16
        },
        {
          "id": "S22",
          "title": "아버지 — 이동·동행·약국 수령이 한꺼번에 어긋난 날",
          "category": "mixed",
          "tp": 3,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S23",
          "title": "조용한 날 — 여유 충분·리필 예약·이동 수단·허용 약",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S24",
          "title": "조용한 날 — 취소된 예약·리마인드·개인 일정·중단 약",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.04
        },
        {
          "id": "S25",
          "title": "조용한 날 — 대체 동행·다른 약국·리필·비대면",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.04
        },
        {
          "id": "S26",
          "title": "조용한 날 — 하루 지연 스파이크·이미 조정된 예약·약국 배송",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.04
        },
        {
          "id": "S27",
          "title": "조용한 날 — 모든 여유가 충분합니다",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.04
        },
        {
          "id": "S28",
          "title": "조용한 날 — 리마인드·개인 일정·중단 약·대체 동행",
          "category": "quiet",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S29",
          "title": "재활센터 — 어머니 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S30",
          "title": "복지관 — 아버지 이동 여유가 5분 부족 (경계)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.06
        },
        {
          "id": "S31",
          "title": "우리내과의원 — 금식 8시간인데 아침 07:30에 죽 한 그릇(가벼운 식사)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        },
        {
          "id": "S32",
          "title": "처방약 — 아버지 관절약 4일 남음, 처방·조제는 5일 (하루 차이)",
          "category": "ambiguous",
          "tp": 0,
          "fp": 0,
          "fn": 0,
          "falsePositives": [],
          "misses": [],
          "latencyMs": 0.05
        }
      ]
    }
  },
  "learning": {
    "episodes": [
      {
        "scenarioId": "S29",
        "eventId": "E1",
        "reasonCode": "borderline_travel_ok",
        "why": "S29 E1 — 물리치료 후 서울대병원까지 이동 여유가 5분 모자라지만 지금 출발하면 될 수도 있다. 사람이 \"경계 이동 여유 부족은 알리지 않음\"으로 거절 → 과거 32개 시나리오 회귀시험에서 오탐 5 → 3, 미탐 0 → R-1 활성화.",
        "accepted": true,
        "message": "오탐 2건 감소 · 미탐 0건",
        "ruleId": "R-1",
        "validation": {
          "passed": true,
          "misses": 0,
          "tpBefore": 26,
          "fpBefore": 5,
          "fnBefore": 0,
          "tpAfter": 26,
          "fpAfter": 3,
          "fnAfter": 0,
          "fpReduced": 2,
          "fpFixed": [
            {
              "scenarioId": "S29",
              "type": "gray",
              "grayClass": "borderline_travel",
              "text": "이동 — 재활센터 → 서울대병원 — 경계 이동 여유 부족 이동 이동 — 재활센터 → 서울대병원 이동 · T-1000 이동 — 재활센터 → 서울대병원 간격 25분 "
            },
            {
              "scenarioId": "S30",
              "type": "gray",
              "grayClass": "borderline_travel",
              "text": "이동 — 집 → 복지관 — 경계 이동 여유 부족 이동 이동 — 집 → 복지관 이동 · T-0930 이동 — 집 → 복지관 간격 30분 · 이동 25분 · 여유 1"
            }
          ],
          "missList": [],
          "reason": "오탐 2건 감소 · 미탐 0건",
          "cases": 32
        }
      },
      {
        "scenarioId": "S31",
        "eventId": "E1",
        "reasonCode": "borderline_fasting_ok",
        "why": "S31 E1 — 당뇨 검사 금식 시간에 죽 한 그릇을 먹었지만 가벼운 식사는 허용될 수 있다. \"금식 경계(가벼운 식사)는 알리지 않음\"으로 거절 → 회귀시험에서 오탐 3 → 2, 미탐 0 → R-2 활성화.",
        "accepted": true,
        "message": "오탐 1건 감소 · 미탐 0건",
        "ruleId": "R-2",
        "validation": {
          "passed": true,
          "misses": 0,
          "tpBefore": 26,
          "fpBefore": 3,
          "fnBefore": 0,
          "tpAfter": 26,
          "fpAfter": 2,
          "fnAfter": 0,
          "fpReduced": 1,
          "fpFixed": [
            {
              "scenarioId": "S31",
              "type": "gray",
              "grayClass": "borderline_fasting",
              "text": "당뇨 검사 — 금식 경계 (가벼운 식사·경계 시각) 우리내과의원 당뇨 검사 우리내과의원 · F-0900 당뇨 검사 금식 8시간 창(01:00~)에 가벼운 식사 0"
            }
          ],
          "missList": [],
          "reason": "오탐 1건 감소 · 미탐 0건",
          "cases": 32
        }
      },
      {
        "scenarioId": "S32",
        "eventId": "E4",
        "reasonCode": "borderline_refill_ok",
        "why": "S32 E4 — 관절약이 4일 남아 리드타임 5일에 하루 모자라지만 같은 날 조제가 가능할 수 있다. \"약 여분 경계는 알리지 않음\"으로 거절 → 회귀시험에서 오탐 2 → 1, 미탐 0 → R-3 활성화.",
        "accepted": true,
        "message": "오탐 1건 감소 · 미탐 0건",
        "ruleId": "R-3",
        "validation": {
          "passed": true,
          "misses": 0,
          "tpBefore": 26,
          "fpBefore": 2,
          "fnBefore": 0,
          "tpAfter": 26,
          "fpAfter": 1,
          "fnAfter": 0,
          "fpReduced": 1,
          "fpFixed": [
            {
              "scenarioId": "S32",
              "type": "gray",
              "grayClass": "borderline_refill",
              "text": "관절약 — 약 여분 경계 (하루 차이) 처방약 관절약 처방약 · M-JT1 관절약 4일 남아 리드타임 5일에 하루 모자랍니다 — 같은 날 조제가 가능할 수 있어 "
            }
          ],
          "missList": [],
          "reason": "오탐 1건 감소 · 미탐 0건",
          "cases": 32
        }
      },
      {
        "scenarioId": "S13",
        "eventId": "E3",
        "reasonCode": "this_only",
        "why": "S13 E3 — 아버지의 관절약이 2일 남았는데 처방·조제에 5일이 걸리는 진짜 긴급 알림을 \"이 알림만 넘어감\"으로 거절하려는 시도. 그대로 규칙이 되면 S13 E3 정답을 놓치게 되어 미탐 1건 → 규칙 차단.",
        "accepted": false,
        "message": "미탐 1건 발생 — 규칙 차단",
        "ruleId": "R-4",
        "validation": {
          "passed": false,
          "misses": 1,
          "tpBefore": 26,
          "fpBefore": 1,
          "fnBefore": 0,
          "tpAfter": 25,
          "fpAfter": 1,
          "fnAfter": 1,
          "fpReduced": 0,
          "fpFixed": [],
          "missList": [
            {
              "scenarioId": "S13",
              "title": "처방약 — 관절약 2일 남음, 처방·조제는 5일",
              "event": "E3",
              "type": "med_refill_due",
              "note": "관절약 2일 남음 · 리드타임 5일"
            }
          ],
          "reason": "미탐 1건 발생 — 규칙 차단",
          "cases": 32
        }
      }
    ],
    "activeRules": [
      {
        "id": "R-1",
        "reasonCode": "borderline_travel_ok",
        "reasonText": "경계 이동 여유 부족은 알리지 않음",
        "scope": {
          "reasonType": "gray",
          "grayClass": "borderline_travel"
        }
      },
      {
        "id": "R-2",
        "reasonCode": "borderline_fasting_ok",
        "reasonText": "금식 경계(가벼운 식사)는 알리지 않음",
        "scope": {
          "reasonType": "gray",
          "grayClass": "borderline_fasting"
        }
      },
      {
        "id": "R-3",
        "reasonCode": "borderline_refill_ok",
        "reasonText": "약 여분 경계는 알리지 않음",
        "scope": {
          "reasonType": "gray",
          "grayClass": "borderline_refill"
        }
      }
    ]
  }
};
