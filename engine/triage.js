// 다정이 — 진료·약·동행 연쇄 일정 재조율 에이전트 핵심 (브라우저·Node 공용, 의존성 0)
// 보호자·환자의 하루 돌봄 일정 스냅샷(일정 이벤트 4건)을 받아
// ① 실제로 재조율이 필요한 일정 충돌·이동 부족·금식 위반·약 소진·동행 공백·약국 마감
// ② 조용히 통과시킬 변동(여유 충분 · 이미 조정된 예약 · 일시 지연 스파이크 · 리필 예약 · 대체 수단 · 리마인드 · 비관련 · 취소 · 금식 허용 · 정기 복약 아님)
// ③ 판단이 갈리는 건(경계 이동 여유 · 금식 경계 · 약 여분 경계 · 선택 동행)
// 을 가르고, 상태 머신 파이프라인의 판단 과정을 trace 로 남긴다.
// 알림에는 연쇄 재조율 계획(변경 전/후 시간, 공백 메우기, 확인 방법)을 붙이지만, 실행은 사람 승인(HITL) 뒤에만 한다.
// 병원·캘린더를 자동으로 바꾸지 않는다.
// opts.lang = 'en' 이면 상세 문장·제안 조치·trace 설명을 English 로 만든다(기본 'ko').

import { nfc, squeeze, loc, d1, hm } from './text.js';
import {
  REASON_LABELS, QUIET_LABELS, GRAY_LABELS, GRAY_REASONS, QUIET_REASONS,
  REASON_LABELS_EN, QUIET_LABELS_EN, GRAY_LABELS_EN, GRAY_REASONS_EN, QUIET_REASONS_EN,
  patientName, placeName, titleName, companionName,
} from './lexicon.js';

export const VERSION = '1.0.0';

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const round = (x) => Math.round(x * 100) / 100;
const round1 = (x) => Math.round(x * 10) / 10;
const round3 = (x) => Math.round(x * 1000) / 1000;

// ───────────────────────────── 상태 머신 ─────────────────────────────
// 일정 이벤트 하나가 거치는 상태 전이. 파이프라인은 이 표에 있는 전이만 허용한다.

export const STATE_MACHINE = {
  initial: 'ingested',
  states: ['ingested', 'normalized', 'parsed', 'matched', 'signalized', 'scored', 'triaged', 'policy_checked', 'alert_pending', 'closed', 'approved', 'rejected'],
  transitions: {
    ingested: ['normalized'],
    normalized: ['parsed'],
    parsed: ['matched'],
    matched: ['signalized'],
    signalized: ['scored'],
    scored: ['triaged'],
    triaged: ['policy_checked'],
    policy_checked: ['alert_pending', 'closed'],
    alert_pending: ['approved', 'rejected'],
    closed: [],
    approved: [],
    rejected: [],
  },
};

function walkStates(steps) {
  let cur = STATE_MACHINE.initial;
  const path = [cur];
  for (const next of steps) {
    const allowed = STATE_MACHINE.transitions[cur] || [];
    if (!allowed.includes(next)) throw new Error(`invalid state transition ${cur} → ${next}`);
    cur = next;
    path.push(cur);
  }
  return path;
}

// ───────────────────────────── 런북 규칙표 ─────────────────────────────

export const RUNBOOK = [
  { id: 'Q1', kind: 'quiet', quietClass: 'within_range', name: '여유 충분', when: '일정 겹침 없음 · 이동·금식·복약·약국 여유가 모두 충분' },
  { id: 'Q2', kind: 'quiet', quietClass: 'already_adjusted', name: '이미 조정된 예약', when: '이미 다른 시간으로 조정된 예약·일정' },
  { id: 'Q3', kind: 'quiet', quietClass: 'transient_spike', name: '일시 지연 스파이크', when: '하루짜리 교통·약국 지연 스파이크 — 내일 평소대로 회복' },
  { id: 'Q4', kind: 'quiet', quietClass: 'resupply_scheduled', name: '리필·배송이 소진 전 도착', when: '리필·조제·배송 도착일이 소진 전이거나 다음 진료 때 처방 가능' },
  { id: 'Q5', kind: 'quiet', quietClass: 'covered', name: '대체 수단·동행 확보', when: '대체 동행 · 이동 수단 예약 · 다른 약국 · 비대면 예약으로 해결' },
  { id: 'Q6', kind: 'quiet', quietClass: 'reminder_only', name: '단순 리마인드', when: '단순 리마인드 항목이라 실제 일정 충돌이 없음' },
  { id: 'Q7', kind: 'quiet', quietClass: 'unrelated', name: '비관련·개인 일정', when: '돌봄 일정과 무관한 개인 일정' },
  { id: 'Q8', kind: 'quiet', quietClass: 'cancelled', name: '취소·연기된 일정', when: '취소·연기된 일정' },
  { id: 'Q9', kind: 'quiet', quietClass: 'fasting_allowed', name: '금식 중 허용', when: '금식 중 물과 함께 허용되는 약 — 금식 위반 아님' },
  { id: 'Q10', kind: 'quiet', quietClass: 'not_scheduled', name: '정기 복약 아님', when: '필요시 복용(prn)이거나 중단된 약' },
  { id: 'W1', kind: 'alert', reasonType: 'double_booking', name: '일정 시간 겹침', when: '같은 환자의 두 예약이 같은 시간에 겹침' },
  { id: 'W2', kind: 'alert', reasonType: 'travel_shortfall', name: '이동 시간 부족', when: '이전 일정 종료부터 다음 일정 시작까지 간격 < 이동 시간 + 필요 여유' },
  { id: 'W3', kind: 'alert', reasonType: 'fasting_conflict', name: '금식 위반', when: '검사 금식 시간 안에 식사·복약이 잡혀 있음' },
  { id: 'W4', kind: 'alert', reasonType: 'med_refill_due', name: '약 소진 임박', when: '남은 일수 < 처방·조제 리드타임이고 리필 예약도 없음' },
  { id: 'W5', kind: 'alert', reasonType: 'companion_gap', name: '동행 공백', when: '동행이 필수인 예약에 배정된 동행이 없거나 일정이 겹침' },
  { id: 'W6', kind: 'alert', reasonType: 'pharmacy_cutoff', name: '약국 수령 시간 초과', when: '진료 종료 + 수령 시간이 약국 마감 + 여유를 넘김' },
  { id: 'G1', kind: 'gray', reasonType: 'gray', name: '판단 갈림', when: '경계 이동 여유·금식 경계·약 여분 경계·선택 동행 — 사람이 정함' },
];

const ALERT_HIGH = new Set(['double_booking', 'travel_shortfall', 'fasting_conflict', 'med_refill_due', 'companion_gap']);
const ALERT_TYPES = new Set(['double_booking', 'travel_shortfall', 'fasting_conflict', 'med_refill_due', 'companion_gap', 'pharmacy_cutoff']);

// ───────────────────────────── 정규화 ─────────────────────────────

const STATUSES = new Set(['active', 'cancelled', 'rescheduled', 'reminder', 'unrelated']);
const COMP_STATUSES = new Set(['confirmed', 'alternative', 'none', 'conflict', 'phone', 'optional']);

