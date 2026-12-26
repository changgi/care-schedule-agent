// 다정이 — 화면 애플리케이션 (의존성 0, 브라우저에서 바로 실행)
// 모든 판단은 engine/triage.js 를 브라우저 안에서 돌려 얻는다. 서버가 없어도 GitHub Pages 에서 그대로 동작한다.
// 학습 규칙과 사람의 결정은 localStorage 에만 저장한다.

import { SCENARIOS, LEARNING_EPISODES } from '../data/scenarios.js';
import { analyzeSnapshot, VERSION } from '../engine/triage.js';
import { buildRuleCandidate, validateCandidate, learnFromEpisodes } from '../engine/policy.js';
import {
  REJECT_REASONS, REASON_LABELS, QUIET_LABELS, GRAY_LABELS,
  REASON_LABELS_EN, QUIET_LABELS_EN, GRAY_LABELS_EN,
  patientName, placeName, titleName, companionName, labelOf,
} from '../engine/lexicon.js';
import { BENCHMARK } from '../reports/benchmark.js';
import { escapeHtml, d1, hm } from '../engine/text.js';
import { EN_STATIC, EN_DYN } from './i18n.js';

const LS_KEY = 'care-schedule-agent-state-v1';
const LS_LANG = 'care-schedule-lang';
const LS_THEME = 'care-schedule-theme';
const $ = (sel, root = document) => root.querySelector(sel);
const esc = escapeHtml;

const CAT_LABEL = {
  overlap: '일정 겹침', travel: '이동 부족', fasting: '금식 위반', med: '약 소진', companion: '동행 공백',
  pickup: '약국 마감', mixed: '복합', quiet: '조용히 통과할 변동', ambiguous: '판단 갈림',
};
const CAT_ORDER = ['overlap', 'travel', 'fasting', 'med', 'companion', 'pickup', 'mixed', 'quiet', 'ambiguous'];
const KIND_LABEL = { visit: '진료·검사', travel: '이동', fasting: '금식·검사', med: '복약·처방', companion: '동행', pickup: '약국 수령' };
const KIND_LABEL_EN = { visit: 'visit', travel: 'travel', fasting: 'fasting test', med: 'medication', companion: 'companion', pickup: 'pharmacy pickup' };
const COMP_LABEL = { confirmed: '확정', alternative: '대체 동행', none: '배정 없음', conflict: '일정 겹침', phone: '전화 동행', optional: '선택' };
const COMP_LABEL_EN = { confirmed: 'confirmed', alternative: 'alternative', none: 'unassigned', conflict: 'conflict', phone: 'phone only', optional: 'optional' };
const STATUS_LABEL = { cancelled: '취소·연기', rescheduled: '이미 조정', reminder: '단순 리마인드', unrelated: '비관련·개인' };
const STATUS_LABEL_EN = { cancelled: 'cancelled', rescheduled: 'already rescheduled', reminder: 'reminder only', unrelated: 'unrelated personal' };

const enNow = () => state.lang === 'en';
const reasonLabel = (k) => labelOf(REASON_LABELS, REASON_LABELS_EN, k, enNow());
const quietLabel = (k) => labelOf(QUIET_LABELS, QUIET_LABELS_EN, k, enNow());
const grayLabel = (k) => labelOf(GRAY_LABELS, GRAY_LABELS_EN, k, enNow());
const catLabel = (k) => (enNow() ? (EN_DYN[CAT_LABEL[k]] || CAT_LABEL[k]) : CAT_LABEL[k]);
const kindL = (k) => (enNow() ? (KIND_LABEL_EN[k] || k) : (KIND_LABEL[k] || k));
const titleOf = (sc) => (enNow() ? (sc.titleEn || sc.title) : sc.title);
const summaryOf = (sc) => (enNow() ? (sc.summaryEn || sc.summary) : sc.summary);
const placeL = (p) => placeName(p, enNow());
const itemL = (t) => titleName(t, enNow());
const patientL = (p) => patientName(p, enNow());
const compL = (c) => (enNow() ? (COMP_LABEL_EN[c] || c) : (COMP_LABEL[c] || c));
const statusL = (s) => (enNow() ? (STATUS_LABEL_EN[s] || s) : (STATUS_LABEL[s] || s));
const rejectLabelOf = (code) => {  // nextsast:ignore ULTRA-GOV-004 — reject* 함수명(단어 경계 없는 reject 정규식 오탐)
  const r = REJECT_REASONS.find((x) => x.code === code);
  return r ? (enNow() ? (r.labelEn || r.label) : r.label) : code;
};

// ── 표시 도우미 (KO/EN) ──
const state = {
  active: [], blocked: [], decisions: [],
  selected: 'S21', last: null, step: 0, rejectOpen: null, lastValidation: null, playing: null, timer: null, view: 'triage',
  lang: 'ko', theme: 'dark',
};
function L(ko, en) { return state.lang === 'en' ? en : ko; }

// ── 초기 상태: 스크립트 에피소드로 학습한 규칙(결정적)에서 시작한다 ──
function seed() {
  const learned = learnFromEpisodes(LEARNING_EPISODES, SCENARIOS);
  const blocked = learned.log.filter((l) => l.rule && !l.accepted).map((l) => l.rule);
  return { active: learned.activeRules, blocked, decisions: [] };
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (Array.isArray(s.active) && Array.isArray(s.blocked)) {
        state.active = s.active; state.blocked = s.blocked; state.decisions = s.decisions || [];
        return;
      }
    }
  } catch { /* 저장본이 깨졌으면 초기 상태로 */ }
  const s = seed();
  state.active = s.active; state.blocked = s.blocked; state.decisions = s.decisions;
}
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify({ active: state.active, blocked: state.blocked, decisions: state.decisions })); } catch { /* 저장 불가 환경은 그냥 진행 */ }
}
function resetLearning() {
  const s = seed();
  state.active = s.active; state.blocked = s.blocked; state.decisions = s.decisions;
  state.lastValidation = null; state.rejectOpen = null;
  try { localStorage.removeItem(LS_KEY); } catch { /* noop */ }
  runSelected(); renderRules();
}

const scenarioById = (id) => SCENARIOS.find((s) => s.id === id);
const currentScenario = () => scenarioById(state.selected) || SCENARIOS[0];

// ────────────────────────────── 언어·테마 ──────────────────────────────

const staticOriginals = new Map();
function applyStaticLang() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (!staticOriginals.has(el)) staticOriginals.set(el, el.innerHTML);
    const ko = staticOriginals.get(el);
    el.innerHTML = state.lang === 'en' && EN_STATIC[key] ? EN_STATIC[key] : ko;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  });
}

/** 동적 영역의 정확히 일치하는 한국어 텍스트 노드를 English 로 바꾼다 (다시 그릴 때마다 호출) */
function translateTree(root) {
  if (!root || state.lang !== 'en') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const jobs = [];
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue;
    const trimmed = t.trim();
    if (!trimmed) continue;
    const en = EN_DYN[trimmed];
    if (en) jobs.push([n, t.replace(trimmed, en)]);
  }
  for (const [node, val] of jobs) node.nodeValue = val;
}

function refreshDynamic() {
  updateHeroStats();
  renderScenarioList();
  renderScenario();
  renderResult();
  renderRules();
  renderBench();
  renderReplay();
  const rp = $('#replay-play'); if (rp && !state.playing) rp.textContent = L('재생', 'Play');
}

function setLang(lang) {
  state.lang = lang === 'en' ? 'en' : 'ko';
  document.documentElement.lang = state.lang;
  document.documentElement.setAttribute('data-lang', state.lang);
  try { localStorage.setItem(LS_LANG, state.lang); } catch { /* noop */ }
  const btn = $('#lang-toggle');
  if (btn) btn.textContent = state.lang === 'en' ? '한국어' : 'EN';
  applyStaticLang();
  state.last = analyzeSnapshot(currentScenario(), { rules: state.active, lang: state.lang });
  state.lastValidation = null; state.rejectOpen = null;
  refreshDynamic();
  if (state.view === 'replay') renderReplay();
}

