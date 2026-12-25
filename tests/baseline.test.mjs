import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselineAnalyze, baselineFlagEvent } from '../engine/baseline.js';
import { SCENARIOS } from '../data/scenarios.js';
import { evaluate, predictionsFromBaseline } from '../engine/evaluate.js';

const sc = (id) => SCENARIOS.find((s) => s.id === id);
const ids = (b) => b.flags.map((f) => f.eventId).sort();

test('baselineFlagEvent — 유형별 고정 임계선: 겹침 ≥ 15 · 이동 후 여유 < 15 · 식사 후 8시간 미만 · 잔여 < 5일 · 동행 미확정 · 약국 여유 < 30', () => {
  assert.ok(baselineFlagEvent({ kind: 'visit', overlapMin: 15, threshold: 15 }));
  assert.equal(baselineFlagEvent({ kind: 'visit', overlapMin: 14, threshold: 15 }), null);
  assert.ok(baselineFlagEvent({ kind: 'travel', gapMin: 15, travelMin: 20, threshold: 15 }));
  assert.equal(baselineFlagEvent({ kind: 'travel', gapMin: 35, travelMin: 20, threshold: 15 }), null);
  assert.ok(baselineFlagEvent({ kind: 'fasting', testMin: 540, mealMin: 450, threshold: 8 }));
  assert.equal(baselineFlagEvent({ kind: 'fasting', testMin: 540, mealMin: 1410, threshold: 8 }), null);
  assert.ok(baselineFlagEvent({ kind: 'med', remainingDays: 4, threshold: 5 }));
  assert.equal(baselineFlagEvent({ kind: 'med', remainingDays: 5, threshold: 5 }), null);
  assert.ok(baselineFlagEvent({ kind: 'companion', required: true, compStatus: 'none', threshold: null }));
  assert.equal(baselineFlagEvent({ kind: 'companion', required: true, compStatus: 'confirmed', threshold: null }), null);
  assert.ok(baselineFlagEvent({ kind: 'pickup', visitEndMin: 1000, closeMin: 1020, pickupMin: 15, threshold: 30 }));
  assert.equal(baselineFlagEvent({ kind: 'pickup', visitEndMin: 900, closeMin: 1020, pickupMin: 15, threshold: 30 }), null);
});

test('S01 — 일정 3건을 문맥 없이 경고하고 정답(겹침)은 잡는다', () => {
  const b = baselineAnalyze(sc('S01'));
  assert.deepEqual(ids(b), ['E1', 'E2', 'E3']);
  const ev = evaluate(predictionsFromBaseline(b), sc('S01').mustAlert);
  assert.equal(ev.tp, 1);
  assert.equal(ev.fp, 2);
});

test('S02 — 겹침 12분(고정 임계 15분 아래)의 진짜 겹침을 놓친다(미탐)', () => {
  const b = baselineAnalyze(sc('S02'));
  assert.deepEqual(ids(b), ['E3']);
  const ev = evaluate(predictionsFromBaseline(b), sc('S02').mustAlert);
  assert.equal(ev.fn, 1);
  assert.equal(ev.tp, 0);
});

test('S03 — 이동 수단·대체 동행은 경고, 겹침 10분은 놓친다(미탐)', () => {
  const b = baselineAnalyze(sc('S03'));
  assert.deepEqual(ids(b), ['E1', 'E4']);
  const ev = evaluate(predictionsFromBaseline(b), sc('S03').mustAlert);
  assert.equal(ev.fn, 1);
  assert.equal(ev.fp, 2);
});

test('S06 — 큰 병원 여유 13분 부족(고정 15분 임계 위)을 놓친다(미탐)', () => {
  const b = baselineAnalyze(sc('S06'));
  assert.equal(b.flags.some((f) => f.eventId === 'E3'), false);
  const ev = evaluate(predictionsFromBaseline(b), sc('S06').mustAlert);
  assert.equal(ev.fn, 1);
});

