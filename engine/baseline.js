// 단순 고정 임계치 Baseline — "겹침 15분 이상 · 이동 후 여유 15분 미만 · 식사 후 8시간 미만 검사 · 약 잔여 5일 미만 ·
// 동행 미확정 · 약국 여유 30분 미만이면 경고"
// 흔한 첫 일정 알림 봇이다. 문맥(이미 조정된 예약 · 취소 · 리마인드 · 비관련 일정 · 일시 스파이크 · 이동 수단 · 리필 예약 ·
// 금식 허용 약 · 대체 동행 · 다른 약국 · 비대면 · 경계 사례)을 가리지 못하고 고정선을 넘은 모든 일정을 경고로 올리며(오탐),
// 고정선은 넘지 않았지만 실제 기준(이동 필요 여유·금식 시간·리드타임·약국 여유) 때문에 위험한 일정은 놓친다(미탐).

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

/** 일정 하나가 고정 임계선을 넘었는지 — 문맥은 보지 않는다 */
export function baselineFlagEvent(ev) {
  const threshold = ev.threshold;
  if (ev.kind === 'visit') {
    const t = threshold == null ? 15 : threshold;
    if ((ev.overlapMin || 0) >= t) return { metric: '겹침', value: `${ev.overlapMin}분`, rule: `겹침 ≥ ${t}분` };
  } else if (ev.kind === 'travel') {
    const t = threshold == null ? 15 : threshold;
    const slack = (ev.gapMin || 0) - (ev.travelMin || 0);
    if (slack < t) return { metric: '이동 후 여유', value: `${slack}분`, rule: `이동 후 여유 < ${t}분` };
  } else if (ev.kind === 'fasting') {
    const t = threshold == null ? 8 : threshold;
    if (ev.mealMin != null && ev.testMin != null) {
      const meal = ev.mealMin > ev.testMin ? ev.mealMin - 1440 : ev.mealMin;
      const span = (ev.testMin - meal) / 60;
      if (span < t) return { metric: '식사~검사 간격', value: `${Math.round(span * 10) / 10}시간`, rule: `식사 후 ${t}시간 미만` };
    }
  } else if (ev.kind === 'med') {
    const t = threshold == null ? 5 : threshold;
    if ((ev.remainingDays || 0) < t) return { metric: '남은 약', value: `${ev.remainingDays}일`, rule: `잔여 < ${t}일` };
  } else if (ev.kind === 'companion') {
    if (ev.required !== false && ev.compStatus !== 'confirmed') {
      return { metric: '동행', value: ev.compStatus === 'none' ? '배정 없음' : ev.compStatus === 'conflict' ? '일정 겹침' : ev.compStatus, rule: '동행 미확정' };
    }
  } else if (ev.kind === 'pickup') {
    const t = threshold == null ? 30 : threshold;
    const slack = (ev.closeMin || 0) - (ev.visitEndMin || 0) - (ev.pickupMin || 0);
    if (slack < t) return { metric: '약국 여유', value: `${slack}분`, rule: `약국 여유 < ${t}분` };
  }
  return null;
}

export function baselineAnalyze(sc) {
  const t0 = now();
  const flags = [];
  for (const ev of (sc && sc.events) || []) {
    const hit = baselineFlagEvent(ev);
    if (!hit) continue;
    flags.push({
      eventId: ev.id,
      reason: 'fixed_threshold_crossed',
      text: `${ev.place} ${ev.title} — ${hit.metric} ${hit.value} (${hit.rule})`,
    });
  }
  const t1 = now();
  return { flags, events: ((sc && sc.events) || []).length, latencyMs: Math.round((t1 - t0) * 100) / 100 };
}