function updateThemeLabel() {
  const icon = $('#theme-icon');
  if (!icon) return;
  icon.textContent = state.theme === 'light' ? L('어둡게', 'Dark') : L('밝게', 'Light');
  const btn = $('#theme-toggle');
  if (btn) btn.setAttribute('aria-pressed', state.theme === 'light' ? 'true' : 'false');
}

function setTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  try { localStorage.setItem(LS_THEME, state.theme); } catch { /* noop */ }
  updateThemeLabel();
}

// ────────────────────────────── 일정 점검 화면 ──────────────────────────────

function shortTitle(s) {
  const t = titleOf(s);
  const parts = t.split(' — ');
  return parts.length > 1 ? parts.slice(1).join(' — ') : t;
}

function renderScenarioList() {
  const box = $('#scenario-list');
  let html = '';
  for (const cat of CAT_ORDER) {
    const items = SCENARIOS.filter((s) => s.category === cat);
    if (!items.length) continue;
    html += `<div class="group">${esc(catLabel(cat))} · ${items.length}</div>`;
    for (const s of items) {
      html += `<button type="button" class="scenario-item" data-scenario="${esc(s.id)}" aria-pressed="${s.id === state.selected ? 'true' : 'false'}"><span class="sid">${esc(s.id)}</span>${esc(shortTitle(s))}</button>`;
    }
  }
  box.innerHTML = html;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  const musts = SCENARIOS.reduce((a, s) => a + s.mustAlert.length, 0);
  const evs = SCENARIOS.reduce((a, s) => a + s.events.length, 0);
  $('#scenario-count-note').textContent = L(`${SCENARIOS.length}개 시나리오 · 일정 ${evs}건 · 정답 긴급 알림 ${musts}건`, `${SCENARIOS.length} scenarios · ${evs} items · ${musts} true urgent alerts`);
  translateTree(box);
}

function metricLine(ev) {
  if (ev.kind === 'visit') {
    return L(`${hm(ev.startMin)} · ${ev.durationMin}분${ev.overlapMin ? ` · ${ev.overlapWith}와 ${ev.overlapMin}분 겹침` : ' · 겹침 없음'}${ev.telemedicine ? ' · 비대면' : ''}`,
      `${hm(ev.startMin)} · ${ev.durationMin} min${ev.overlapMin ? ` · overlaps ${ev.overlapWithEn} by ${ev.overlapMin} min` : ' · no overlap'}${ev.telemedicine ? ' · telemedicine' : ''}`);
  }
  if (ev.kind === 'travel') {
    return L(`간격 ${ev.gapMin}분 · 이동 ${ev.travelMin}분 · 필요 여유 ${ev.bufferMin}분${ev.spike ? ' · 일시 스파이크' : ''}${ev.transportArranged ? ' · 이동 수단 예약' : ''}`,
      `gap ${ev.gapMin} min · travel ${ev.travelMin} min · need buffer ${ev.bufferMin} min${ev.spike ? ' · one-day spike' : ''}${ev.transportArranged ? ' · transport arranged' : ''}`);
  }
  if (ev.kind === 'fasting') {
    const start = ev.testMin - ev.fastingHours * 60;
    return L(`검사 ${hm(ev.testMin)} · 금식 ${ev.fastingHours}시간(${hm(start)}부터) · 식사 ${ev.mealMin == null ? '없음' : hm(ev.mealMin)}${ev.mealLight ? ' · 가벼운 식사' : ''}${ev.medAllowed ? ' · 허용 약' : ''}`,
      `test ${hm(ev.testMin)} · ${ev.fastingHours}h fast from ${hm(start)} · meal ${ev.mealMin == null ? 'none' : hm(ev.mealMin)}${ev.mealLight ? ' · light meal' : ''}${ev.medAllowed ? ' · permitted med' : ''}`);
  }
  if (ev.kind === 'med') {
    return L(`남은 ${ev.remainingDays}일 · 리드타임 ${ev.leadDays}일${ev.refillEtaDays != null ? ` · 리필 ${ev.refillEtaDays}일 뒤` : ''}${ev.nextVisitDays != null ? ` · 다음 진료 ${ev.nextVisitDays}일 뒤` : ''}${ev.prn ? ' · 필요시' : ''}${ev.paused ? ' · 중단' : ''}`,
      `${ev.remainingDays} days left · lead time ${ev.leadDays}d${ev.refillEtaDays != null ? ` · refill in ${ev.refillEtaDays}d` : ''}${ev.nextVisitDays != null ? ` · next visit in ${ev.nextVisitDays}d` : ''}${ev.prn ? ' · prn' : ''}${ev.paused ? ' · paused' : ''}`);
  }
  if (ev.kind === 'companion') {
    return L(`${hm(ev.startMin)} · 동행 ${ev.required ? '필수' : '불필요'} · ${compL(ev.compStatus)}${ev.phoneOk ? ' · 전화 가능' : ''}${ev.companionName ? ` (${ev.companionName})` : ''}`,
      `${hm(ev.startMin)} · companion ${ev.required ? 'required' : 'not required'} · ${compL(ev.compStatus)}${ev.phoneOk ? ' · phone ok' : ''}${ev.companionName ? ` (${companionName(ev.companionName, true)})` : ''}`);
  }
  if (ev.kind === 'pickup') {
    return L(`진료 ${hm(ev.visitEndMin)} 종료 · 약국 ${hm(ev.closeMin)} 마감 · 수령 ${ev.pickupMin}분${ev.deliveryEtaDays != null ? ` · 배송 ${ev.deliveryEtaDays}일 뒤` : ''}${ev.differentPharmacy ? ' · 다른 약국 가능' : ''}${ev.spike ? ' · 일시 지연' : ''}`,
      `visit ends ${hm(ev.visitEndMin)} · pharmacy closes ${hm(ev.closeMin)} · pickup ${ev.pickupMin} min${ev.deliveryEtaDays != null ? ` · delivery in ${ev.deliveryEtaDays}d` : ''}${ev.differentPharmacy ? ' · another pharmacy' : ''}${ev.spike ? ' · one-day spike' : ''}`);
  }
  return enNow() ? '' : (ev.note || '');
}

function snapshotPanel(sc) {
  const places = [...new Set(sc.events.map((e) => e.place))];
  const chips = [
    `<span class="chip neutral">${esc(patientL(sc.patient))}</span>`,
    `<span class="chip neutral">${esc(sc.date)}</span>`,
    `<span class="chip neutral">${places.length}${L('곳', ' places')}</span>`,
  ].join('');
  const rows = sc.events.map((ev) => `<li><span class="ci-name">${esc(placeL(ev.place))} · ${esc(itemL(ev.title))}</span><span class="ci-meta">${esc(kindL(ev.kind))} · ${esc(ev.code)}</span></li>`).join('');
  return `<div class="snapshot">
    <div class="snapshot-head"><span class="lbl">${esc(L('하루 돌봄 일정 스냅샷', 'Daily care schedule snapshot'))}</span>${chips}</div>
    <p class="snapshot-notes">${esc(summaryOf(sc) || '')}</p>
    <ul class="snapshot-items">${rows}</ul>
  </div>`;
}

function eventMeta(ev) {
  const bits = [kindL(ev.kind)];
  if (ev.status && ev.status !== 'active') bits.push(statusL(ev.status));
  if (ev.note && !enNow()) bits.push(ev.note);
  return bits;
}

function verdictChip(finding) {
  if (!finding) return `<span class="chip neutral verdict">${esc(L('점검 전', 'Not run'))}</span>`;
  if (finding.disposition === 'quiet' && finding.ruleId) return `<span class="chip quiet verdict">${esc(L(`학습 규칙 ${finding.ruleId} · 조용히`, `learned rule ${finding.ruleId} · quiet`))}</span>`;
  if (finding.disposition === 'quiet') return `<span class="chip quiet verdict">${esc(L(`조용히 통과 · ${finding.runbookId}`, `quiet · ${finding.runbookId}`))}</span>`;
  if (finding.reasonType === 'gray') return `<span class="chip warn verdict">${esc(L(`판단 갈림 · ${finding.runbookId}`, `judgment call · ${finding.runbookId}`))}</span>`;
  return `<span class="chip alert verdict">${esc(L(`알림 · ${finding.runbookId}`, `alert · ${finding.runbookId}`))}</span>`;
}

