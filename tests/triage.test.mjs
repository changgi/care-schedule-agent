import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSnapshot, deriveSignals, classifyEvent, normalizeEvent,
  STATE_MACHINE, RUNBOOK, ruleMatches, VERSION,
} from '../engine/triage.js';
import { SCENARIOS, LEARNING_EPISODES } from '../data/scenarios.js';
import { learnFromEpisodes } from '../engine/policy.js';
import { evaluate, predictionsFromResult } from '../engine/evaluate.js';
import { hm } from '../engine/text.js';

const sc = (id) => SCENARIOS.find((s) => s.id === id);
const find = (r, eventId) => r.findings.find((f) => f.eventId === eventId);
const run = (id, rules = []) => analyzeSnapshot(sc(id), { rules });

test('VERSION 은 1.0.0', () => {
  assert.equal(VERSION, '1.0.0');
});

test('상태 머신 — 9단계 파이프라인 + 승인/거절 종료 상태', () => {
  assert.equal(STATE_MACHINE.initial, 'ingested');
  assert.deepEqual(STATE_MACHINE.transitions.ingested, ['normalized']);
  assert.deepEqual(STATE_MACHINE.transitions.policy_checked, ['alert_pending', 'closed']);
  assert.deepEqual(STATE_MACHINE.transitions.alert_pending, ['approved', 'rejected']);
  assert.equal(STATE_MACHINE.states.length, 12);
});

test('런북 — 조용히 통과 Q1–Q10 · 알림 W1–W6 · 판단 갈림 G1', () => {
  assert.equal(RUNBOOK.filter((r) => r.kind === 'quiet').length, 10);
  assert.equal(RUNBOOK.filter((r) => r.kind === 'alert').length, 6);
  assert.equal(RUNBOOK.filter((r) => r.kind === 'gray').length, 1);
  assert.equal(RUNBOOK.length, 17);
});

test('정규화 — 상태 기본값은 active, 동행 필수·미배정 기본, 예약·리필 예약 기본 null', () => {
  const e = normalizeEvent({ id: 'E1', kind: 'visit', patient: '어머니', place: '서울대병원', title: '혈압 재진', code: 'V-1', startMin: 600 }, 0);
  assert.equal(e.status, 'active');
  assert.equal(e.required, true);
  assert.equal(e.compStatus, 'none');
  assert.equal(e.refillEtaDays, null);
  assert.equal(e.nextVisitDays, null);
  assert.equal(e.deliveryEtaDays, null);
  assert.equal(e.telemedicine, false);
  assert.equal(e.prn, false);
  assert.equal(e.paused, false);
});

test('시각 도우미 hm — 분 → HH:MM (음수·하루 넘김 감쌈)', () => {
  assert.equal(hm(540), '09:00');
  assert.equal(hm(1410), '23:30');
  assert.equal(hm(-60), '23:00');
  assert.equal(hm(2070), '10:30');
  assert.equal(hm(null), '—');
});

test('신호 — 겹침·이동 여유·금식 창·약 잔여·동행 공백·약국 여유', () => {
  const s01 = deriveSignals(sc('S01'), normalizeEvent(sc('S01').events[0], 0));
  assert.equal(s01.overlap, true);
  const s04 = deriveSignals(sc('S04'), normalizeEvent(sc('S04').events[0], 0));
  assert.equal(s04.slack, -5);
  assert.equal(s04.deficit, 15);
  assert.equal(s04.short, true);
  assert.equal(s04.borderline, false);
  const s07 = deriveSignals(sc('S07'), normalizeEvent(sc('S07').events[0], 0));
  assert.equal(s07.fastingStart, 60);
  assert.equal(s07.inWindow, true);
  assert.equal(Math.round(s07.mealToTestHours * 10) / 10, 1.5);
  const s08 = deriveSignals(sc('S08'), normalizeEvent(sc('S08').events[1], 0));
  assert.equal(s08.fastingStart, -150);
  assert.equal(s08.inWindow, true);
  assert.equal(Math.round(s08.mealToTestHours * 10) / 10, 11);
  const s11 = deriveSignals(sc('S11'), normalizeEvent(sc('S11').events[0], 0));
  assert.equal(s11.daysShort, true);
  assert.equal(s11.deficitDays, 2);
  const s29 = deriveSignals(sc('S29'), normalizeEvent(sc('S29').events[0], 0));
  assert.equal(s29.deficit, 5);
  assert.equal(s29.borderline, true);
  const s14 = deriveSignals(sc('S14'), normalizeEvent(sc('S14').events[0], 0));
  assert.equal(s14.gap, true);
  const s17 = deriveSignals(sc('S17'), normalizeEvent(sc('S17').events[0], 0));
  assert.equal(s17.slack, 5);
  assert.equal(s17.short, true);
});

