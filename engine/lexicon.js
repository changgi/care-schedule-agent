// 다정이 — 어휘 사전 (알림 유형 · 조용히 통과 사유 · 판단 갈림 분류 · 거절 사유)
// "나설 때(알림)" 와 "조용히 있어야 할 때(통과)" 를 가르는 근거가 되는 이름표. 한국어·English 두 벌.

/** 알림이 필요한 이유(알림 유형) — 실제로 재조율이 필요한 여섯 가지 신호 */
export const REASON_LABELS = {
  double_booking: '일정 시간 겹침',
  travel_shortfall: '이동 시간 부족',
  fasting_conflict: '금식 위반',
  med_refill_due: '약 소진 임박',
  companion_gap: '동행 공백',
  pharmacy_cutoff: '약국 수령 시간 초과',
  gray: '판단 갈림',
};

export const REASON_LABELS_EN = {
  double_booking: 'Overlapping appointments',
  travel_shortfall: 'Not enough travel time',
  fasting_conflict: 'Fasting conflict',
  med_refill_due: 'Medication running out',
  companion_gap: 'Companion gap',
  pharmacy_cutoff: 'Pharmacy closes too early',
  gray: 'Judgment call',
};

/** 조용히 통과시키는 이유 */
export const QUIET_LABELS = {
  within_range: '여유 충분',
  already_adjusted: '이미 조정된 예약',
  transient_spike: '일시 지연 스파이크',
  resupply_scheduled: '리필·배송이 소진 전 도착',
  covered: '대체 수단·동행 확보',
  reminder_only: '단순 리마인드',
  unrelated: '비관련·개인 일정',
  cancelled: '취소·연기된 일정',
  fasting_allowed: '금식 중 허용 (물·허용 약)',
  not_scheduled: '정기 복약 아님 (필요시·중단)',
};

export const QUIET_LABELS_EN = {
  within_range: 'Enough slack',
  already_adjusted: 'Already rescheduled',
  transient_spike: 'One-day delay spike',
  resupply_scheduled: 'Refill / delivery arrives before running out',
  covered: 'Alternative covered',
  reminder_only: 'Reminder only',
  unrelated: 'Unrelated personal event',
  cancelled: 'Cancelled or postponed',
  fasting_allowed: 'Allowed while fasting (water / permitted med)',
  not_scheduled: 'Not a regular medication (as-needed / paused)',
};

export const QUIET_REASONS = {
  within_range: '일정·이동·금식·복약·약국 여유가 모두 충분합니다 — 지금 할 일이 없습니다',
  already_adjusted: '이미 다른 시간으로 조정된 예약입니다 — 새 시간이 반영돼 있습니다',
  transient_spike: '하루짜리 일시 지연 스파이크이고 내일 평소대로 돌아올 변동입니다 — 지켜봅니다',
  resupply_scheduled: '리필·조제·배송이 소진 전에 도착합니다 — 지금 다시 조율할 필요가 없습니다',
  covered: '대체 동행·이동 수단·다른 약국·비대면 예약으로 해결됩니다',
  reminder_only: '단순 리마인드 항목이라 실제 일정 충돌이 없습니다',
  unrelated: '돌봄 일정과 무관한 개인 일정입니다 — 겹쳐도 돌봄 일정에 영향이 없습니다',
  cancelled: '취소·연기된 일정이라 다시 조율할 것이 없습니다',
  fasting_allowed: '금식 중에도 물과 함께 허용되는 약이라 금식 위반이 아닙니다',
  not_scheduled: '필요시 복용(prn)이거나 중단된 약이라 정기 복약 소진 대상이 아닙니다',
};

export const QUIET_REASONS_EN = {
  within_range: 'Schedule, travel, fasting, medication and pickup slack are all sufficient — nothing to do now',
  already_adjusted: 'Already rescheduled — the new time is in place',
  transient_spike: 'A one-day delay spike expected to settle back tomorrow — watching it',
  resupply_scheduled: 'Refill, dispensing or delivery arrives before it runs out — no reschedule needed now',
  covered: 'Covered by an alternative companion, transport, another pharmacy or telemedicine',
  reminder_only: 'A reminder-only item with no real schedule conflict',
  unrelated: 'An unrelated personal event — overlapping it does not affect the care schedule',
  cancelled: 'Cancelled or postponed — nothing to reschedule',
  fasting_allowed: 'A medication permitted with water during fasting — not a fasting violation',
  not_scheduled: 'An as-needed (prn) or paused medication — not a regular refill item',
};