function eventCard(ev, finding) {
  return `<article class="line" data-event="${esc(ev.id)}">
    <div class="line-head">
      <span class="eid">${esc(ev.id)}</span>
      <span class="lamount">${esc(patientL(ev.patient))} · ${esc(placeL(ev.place))} · ${esc(ev.code)}</span>
    </div>
    <h3 class="etitle">${esc(itemL(ev.title))} · ${esc(metricLine(ev))}</h3>
    <div class="line-meta">${esc(eventMeta(ev).join(' · '))}</div>
    <div class="actions"><span class="decision-tag">${esc(L('판정', 'Verdict'))}</span>${verdictChip(finding)}</div>
  </article>`;
}

function renderScenario() {
  const sc = currentScenario();
  const res = state.last && state.last.scenarioId === sc.id ? state.last : null;
  const byEvent = {};
  if (res) res.findings.forEach((f) => { byEvent[f.eventId] = f; });
  $('#sc-title').textContent = `${sc.id} · ${titleOf(sc)}`;
  $('#sc-meta').textContent = `${catLabel(sc.category)} · ${patientL(sc.patient)} · ${sc.date} · ${L('일정', 'items')} ${sc.events.length}${L('건', '')} · ${L('정답 긴급 알림', 'true urgent alerts')} ${sc.mustAlert.length}${L('건', '')}`;
  $('#sc-snapshot').innerHTML = snapshotPanel(sc);  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  $('#sc-events').innerHTML = `<div class="line-list">${sc.events.map((ev) => eventCard(ev, byEvent[ev.id])).join('')}</div>`;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  translateTree($('#sc-meta').parentElement);
  translateTree($('#sc-snapshot'));
  translateTree($('#sc-events'));
}

function latestDecision(scenarioId, findingId) {
  for (let i = state.decisions.length - 1; i >= 0; i--) {
    const d = state.decisions[i];
    if (d.scenarioId === scenarioId && d.findingId === findingId) return d;
  }
  return null;
}