export function normalizeEvent(ev, i) {
  const src = ev || {};
  return {
    id: src.id || `E${i + 1}`,
    kind: src.kind || 'visit',
    patient: nfc(src.patient || ''),
    place: nfc(src.place || ''),
    title: nfc(src.title || ''),
    code: nfc(src.code || ''),
    status: STATUSES.has(src.status) ? src.status : 'active',
    threshold: src.threshold == null ? null : Number(src.threshold),
    // visit
    startMin: src.startMin == null ? null : Number(src.startMin),
    durationMin: Number(src.durationMin) || 0,
    overlapMin: Number(src.overlapMin) || 0,
    overlapWith: nfc(src.overlapWith || ''),
    overlapWithEn: nfc(src.overlapWithEn || src.overlapWith || ''),
    telemedicine: src.telemedicine === true,
    // travel
    gapMin: Number(src.gapMin) || 0,
    travelMin: Number(src.travelMin) || 0,
    bufferMin: Number(src.bufferMin) || 0,
    spike: src.spike === true,
    transportArranged: src.transportArranged === true,
    // fasting
    testMin: src.testMin == null ? null : Number(src.testMin),
    fastingHours: Number(src.fastingHours) || 0,
    mealMin: src.mealMin == null ? null : Number(src.mealMin),
    mealLight: src.mealLight === true,
    medAllowed: src.medAllowed === true,
    // med
    remainingDays: Number(src.remainingDays) || 0,
    leadDays: Number(src.leadDays) || 0,
    refillEtaDays: src.refillEtaDays == null ? null : Number(src.refillEtaDays),
    nextVisitDays: src.nextVisitDays == null ? null : Number(src.nextVisitDays),
    prn: src.prn === true,
    paused: src.paused === true,
    // companion
    required: src.required !== false,
    compStatus: COMP_STATUSES.has(src.compStatus) ? src.compStatus : 'none',
    companionName: nfc(src.companionName || ''),
    phoneOk: src.phoneOk === true,
    // pickup
    visitEndMin: src.visitEndMin == null ? null : Number(src.visitEndMin),
    closeMin: src.closeMin == null ? null : Number(src.closeMin),
    pickupMin: Number(src.pickupMin) || 0,
    deliveryEtaDays: src.deliveryEtaDays == null ? null : Number(src.deliveryEtaDays),
    differentPharmacy: src.differentPharmacy === true,
    note: nfc(src.note || ''),
  };
}

// ───────────────────────────── 신호 추출 ─────────────────────────────

export function deriveSignals(sc, event) {
  const e = event;
  const s = { kind: e.kind, status: e.status };
  if (e.kind === 'visit') {
    s.overlap = e.overlapMin > 0;
  } else if (e.kind === 'travel') {
    s.slack = e.gapMin - e.travelMin;
    s.deficit = Math.max(0, e.bufferMin - s.slack);
    s.short = s.slack < e.bufferMin;
    s.borderline = s.short && s.deficit <= 10;
  } else if (e.kind === 'fasting') {
    s.fastingStart = e.testMin - e.fastingHours * 60;
    s.mealNorm = e.mealMin == null ? null : (e.mealMin > e.testMin ? e.mealMin - 1440 : e.mealMin);
    s.marginMin = s.mealNorm == null ? null : s.fastingStart - s.mealNorm;
    s.inWindow = s.mealNorm != null && s.mealNorm > s.fastingStart;
    s.mealToTestHours = s.mealNorm == null ? null : (e.testMin - s.mealNorm) / 60;
    s.borderline = s.inWindow
      ? (e.mealLight === true)
      : (s.mealNorm != null && s.marginMin < 30);
  } else if (e.kind === 'med') {
    s.daysShort = e.remainingDays < e.leadDays;
    s.deficitDays = Math.max(0, e.leadDays - e.remainingDays);
    s.resupply = (e.refillEtaDays != null && e.refillEtaDays <= e.remainingDays)
      || (e.nextVisitDays != null && e.nextVisitDays <= e.remainingDays);
    s.borderline = s.daysShort && !s.resupply && s.deficitDays <= 1;
  } else if (e.kind === 'companion') {
    s.gap = e.required && (e.compStatus === 'none' || e.compStatus === 'conflict');
    s.confirmed = e.compStatus === 'confirmed' || e.compStatus === 'alternative';
    s.optionalCall = (s.gap && e.phoneOk) || e.compStatus === 'phone' || e.compStatus === 'optional';
  } else if (e.kind === 'pickup') {
    s.slack = e.closeMin - e.visitEndMin - e.pickupMin;
    s.deficit = Math.max(0, e.bufferMin - s.slack);
    s.short = s.slack < e.bufferMin;
  }
  return s;
}

// ───────────────────────────── 이벤트 분류 ─────────────────────────────

/**
 * 이벤트 하나를 런북(Q1..Q10 → W1..W6 → G1)에 태워 disposition·분류·설명을 정한다.
 * @returns {{disposition:'quiet'|'alert', reasonType:string|null, quietClass:string|null, grayClass:string|null, runbookId:string, confidence:string|null, detail:string, title:string}}
 */