/** 판단이 갈리는 알림의 분류 */
export const GRAY_LABELS = {
  borderline_travel: '경계 이동 여유 부족',
  borderline_fasting: '금식 경계 (가벼운 식사·경계 시각)',
  borderline_refill: '약 여분 경계 (하루 차이)',
  optional_companion: '선택 동행·전화 동행',
  unclassified: '미분류 판단 갈림',
};

export const GRAY_LABELS_EN = {
  borderline_travel: 'Borderline travel slack',
  borderline_fasting: 'Borderline fasting (light meal / tight timing)',
  borderline_refill: 'Borderline refill (one day short)',
  optional_companion: 'Optional or phone companion',
  unclassified: 'Unclassified judgment call',
};

export const GRAY_REASONS = {
  borderline_travel: '이동 여유가 10분 안팎 모자랍니다 — 지금 출발하면 될 수도 있어 사람이 정합니다.',
  borderline_fasting: '가벼운 식사나 경계 시각이라 금식 허용 범위일 수 있습니다 — 사람이 확인합니다.',
  borderline_refill: '처방·조제 리드타임보다 하루 모자랍니다 — 같은 날 조제가 가능할 수 있어 사람이 정합니다.',
  optional_companion: '동행이 권장되지만 필수는 아니고 전화 동행도 가능합니다 — 사람이 정합니다.',
  unclassified: '명확한 런북 규칙에 걸리지 않았습니다 — 사람이 확인합니다.',
};

export const GRAY_REASONS_EN = {
  borderline_travel: 'Travel slack is about ten minutes short — leaving now might still work, so a person decides.',
  borderline_fasting: 'A light meal or tight timing may fall within what is allowed — a person checks it.',
  borderline_refill: 'One day short of the prescription and dispensing lead time — same-day dispensing may work, so a person decides.',
  optional_companion: 'A companion is recommended but not required, and phone support is possible — a person decides.',
  unclassified: 'No clear runbook rule applied — a person checks it.',
};

/** 거절 사유 — 사람이 고르는 이유와 그것이 만드는 규칙의 범위 */
export const REJECT_REASONS = [
  {
    code: 'borderline_travel_ok', label: '경계 이동 여유 부족은 알리지 않음',
    labelEn: 'Do not alert on borderline travel slack',
    hint: '10분 안팎 모자란 경계 이동 여유 알림은 앞으로 조용히 통과시킵니다.',
    hintEn: 'Alerts raised for travel slack about ten minutes short will be quietly passed.',
    scope: { reasonType: 'gray', grayClass: 'borderline_travel' },
  },
  {
    code: 'borderline_fasting_ok', label: '금식 경계(가벼운 식사)는 알리지 않음',
    labelEn: 'Do not alert on borderline fasting (light meal)',
    hint: '가벼운 식사·경계 시각 금식 알림은 앞으로 조용히 통과시킵니다.',
    hintEn: 'Fasting alerts raised for a light meal or borderline timing will be quietly passed.',
    scope: { reasonType: 'gray', grayClass: 'borderline_fasting' },
  },
  {
    code: 'borderline_refill_ok', label: '약 여분 경계는 알리지 않음',
    labelEn: 'Do not alert on borderline refill timing',
    hint: '리드타임보다 하루 모자란 약 여분 알림은 앞으로 조용히 통과시킵니다.',
    hintEn: 'Refill alerts one day short of the lead time will be quietly passed.',
    scope: { reasonType: 'gray', grayClass: 'borderline_refill' },
  },
  {
    code: 'optional_companion_ok', label: '선택 동행·전화 동행은 알리지 않음',
    labelEn: 'Do not alert on optional or phone companions',
    hint: '필수가 아니고 전화 동행이 가능한 동행 권장 알림은 앞으로 조용히 통과시킵니다.',
    hintEn: 'Companion-recommended alerts where phone support is possible will be quietly passed.',
    scope: { reasonType: 'gray', grayClass: 'optional_companion' },
  },
  {
    code: 'this_only', label: '이 알림만 넘어감',
    labelEn: 'Skip this alert only',
    hint: '이 시나리오의 이 이벤트 한 건에만 적용합니다.',
    hintEn: 'Applies only to this event in this scenario.',
    scope: { exact: true },
  },
];