function evidenceTable(f) {
  const ev = f.evidence.event;
  const s = f.evidence.signals;
  let rows = [];
  if (ev.kind === 'visit') {
    rows = [
      [L('시작', 'Start'), hm(ev.startMin), `${ev.durationMin}${L('분', ' min')}`],
      [L('겹침', 'Overlap'), ev.overlapMin ? `${ev.overlapMin}${L('분', ' min')}` : L('없음', 'none'), ev.overlapWith ? (enNow() ? ev.overlapWithEn : ev.overlapWith) : '—'],
      [L('대체', 'Alternative'), ev.telemedicine ? L('비대면 가능', 'telemedicine') : '—', '—'],
    ];
  } else if (ev.kind === 'travel') {
    rows = [
      [L('간격', 'Gap'), `${ev.gapMin}${L('분', ' min')}`, `${L('이동', 'travel')} ${ev.travelMin}${L('분', ' min')}`],
      [L('필요 여유', 'Buffer needed'), `${ev.bufferMin}${L('분', ' min')}`, `${L('이동+여유', 'travel + buffer')} ${ev.travelMin + ev.bufferMin}${L('분', ' min')}`],
      [L('현재 여유', 'Current slack'), `${s.slack == null ? '—' : s.slack}${L('분', ' min')}`, s.deficit != null ? `${L('부족', 'short')} ${s.deficit}${L('분', ' min')}` : '—'],
      [L('문맥', 'Context'), ev.spike ? L('일시 스파이크', 'one-day spike') : ev.transportArranged ? L('이동 수단 예약', 'transport arranged') : '—', '—'],
    ];
  } else if (ev.kind === 'fasting') {
    rows = [
      [L('검사', 'Test'), hm(ev.testMin), `${L('금식', 'fast')} ${ev.fastingHours}${L('시간', 'h')}`],
      [L('금식 시작', 'Fast starts'), hm(s.fastingStart), '—'],
      [L('식사', 'Meal'), ev.mealMin == null ? L('없음', 'none') : hm(ev.mealMin), s.mealToTestHours == null ? '—' : `${d1(s.mealToTestHours)}${L('시간', 'h')}`],
      [L('문맥', 'Context'), ev.mealLight ? L('가벼운 식사', 'light meal') : ev.medAllowed ? L('허용 약', 'permitted med') : '—', '—'],
    ];
  } else if (ev.kind === 'med') {
    rows = [
      [L('남은 약', 'Days left'), `${ev.remainingDays}${L('일', 'd')}`, `${L('리드타임', 'lead time')} ${ev.leadDays}${L('일', 'd')}`],
      [L('리필 예약', 'Refill scheduled'), ev.refillEtaDays != null ? `${ev.refillEtaDays}${L('일 뒤', 'd')}` : L('없음', 'none'), '—'],
      [L('다음 진료', 'Next visit'), ev.nextVisitDays != null ? `${ev.nextVisitDays}${L('일 뒤', 'd')}` : L('없음', 'none'), '—'],
      [L('문맥', 'Context'), ev.prn ? L('필요시 복용', 'as-needed') : ev.paused ? L('중단', 'paused') : '—', '—'],
    ];
  } else if (ev.kind === 'companion') {
    rows = [
      [L('시작', 'Start'), hm(ev.startMin), ev.required ? L('동행 필수', 'companion required') : L('동행 불필요', 'not required')],
      [L('동행 상태', 'Companion'), compL(ev.compStatus), ev.companionName ? (enNow() ? companionName(ev.companionName, true) : ev.companionName) : '—'],
      [L('전화 동행', 'Phone support'), ev.phoneOk ? L('가능', 'possible') : '—', '—'],
    ];
  } else if (ev.kind === 'pickup') {
    rows = [
      [L('진료 종료', 'Visit ends'), hm(ev.visitEndMin), `${L('약국 마감', 'closes')} ${hm(ev.closeMin)}`],
      [L('수령 시간', 'Pickup'), `${ev.pickupMin}${L('분', ' min')}`, `${L('필요 여유', 'buffer')} ${ev.bufferMin}${L('분', ' min')}`],
      [L('현재 여유', 'Current slack'), `${s.slack == null ? '—' : s.slack}${L('분', ' min')}`, s.deficit != null ? `${L('부족', 'short')} ${s.deficit}${L('분', ' min')}` : '—'],
      [L('문맥', 'Context'), ev.deliveryEtaDays != null ? `${L('배송', 'delivery')} ${ev.deliveryEtaDays}${L('일 뒤', 'd')}` : ev.differentPharmacy ? L('다른 약국 가능', 'another pharmacy') : ev.spike ? L('일시 지연', 'one-day spike') : '—', '—'],
    ];
  }
  const meta = `${L('일정 이벤트', 'Schedule item')} ${ev.id} · ${ev.patientLabel} · ${ev.placeLabel} · ${ev.itemLabel} (${ev.code})${ev.note && !enNow() ? ` · ${ev.note}` : ''}`;
  return `<div class="diff">
    <span class="lbl">${esc(meta)}</span>
    <table class="cmp">
      <thead><tr><th>${esc(L('항목', 'Item'))}</th><th class="num">${esc(L('관측·현재', 'Observed'))}</th><th class="num">${esc(L('기준·필요', 'Threshold / need'))}</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${esc(r[1])}</td><td class="num">${esc(r[2])}</td></tr>`).join('')}</tbody>
    </table>
  </div>`;
}

function rejectBoxHtml(f) {  // nextsast:ignore ULTRA-GOV-004 — approve/reject* 함수명 정의(단어 경계 없는 정규식 오탐)
  const options = REJECT_REASONS.map((r, i) => `<label class="reason-option">
      <input type="radio" name="reason-${esc(f.id)}" value="${esc(r.code)}" ${i === 0 ? 'checked' : ''} />
      <span><span class="rl">${esc(enNow() ? (r.labelEn || r.label) : r.label)}</span><span class="rh">${esc(enNow() ? (r.hintEn || r.hint) : r.hint)}</span></span>
    </label>`).join('');
  return `<div class="reject-box" data-reject-for="${esc(f.id)}">
    <fieldset>
      <legend>${esc(L('왜 거절하나요? 이유가 규칙 후보가 됩니다', 'Why reject? The reason becomes a rule candidate'))}</legend>
      ${options}
    </fieldset>
    <input type="text" placeholder="${esc(L('메모(선택) — 예: 지금 출발하면 될 수도 있어요', 'Note (optional) — e.g. leaving now might still work'))}" aria-label="${esc(L('거절 메모', 'Reject note'))}" />
    <div class="actions">
      <button class="btn small accent" type="button" data-action="submit-reject" data-fid="${esc(f.id)}">${esc(L('거절하고 회귀시험 돌리기', 'Reject and run regression test'))}</button>
      <button class="btn small ghost" type="button" data-action="cancel-reject">${esc(L('취소', 'Cancel'))}</button>
    </div>
  </div>`;
}

function validationHtml(v) {
  const val = v.validation;
  const pass = val.passed;
  const miss = val.missList && val.missList.length
    ? `<ul>${val.missList.map((m) => `<li>${esc(m.scenarioId)} ${esc(m.title)} — ${esc(L('이벤트', 'event'))} ${esc(m.event || '')} · ${esc(reasonLabel(m.type))} ${esc(m.note || '')}</li>`).join('')}</ul>` : '';
  const fixed = val.fpFixed && val.fpFixed.length
    ? `<ul>${val.fpFixed.slice(0, 4).map((x) => `<li>${esc(x.scenarioId)} · ${esc((x.text || '').slice(0, 70))}</li>`).join('')}</ul>` : '';
  return `<div class="validation ${pass ? 'pass' : 'fail'}">
    <div class="vh"><span class="chip ${pass ? 'ok' : 'alert'}">${esc(pass ? L('규칙 활성화', 'Rule activated') : L('규칙 차단', 'Rule blocked'))}</span> ${esc(v.rule.id)} · ${esc(enNow() ? (v.rule.reasonTextEn || v.rule.reasonText) : v.rule.reasonText)}</div>
    <div class="vb">${esc(L(`과거 ${val.cases}개 돌봄 일정 시나리오 회귀시험 — 오탐`, `Regression over ${val.cases} historical care scenarios — FP`))} <b>${val.fpBefore} → ${val.fpAfter}</b> (${val.fpReduced > 0 ? `-${val.fpReduced}` : L('변화 없음', 'no change')}) · ${esc(L('미탐', 'FN'))} <b>${val.misses}</b> · ${esc(val.reason)}</div>
    ${miss}${fixed}
  </div>`;
}

function proposalHtml(f) {
  const p = f.proposal;
  if (!p) return '';
  return `<div class="patch-box">
    <div class="pb-head"><span class="chip neutral">${esc(p.tentative ? L('재조율 계획 · 사람 확인', 'Reschedule plan · human review') : L('재조율 계획', 'Reschedule plan'))}</span><span class="pb-file">${esc(p.action)}</span><span>${esc(p.actionLabel)}</span></div>
    ${p.note ? `<div class="pb-note">${esc(p.note)}</div>` : ''}
    <pre><span class="del">- ${esc(p.before)}</span><span class="add">+ ${esc(p.after)}</span></pre>
    <div class="pb-verify">${esc(L('확인 방법', 'How to verify'))} — <code>${esc(p.verify)}</code></div>
  </div>`;
}

function findingCard(f) {
  const sc = currentScenario();
  const dec = latestDecision(sc.id, f.id);
  const isQuiet = f.disposition === 'quiet';
  const isGray = f.reasonType === 'gray';
  const sevCls = isQuiet ? ' quiet-item' : isGray ? ' gray-item' : '';
  let badge;
  if (isQuiet) {
    badge = f.ruleId
      ? `<span class="chip quiet">${esc(L('학습 규칙으로 조용히', 'Quiet by learned rule'))}</span><span class="chip neutral">${esc(f.ruleId)}</span>`
      : `<span class="chip quiet">${esc(L('조용히 통과', 'Quietly passed'))}</span><span class="chip neutral">${esc(f.runbookId)}</span><span class="chip neutral">${esc(quietLabel(f.quietClass))}</span>`;
  } else {
    badge = `<span class="chip ${isGray ? 'warn' : 'alert'}">${esc(isGray ? L('판단 갈림', 'Judgment call') : L('알림', 'Alert'))}</span><span class="chip neutral">${esc(f.runbookId)}</span><span class="chip neutral">${esc(reasonLabel(f.reasonType))}</span>`;
  }
  const meta = [];
  meta.push(`${f.eventId} · ${f.patientLabel || patientL(f.patient)} · ${f.placeLabel || placeL(f.place)} · ${f.code} · ${f.itemLabel || itemL(f.item)}`);
  if (isQuiet && f.quietReason) meta.push(f.quietReason);
  if (isGray && f.grayClass) meta.push(grayLabel(f.grayClass));
  let actions = '';
  if (!isQuiet) {
    if (dec && dec.decision === 'approve') {
      actions = `<div class="actions"><span class="chip ok">${esc(L('승인됨', 'Approved'))}</span><span class="decision-tag">${esc(L('재조율 계획이 실행 목록에 담겼습니다 — 자동 변경 없음', 'The reschedule plan is on the execution list — nothing changes automatically'))}</span></div>`;
    } else {
      const blockedNote = dec && dec.decision === 'reject' && dec.accepted === false ? `<span class="chip alert">${esc(L(`거절했지만 규칙 차단됨 (${dec.ruleId || ''})`, `Rejected, but the rule was blocked (${dec.ruleId || ''})`))}</span>` : '';
      actions = `<div class="actions">
        <button class="btn small primary" type="button" data-action="approve" data-fid="${esc(f.id)}">${esc(L('타당 · 재조율 계획 승인', 'Accept · approve reschedule plan'))}</button>
        <button class="btn small danger" type="button" data-action="open-reject" data-fid="${esc(f.id)}">${esc(L('거절…', 'Reject…'))}</button>
        ${blockedNote}
      </div>`;
      if (state.rejectOpen === f.id) actions += rejectBoxHtml(f);
    }
  }
  const val = state.lastValidation && state.lastValidation.scenarioId === sc.id && state.lastValidation.findingId === f.id ? validationHtml(state.lastValidation) : '';
  return `<article class="finding${sevCls}" data-fid="${esc(f.id)}" data-event="${esc(f.eventId)}">
    <div class="finding-head">${badge}<span class="title">${esc(f.title)}</span></div>
    <p class="detail">${esc(f.detail)}</p>
    ${isQuiet ? '' : evidenceTable(f)}
    ${isQuiet ? '' : proposalHtml(f)}
    <div class="meta">${esc(meta.join(' · '))}</div>
    ${actions}
    ${val}
  </article>`;
}

function renderResult() {
  const root = $('#result-root');
  const res = state.last;
  if (!res) { root.innerHTML = ''; return; }
  const sc = currentScenario();
  const isApproved = (f) => { const d = latestDecision(sc.id, f.id); return d && d.decision === 'approve'; };
  const alerts = res.alerts.filter((f) => !isApproved(f));
  const approved = res.alerts.filter((f) => isApproved(f));
  const quiet = res.findings.filter((f) => f.disposition === 'quiet');
  const s = res.summary;
  const bar = `<div class="summary-bar" role="group" aria-label="${esc(L('일정 점검 요약', 'Schedule check summary'))}">
    <div class="cell"><div class="v">${s.events}</div><div class="k">${esc(L('분석한 일정', 'Items checked'))}</div></div>
    <div class="cell"><div class="v alert">${res.alerts.length}</div><div class="k">${esc(L('사람에게 묻는 알림', 'Alerts for a person'))}</div></div>
    <div class="cell"><div class="v">${s.gray}</div><div class="k">${esc(L('판단 갈림', 'Judgment calls'))}</div></div>
    <div class="cell"><div class="v quiet">${s.closed}</div><div class="k">${esc(L('조용히 통과', 'Quietly passed'))}</div></div>
    <div class="cell"><div class="v">${s.rulesApplied}</div><div class="k">${esc(L('학습 규칙 적용', 'Learned rules applied'))}</div></div>
  </div>`;
  const head = alerts.length
    ? `<div class="section-title">${esc(L('알림 — 재조율 승인 대기', 'Alerts — awaiting reschedule approval'))} <span class="count">${alerts.length}${esc(L('건', ''))} — ${esc(L('긴급', 'urgent'))} ${alerts.filter((f) => f.reasonType !== 'gray').length} · ${esc(L('판단 갈림', 'judgment call'))} ${alerts.filter((f) => f.reasonType === 'gray').length} · ${esc(L('실행 대기', 'actionable'))} ${s.actionable}${esc(L('건', ''))}</span></div>${alerts.map(findingCard).join('')}`
    : `<div class="panel" style="margin-top: 20px"><h3 style="font-size: 17px">${esc(L('알릴 것이 없습니다 — 지금 재조율할 것이 없는 하루', 'Nothing to raise — no reschedule needed today'))}</h3><p class="hint" style="margin-top: 8px">${esc(L(`이 스냅샷에서 실제로 재조율이 필요한 일정을 찾지 못했습니다. 조용히 통과한 일정 ${quiet.length}건은 아래에 이유와 함께 기록했습니다.`, `No item in this snapshot needs rescheduling. ${quiet.length} quietly passed items are logged below with reasons.`))}</p></div>`;
  const approvedHtml = approved.length
    ? `<div class="section-title">${esc(L('승인한 재조율 계획', 'Approved reschedule plans'))} <span class="count">${approved.length}${esc(L('건 — 실행 목록', ' — execution list'))}</span></div>${approved.map(findingCard).join('')}` : '';
  const quietHtml = quiet.length
    ? `<div class="section-title">${esc(L('조용히 통과한 일정', 'Quietly passed items'))} <span class="count">${quiet.length}${esc(L('건 — 이유가 적힌 것만', ' — with reasons'))}</span></div>${quiet.map(findingCard).join('')}` : '';
  root.innerHTML = bar + head + approvedHtml + quietHtml;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  translateTree(root);
}

function runSelected() {
  const sc = currentScenario();
  state.last = analyzeSnapshot(sc, { rules: state.active, lang: state.lang });
  state.step = 0; state.rejectOpen = null;
  renderScenarioList(); renderScenario(); renderResult(); renderReplay(); updateHeroStats();
}

function approveFinding(fid) {  // nextsast:ignore ULTRA-GOV-004 — approve/reject* 함수명 정의(단어 경계 없는 정규식 오탐)
  const sc = currentScenario();
  const f = state.last && state.last.findings.find((x) => x.id === fid);
  if (!f) return;
  state.decisions.push({
    scenarioId: sc.id, findingId: fid, eventId: f.eventId, reasonType: f.reasonType,
    title: f.title, decision: 'approve', at: new Date().toISOString(),
  });
  save(); renderResult(); renderRules();
}

function submitReject(fid) {
  const sc = currentScenario();
  const f = state.last && state.last.findings.find((x) => x.id === fid);
  if (!f) return;
  const box = document.querySelector(`[data-reject-for="${fid}"]`);
  if (!box) return;
  const picked = box.querySelector('input[type="radio"]:checked');
  const reasonCode = picked ? picked.value : 'this_only';
  const memo = (box.querySelector('input[type="text"]') || {}).value || '';
  const existing = [...state.active, ...state.blocked];
  const candidate = buildRuleCandidate(f, reasonCode, memo, sc.id, existing);
  const validation = validateCandidate(candidate, SCENARIOS, state.active);
  candidate.validation = validation;
  candidate.status = validation.passed ? 'active' : 'blocked';
  state.decisions.push({
    scenarioId: sc.id, findingId: fid, eventId: f.eventId, reasonType: f.reasonType, title: f.title,
    decision: 'reject', reasonCode: candidate.reasonCode, reasonText: candidate.reasonText,
    ruleId: candidate.id, accepted: validation.passed, at: new Date().toISOString(),
  });
  if (validation.passed) state.active.push(candidate); else state.blocked.push(candidate);
  state.lastValidation = { scenarioId: sc.id, findingId: fid, rule: candidate, validation };
  state.rejectOpen = null;
  save();
  state.last = analyzeSnapshot(sc, { rules: state.active, lang: state.lang });
  renderScenario(); renderResult(); renderRules(); renderReplay();
  const vbox = document.querySelector(`[data-fid="${fid}"] .validation`) || document.querySelector('.validation');
  if (vbox && vbox.scrollIntoView) vbox.scrollIntoView({ block: 'nearest' });
}

// ────────────────────────────── 재생 화면 ──────────────────────────────

function renderReplay() {
  if (!state.last) return;
  const res = state.last;
  const sc = currentScenario();
  $('#replay-scenario-note').textContent = `${sc.id} · ${titleOf(sc)} — ${L('도구 호출', 'tool calls')} ${res.trace.length}${L('단계', ' steps')} · ${L('총', 'total')} ${res.latencyMs}ms · ${L('알림', 'alerts')} ${res.alerts.length} · ${L('조용히 통과', 'quiet')} ${res.quies.length}`;
  const list = $('#timeline-list');
  /* nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음 */ list.innerHTML = res.trace.map((t, i) => `<button type="button" class="tl-step" role="listitem" data-step="${i}" aria-current="${i === state.step ? 'step' : 'false'}">
      <span class="tl-num">${String(t.seq).padStart(2, '0')}</span>
      <span><span class="tl-tool">${esc(t.tool)}</span><br><span class="tl-detail">${esc(t.detail)}</span></span>
      <span class="tl-ms">${esc(String(t.ms))}ms</span>
    </button>`).join('');
  const scrub = $('#replay-scrub');
  scrub.max = String(res.trace.length - 1);
  scrub.value = String(state.step);
  $('#replay-pos').textContent = `${state.step + 1} / ${res.trace.length}`;
  const t = res.trace[state.step];
  /* nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음 */ $('#replay-stage').innerHTML = `
    <div class="stage-step">${esc(L('단계', 'Step'))} ${String(t.seq).padStart(2, '0')} · ${esc(t.tool)} · ${esc(String(t.ms))}ms</div>
    <h3>${esc(t.label)}</h3>
    <p class="stage-detail">${esc(t.detail)}</p>
    <pre>${esc(JSON.stringify(t.data, null, 2))}</pre>`;
  translateTree(list);
  translateTree($('#replay-stage'));
}

function setStep(i) {
  if (!state.last) return;
  const n = state.last.trace.length;
  state.step = Math.max(0, Math.min(n - 1, i));
  renderReplay();
}

function stopPlay() {
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  state.playing = false;
  const btn = $('#replay-play');
  if (btn) btn.textContent = L('재생', 'Play');
}
function startPlay() {
  if (!state.last) return;
  if (state.playing) { stopPlay(); return; }
  state.playing = true;
  $('#replay-play').textContent = L('멈춤', 'Pause');
  if (state.step >= state.last.trace.length - 1) state.step = 0;
  renderReplay();
  state.timer = setInterval(() => {
    if (state.step >= state.last.trace.length - 1) { stopPlay(); return; }
    state.step += 1;
    renderReplay();
  }, 900);
}

// ────────────────────────────── 규칙 화면 ──────────────────────────────

function scopeDesc(scope) {
  if (!scope) return '';
  if (scope.exact) {
    const g = scope.grayClass ? ` / ${grayLabel(scope.grayClass)}` : '';
    return enNow()
      ? `this event only · scenario ${scope.scenarioId || ''} · event ${scope.eventId || ''} · ${reasonLabel(scope.reasonType || '')}${g}`
      : `이 이벤트 한 건에만 · 시나리오 ${scope.scenarioId || ''} · 이벤트 ${scope.eventId || ''} · ${REASON_LABELS[scope.reasonType] || scope.reasonType || ''}${g}`;
  }
  const parts = [];
  if (scope.reasonType) parts.push(enNow() ? `alert type ${reasonLabel(scope.reasonType)}` : `알림 유형 ${REASON_LABELS[scope.reasonType] || scope.reasonType}`);
  if (scope.grayClass) parts.push(enNow() ? `judgment class ${grayLabel(scope.grayClass)}` : `판단 갈림 분류 ${GRAY_LABELS[scope.grayClass] || scope.grayClass}`);
  return parts.join(' · ') || L('전체', 'all');
}

function ruleCard(r) {
  const v = r.validation;
  const stats = v ? `<div class="rule-stats">
      <span>${esc(L('시험한 시나리오', 'Scenarios tested'))} <b>${v.cases}</b></span>
      <span>${esc(L('오탐', 'FP'))} <b>${v.fpBefore} → ${v.fpAfter}</b></span>
      <span>${esc(L('미탐', 'FN'))} <b>${v.misses}</b></span>
      <span>${v.passed ? esc(L('판정 통과', 'Passed')) : esc(L('판정 차단', 'Blocked'))}</span>
    </div>` : '';
  const cls = r.status === 'blocked' ? 'alert' : 'ok';
  const from = r.fromFinding ? `${esc(L('출처', 'From'))} ${esc(r.fromFinding.scenarioId)} · ${esc(L('이벤트', 'event'))} ${esc(r.fromFinding.eventId || '')} · ${esc(r.fromFinding.title || '')}` : '';
  const missList = v && v.missList && v.missList.length
    ? `<div class="vb" style="margin-top: 8px"><b>${esc(L('차단 사유 — 놓치게 되는 정답 긴급 알림', 'Why blocked — true urgent alerts that would be missed'))}</b><ul>${v.missList.map((m) => `<li>${esc(m.scenarioId)} ${esc(m.title)} · ${esc(L('이벤트', 'event'))} ${esc(m.event || '')} ${esc(reasonLabel(m.type))} ${esc(m.note || '')}</li>`).join('')}</ul></div>` : '';
  const fixed = v && v.fpFixed && v.fpFixed.length
    ? `<div class="vb" style="margin-top: 8px"><b>${esc(L('조용히 내려간 오탐', 'False alarms quieted'))}</b><ul>${v.fpFixed.slice(0, 5).map((x) => `<li>${esc(x.scenarioId)} ${esc((x.text || '').slice(0, 80))}</li>`).join('')}</ul></div>` : '';
  return `<article class="rule">
    <div class="rule-head"><span class="rule-id">${esc(r.id)}</span><span class="chip ${cls}">${esc(r.status === 'blocked' ? L('차단됨', 'Blocked') : L('활성', 'Active'))}</span><strong>${esc(enNow() ? (r.reasonTextEn || r.reasonText) : r.reasonText)}</strong></div>
    <div class="rule-scope">${esc(L('규칙 범위', 'Rule scope'))} — ${esc(scopeDesc(r.scope))}</div>
    <div class="why">${from}</div>
    ${stats}${missList}${fixed}
  </article>`;
}

function renderRules() {
  $('#active-count').textContent = `${state.active.length}${L('건', '')}`;
  $('#blocked-count').textContent = `${state.blocked.length}${L('건', '')}`;
  $('#active-rules').innerHTML = state.active.length ? state.active.map(ruleCard).join('') : `<p class="empty">${esc(L('활성 규칙이 없습니다.', 'No active rules.'))}</p>`;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  $('#blocked-rules').innerHTML = state.blocked.length ? state.blocked.map(ruleCard).join('') : `<p class="empty">${esc(L('차단된 후보가 없습니다.', 'No blocked candidates.'))}</p>`;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  const eps = BENCHMARK.learning.episodes;
  /* nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음 */ $('#learning-log').innerHTML = eps.map((e) => `<article class="rule">
      <div class="rule-head"><span class="rule-id">${esc(e.scenarioId)}</span><span class="chip ${e.accepted ? 'ok' : 'alert'}">${esc(e.accepted ? L('규칙 활성화', 'Rule activated') : L('규칙 차단', 'Rule blocked'))}</span><span class="chip neutral">${esc(rejectLabelOf(e.reasonCode))}</span>${e.ruleId ? `<span class="rule-id">${esc(e.ruleId)}</span>` : ''}<strong>${esc(e.message)}</strong></div>
      <p class="why">${esc(e.why)}</p>
    </article>`).join('');
  const ds = state.decisions.slice().reverse();
  $('#decision-count').textContent = `${state.decisions.length}${L('건', '')}`;
  $('#decision-log').innerHTML = ds.length  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
    ? ds.map((d) => `<article class="rule"><div class="rule-head"><span class="rule-id">${esc(d.scenarioId)}</span><span class="chip ${d.decision === 'approve' ? 'ok' : d.accepted === false ? 'alert' : 'warn'}">${esc(d.decision === 'approve' ? L('승인', 'Approved') : d.accepted === false ? L('거절 · 규칙 차단', 'Rejected · rule blocked') : L('거절 · 규칙 활성', 'Rejected · rule active'))}</span><strong>${esc(d.title || '')}</strong>${d.ruleId ? `<span class="rule-id">${esc(d.ruleId)}</span>` : ''}</div><p class="why">${esc(d.reasonText || '')} · ${esc((d.at || '').slice(0, 19).replace('T', ' '))}</p></article>`).join('')
    : `<p class="empty">${esc(L('아직 사람이 내린 결정이 없습니다. 일정 점검 화면에서 알림을 승인하거나 거절해 보세요.', 'No human decision yet. Approve or reject an alert on the Schedule check screen.'))}</p>`;
  translateTree($('#view-rules'));
}

// ────────────────────────────── 벤치마크 화면 ──────────────────────────────

function pct(x) { return `${(x * 100).toFixed(1)}%`; }

function renderBench() {
  const b = BENCHMARK;
  const s = b.systems;
  const sys = [s.baseline, s.agentBase, s.agentLearned];
  const names = {
    baseline: L('단순 Baseline (고정 임계치 룰)', 'Simple baseline (fixed thresholds)'),
    'agent-base': L('에이전트 · 기본 규칙', 'Agent · default runbook'),
    'agent-learned': L('에이전트 · 학습 규칙 후', 'Agent · after learned rules'),
  };
  $('#bench-note').textContent = L(`코퍼스 ${b.corpus.scenarios}개 돌봄 일정 시나리오 · 일정 ${b.corpus.events}건 · 정답 긴급 알림 ${b.corpus.mustAlert}건 · 시스템마다 ${b.repeat}회 반복(총 ${b.repeat * b.corpus.scenarios}회/시스템) · ${(b.generatedAt || '').slice(0, 10)} 실측`,
    `${b.corpus.scenarios} care scenarios · ${b.corpus.events} items · ${b.corpus.mustAlert} true urgent alerts · ${b.repeat} repeats each · measured ${(b.generatedAt || '').slice(0, 10)}`);
  const rows = sys.map((x) => `<tr class="${x.name === 'agent-learned' ? 'best' : ''}">
      <td><b>${esc(names[x.name])}</b></td>
      <td class="num">${x.precision.toFixed(3)}</td><td class="num">${x.recall.toFixed(3)}</td><td class="num"><b>${x.f1.toFixed(3)}</b></td>
      <td class="num">${x.tp}</td><td class="num">${x.fp}</td><td class="num">${x.fn}</td>
      <td class="num">${pct(x.falseAlarmRate)}</td><td class="num">${x.latencyMs.median.toFixed(2)}</td><td class="num">${x.latencyMs.p95.toFixed(2)}</td>
    </tr>`).join('');
  const bar = (label, value, cls) => `<div class="bar-row"><span>${esc(label)}</span><span class="bar-track"><span class="bar-fill ${cls}" style="display:block;width:${Math.round(value * 100)}%"></span></span><span class="bv">${value.toFixed(3)}</span></div>`;
  const runs = s.agentLearned.perRun.map((r, i) => `<tr><td class="num">${i + 1}</td><td class="num">${r.precision.toFixed(3)}</td><td class="num">${r.recall.toFixed(3)}</td><td class="num">${r.f1.toFixed(3)}</td><td class="num">${r.tp}</td><td class="num">${r.fp}</td><td class="num">${r.fn}</td><td class="num">${r.meanLatencyMs.toFixed(3)}</td></tr>`).join('');
  const ps = (sysName, i) => { const x = s[sysName].perScenario[i]; return `${x.fp}/${x.fn}`; };
  const tableRows = SCENARIOS.map((sc, i) => {
    const cat = catLabel(sc.category);
    const a = s.agentLearned.perScenario[i];
    const mark = a.fp || a.fn ? ' style="background: var(--warn-soft)"' : '';
    return `<tr${mark}><td class="num">${esc(sc.id)}</td><td class="wrap">${esc(titleOf(sc))}</td><td>${esc(cat)}</td><td class="num">${ps('baseline', i)}</td><td class="num">${ps('agentBase', i)}</td><td class="num">${ps('agentLearned', i)}</td></tr>`;
  }).join('');
  const learnRows = b.learning.episodes.map((e) => `<tr><td class="num">${esc(e.scenarioId)}</td><td class="num">${esc(e.eventId || '')}</td><td>${esc(rejectLabelOf(e.reasonCode))}</td><td>${e.accepted ? `${L('활성화', 'activated')} ${esc(e.ruleId || '')}` : `${L('차단', 'blocked')} ${esc(e.ruleId || '')}`}</td><td class="wrap">${esc(e.message)}</td></tr>`).join('');
  const catChips = Object.entries(b.corpus.byCategory).map(([k, v]) => `<span class="chip neutral">${esc(catLabel(k))} ${v}</span>`).join(' ');
  const typeChips = Object.entries(b.corpus.mustByType).map(([k, v]) => `<span class="chip neutral">${esc(reasonLabel(k))} ${v}</span>`).join(' ');
  const quietChips = Object.entries(b.corpus.quietByClass).map(([k, v]) => `<span class="chip neutral">${esc(quietLabel(k))} ${v}</span>`).join(' ');
  const grayChips = Object.entries(b.corpus.grayByClass).map(([k, v]) => `<span class="chip neutral">${esc(grayLabel(k))} ${v}</span>`).join(' ');
  const lat = s.agentLearned.latencyMs;
  const baseLat = s.baseline.latencyMs;
  /* nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음 */ $('#bench-root').innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2 style="font-size: 20px">${esc(L(`세 시스템 비교 — 같은 ${b.corpus.scenarios}개 돌봄 시나리오, 같은 채점`, `Three systems — same ${b.corpus.scenarios} care scenarios, same scoring`))}</h2><span class="note">${esc(L('오알람률 = 오탐 / 전체 알림 (불필요한 알림률)', 'False-alarm rate = FP / all alerts'))}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>${esc(L('시스템', 'System'))}</th><th class="num">${esc(L('정밀도', 'Precision'))}</th><th class="num">${esc(L('재현율', 'Recall'))}</th><th class="num">F1</th><th class="num">TP</th><th class="num">FP</th><th class="num">FN</th><th class="num">${esc(L('오알람률', 'False-alarm'))}</th><th class="num">${esc(L('지연 중앙(ms)', 'Latency median(ms)'))}</th><th class="num">p95(ms)</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div class="bars" style="margin-top: 20px">
        ${bar(names.baseline, s.baseline.f1, 'b1')}
        ${bar(names['agent-base'], s.agentBase.f1, 'b2')}
        ${bar(names['agent-learned'], s.agentLearned.f1, 'b3')}
      </div>
      <div class="legend"><span><i style="background: var(--accent)"></i>Baseline F1</span><span><i style="background: var(--warn)"></i>${esc(L('에이전트 기본 F1', 'Agent default F1'))}</span><span><i style="background: var(--ok)"></i>${esc(L('에이전트 학습 후 F1', 'Agent learned F1'))}</span></div>
      <p class="hint" style="margin-top: 12px">${esc(L(`기본 규칙만으로도 정답 긴급 알림 ${s.agentBase.tp}건을 모두 잡고(재현율 ${s.agentBase.recall.toFixed(2)}), 남은 오탐 ${s.agentBase.fp}건(경계 이동 여유·가벼운 식사·약 여분 경계·선택 동행) 중 사람이 거절한 세 사유가 규칙이 되어 ${s.agentLearned.fp}건으로 줄었습니다. Baseline 은 고정 임계선을 넘은 모든 일정을 문맥 없이 올려 조용히 통과할 ${s.baseline.fp}건을 오탐으로 내고, 이동 여유·금식 시간·리드타임·약국 여유 기준 때문에 실제로 위험한 ${s.baseline.fn}건은 놓칩니다.`, `Even the default runbook catches all ${s.agentBase.tp} true urgent alerts (recall ${s.agentBase.recall.toFixed(2)}). Of the ${s.agentBase.fp} remaining false alarms (borderline travel, light meal, borderline refill, optional companion), three human rejections became rules and brought it to ${s.agentLearned.fp}. The baseline raises every item that crosses a fixed threshold without context (${s.baseline.fp} false alarms) and misses ${s.baseline.fn} items that are risky by travel buffer, fasting time, lead time or pickup buffer.`))}</p>
    </div>

    <div class="panel">
      <div class="panel-head"><h2 style="font-size: 20px">${esc(L('코퍼스 구성', 'Corpus composition'))}</h2><span class="note">${esc(L(`일정 ${b.corpus.events}건 · 정답 긴급 알림 ${b.corpus.mustAlert}건 · 조용히 통과 ${b.corpus.quietEvents}건 · 판단 갈림 ${b.corpus.grayAlerts}건`, `${b.corpus.events} items · ${b.corpus.mustAlert} true urgent alerts · ${b.corpus.quietEvents} quiet · ${b.corpus.grayAlerts} judgment calls`))}</span></div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap">${catChips}</div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px">${typeChips}</div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px">${quietChips}</div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px">${grayChips}</div>
      <p class="hint" style="margin-top: 12px">${esc(L('정답 긴급 알림(mustAlert)은 일정 겹침(W1)·이동 시간 부족(W2)·금식 위반(W3)·약 소진 임박(W4)·동행 공백(W5)·약국 수령 시간 초과(W6)입니다. 그 밖의 알림 — 판단 갈림을 포함해 — 모두 오탐(FP)으로 셉니다.', 'True urgent alerts (mustAlert) are overlapping appointments (W1), travel shortfall (W2), fasting conflict (W3), medication running out (W4), companion gap (W5) and pharmacy closing too early (W6). Any other alert — including judgment calls — counts as a false alarm (FP).'))}</p>
    </div>

    <div class="panel">
      <div class="panel-head"><h2 style="font-size: 20px">${esc(L(`다회 반복 — 에이전트(학습 후) ${b.repeat}회`, `Repeats — agent (after learning) × ${b.repeat}`))}</h2><span class="note">${esc(L(`지연 평균 ${lat.mean.toFixed(3)}ms ± ${lat.sd.toFixed(3)}ms · 범위 ${lat.min.toFixed(2)}–${lat.max.toFixed(2)}ms`, `latency mean ${lat.mean.toFixed(3)}ms ± ${lat.sd.toFixed(3)}ms · range ${lat.min.toFixed(2)}–${lat.max.toFixed(2)}ms`))}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th class="num">${esc(L('회차', 'Run'))}</th><th class="num">${esc(L('정밀도', 'Precision'))}</th><th class="num">${esc(L('재현율', 'Recall'))}</th><th class="num">F1</th><th class="num">TP</th><th class="num">FP</th><th class="num">FN</th><th class="num">${esc(L('시나리오 평균 지연(ms)', 'Mean latency(ms)'))}</th></tr></thead>
        <tbody>${runs}</tbody>
      </table></div>
      <p class="hint" style="margin-top: 12px">${esc(L(`판단은 결정적이라 정밀도·재현율은 회차마다 같습니다. 지연만 회차마다 달라집니다. Baseline 지연 중앙 ${baseLat.median.toFixed(2)}ms — 에이전트는 약 ${lat.median > 0 ? Math.max(1, Math.round(lat.median / Math.max(0.001, baseLat.median))) : 0}배 더 걸리지만 그래도 1ms 아래입니다.`, `Decisions are deterministic, so precision and recall are identical every run; only latency varies. Baseline latency median ${baseLat.median.toFixed(2)}ms — the agent takes about ${lat.median > 0 ? Math.max(1, Math.round(lat.median / Math.max(0.001, baseLat.median))) : 0}× longer, still under 1ms.`))}</p>
    </div>

    <div class="panel">
      <div class="panel-head"><h2 style="font-size: 20px">${esc(L('시나리오별 오탐/미탐 (FP/FN)', 'Per-scenario FP/FN'))}</h2><span class="note">${esc(L('노란 줄 = 학습 후에도 남은 오탐 1건(선택 동행·전화 동행)', 'Yellow row = the one false alarm left after learning (optional or phone companion)'))}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th class="num">ID</th><th>${esc(L('돌봄 일정 시나리오', 'Care scenario'))}</th><th>${esc(L('분류', 'Category'))}</th><th class="num">Baseline</th><th class="num">${esc(L('에이전트 기본', 'Agent default'))}</th><th class="num">${esc(L('에이전트 학습 후', 'Agent learned'))}</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table></div>
    </div>

    <div class="panel">
      <div class="panel-head"><h2 style="font-size: 20px">${esc(L('거절 → 규칙 → 회귀시험 기록', 'Reject → rule → regression test log'))}</h2><span class="note">${esc(L(`스크립트 에피소드 ${b.learning.episodes.length}건 — ${b.repeat}회 반복에서 매번 같은 결과`, `${b.learning.episodes.length} scripted episodes — same result in all ${b.repeat} repeats`))}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th class="num">${esc(L('시나리오', 'Scenario'))}</th><th class="num">${esc(L('이벤트', 'Event'))}</th><th>${esc(L('거절 사유', 'Reject reason'))}</th><th>${esc(L('판정', 'Verdict'))}</th><th>${esc(L('회귀시험 결과', 'Regression result'))}</th></tr></thead>
        <tbody>${learnRows}</tbody>
      </table></div>
      <p class="hint" style="margin-top: 12px">${esc(L('네 번째 거절은 S13 E3 — 아버지 관절약이 2일 남았는데 처방·조제에 5일이 걸리는 진짜 긴급 알림을 넘기려 한 시도입니다. 그대로 규칙이 되면 그 알림을 놓치게 되어 미탐 1건으로 차단됩니다.', 'The fourth rejection targets S13 E3 — a real urgent alert where Father\'s joint med has 2 days left against a 5-day refill lead time. As a rule it would miss that alert, so it is blocked with 1 false negative.'))}</p>
    </div>`;
  translateTree($('#view-benchmark'));
}