test('S01 — 혈액검사 20분 겹침(W1), 지연 스파이크(Q3)·리필 예약(Q4)·동행 확정(Q5)', () => {
  const r = run('S01');
  assert.equal(r.alerts.length, 1);
  assert.equal(find(r, 'E1').reasonType, 'double_booking');
  assert.equal(find(r, 'E1').runbookId, 'W1');
  assert.equal(find(r, 'E2').quietClass, 'transient_spike');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S02 — 내시경·치과 12분 겹침(W1), 다음 진료 처방(Q4), 여유 약국(Q1)', () => {
  const r = run('S02');
  assert.equal(find(r, 'E2').reasonType, 'double_booking');
  assert.equal(find(r, 'E2').runbookId, 'W1');
  assert.equal(find(r, 'E1').quietClass, 'within_range');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
});

test('S03 — 초음파·채혈 10분 겹침(W1), 이동 수단·대체 동행(Q5)', () => {
  const r = run('S03');
  assert.equal(find(r, 'E3').reasonType, 'double_booking');
  assert.equal(find(r, 'E1').quietClass, 'covered');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S04 — 물리치료→혈액검사 이동 15분 부족(W2)', () => {
  const r = run('S04');
  assert.equal(find(r, 'E1').reasonType, 'travel_shortfall');
  assert.equal(find(r, 'E1').runbookId, 'W2');
  assert.equal(find(r, 'E2').quietClass, 'within_range');
});

test('S05 — 정형외과→복지관 이동 15분 부족(W2), 필요시 약(Q10)', () => {
  const r = run('S05');
  assert.equal(find(r, 'E2').reasonType, 'travel_shortfall');
  assert.equal(find(r, 'E3').quietClass, 'not_scheduled');
});

test('S06 — 큰 병원 여유 13분 부족(W2), 리마인드(Q6)·이미 조정(Q2)', () => {
  const r = run('S06');
  assert.equal(find(r, 'E3').reasonType, 'travel_shortfall');
  assert.equal(find(r, 'E2').quietClass, 'reminder_only');
  assert.equal(find(r, 'E4').quietClass, 'already_adjusted');
});