/** 환자·기관·일정 이름의 English 표기 (화면 표시용) */
export const PATIENT_EN = {
  '어머니': 'Mother',
  '아버지': 'Father',
  '본인': 'Self',
  '배우자': 'Spouse',
};

export const PLACE_EN = {
  '서울대병원': 'Seoul National Univ. Hospital',
  '성남시립의원': 'Seongnam City Clinic',
  '튼튼정형외과': 'Teunteun Orthopedics',
  '우리내과의원': 'Woori Internal Medicine',
  '행복약국': 'Haengbok Pharmacy',
  '24시열린약국': '24h Open Pharmacy',
  '치과의원': 'Dental Clinic',
  '안과의원': 'Eye Clinic',
  '내시경센터': 'Endoscopy Center',
  '재활센터': 'Rehab Center',
  '복지관': 'Community Center',
  '집': 'Home',
  '이동': 'Travel',
  '처방약': 'Prescription',
};

export const TITLE_EN = {
  '정기 혈액검사': 'Routine blood test',
  '혈압 재진': 'Blood pressure follow-up',
  '내시경 검사': 'Endoscopy',
  '물리치료': 'Physical therapy',
  '치과 정기검진': 'Dental check-up',
  '안과 검사': 'Eye exam',
  '당뇨 검사': 'Diabetes test',
  '갑상선 검사': 'Thyroid test',
  '갑상선 초음파': 'Thyroid ultrasound',
  '정형외과 재진': 'Orthopedics follow-up',
  '복지관 프로그램': 'Community program',
  '산책 모임': 'Walking meetup',
  '내시경 검사 동행': 'Endoscopy companion',
  '혈압 재진 동행': 'BP follow-up companion',
  '치과 진료 동행': 'Dental companion',
  '안과 검사 동행': 'Eye exam companion',
  '처방약 수령': 'Prescription pickup',
  '약국 수령': 'Pharmacy pickup',
  '이동 — 집 → 서울대병원': 'Travel — Home → SNU Hospital',
  '이동 — 재활센터 → 서울대병원': 'Travel — Rehab Center → SNU Hospital',
  '이동 — 튼튼정형외과 → 복지관': 'Travel — Teunteun → Community Center',
  '이동 — 서울대병원 → 재활센터': 'Travel — SNU Hospital → Rehab Center',
  '이동 — 집 → 내시경센터': 'Travel — Home → Endoscopy Center',
  '이동 — 집 → 성남시립의원': 'Travel — Home → Seongnam City Clinic',
  '이동 — 집 → 튼튼정형외과': 'Travel — Home → Teunteun Orthopedics',
  '이동 — 집 → 우리내과의원': 'Travel — Home → Woori Internal Medicine',
  '이동 — 집 → 복지관': 'Travel — Home → Community Center',
  '고혈압약': 'Blood pressure med',
  '당뇨약': 'Diabetes med',
  '관절약': 'Joint med',
  '갑상선약': 'Thyroid med',
  '혈전예방약': 'Blood thinner',
  '위장약': 'Stomach med',
  '철분제': 'Iron supplement',
  '비타민D': 'Vitamin D',
};

export function patientName(p, en) {
  return en ? (PATIENT_EN[p] || p) : p;
}

export const COMPANION_EN = {
  '보호자': 'caregiver',
  '배우자': 'spouse',
  '요양보호사': 'care worker',
  '요양보호사 김씨': 'care worker Kim',
};

export function companionName(n, en) {
  return en ? (COMPANION_EN[n] || n) : n;
}

export function placeName(p, en) {
  return en ? (PLACE_EN[p] || p) : p;
}

export function titleName(t, en) {
  return en ? (TITLE_EN[t] || t) : t;
}

export function labelOf(map, mapEn, key, en) {
  const m = en ? mapEn : map;
  return m[key] || key;
}