// ────────────────────────────── 공통 ──────────────────────────────

function updateHeroStats() {
  const s = BENCHMARK.systems;
  /* nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음 */ $('#hero-stats').innerHTML = `
    <div class="cell"><div class="v">${s.agentLearned.f1.toFixed(3)}</div><div class="k">${esc(L('에이전트 F1 (학습 규칙 후)', 'Agent F1 (after learned rules)'))}</div></div>
    <div class="cell"><div class="v">${s.baseline.f1.toFixed(3)}</div><div class="k">${esc(L('단순 Baseline F1', 'Simple baseline F1'))}</div></div>
    <div class="cell"><div class="v">${s.agentLearned.tp} / ${BENCHMARK.corpus.mustAlert}</div><div class="k">${esc(L(`정답 긴급 알림 재현 (미탐 ${s.agentLearned.fn})`, `True urgent alerts caught (FN ${s.agentLearned.fn})`))}</div></div>
    <div class="cell"><div class="v">${BENCHMARK.repeat}${esc(L('회', '×'))}</div><div class="k">${esc(L(`반복 실측 · ${BENCHMARK.corpus.scenarios}개 시나리오`, `repeats · ${BENCHMARK.corpus.scenarios} scenarios`))}</div></div>`;
  translateTree($('#hero-stats'));
}