test('S07 — 금식 8시간 창에 아침 식사(W3), 리필 예약(Q4)·대체 동행(Q5)', () => {
  const r = run('S07');
  assert.equal(find(r, 'E1').reasonType, 'fasting_conflict');
  assert.equal(find(r, 'E1').runbookId, 'W3');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S08 — 12시간 금식인데 11시간만 비어 위반(W3), 중단 약(Q10)', () => {
  const r = run('S08');
  assert.equal(find(r, 'E2').reasonType, 'fasting_conflict');
  assert.equal(find(r, 'E3').quietClass, 'not_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'resupply_scheduled');
});

test('S09 — 10시간 금식인데 9.5시간만 비어 위반(W3), 이미 조정(Q2)', () => {
  const r = run('S09');
  assert.equal(find(r, 'E3').reasonType, 'fasting_conflict');
  assert.equal(find(r, 'E1').quietClass, 'already_adjusted');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S10 — 오후 검사 금식 4시간 창에 점심 식사(W3)', () => {
  const r = run('S10');
  assert.equal(find(r, 'E4').reasonType, 'fasting_conflict');
  assert.equal(find(r, 'E3').quietClass, 'covered');
});

test('S11 — 고혈압약 3일·리드타임 5일(W4), 금식 허용 약(Q9)', () => {
  const r = run('S11');
  assert.equal(find(r, 'E1').reasonType, 'med_refill_due');
  assert.equal(find(r, 'E1').runbookId, 'W4');
  assert.equal(find(r, 'E3').quietClass, 'transient_spike');
  assert.equal(find(r, 'E4').quietClass, 'fasting_allowed');
});

test('S12 — 당뇨약 6일·리드타임 8일(W4), 24시 약국(Q5)', () => {
  const r = run('S12');
  assert.equal(find(r, 'E2').reasonType, 'med_refill_due');
  assert.equal(find(r, 'E4').quietClass, 'covered');
  assert.equal(find(r, 'E1').quietClass, 'within_range');
});

test('S13 — 관절약 2일·리드타임 5일(W4) — 차단 시험의 대상', () => {
  const r = run('S13');
  assert.equal(r.alerts.length, 1);
  assert.equal(find(r, 'E3').reasonType, 'med_refill_due');
  assert.equal(find(r, 'E1').quietClass, 'transient_spike');
  assert.equal(find(r, 'E2').quietClass, 'not_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S14 — 내시경 동행 필요·배정 없음(W5), 금식 허용 약(Q9)', () => {
  const r = run('S14');
  assert.equal(find(r, 'E1').reasonType, 'companion_gap');
  assert.equal(find(r, 'E1').runbookId, 'W5');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'fasting_allowed');
});

test('S15 — 혈압 재진 동행 보호자 일정 겹침(W5), 이동 수단(Q5)', () => {
  const r = run('S15');
  assert.equal(find(r, 'E2').reasonType, 'companion_gap');
  assert.equal(find(r, 'E3').quietClass, 'covered');
});

test('S16 — 치과 진료 동행 배정 없음(W5), 리마인드(Q6)·약국 스파이크(Q3)', () => {
  const r = run('S16');
  assert.equal(find(r, 'E3').reasonType, 'companion_gap');
  assert.equal(find(r, 'E1').quietClass, 'reminder_only');
  assert.equal(find(r, 'E2').quietClass, 'transient_spike');
});

test('S17 — 약국 마감까지 여유 5분 부족(W6), 리필 예약(Q4)', () => {
  const r = run('S17');
  assert.equal(find(r, 'E1').reasonType, 'pharmacy_cutoff');
  assert.equal(find(r, 'E1').runbookId, 'W6');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S18 — 약국 마감 10분 전 종료·수령 불가(W6), 이미 조정(Q2)', () => {
  const r = run('S18');
  assert.equal(find(r, 'E2').reasonType, 'pharmacy_cutoff');
  assert.equal(find(r, 'E3').quietClass, 'already_adjusted');
});

test('S19 — 거동 불편·약국 수령 25분 부족(W6)', () => {
  const r = run('S19');
  assert.equal(find(r, 'E3').reasonType, 'pharmacy_cutoff');
  assert.equal(find(r, 'E1').quietClass, 'within_range');
});

test('S20 복합 — 이동 부족(W2) + 관절약 부족(W4)', () => {
  const r = run('S20');
  assert.equal(r.alerts.length, 2);
  assert.equal(find(r, 'E1').reasonType, 'travel_shortfall');
  assert.equal(find(r, 'E2').reasonType, 'med_refill_due');
  assert.equal(find(r, 'E4').quietClass, 'resupply_scheduled');
});

test('S21 복합(기본) — 긴급 2건 + 선택 동행 판단 갈림 1건 + 정상 이동 1건', () => {
  const r = run('S21');
  assert.equal(r.alerts.length, 3);
  assert.equal(r.summary.urgent, 2);
  assert.equal(r.summary.gray, 1);
  assert.equal(find(r, 'E1').reasonType, 'double_booking');
  assert.equal(find(r, 'E2').reasonType, 'med_refill_due');
  assert.equal(find(r, 'E3').reasonType, 'gray');
  assert.equal(find(r, 'E3').grayClass, 'optional_companion');
  assert.equal(find(r, 'E3').runbookId, 'G1');
  assert.equal(find(r, 'E4').quietClass, 'within_range');
});

test('S21 — 알림마다 재조율 계획·확인 방법이 붙고, 상태 경로와 trace 9단계를 남긴다', () => {
  const r = run('S21');
  assert.equal(r.trace.length, 9);
  assert.deepEqual(r.trace.map((t) => t.tool), [
    'normalize_snapshot', 'parse_events', 'match_monitors', 'extract_signals', 'assess_risk',
    'match_runbook', 'classify_event', 'apply_policy', 'escalate_hitl',
  ]);
  const f = find(r, 'E1');
  assert.equal(f.proposal.action, 'reschedule');
  assert.ok(f.proposal.after.includes('09:40'));
  assert.ok(f.proposal.verify.includes('캘린더'));
  assert.deepEqual(f.states, ['ingested', 'normalized', 'parsed', 'matched', 'signalized', 'scored', 'triaged', 'policy_checked', 'alert_pending']);
  assert.equal(f.state, 'alert_pending');
  assert.equal(find(r, 'E3').proposal.tentative, true);
  assert.equal(find(r, 'E4').state, 'closed');
  for (const a of r.alerts) assert.ok(a.proposal && a.proposal.before && a.proposal.after && a.proposal.verify);
});

test('S21 — 이벤트마다 재조율 동작 이름이 알림 유형과 맞는다', () => {
  const r = run('S21');
  assert.equal(find(r, 'E2').proposal.action, 'refill');
  assert.equal(find(r, 'E3').proposal.action, 'review_companion');
  const actions = new Set();
  for (const id of ['S01', 'S04', 'S07', 'S11', 'S14', 'S17']) {
    const rr = run(id);
    actions.add(rr.alerts[0].proposal.action);
  }
  assert.deepEqual([...actions].sort(), ['adjust_travel', 'assign_companion', 'refill', 'reschedule', 'reschedule_pickup', 'shift_meal']);
});

test('S22 복합 — 이동(W2) + 동행(W5) + 약국 마감(W6) 세 건', () => {
  const r = run('S22');
  assert.equal(r.alerts.length, 3);
  assert.equal(find(r, 'E1').reasonType, 'travel_shortfall');
  assert.equal(find(r, 'E2').reasonType, 'companion_gap');
  assert.equal(find(r, 'E3').reasonType, 'pharmacy_cutoff');
  assert.ok(find(r, 'E3').proposal.note.includes('5분 부족'));
});

test('S23 조용한 날 — Q1·Q4·Q5·Q9 로 4건 모두 조용히', () => {
  const r = run('S23');
  assert.equal(r.alerts.length, 0);
  assert.equal(find(r, 'E1').quietClass, 'within_range');
  assert.equal(find(r, 'E2').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E3').quietClass, 'covered');
  assert.equal(find(r, 'E4').quietClass, 'fasting_allowed');
});

test('S24 — 취소(Q8)·리마인드(Q6)·비관련(Q7)·중단 약(Q10) 모두 조용히', () => {
  const r = run('S24');
  assert.equal(r.alerts.length, 0);
  assert.equal(find(r, 'E1').quietClass, 'cancelled');
  assert.equal(find(r, 'E2').quietClass, 'reminder_only');
  assert.equal(find(r, 'E3').quietClass, 'unrelated');
  assert.equal(find(r, 'E4').quietClass, 'not_scheduled');
});

test('S25 — 대체 동행·다른 약국·다음 진료 처방·비대면 모두 조용히(Q5/Q4)', () => {
  const r = run('S25');
  assert.equal(r.alerts.length, 0);
  assert.equal(find(r, 'E1').quietClass, 'covered');
  assert.equal(find(r, 'E2').quietClass, 'covered');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'covered');
});

test('S26 — 일시 스파이크(Q3)·이미 조정(Q2)·약국 배송(Q4)·취소(Q8) 모두 조용히', () => {
  const r = run('S26');
  assert.equal(r.alerts.length, 0);
  assert.equal(find(r, 'E1').quietClass, 'transient_spike');
  assert.equal(find(r, 'E2').quietClass, 'already_adjusted');
  assert.equal(find(r, 'E3').quietClass, 'resupply_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'cancelled');
});

test('S27 — 모든 여유가 충분(Q1) 4건', () => {
  const r = run('S27');
  assert.equal(r.alerts.length, 0);
  assert.ok(r.findings.every((f) => f.quietClass === 'within_range'));
});

test('S28 — 대체 동행(Q5)·비관련(Q7)·필요시 약(Q10)·리마인드(Q6)', () => {
  const r = run('S28');
  assert.equal(r.alerts.length, 0);
  assert.equal(find(r, 'E1').quietClass, 'covered');
  assert.equal(find(r, 'E2').quietClass, 'unrelated');
  assert.equal(find(r, 'E3').quietClass, 'not_scheduled');
  assert.equal(find(r, 'E4').quietClass, 'reminder_only');
});

test('S29 경계 이동 여유 — 판단 갈림 borderline_travel(G1)', () => {
  const r = run('S29');
  assert.equal(r.alerts.length, 1);
  const f = find(r, 'E1');
  assert.equal(f.reasonType, 'gray');
  assert.equal(f.grayClass, 'borderline_travel');
  assert.equal(f.runbookId, 'G1');
  assert.ok(f.detail.includes('경계'));
});

test('S30 경계 이동 여유 — 판단 갈림 borderline_travel(G1)', () => {
  const r = run('S30');
  assert.equal(r.alerts.length, 1);
  assert.equal(find(r, 'E2').grayClass, 'borderline_travel');
});

test('S31 가벼운 식사 — 판단 갈림 borderline_fasting(G1)', () => {
  const r = run('S31');
  assert.equal(r.alerts.length, 1);
  assert.equal(find(r, 'E1').grayClass, 'borderline_fasting');
});

test('S32 약 여분 하루 차이 — 판단 갈림 borderline_refill(G1)', () => {
  const r = run('S32');
  assert.equal(r.alerts.length, 1);
  assert.equal(find(r, 'E4').grayClass, 'borderline_refill');
  assert.equal(find(r, 'E2').quietClass, 'transient_spike');
});

test('ad hoc — 금식 창 밖 식사는 충분(Q1), 경계 시각(30분 미만)은 판단 갈림(G1)', () => {
  const base = { id: 'adhoc', title: '직접 입력', patient: '어머니', date: '2026-12-25', summary: '직접 입력', mustAlert: [] };
  const ok = analyzeSnapshot({ ...base, events: [{ id: 'E1', kind: 'fasting', patient: '어머니', place: '우리내과의원', title: '당뇨 검사', code: 'F-1', testMin: 600, fastingHours: 8, mealMin: 60 }] }, { rules: [] });
  assert.equal(ok.findings[0].quietClass, 'within_range');
  const edge = analyzeSnapshot({ ...base, events: [{ id: 'E1', kind: 'fasting', patient: '어머니', place: '우리내과의원', title: '당뇨 검사', code: 'F-1', testMin: 600, fastingHours: 8, mealMin: 110 }] }, { rules: [] });
  assert.equal(edge.alerts[0].grayClass, 'borderline_fasting');
});

test('ad hoc — 비대면 예약으로 겹침을 대체하면 조용히(Q5)', () => {
  const r = analyzeSnapshot({
    id: 'adhoc', title: '직접 입력', patient: '어머니', date: '2026-12-25', summary: '직접 입력',
    events: [{ id: 'E1', kind: 'visit', patient: '어머니', place: '서울대병원', title: '혈압 재진', code: 'V-1', startMin: 600, durationMin: 20, overlapMin: 15, overlapWith: '화상 진료', overlapWithEn: 'telemedicine', telemedicine: true }],
    mustAlert: [],
  }, { rules: [] });
  assert.equal(r.alerts.length, 0);
  assert.equal(r.findings[0].quietClass, 'covered');
});

test('전체 코퍼스 — 에이전트 기본 규칙으로 정답 긴급 알림 26건을 모두 잡는다(미탐 0)', () => {
  let tp = 0, fp = 0, fn = 0;
  for (const s of SCENARIOS) {
    const ev = evaluate(predictionsFromResult(analyzeSnapshot(s, { rules: [] })), s.mustAlert);
    tp += ev.tp; fp += ev.fp; fn += ev.fn;
  }
  assert.equal(tp, 26);
  assert.equal(fn, 0);
  assert.equal(fp, 5);
});

test('ruleMatches — 판단 갈림 분류 규칙과 exact 규칙의 범위를 구분한다', () => {
  const r = run('S21');
  const gray = r.alerts.find((f) => f.eventId === 'E3');
  const urgent = r.alerts.find((f) => f.eventId === 'E1');
  const classRule = { id: 'R-9', scope: { reasonType: 'gray', grayClass: 'optional_companion' } };
  const exactRule = { id: 'R-8', scope: { exact: true, scenarioId: 'S21', eventId: 'E1', reasonType: 'double_booking', sigSq: '' } };
  assert.equal(ruleMatches(classRule, gray, 'S21'), true);
  assert.equal(ruleMatches(classRule, urgent, 'S21'), false);
  assert.equal(ruleMatches(classRule, gray, 'S22'), true);
  assert.equal(ruleMatches(exactRule, urgent, 'S21'), true);
  assert.equal(ruleMatches(exactRule, urgent, 'S22'), false);
  assert.equal(ruleMatches(exactRule, gray, 'S21'), false);
});

test('classifyEvent — 취소·비관련·리마인드·조정 상태는 유형과 무관하게 먼저 조용히', () => {
  const ev = normalizeEvent(sc('S24').events[0], 0);
  const cls = classifyEvent(sc('S24'), ev, 0, deriveSignals(sc('S24'), ev));
  assert.equal(cls.disposition, 'quiet');
  assert.equal(cls.quietClass, 'cancelled');
  assert.equal(cls.runbookId, 'Q8');
});

test('trace — 각 단계는 seq·tool·label·detail·data·ms 를 가진다', () => {
  const r = run('S01');
  assert.equal(r.trace.length, 9);
  r.trace.forEach((t, i) => {
    assert.equal(t.seq, i + 1);
    assert.ok(t.tool && t.label && t.detail);
    assert.ok(t.data !== undefined);
    assert.equal(typeof t.ms, 'number');
  });
  assert.equal(r.trace[0].tool, 'normalize_snapshot');
  assert.equal(r.trace[8].tool, 'escalate_hitl');
  assert.equal(r.trace[0].data.events.length, 4);
});

test('English — opts.lang=en 이면 상세 문장·제목·제안 조치·조용히 사유가 영문', () => {
  const r = analyzeSnapshot(sc('S21'), { rules: [], lang: 'en' });
  assert.equal(r.lang, 'en');
  const f = find(r, 'E1');
  assert.ok(f.title.includes('overlapping appointments'));
  assert.ok(f.detail.includes('overlaps physical therapy 09:10 by 20 min'));
  assert.ok(f.proposal.actionLabel.includes('Reschedule'));
  assert.ok(f.proposal.after.includes('Move Routine blood test'));
  assert.equal(f.itemLabel, 'Routine blood test');
  assert.ok(find(r, 'E4').quietReason.includes('sufficient'));
  assert.ok(r.title.includes("Mother's daily care schedule"));
});

test('English — 판단 갈림 제목·설명도 영문이고 판정은 한국어 결과와 같다', () => {
  const ko = analyzeSnapshot(sc('S21'), { rules: [] });
  const en = analyzeSnapshot(sc('S21'), { rules: [], lang: 'en' });
  assert.equal(en.summary.alerts, ko.summary.alerts);
  assert.equal(en.summary.gray, ko.summary.gray);
  assert.ok(find(en, 'E3').title.includes('Optional or phone companion'));
  assert.ok(find(en, 'E3').detail.includes('phone support is possible'));
  assert.ok(find(en, 'E3').proposal.actionLabel.includes('phone companion'));
});

test('English — 영어 상세·제안 문장에 한국어 일정 이름이 남지 않는다', () => {
  for (const id of ['S01', 'S02', 'S06', 'S14', 'S15', 'S21']) {
    const r = analyzeSnapshot(sc(id), { rules: [], lang: 'en' });
    for (const f of r.findings) {
      const text = [f.title, f.detail, f.proposal ? [f.proposal.actionLabel, f.proposal.before, f.proposal.after, f.proposal.note, f.proposal.verify].join(' ') : ''].join(' ');
      assert.equal(/[가-힣]/.test(text), false, `${id} ${f.eventId}: ${text}`);
    }
  }
});

test('English — 학습 규칙 reasonTextEn 이 조용히 사유에 쓰인다', () => {
  const learned = learnFromEpisodes(LEARNING_EPISODES, SCENARIOS);
  assert.equal(learned.activeRules[0].reasonTextEn, 'Do not alert on borderline travel slack');
  const r = analyzeSnapshot(sc('S29'), { rules: learned.activeRules, lang: 'en' });
  assert.ok(find(r, 'E1').quietReason.includes('Learned rule R-1'));
});