export function classifyEvent(sc, event, index, sig, lang = 'ko') {
  const e = event;
  const s = sig || deriveSignals(sc, e);
  const en = lang === 'en';
  const GRAY_L = en ? GRAY_LABELS_EN : GRAY_LABELS;
  const item = titleName(e.title, en);
  const A = (reasonType, runbookId, detail, title) => ({
    disposition: 'alert', reasonType, quietClass: null, grayClass: null, runbookId, confidence: 'high', detail, title: title || item,
  });
  const G = (grayClass, detail) => ({
    disposition: 'alert', reasonType: 'gray', quietClass: null, grayClass, runbookId: 'G1', confidence: 'low', detail,
    title: `${item} — ${GRAY_L[grayClass] || grayClass}`,
  });
  const Q = (quietClass, runbookId, detail) => ({
    disposition: 'quiet', reasonType: null, quietClass, grayClass: null, runbookId, confidence: null, detail, title: item,
  });
  const where = `${placeName(e.place, en)} · ${e.code}`;

  // 0) 상태 — 취소 · 비관련 · 리마인드 · 이미 조정
  if (e.status === 'cancelled') {
    return Q('cancelled', 'Q8', en
      ? `${where} ${item} is cancelled — nothing to reschedule`
      : `${where} ${e.title} 취소·연기된 일정입니다 — 다시 조율할 것이 없습니다`);
  }
  if (e.status === 'unrelated') {
    return Q('unrelated', 'Q7', en
      ? `${where} ${item} is an unrelated personal event — overlapping it does not affect the care schedule`
      : `${where} ${e.title} 돌봄 일정과 무관한 개인 일정입니다 — 겹쳐도 돌봄 일정에 영향이 없습니다`);
  }
  if (e.status === 'reminder') {
    return Q('reminder_only', 'Q6', en
      ? `${where} ${item} is a reminder-only item — no real schedule conflict`
      : `${where} ${e.title} 단순 리마인드 항목입니다 — 실제 일정 충돌이 없습니다`);
  }
  if (e.status === 'rescheduled') {
    return Q('already_adjusted', 'Q2', en
      ? `${where} ${item} is already rescheduled — the new time is in place`
      : `${where} ${e.title} 이미 다른 시간으로 조정된 예약입니다 — 새 시간이 반영돼 있습니다`);
  }

  // 1) 일정 시간 겹침 (visit)
  if (e.kind === 'visit') {
    if (!s.overlap) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} at ${hm(e.startMin)} has no overlap — nothing to do`
        : `${where} ${e.title} ${hm(e.startMin)} 일정은 겹침이 없습니다 — 지금 할 일이 없습니다`);
    }
    if (e.telemedicine) {
      return Q('covered', 'Q5', en
        ? `${where} ${item} overlaps ${e.overlapWithEn} by ${e.overlapMin} min, but the visit can be done by telemedicine — covered`
        : `${where} ${e.title} ${e.overlapWith} 일정과 ${e.overlapMin}분 겹치지만 비대면 예약으로 대체할 수 있습니다 — 조율 불필요`);
    }
    return A('double_booking', 'W1',
      en ? `${where} ${item} at ${hm(e.startMin)} (${e.durationMin} min) overlaps ${e.overlapWithEn} by ${e.overlapMin} min — move one to another time`
        : `${where} ${e.title} ${hm(e.startMin)} 일정(${e.durationMin}분)이 ${e.overlapWith} 일정과 ${e.overlapMin}분 겹칩니다 — 한쪽을 다른 시간으로 옮겨야 합니다`,
      en ? `${item} — overlapping appointments (${where})` : `${e.title} — 일정 시간 겹침 (${where})`);
  }

  // 2) 이동 시간 부족 (travel)
  if (e.kind === 'travel') {
    if (!s.short) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} gap ${e.gapMin} min covers travel ${e.travelMin} + buffer ${e.bufferMin} — enough slack`
        : `${where} ${e.title} 간격 ${e.gapMin}분이 이동 ${e.travelMin}분 + 여유 ${e.bufferMin}분을 덮습니다 — 여유 충분`);
    }
    if (e.spike) {
      return Q('transient_spike', 'Q3', en
        ? `${where} ${item} is a one-day transit spike — expected to recover tomorrow, watching it`
        : `${where} ${e.title} 하루짜리 일시 지연 스파이크입니다 — 내일 평소대로 돌아올 변동이라 지켜봅니다`);
    }
    if (e.transportArranged) {
      return Q('covered', 'Q5', en
        ? `${where} ${item} has transport arranged — the taxi/shuttle covers the gap`
        : `${where} ${e.title} 이동 수단이 예약되어 있습니다 — 택시·셔틀로 간격을 덮을 수 있습니다`);
    }
    if (s.borderline) {
      return G('borderline_travel', en
        ? `${where} ${item} gap ${e.gapMin} min · travel ${e.travelMin} min · buffer ${e.bufferMin} min — ${s.deficit} min short, borderline; leaving now might work — a person decides`
        : `${where} ${e.title} 간격 ${e.gapMin}분 · 이동 ${e.travelMin}분 · 여유 ${e.bufferMin}분 기준에 ${s.deficit}분 모자랍니다 — 경계 사례로 지금 출발하면 될 수도 있어 사람이 정합니다`);
    }
    return A('travel_shortfall', 'W2',
      en ? `${where} ${item} gap ${e.gapMin} min · travel ${e.travelMin} min · buffer ${s.slack} min (need ${e.bufferMin}) — ${s.deficit} min short`
        : `${where} ${e.title} 간격 ${e.gapMin}분 · 이동 ${e.travelMin}분 · 여유 ${s.slack}분(필요 ${e.bufferMin}분) — ${s.deficit}분 모자랍니다`,
      en ? `${item} — not enough travel time (${where})` : `${e.title} — 이동 시간 부족 (${where})`);
  }

  // 3) 금식 위반 (fasting)
  if (e.kind === 'fasting') {
    if (e.mealMin == null) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} has no meal scheduled inside the fasting window — nothing to do`
        : `${where} ${e.title} 금식 창 안에 예정된 식사가 없습니다 — 지금 할 일이 없습니다`);
    }
    if (!s.inWindow) {
      if (s.marginMin < 30) {
        return G('borderline_fasting', en
          ? `${where} ${item} meal ${hm(e.mealMin)} ends ${s.marginMin} min before the ${e.fastingHours}h fast starts at ${hm(s.fastingStart)} — borderline timing, a person checks`
          : `${where} ${e.title} 식사 ${hm(e.mealMin)}가 금식 시작 ${hm(s.fastingStart)}보다 ${s.marginMin}분 앞섭니다 — 경계 시각이라 사람이 확인합니다`);
      }
      return Q('within_range', 'Q1', en
        ? `${where} ${item} meal ${hm(e.mealMin)} leaves ${d1(s.mealToTestHours)}h before the test — the ${e.fastingHours}h fast is met`
        : `${where} ${e.title} 식사 ${hm(e.mealMin)} 후 검사까지 ${d1(s.mealToTestHours)}시간이 비어 금식 ${e.fastingHours}시간을 충족합니다`);
    }
    if (e.medAllowed) {
      return Q('fasting_allowed', 'Q9', en
        ? `${where} ${item} — a medication permitted with water during fasting — not a fasting violation`
        : `${where} ${e.title} 금식 중에도 물과 함께 허용되는 약입니다 — 금식 위반이 아닙니다`);
    }
    if (e.mealLight) {
      return G('borderline_fasting', en
        ? `${where} ${item} — a light meal at ${hm(e.mealMin)} may be allowed inside the ${e.fastingHours}h fast (test ${hm(e.testMin)}) — a person checks`
        : `${where} ${e.title} 금식 ${e.fastingHours}시간 창(${hm(s.fastingStart)}~)에 가벼운 식사 ${hm(e.mealMin)}가 있습니다 — 가벼운 식사는 허용될 수 있어 사람이 확인합니다`);
    }
    return A('fasting_conflict', 'W3',
      en ? `${where} ${item} test ${hm(e.testMin)} · ${e.fastingHours}h fast from ${hm(s.fastingStart)} · meal ${hm(e.mealMin)} — only ${d1(s.mealToTestHours)}h gap, ${d1(e.fastingHours - s.mealToTestHours)}h short`
        : `${where} ${e.title} 검사 ${hm(e.testMin)} · 금식 ${e.fastingHours}시간(${hm(s.fastingStart)}부터) · 식사 ${hm(e.mealMin)} — ${d1(s.mealToTestHours)}시간만 비어 ${d1(e.fastingHours - s.mealToTestHours)}시간 모자랍니다`,
      en ? `${item} — fasting conflict (${where})` : `${e.title} — 금식 위반 (${where})`);
  }

  // 4) 약 소진 임박 (med)
  if (e.kind === 'med') {
    if (e.prn || e.paused) {
      return Q('not_scheduled', 'Q10', en
        ? `${where} ${item} is ${e.paused ? 'a paused medication' : 'as-needed (prn)'} — not a regular refill item`
        : `${where} ${e.title} ${e.paused ? '중단된 약' : '필요시 복용(prn) 약'}입니다 — 정기 복약 소진 대상이 아닙니다`);
    }
    if (!s.daysShort) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} — ${e.remainingDays} days left against lead time ${e.leadDays} days — enough`
        : `${where} ${e.title} ${e.remainingDays}일 남아 리드타임 ${e.leadDays}일을 덮습니다 — 여분 충분`);
    }
    if (s.resupply) {
      const how = e.refillEtaDays != null && e.refillEtaDays <= e.remainingDays
        ? (en ? `refill arrives in ${e.refillEtaDays}d` : `리필 도착 ${e.refillEtaDays}일 뒤`)
        : (en ? `next visit in ${e.nextVisitDays}d renews it` : `다음 진료 ${e.nextVisitDays}일 뒤 처방 갱신`);
      return Q('resupply_scheduled', 'Q4', en
        ? `${where} ${item} — ${how}, before the ${e.remainingDays} days left run out`
        : `${where} ${e.title} — ${how}라 남은 ${e.remainingDays}일 전에 보충됩니다`);
    }
    if (s.borderline) {
      return G('borderline_refill', en
        ? `${where} ${item} — ${e.remainingDays} days left against lead time ${e.leadDays} days (one day short) — same-day dispensing may work, a person decides`
        : `${where} ${e.title} ${e.remainingDays}일 남아 리드타임 ${e.leadDays}일에 하루 모자랍니다 — 같은 날 조제가 가능할 수 있어 사람이 정합니다`);
    }
    return A('med_refill_due', 'W4',
      en ? `${where} ${item} — ${e.remainingDays} days left, refill lead time ${e.leadDays} days — ${s.deficitDays} days short`
        : `${where} ${e.title} ${e.remainingDays}일 남았는데 처방·조제 리드타임이 ${e.leadDays}일 — ${s.deficitDays}일 모자랍니다`,
      en ? `${item} — medication running out (${where})` : `${e.title} — 약 소진 임박 (${where})`);
  }

  // 5) 동행 공백 (companion)
  if (e.kind === 'companion') {
    if (!e.required) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} does not need a companion — nothing to do`
        : `${where} ${e.title} 동행이 필요 없는 일정입니다 — 지금 할 일이 없습니다`);
    }
    if (s.confirmed) {
      return Q('covered', 'Q5', en
        ? `${where} ${item} — ${e.compStatus === 'alternative' ? 'alternative companion assigned' : 'companion confirmed'}${e.companionName ? ` (${companionName(e.companionName, true)})` : ''}`
        : `${where} ${e.title} — ${e.compStatus === 'alternative' ? '대체 동행 배정' : '동행 확정'}${e.companionName ? `(${e.companionName})` : ''}으로 채워졌습니다`);
    }
    if (s.optionalCall) {
      return G('optional_companion', en
        ? `${where} ${item} at ${hm(e.startMin)} — a companion is recommended but not required and phone support is possible — a person decides`
        : `${where} ${e.title} ${hm(e.startMin)} — 동행이 권장되지만 필수는 아니고 전화 동행도 가능합니다 — 사람이 정합니다`);
    }
    return A('companion_gap', 'W5',
      en ? `${where} ${item} at ${hm(e.startMin)} needs a companion — ${e.compStatus === 'conflict' ? `${companionName(e.companionName, true) || 'caregiver'} has an overlapping schedule` : 'no one is assigned'}`
        : `${where} ${e.title} ${hm(e.startMin)} 동행이 꼭 필요한데 ${e.compStatus === 'conflict' ? `${e.companionName || '보호자'} 일정이 겹칩니다` : '배정된 동행이 없습니다'}`,
      en ? `${item} — companion gap (${where})` : `${e.title} — 동행 공백 (${where})`);
  }

  // 6) 약국 수령 시간 초과 (pickup)
  if (e.kind === 'pickup') {
    if (e.deliveryEtaDays != null) {
      return Q('resupply_scheduled', 'Q4', en
        ? `${where} ${item} — pharmacy delivery scheduled in ${e.deliveryEtaDays}d — no pickup needed`
        : `${where} ${e.title} 약국 배송이 ${e.deliveryEtaDays}일 뒤 예약되어 있습니다 — 직접 수령할 필요가 없습니다`);
    }
    if (e.differentPharmacy) {
      return Q('covered', 'Q5', en
        ? `${where} ${item} — another pharmacy (24h) is available instead`
        : `${where} ${e.title} 다른 약국(24시)을 이용할 수 있습니다 — 수령 가능`);
    }
    if (e.spike) {
      return Q('transient_spike', 'Q3', en
        ? `${where} ${item} is a one-day pharmacy queue spike — expected to clear tomorrow`
        : `${where} ${e.title} 약국 대기 일시 지연 스파이크입니다 — 내일 평소대로 돌아올 변동이라 지켜봅니다`);
    }
    if (!s.short) {
      return Q('within_range', 'Q1', en
        ? `${where} ${item} — ${s.slack} min of slack before the pharmacy closes (need ${e.bufferMin}) — enough`
        : `${where} ${e.title} 약국 마감까지 여유 ${s.slack}분(필요 ${e.bufferMin}분) — 충분합니다`);
    }
    return A('pharmacy_cutoff', 'W6',
      en ? `${where} ${item} — visit ends ${hm(e.visitEndMin)}, pharmacy closes ${hm(e.closeMin)}, pickup ${e.pickupMin} min → slack ${s.slack} min (need ${e.bufferMin}) — ${s.deficit} min short`
        : `${where} ${e.title} 진료 ${hm(e.visitEndMin)} 종료 · 약국 ${hm(e.closeMin)} 마감 · 수령 ${e.pickupMin}분 → 여유 ${s.slack}분(필요 ${e.bufferMin}분) — ${s.deficit}분 모자랍니다`,
      en ? `${item} — pharmacy closes too early (${where})` : `${e.title} — 약국 수령 시간 초과 (${where})`);
  }

  return Q('within_range', 'Q1', en ? `${where} ${item} — no signal` : `${where} ${e.title} — 판단할 신호가 없습니다`);
}

export function priorityOf(sc, event, sig, cls, lang = 'ko') {
  const en = lang === 'en';
  const reasons = [];
  let level = 'low';
  if (cls.disposition === 'alert' && cls.reasonType !== 'gray') {
    level = ALERT_HIGH.has(cls.reasonType) ? 'high' : 'medium';
    const label = (en ? REASON_LABELS_EN : REASON_LABELS)[cls.reasonType] || cls.reasonType;
    reasons.push(en ? `${label} — ${cls.confidence === 'high' ? 'reschedule needed now' : 'check needed'}` : `${label} — ${cls.confidence === 'high' ? '지금 재조율 필요' : '확인 필요'}`);
  } else if (cls.reasonType === 'gray') {
    reasons.push((en ? GRAY_LABELS_EN : GRAY_LABELS)[cls.grayClass] || cls.grayClass);
  } else {
    reasons.push((en ? QUIET_LABELS_EN : QUIET_LABELS)[cls.quietClass] || cls.quietClass);
  }
  return { level, reasons };
}

// ───────────────────────────── 연쇄 재조율 계획 (승인하면 실행 목록에 담김) ─────────────────────────────

/** 승인하면 실행할 연쇄 재조율 계획 — 병원·캘린더를 자동으로 바꾸지 않는다 */
export function buildProposal(f, sc, lang = 'ko') {
  const e = f.evidence.event;
  const s = f.evidence.signals;
  if (!e) return null;
  const en = lang === 'en';

  if (f.reasonType === 'gray') {
    const gray = {
      borderline_travel: {
        action: 'review_travel', label: en ? 'Human review — borderline travel slack' : '사람 확인 — 경계 이동 여유',
        before: en ? `Gap ${e.gapMin} min · travel ${e.travelMin} min · buffer ${e.bufferMin} min → ${s.slack != null ? (e.gapMin - e.travelMin) : ''} min slack, ${Math.max(0, e.bufferMin - (e.gapMin - e.travelMin))} min short`
          : `간격 ${e.gapMin}분 · 이동 ${e.travelMin}분 · 여유 ${e.bufferMin}분 기준에 ${Math.max(0, e.bufferMin - (e.gapMin - e.travelMin))}분 모자람`,
        after: en ? 'Leave slightly early or keep as is — a person decides' : '조금 일찍 출발하거나 그대로 진행 — 사람이 결정',
        note: en ? 'Leaving now might still make it' : '지금 출발하면 도착할 수도 있는 경계 여유입니다',
        verify: en ? 'Check the route and departure time' : '이동 경로·출발 시각 확인',
      },
      borderline_fasting: {
        action: 'review_fasting', label: en ? 'Human review — borderline fasting' : '사람 확인 — 금식 경계',
        before: en ? `Test ${hm(e.testMin)} · ${e.fastingHours}h fast from ${hm(e.testMin - e.fastingHours * 60)} · meal ${hm(e.mealMin)}`
          : `검사 ${hm(e.testMin)} · 금식 ${e.fastingHours}시간(${hm(e.testMin - e.fastingHours * 60)}부터) · 식사 ${hm(e.mealMin)}`,
        after: en ? 'Check whether a light meal or tight timing is allowed — a person decides' : '가벼운 식사·경계 시각 허용 여부를 확인 — 사람이 결정',
        note: en ? 'A light meal may be within what the lab allows' : '가벼운 식사는 검사실 허용 범위일 수 있습니다',
        verify: en ? 'Ask the lab about fasting tolerance' : '검사실에 금식 허용 범위 확인',
      },
      borderline_refill: {
        action: 'review_refill', label: en ? 'Human review — borderline refill' : '사람 확인 — 약 여분 경계',
        before: en ? `${e.remainingDays} days left · lead time ${e.leadDays} days (one day short)` : `남은 약 ${e.remainingDays}일 · 리드타임 ${e.leadDays}일 (하루 부족)`,
        after: en ? 'Ask for same-day dispensing or keep the current refill date — a person decides' : '당일 조제를 문의하거나 현행 리필 일정 유지 — 사람이 결정',
        note: en ? 'Same-day dispensing may work for a one-day difference' : '하루 차이라 같은 날 조제가 가능할 수 있습니다',
        verify: en ? 'Check pharmacy same-day dispensing' : '약국 당일 조제 가능 여부 확인',
      },
      optional_companion: {
        action: 'review_companion', label: en ? 'Human review — optional or phone companion' : '사람 확인 — 선택·전화 동행',
        before: en ? `${hm(e.startMin)} ${titleName(e.title, true)} · companion recommended, not required${e.phoneOk ? ' · phone support possible' : ''}`
          : `${hm(e.startMin)} ${e.title} · 동행 권장(필수 아님)${e.phoneOk ? ' · 전화 동행 가능' : ''}`,
        after: en ? 'Send a phone companion or assign a person, or leave as is — a person decides' : '전화 동행·동행자 배정 여부 결정, 그대로 둘 수도 있음 — 사람이 결정',
        note: en ? 'Not required — phone support is possible' : '필수가 아니고 전화 동행이 가능합니다',
        verify: en ? 'Confirm the appointment does not require an in-person companion' : '당일 대면 동행 필수 여부 확인',
      },
    }[f.grayClass];
    const g = gray || {
      action: 'review', label: en ? 'Human review' : '사람 확인',
      before: en ? titleName(e.title, true) : (e.note || e.title),
      after: en ? 'A person checks it' : '사람이 확인합니다', note: '', verify: en ? 'Check the source reading' : '원본 일정 확인',
    };
    return {
      action: g.action, actionLabel: g.label, before: g.before, after: g.after, changed: true,
      note: g.note, verify: g.verify, tentative: true,
    };
  }
  if (f.reasonType === 'double_booking') {
    const endMin = e.startMin + e.durationMin;
    const newStart = endMin + 10;
    const tname = en ? titleName(e.title, true) : e.title;
    return {
      action: 'reschedule', actionLabel: en ? 'Reschedule one visit — approval' : '예약 한쪽 시간 이동 승인 요청',
      before: en ? `${hm(e.startMin)} ${tname} (${e.durationMin} min) ↔ ${e.overlapWithEn} · ${e.overlapMin} min overlap`
        : `${hm(e.startMin)} ${e.title}(${e.durationMin}분) ↔ ${e.overlapWith} · ${e.overlapMin}분 겹침`,
      after: en ? `Move ${tname} to ${hm(newStart)} (after ${hm(endMin)} + 10 min travel) → overlap 0 min`
        : `${e.title} 시간을 ${hm(newStart)}로 이동 승인 (${hm(endMin)} 종료 + 이동·여유 10분) → 겹침 0분`,
      changed: true,
      note: en ? `${e.overlapWithEn} overlaps by ${e.overlapMin} min — filling the gap with the next free slot`
        : `${e.overlapWith} 일정과 ${e.overlapMin}분 겹침 — 빈 시간 ${hm(newStart)}로 공백을 메웁니다`,
      verify: en ? 'Confirm the new time with the clinic · check the calendar reflects it' : '병원·검사실에 새 시간 확인 · 캘린더 반영 확인',
      tentative: false,
    };
  }
  if (f.reasonType === 'travel_shortfall') {
    const slack = e.gapMin - e.travelMin;
    const deficit = Math.max(0, e.bufferMin - slack);
    return {
      action: 'adjust_travel', actionLabel: en ? 'Depart earlier / shift next visit — approval' : '출발 앞당김·다음 일정 조정 승인 요청',
      before: en ? `Gap ${e.gapMin} min · travel ${e.travelMin} min · slack ${slack} min (need ${e.bufferMin}) — ${deficit} min short`
        : `간격 ${e.gapMin}분 · 이동 ${e.travelMin}분 · 여유 ${slack}분(필요 ${e.bufferMin}분) — ${deficit}분 부족`,
      after: en ? `Leave ${deficit} min earlier or move the next visit to ${hm(e.startMin + deficit)} → buffer ${e.bufferMin} min secured`
        : `출발을 ${deficit}분 앞당기거나 다음 일정을 ${hm((e.startMin || 0) + deficit)}로 이동 승인 → 여유 ${e.bufferMin}분 확보`,
      changed: true,
      note: en ? `Travel ${e.travelMin} + buffer ${e.bufferMin} = ${e.travelMin + e.bufferMin} min needed, gap ${e.gapMin} min`
        : `필요 이동 ${e.travelMin}분 + 여유 ${e.bufferMin}분 = ${e.travelMin + e.bufferMin}분 · 현재 간격 ${e.gapMin}분`,
      verify: en ? 'Check the route and traffic · confirm the changed appointment time' : '이동 경로·교통 상황 확인 · 앞뒤 예약 시간 변경 확인',
      tentative: false,
    };
  }
  if (f.reasonType === 'fasting_conflict') {
    const fastingStart = e.testMin - e.fastingHours * 60;
    const shortBy = d1(e.fastingHours - (e.testMin - (e.mealMin > e.testMin ? e.mealMin - 1440 : e.mealMin)) / 60);
    const mealBefore = fastingStart - 60;
    const movedTest = e.mealMin + e.fastingHours * 60;
    return {
      action: 'shift_meal', actionLabel: en ? 'Move the meal or the test — approval' : '식사·검사 시간 조정 승인 요청',
      before: en ? `Test ${hm(e.testMin)} · ${e.fastingHours}h fast from ${hm(fastingStart)} · meal ${hm(e.mealMin)} — ${shortBy}h short`
        : `검사 ${hm(e.testMin)} · 금식 ${e.fastingHours}시간(${hm(fastingStart)}부터) · 식사 ${hm(e.mealMin)} — ${shortBy}시간 부족`,
      after: en ? `Move the meal before ${hm(mealBefore)} or move the test to ${hm(movedTest)} → ${e.fastingHours}h fast secured`
        : `식사를 ${hm(mealBefore)} 이전으로 옮기거나 검사를 ${hm(movedTest)}로 변경 승인 → 금식 ${e.fastingHours}시간 확보`,
      changed: true,
      note: en ? `Fasting starts ${hm(fastingStart)}; meal ${hm(e.mealMin)} sits inside the window`
        : `금식 시작 ${hm(fastingStart)} · 식사 ${hm(e.mealMin)}가 금식 창 안에 있습니다`,
      verify: en ? 'Confirm the fasting window with the lab · update meal and test times' : '검사실에 금식 시간 확인 · 식사·검사 시간 조정 후 반영',
      tentative: false,
    };
  }
  if (f.reasonType === 'med_refill_due') {
    return {
      action: 'refill', actionLabel: en ? 'Refill / prescription call — approval' : '처방 문의·조제 예약 승인 요청',
      before: en ? `${e.remainingDays} days left · prescription + dispensing lead time ${e.leadDays} days — ${s.deficitDays} days short`
        : `남은 약 ${e.remainingDays}일 · 처방·조제 리드타임 ${e.leadDays}일 — ${s.deficitDays}일 부족`,
      after: en ? `Call the clinic today + book dispensing → collect within ${e.remainingDays} days (urgent) or add a visit`
        : `오늘 병원에 처방 문의 + 약국 조제 예약 승인 → ${e.remainingDays}일 안에 수령 또는 다음 진료 일정 추가`,
      changed: true,
      note: en ? `Lead time ${e.leadDays}d − remaining ${e.remainingDays}d = ${s.deficitDays}d${e.nextVisitDays != null ? ` · next visit in ${e.nextVisitDays}d` : ''}`
        : `리드타임 ${e.leadDays}일 − 잔여 ${e.remainingDays}일 = ${s.deficitDays}일${e.nextVisitDays != null ? ` · 다음 진료 ${e.nextVisitDays}일` : ''}`,
      verify: en ? 'Check the clinic prescription request and pharmacy dispensing' : '병원 처방 접수·약국 조제 완료 확인',
      tentative: false,
    };
  }
  if (f.reasonType === 'companion_gap') {
    const conflict = e.compStatus === 'conflict';
    const tname = en ? titleName(e.title, true) : e.title;
    const cname = en ? companionName(e.companionName, true) : e.companionName;
    return {
      action: 'assign_companion', actionLabel: en ? 'Assign companion / adjust caregiver — approval' : '대체 동행 배정·보호자 일정 조정 승인 요청',
      before: en ? `${hm(e.startMin)} ${tname} · companion required · ${conflict ? `${cname || 'caregiver'} overlaps` : 'no one assigned'}`
        : `${hm(e.startMin)} ${e.title} · 동행 필수 · ${conflict ? `${cname || '보호자'} 일정 겹침` : '배정 없음'}`,
      after: en ? 'Assign an alternative companion (care worker) or adjust the caregiver schedule → companion confirmed'
        : '대체 동행(요양보호사 등) 배정 또는 보호자 일정 조정 승인 → 동행 확정',
      changed: true,
      note: en ? 'A required companion slot is currently empty' : '필수 동행 시간대가 지금 비어 있습니다',
      verify: en ? 'Confirm with the companion · check the day-of escort' : '동행자 확정 연락·당일 동행 확인',
      tentative: false,
    };
  }
  if (f.reasonType === 'pharmacy_cutoff') {
    const slack = e.closeMin - e.visitEndMin - e.pickupMin;
    const deficit = Math.max(0, e.bufferMin - slack);
    const nextOpen = 10 * 60;
    return {
      action: 'reschedule_pickup', actionLabel: en ? 'Send prescription ahead / next-day pickup — approval' : '처방전 선송부·다음 날 수령 승인 요청',
      before: en ? `Visit ends ${hm(e.visitEndMin)} · pharmacy closes ${hm(e.closeMin)} · pickup ${e.pickupMin} min → slack ${slack} min (need ${e.bufferMin})`
        : `진료 ${hm(e.visitEndMin)} 종료 · 약국 ${hm(e.closeMin)} 마감 · 수령 ${e.pickupMin}분 → 여유 ${slack}분(필요 ${e.bufferMin}분)`,
      after: en ? `Send the prescription ahead + pick up next day ${hm(nextOpen)} or request delivery → no gap in medication`
        : `처방전을 약국에 먼저 송부 + 다음 날 ${hm(nextOpen)} 수령 또는 배송 요청 승인 → 복약 공백 없음`,
      changed: true,
      note: en ? `Closing time ${e.closeMin - e.visitEndMin} min − pickup ${e.pickupMin} min = ${slack} min slack, ${deficit} min short`
        : `마감까지 ${e.closeMin - e.visitEndMin}분 − 수령 ${e.pickupMin}분 = 여유 ${slack}분 · ${deficit}분 부족`,
      verify: en ? 'Check the pharmacy received the prescription and the pickup time' : '약국에 처방전 접수·수령 시간 확인',
      tentative: false,
    };
  }
  return null;
}

// ───────────────────────────── 규칙 매칭 ─────────────────────────────

export function ruleMatches(rule, finding, scenarioId) {
  const s = rule.scope || {};
  if (s.scenarioId && s.scenarioId !== scenarioId) return false;
  if (s.reasonType && s.reasonType !== finding.reasonType) return false;
  if (s.grayClass && s.grayClass !== (finding.grayClass || null)) return false;
  if (s.eventId && s.eventId !== finding.eventId) return false;
  if (s.sigSq && squeeze(finding.item || '') !== s.sigSq) return false;
  return true;
}

export function kindLabel(kind, lang = 'ko') {
  if (lang === 'en') return { visit: 'visit', travel: 'travel', fasting: 'fasting test', med: 'medication', companion: 'companion', pickup: 'pharmacy pickup' }[kind] || kind;
  return { visit: '진료·검사', travel: '이동', fasting: '금식·검사', med: '복약·처방', companion: '동행', pickup: '약국 수령' }[kind] || kind;
}

const MONITORS = [
  { id: 'M1', name: '일정 겹침 감시', kind: 'visit', rule: '같은 환자 두 예약의 겹침 > 0분' },
  { id: 'M2', name: '이동 여유 감시', kind: 'travel', rule: '간격 − 이동 시간 < 필요 여유' },
  { id: 'M3', name: '금식 창 감시', kind: 'fasting', rule: '식사 시각이 검사 금식 창(검사 − 금식 시간) 안' },
  { id: 'M4', name: '복약 소진 감시', kind: 'med', rule: '남은 일수 < 처방·조제 리드타임' },
  { id: 'M5', name: '동행 공백 감시', kind: 'companion', rule: '동행 필수인데 배정 없음·일정 겹침' },
  { id: 'M6', name: '약국 수령 감시', kind: 'pickup', rule: '마감 − 진료 종료 − 수령 시간 < 필요 여유' },
];

// ───────────────────────────── 메인 ─────────────────────────────

export function analyzeSnapshot(input, opts = {}) {
  const started = now();
  const lang = opts.lang === 'en' ? 'en' : 'ko';
  const en = lang === 'en';
  const src = input || {};
  const id = src.id || 'adhoc';
  const title = src.title || '';
  const patient = nfc(src.patient || '');
  const date = nfc(src.date || '');
  const summary = en ? nfc(src.summaryEn || src.summary || '') : nfc(src.summary || '');
  const rules = (opts.rules || []).filter((r) => r && r.status !== 'blocked');
  const trace = [];
  let seq = 0;
  const step = (tool, label, detail, data, ms) => {
    trace.push({ seq: ++seq, tool, label, detail, data, ms: round(ms || 0) });
  };

  // 1) 돌봄 일정 스냅샷 정규화
  const t = now();
  const events = (Array.isArray(src.events) ? src.events : []).map(normalizeEvent);
  const sc = { id, title, patient, date, summary, events, mustAlert: src.mustAlert || [] };
  const places = [...new Set(events.map((e) => e.place))];
  const kindCount = {};
  events.forEach((e) => { kindCount[e.kind] = (kindCount[e.kind] || 0) + 1; });
  {
    step('normalize_snapshot',
      en ? 'Normalise care schedule snapshot' : '돌봄 일정 스냅샷 정규화',
      en
        ? `${patientName(patient, true) || 'Patient'} · ${date || 'today'} · ${places.length} place(s) (${places.map((c) => placeName(c, true)).join(', ')}) · ${events.length} schedule items${summary ? ` — ${summary}` : ''}`
        : `${patient || '환자'} · ${date || '오늘'} · 장소 ${places.length}곳(${places.join(', ')}) · 일정 이벤트 ${events.length}건${summary ? ` — ${summary}` : ''}`,
      {
        patient: en ? patientName(patient, true) : patient,
        date, places: en ? places.map((c) => placeName(c, true)) : places, summary, kindCount,
        events: events.map((e) => ({ id: e.id, patient: patientName(e.patient, en), place: placeName(e.place, en), title: titleName(e.title, en), code: e.code, kind: e.kind, status: e.status })),
      }, now() - t);
  }

  // 2) 일정 이벤트 → 유형별 파싱
  {
    const t2 = now();
    const byType = {};
    events.forEach((e) => { byType[e.kind] = (byType[e.kind] || 0) + 1; });
    step('parse_events',
      en ? 'Parse schedule items by type' : '일정 항목 → 유형별 파싱',
      en
        ? `${events.length} items — ${Object.entries(byType).map(([k, v]) => `${kindLabel(k, 'en')} ${v}`).join(' · ') || 'none'}`
        : `항목 ${events.length}건 — ${Object.entries(byType).map(([k, v]) => `${kindLabel(k)} ${v}`).join(' · ') || '없음'}`,
      {
        events: events.map((e) => ({
          id: e.id, patient: patientName(e.patient, en), place: placeName(e.place, en), title: titleName(e.title, en), code: e.code, kind: e.kind,
          status: e.status, threshold: e.threshold, note: en ? '' : e.note,
        })),
        byType,
      }, now() - t2);
  }

  // 3) 일정 이벤트 ↔ 감시 규칙 매칭
  const signals = events.map((e) => deriveSignals(sc, e));
  {
    const t3 = now();
    const rows = events.map((e, i) => {
      const s = signals[i];
      return {
        eventId: e.id, patient: patientName(e.patient, en), place: placeName(e.place, en), title: titleName(e.title, en), kind: e.kind,
        signal: s.kind === 'visit' ? 'overlap' : s.kind === 'travel' ? 'travel_slack' : s.kind === 'fasting' ? 'fasting_window' : s.kind === 'med' ? 'refill' : s.kind === 'companion' ? 'companion' : 'pickup_slack',
        overlapMin: s.kind === 'visit' ? e.overlapMin : undefined,
        slack: (s.kind === 'travel' || s.kind === 'pickup') ? s.slack : undefined,
      };
    });
    const c = { visit: 0, travel: 0, fasting: 0, med: 0, companion: 0, pickup: 0 };
    rows.forEach((r) => { c[r.kind] = (c[r.kind] || 0) + 1; });
    step('match_monitors',
      en ? 'Match items to monitors and thresholds' : '일정 항목 ↔ 감시 규칙·임계 매칭',
      en
        ? `overlap monitor ${c.visit} · travel slack ${c.travel} · fasting window ${c.fasting} · refill ${c.med} · companion ${c.companion} · pharmacy pickup ${c.pickup} — monitors applied to ${events.length} items`
        : `일정 겹침 감시 ${c.visit} · 이동 여유 ${c.travel} · 금식 창 ${c.fasting} · 복약 소진 ${c.med} · 동행 ${c.companion} · 약국 수령 ${c.pickup} — 항목 ${events.length}건에 감시 규칙 적용`,
      { monitors: MONITORS, matched: rows }, now() - t3);
  }

  // 4) 겹침·이동 여유·금식 창·약 잔여·동행·약국 여유 신호 추출
  {
    const t4 = now();
    const count = (k) => signals.filter((s) => s[k]).length;
    const rows = events.map((e, i) => {
      const s = signals[i];
      return {
        eventId: e.id, patient: patientName(e.patient, en), place: placeName(e.place, en), title: titleName(e.title, en), kind: e.kind,
        threshold: e.threshold, status: e.status,
        overlapMin: s.kind === 'visit' ? e.overlapMin : undefined,
        short: s.short === undefined ? undefined : !!s.short,
        deficit: s.deficit == null ? undefined : round1(s.deficit),
        slack: s.slack == null ? undefined : round1(s.slack),
        inWindow: s.inWindow,
        marginMin: s.marginMin == null ? undefined : round1(s.marginMin),
        daysShort: s.daysShort,
        deficitDays: s.deficitDays == null ? undefined : s.deficitDays,
        resupply: s.resupply,
        gap: s.gap, optionalCall: s.optionalCall,
        borderline: s.borderline,
        spike: e.spike, telemedicine: e.telemedicine, transportArranged: e.transportArranged,
        mealLight: e.mealLight, medAllowed: e.medAllowed, prn: e.prn, paused: e.paused,
        deliveryEtaDays: e.deliveryEtaDays, differentPharmacy: e.differentPharmacy, phoneOk: e.phoneOk,
      };
    });
    step('extract_signals',
      en ? 'Extract overlap, travel, fasting, refill, companion and pickup signals' : '겹침·이동 여유·금식 창·약 잔여·동행·약국 여유 신호 추출',
      en
        ? `overlap ${count('overlap')} · travel short ${count('short')} · meal inside fasting window ${count('inWindow')} · refill short ${count('daysShort')} · companion gap ${count('gap')} · borderline ${count('borderline')} · one-day spikes ${events.filter((e) => e.spike).length} · cancelled/rescheduled ${events.filter((e) => e.status !== 'active').length}`
        : `겹침 ${count('overlap')} · 이동·수령 부족 ${count('short')} · 금식 창 안 식사 ${count('inWindow')} · 약 소진 부족 ${count('daysShort')} · 동행 공백 ${count('gap')} · 경계 사례 ${count('borderline')} · 일시 스파이크 ${events.filter((e) => e.spike).length} · 취소·조정 ${events.filter((e) => e.status !== 'active').length}`,
      { signals: rows }, now() - t4);
  }

  // 5) 재조율 시급도 평가
  {
    const t5 = now();
    const rows = events.map((e, i) => {
      const s = signals[i];
      let level = 'none';
      if (s.kind === 'visit' && s.overlap) level = 'high';
      else if (s.kind === 'travel' && s.short) level = 'high';
      else if (s.kind === 'fasting' && s.inWindow) level = 'high';
      else if (s.kind === 'med' && s.daysShort) level = 'high';
      else if (s.kind === 'companion' && s.gap) level = 'high';
      else if (s.kind === 'pickup' && s.short) level = 'medium';
      return {
        eventId: e.id, patient: patientName(e.patient, en), place: placeName(e.place, en), title: titleName(e.title, en), kind: e.kind, level,
        reason: en
          ? (s.kind === 'visit' ? (s.overlap ? `overlaps by ${e.overlapMin} min` : 'no overlap')
            : s.kind === 'travel' ? (s.short ? `slack ${s.slack} min < buffer ${e.bufferMin}` : `slack ${s.slack} min ≥ buffer`)
              : s.kind === 'fasting' ? (s.inWindow ? `meal inside fasting window (margin ${round1(s.marginMin)} min)` : `meal outside window (margin ${round1(s.marginMin)} min)`)
                : s.kind === 'med' ? (s.daysShort ? `${e.remainingDays}d < lead ${e.leadDays}d` : `${e.remainingDays}d ≥ lead ${e.leadDays}d`)
                  : s.kind === 'companion' ? (s.gap ? `companion ${e.compStatus}` : (e.required ? 'companion covered' : 'companion not required'))
                    : s.kind === 'pickup' ? (s.short ? `slack ${s.slack} min < buffer ${e.bufferMin}` : `slack ${s.slack} min ≥ buffer`) : '-')
          : (s.kind === 'visit' ? (s.overlap ? `${e.overlapMin}분 겹침` : '겹침 없음')
            : s.kind === 'travel' ? (s.short ? `여유 ${s.slack}분 < 기준 ${e.bufferMin}분` : `여유 ${s.slack}분 ≥ 기준`)
              : s.kind === 'fasting' ? (s.inWindow ? `식사가 금식 창 안 (여유 ${round1(s.marginMin)}분)` : `식사가 금식 창 밖 (여유 ${round1(s.marginMin)}분)`)
                : s.kind === 'med' ? (s.daysShort ? `${e.remainingDays}일 < 리드타임 ${e.leadDays}일` : `${e.remainingDays}일 ≥ 리드타임 ${e.leadDays}일`)
                  : s.kind === 'companion' ? (s.gap ? `동행 없음·겹침(${e.compStatus})` : (e.required ? '동행 확보' : '동행 불필요'))
                    : s.kind === 'pickup' ? (s.short ? `여유 ${s.slack}분 < 기준 ${e.bufferMin}분` : `여유 ${s.slack}분 ≥ 기준`) : '-'),
      };
    });
    const c = { high: 0, medium: 0, none: 0 };
    rows.forEach((r) => { c[r.level] = (c[r.level] || 0) + 1; });
    step('assess_risk',
      en ? 'Assess time-to-impact and severity' : '재조율 시급도·심각도 평가',
      en ? `actionable ${c.high + c.medium} (high ${c.high} · medium ${c.medium}) · no impact ${c.none}`
        : `긴급 ${c.high + c.medium}건 (높음 ${c.high} · 중간 ${c.medium}) · 영향 없음 ${c.none}건`,
      { levels: c, events: rows }, now() - t5);
  }

  // 6) 런북 매칭 → 7) Quiet vs Alert 분류
  const clsByEvent = events.map((e, i) => classifyEvent(sc, e, i, signals[i], lang));
  const findings = [];
  let findingSeq = 0;
  {
    const t6 = now();
    const hits = [];
    events.forEach((e, i) => {
      const cls = clsByEvent[i];
      const s = signals[i];
      const isAlert = cls.disposition === 'alert';
      const path = walkStates(['normalized', 'parsed', 'matched', 'signalized', 'scored', 'triaged', 'policy_checked', isAlert ? 'alert_pending' : 'closed']);
      const pri = priorityOf(sc, e, s, cls, lang);
      const f = {
        id: `F-${String(++findingSeq).padStart(2, '0')}`,
        eventId: e.id,
        patient: e.patient,
        patientLabel: patientName(e.patient, en),
        place: e.place,
        placeLabel: placeName(e.place, en),
        item: e.title,
        itemLabel: titleName(e.title, en),
        code: e.code,
        kind: e.kind,
        reasonType: isAlert ? cls.reasonType : null,
        grayClass: isAlert && cls.reasonType === 'gray' ? cls.grayClass : null,
        quietClass: isAlert ? null : cls.quietClass,
        runbookId: cls.runbookId,
        disposition: cls.disposition,
        confidence: cls.confidence,
        hitl: isAlert,
        decision: isAlert ? 'pending' : null,
        ruleId: null,
        quietReason: isAlert ? null : ((en ? QUIET_REASONS_EN : QUIET_REASONS)[cls.quietClass] || cls.quietClass),
        title: cls.title,
        detail: cls.detail,
        quote: `${e.title} ${e.code} @ ${e.place}`,
        proposal: null,
        priority: pri,
        evidence: {
          patient, date,
          event: {
            id: e.id, kind: e.kind, patient: e.patient, patientLabel: patientName(e.patient, en),
            place: e.place, placeLabel: placeName(e.place, en), title: e.title, itemLabel: titleName(e.title, en),
            code: e.code, status: e.status,
            startMin: e.startMin, durationMin: e.durationMin, overlapMin: e.overlapMin, overlapWith: e.overlapWith, overlapWithEn: e.overlapWithEn, telemedicine: e.telemedicine,
            gapMin: e.gapMin, travelMin: e.travelMin, bufferMin: e.bufferMin, spike: e.spike, transportArranged: e.transportArranged,
            testMin: e.testMin, fastingHours: e.fastingHours, mealMin: e.mealMin, mealLight: e.mealLight, medAllowed: e.medAllowed,
            remainingDays: e.remainingDays, leadDays: e.leadDays, refillEtaDays: e.refillEtaDays, nextVisitDays: e.nextVisitDays, prn: e.prn, paused: e.paused,
            required: e.required, compStatus: e.compStatus, companionName: e.companionName, phoneOk: e.phoneOk,
            visitEndMin: e.visitEndMin, closeMin: e.closeMin, pickupMin: e.pickupMin, deliveryEtaDays: e.deliveryEtaDays, differentPharmacy: e.differentPharmacy,
            threshold: e.threshold, note: en ? '' : e.note,
          },
          signals: {
            overlap: s.overlap === undefined ? null : !!s.overlap,
            slack: s.slack == null ? null : round1(s.slack),
            deficit: s.deficit == null ? null : round1(s.deficit),
            short: s.short === undefined ? null : !!s.short,
            borderline: s.borderline === undefined ? null : !!s.borderline,
            fastingStart: s.fastingStart == null ? null : s.fastingStart,
            marginMin: s.marginMin == null ? null : round1(s.marginMin),
            inWindow: s.inWindow === undefined ? null : !!s.inWindow,
            mealToTestHours: s.mealToTestHours == null ? null : round1(s.mealToTestHours),
            daysShort: s.daysShort === undefined ? null : !!s.daysShort,
            deficitDays: s.deficitDays == null ? null : s.deficitDays,
            resupply: s.resupply === undefined ? null : !!s.resupply,
            gap: s.gap === undefined ? null : !!s.gap,
            optionalCall: s.optionalCall === undefined ? null : !!s.optionalCall,
          },
        },
        states: path,
        state: path[path.length - 1],
      };
      if (isAlert) f.proposal = buildProposal(f, sc, lang);
      findings.push(f);
      hits.push({ eventId: e.id, ruleId: cls.runbookId, disposition: cls.disposition, reasonType: f.reasonType, quietClass: f.quietClass, grayClass: f.grayClass });
    });
    const rc = {};
    hits.forEach((h) => { rc[h.ruleId] = (rc[h.ruleId] || 0) + 1; });
    step('match_runbook',
      en ? 'Match runbook rules' : '런북 규칙 매칭',
      en ? `${Object.keys(rc).length} of ${RUNBOOK.length} runbook rules matched — ${Object.entries(rc).map(([k, v]) => `${k} ${v}`).join(' · ') || 'none'}`
        : `런북 ${RUNBOOK.length}종 중 ${Object.keys(rc).length}종 적중 — ${Object.entries(rc).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}`,
      { hits, runbook: RUNBOOK.map((r) => ({ id: r.id, name: r.name, kind: r.kind })) }, now() - t6);
  }
  {
    const t7 = now();
    const alerts = findings.filter((f) => f.disposition === 'alert');
    const quies = findings.filter((f) => f.disposition === 'quiet');
    const byReason = {};
    alerts.forEach((f) => { byReason[f.reasonType] = (byReason[f.reasonType] || 0) + 1; });
    const byQuiet = {};
    quies.forEach((f) => { byQuiet[f.quietClass] = (byQuiet[f.quietClass] || 0) + 1; });
    const QL = en ? QUIET_LABELS_EN : QUIET_LABELS;
    step('classify_event',
      en ? 'Quiet vs Alert classification' : 'Quiet vs Alert 분류',
      en
        ? `${alerts.length} alert candidate(s) (urgent ${alerts.filter((f) => f.reasonType !== 'gray').length} · judgment call ${alerts.filter((f) => f.reasonType === 'gray').length}) · ${quies.length} quietly passed (${Object.entries(byQuiet).map(([k, v]) => `${QL[k] || k} ${v}`).join(' · ') || 'none'})`
        : `알림 후보 ${alerts.length}건(긴급 ${alerts.filter((f) => f.reasonType !== 'gray').length} · 판단 갈림 ${alerts.filter((f) => f.reasonType === 'gray').length}) · 조용히 통과 ${quies.length}건(${Object.entries(byQuiet).map(([k, v]) => `${QUIET_LABELS[k] || k} ${v}`).join(' · ') || '없음'})`,
      {
        alerts: alerts.map((f) => ({ id: f.id, eventId: f.eventId, patient: f.patientLabel, place: f.placeLabel, item: f.itemLabel, reasonType: f.reasonType, grayClass: f.grayClass, runbookId: f.runbookId, where: loc(f.placeLabel, f.code) })),
        quiet: quies.map((f) => ({ id: f.id, eventId: f.eventId, item: f.itemLabel, quietClass: f.quietClass, runbookId: f.runbookId })),
        byReason, byQuiet,
      }, now() - t7);
  }

  // 8) 학습 규칙 적용
  {
    const t8 = now();
    const hits = [];
    for (const f of findings) {
      if (f.disposition !== 'alert') continue;
      for (const rule of rules) {
        if (!ruleMatches(rule, f, id)) continue;
        f.disposition = 'quiet';
        f.ruleId = rule.id;
        f.hitl = false;
        f.decision = null;
        f.confidence = null;
        f.quietReason = en ? `Learned rule ${rule.id} — ${rule.reasonTextEn || rule.reasonText}` : `학습 규칙 ${rule.id} — ${rule.reasonText}`;
        f.state = 'closed';
        f.states = walkStates(['normalized', 'parsed', 'matched', 'signalized', 'scored', 'triaged', 'policy_checked', 'closed']);
        hits.push({ findingId: f.id, eventId: f.eventId, ruleId: rule.id, reason: rule.reasonText, item: f.itemLabel });
        break;
      }
    }
    const quietN = findings.filter((f) => f.disposition === 'quiet').length;
    step('apply_policy',
      en ? 'Apply learned rules' : '학습 규칙 적용',
      en ? `${rules.length} active rule(s), ${hits.length} applied — ${quietN} quiet · ${findings.length - quietN} alerts left`
        : `활성 규칙 ${rules.length}건 중 적용 ${hits.length}건 — 조용히 ${quietN} · 남은 알림 ${findings.length - quietN}`,
      { activeRules: rules.map((r) => ({ id: r.id, reason: en ? (r.reasonTextEn || r.reasonText) : r.reasonText, scope: r.scope })), hits }, now() - t8);
  }

  // 9) HITL 승인 요청 — 연쇄 재조율 계획을 붙여 사람에게
  const alerts = findings.filter((f) => f.disposition === 'alert');
  const quies = findings.filter((f) => f.disposition === 'quiet');
  {
    const t9 = now();
    const gray = alerts.filter((f) => f.reasonType === 'gray').length;
    const actionable = alerts.filter((f) => f.proposal && f.proposal.changed && !f.proposal.tentative).length;
    step('escalate_hitl',
      en ? 'Escalate to human approval (HITL)' : '사람 승인 요청(HITL)',
      en
        ? (alerts.length
          ? `${alerts.length} reschedule plan(s) awaiting approval (urgent ${alerts.length - gray} · judgment call ${gray} · actionable ${actionable})`
          : 'No alerts — nothing to reschedule today')
        : (alerts.length
          ? `재조율 승인 요청 ${alerts.length}건 (긴급 ${alerts.length - gray} · 판단 갈림 ${gray} · 실행 대기 ${actionable})`
          : '알림 없음 — 지금 재조율할 것이 없는 하루'),
      {
        pending: alerts.map((f) => ({
          id: f.id, eventId: f.eventId, patient: f.patientLabel, place: f.placeLabel, item: f.itemLabel, title: f.title, reasonType: f.reasonType,
          confidence: f.confidence, where: loc(f.placeLabel, f.code), proposal: f.proposal,
        })),
        closed: quies.map((f) => ({ id: f.id, eventId: f.eventId, quietClass: f.quietClass, ruleId: f.ruleId || null })),
        approvalsApply: en
          ? 'No automatic clinic or calendar change — only items a person approves go on the execution list'
          : '병원·캘린더 자동 변경 없음 — 사람이 "승인"을 누른 항목만 실행 목록에 담긴다',
      }, now() - t9);
  }

  const totalMs = now() - started;
  return {
    version: VERSION,
    lang,
    scenarioId: id,
    title: en ? (src.titleEn || title) : title,
    patient,
    date,
    events,
    findings,
    alerts,
    quies,
    summary: {
      events: events.length,
      alerts: alerts.length,
      urgent: alerts.filter((f) => f.reasonType !== 'gray').length,
      gray: alerts.filter((f) => f.reasonType === 'gray').length,
      closed: quies.length,
      rulesApplied: findings.filter((f) => f.ruleId).length,
      actionable: alerts.filter((f) => f.proposal && f.proposal.changed && !f.proposal.tentative).length,
    },
    trace,
    latencyMs: round(totalMs),
  };
}

export { REASON_LABELS, QUIET_LABELS, GRAY_LABELS, GRAY_REASONS, ALERT_TYPES, MONITORS };