test('S08 — 12시간 금식 위반(식사 후 11시간, 고정 8시간 위)을 놓친다(미탐)', () => {
  const b = baselineAnalyze(sc('S08'));
  assert.equal(b.flags.some((f) => f.eventId === 'E2'), false);
  const ev = evaluate(predictionsFromBaseline(b), sc('S08').mustAlert);
  assert.equal(ev.fn, 1);
});

test('S13 — 관절약 2일은 잡고, 이동 스파이크·필요시 약은 오탐으로 올린다', () => {
  const b = baselineAnalyze(sc('S13'));
  assert.deepEqual(ids(b), ['E1', 'E2', 'E3']);
  const ev = evaluate(predictionsFromBaseline(b), sc('S13').mustAlert);
  assert.equal(ev.tp, 1);
  assert.equal(ev.fp, 2);
});

test('S20 복합 — 고정 임계 위의 이동 부족·관절약 7일을 둘 다 놓친다(미탐 2)', () => {
  const b = baselineAnalyze(sc('S20'));
  assert.equal(b.flags.length, 0);
  const ev = evaluate(predictionsFromBaseline(b), sc('S20').mustAlert);
  assert.equal(ev.fn, 2);
  assert.equal(ev.tp, 0);
});

test('S22 복합 — 약국 여유 35분(고정 30분 위)을 놓친다(미탐 1)', () => {
  const b = baselineAnalyze(sc('S22'));
  assert.equal(b.flags.some((f) => f.eventId === 'E3'), false);
  const ev = evaluate(predictionsFromBaseline(b), sc('S22').mustAlert);
  assert.equal(ev.tp, 2);
  assert.equal(ev.fn, 1);
});

test('S24 조용한 날 — 취소·리마인드·비관련·중단 약 4건을 오탐으로 올린다', () => {
  const b = baselineAnalyze(sc('S24'));
  assert.deepEqual(ids(b), ['E1', 'E2', 'E3', 'E4']);
  const ev = evaluate(predictionsFromBaseline(b), sc('S24').mustAlert);
  assert.equal(ev.tp, 0);
  assert.equal(ev.fp, 4);
});

test('S27 충분한 날 — 고정 임계선을 넘는 일정이 하나도 없다', () => {
  const b = baselineAnalyze(sc('S27'));
  assert.deepEqual(ids(b), []);
});

test('S29 경계 이동 — 판단 갈림(여유 5분)과 리필·허용 약을 오탐으로 올린다', () => {
  const b = baselineAnalyze(sc('S29'));
  assert.deepEqual(ids(b), ['E1', 'E3', 'E4']);
});

test('S32 경계 약 여분 — 스파이크·배송·하루 차이 약 3건을 오탐으로 올린다', () => {
  const b = baselineAnalyze(sc('S32'));
  assert.deepEqual(ids(b), ['E2', 'E3', 'E4']);
});

test('Baseline 지연은 숫자로 재고 0 이상이다', () => {
  const b = baselineAnalyze(sc('S21'));
  assert.equal(typeof b.latencyMs, 'number');
  assert.ok(b.latencyMs >= 0);
});

test('전체 코퍼스 — Baseline 은 TP 17 · FP 55 · FN 9 (정밀도 0.236 · 재현율 0.654)', () => {
  let tp = 0, fp = 0, fn = 0;
  for (const s of SCENARIOS) {
    const ev = evaluate(predictionsFromBaseline(baselineAnalyze(s)), s.mustAlert);
    tp += ev.tp; fp += ev.fp; fn += ev.fn;
  }
  assert.equal(tp, 17);
  assert.equal(fp, 55);
  assert.equal(fn, 9);
  const precision = tp / (tp + fp);
  const recall = tp / (tp + fn);
  assert.equal(Math.round(precision * 1000) / 1000, 0.236);
  assert.equal(Math.round(recall * 1000) / 1000, 0.654);
});