function showView(name) {
  const views = ['triage', 'replay', 'rules', 'benchmark', 'how'];
  if (!views.includes(name)) name = 'triage';
  state.view = name;
  for (const v of views) {
    const sec = document.getElementById(`view-${v}`);
    if (sec) sec.hidden = v !== name;
  }
  document.querySelectorAll('[data-view-link]').forEach((a) => {
    if (a.dataset.viewLink === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (name === 'replay') renderReplay();
  if (name === 'rules') renderRules();
  if (name === 'benchmark') renderBench();
  if (name !== 'replay') stopPlay();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function onRoute() {
  const h = (location.hash || '#triage').replace('#', '');
  showView(h);
}

// ────────────────────────────── 이벤트 연결 ──────────────────────────────

function bindEvents() {
  $('#scenario-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-scenario]');
    if (!btn) return;
    state.selected = btn.dataset.scenario;
    state.last = null; state.lastValidation = null; state.rejectOpen = null;
    renderScenarioList(); renderScenario();
    $('#result-root').innerHTML = `<div class="panel" style="margin-top: 20px"><p class="hint">${esc(L('일정 시나리오를 골랐습니다. 일정 점검 실행을 누르면 스냅샷과 일정을 판단합니다.', 'Scenario picked. Press Run schedule check to judge the snapshot and its items.'))}</p></div>`;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 번들 데이터(SCENARIOS)·esc() 처리 값만 템플릿에 넣음 — 사용자 입력 없음
  });
  $('#run-btn').addEventListener('click', () => { runSelected(); });
  $('#reset-state-btn').addEventListener('click', () => { resetLearning(); });
  $('#rules-reset-btn').addEventListener('click', () => { resetLearning(); });

  $('#result-root').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'approve') approveFinding(btn.dataset.fid);
    else if (action === 'open-reject') { state.rejectOpen = btn.dataset.fid; renderResult(); }
    else if (action === 'cancel-reject') { state.rejectOpen = null; renderResult(); }
    else if (action === 'submit-reject') submitReject(btn.dataset.fid);
  });

  $('#timeline-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step]');
    if (!btn) return;
    stopPlay();
    setStep(Number(btn.dataset.step));
  });
  $('#replay-scrub').addEventListener('input', (e) => { stopPlay(); setStep(Number(e.target.value)); });
  $('#replay-play').addEventListener('click', startPlay);
  $('#replay-prev').addEventListener('click', () => { stopPlay(); setStep(state.step - 1); });
  $('#replay-next').addEventListener('click', () => { stopPlay(); setStep(state.step + 1); });

  $('#lang-toggle').addEventListener('click', () => { setLang(state.lang === 'en' ? 'ko' : 'en'); });
  $('#theme-toggle').addEventListener('click', () => { setTheme(state.theme === 'light' ? 'dark' : 'light'); });

  window.addEventListener('hashchange', onRoute);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.rejectOpen) { state.rejectOpen = null; renderResult(); }
  });
}

function init() {
  state.lang = document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'ko';
  state.theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  loadSaved();
  bindEvents();
  const langBtn = $('#lang-toggle');
  if (langBtn) langBtn.textContent = state.lang === 'en' ? '한국어' : 'EN';
  applyStaticLang();
  updateThemeLabel();
  updateHeroStats();
  renderScenarioList();
  const sc = currentScenario();
  state.last = analyzeSnapshot(sc, { rules: state.active, lang: state.lang });
  state.step = 0;
  renderScenario();
  renderResult();
  renderRules();
  renderBench();
  renderReplay();
  onRoute();
  window.__UIA_READY__ = { version: VERSION, scenarios: SCENARIOS.length, activeRules: state.active.length, lang: state.lang };
}

init();
