/* 常胜阁 · 馆主工作台：本机草稿、手动录入、备份与 GitHub Pages 发布 */
import {
  STORAGE_KEYS, CATEGORIES, CATEGORY_ORDER, RESULTS, DEFAULT_PROFILE, PROFILE_LIMITS, FIELD_LIMITS, GAME_PRESETS,
  escapeHtml, makeId, emptyData, normalizeData, validateRecordInput, validateProfileInput,
  computeStats, hashData, hasDemoRecords, countDemoRecords, sortRecordsDesc,
  formatDots, formatDuration, todayISO, categoryMeta, resultLabel, parseList, deriveOverallResult,
} from './core.js';
import { icon, categoryIcon } from './icons.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const DEFAULT_PUBLISH = { repo: 'larbert/victory-hall', branch: 'main', remember: false };
const PROJECT_ROOT = './';

const state = {
  data: emptyData(),
  baselineHash: '',
  publishedAvailable: false,
  editingId: null,
  categoryTouched: false,
  opponentResultsDraft: new Map(),
  search: '',
  filterCategory: 'all',
  activeTab: 'records',
  publishing: false,
  confirmResolve: null,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};

/* ---------- 小工具 ---------- */

function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconDone === '1') return;
    el.innerHTML = icon(el.dataset.icon);
    el.dataset.iconDone = '1';
  });
}

function toast(message, type = 'info', duration = 3600) {
  const region = $('#toastRegion');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast${type === 'error' ? ' is-error' : type === 'ok' ? ' is-ok' : ''}`;
  el.innerHTML = `${icon(type === 'error' ? 'info' : type === 'ok' ? 'check-circle' : 'sparkle')}<span>${escapeHtml(message)}</span>`;
  region.appendChild(el);
  window.setTimeout(() => {
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 320);
  }, duration);
}

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function ownerLine(profile) {
  if (!profile.ownerTitle || profile.ownerName === profile.ownerTitle) return profile.ownerName || '';
  return `${profile.ownerName} · ${profile.ownerTitle}`;
}

/* ---------- 确认弹窗 ---------- */

function askConfirm({ title, message, confirmText = '确认', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    if (state.confirmResolve) { state.confirmResolve(false); state.confirmResolve = null; }
    state.confirmResolve = resolve;
    $('#confirmTitle').textContent = title;
    $('#confirmMessage').textContent = message;
    const ok = $('#confirmOk');
    ok.textContent = confirmText;
    ok.className = `btn ${danger ? 'btn-danger' : 'btn-gold'}`;
    $('#confirmCancel').textContent = cancelText;
    $('#confirmIcon').classList.toggle('is-danger', Boolean(danger));
    const dialog = $('#confirmDialog');
    if (!dialog.open) dialog.showModal();
    $('#confirmCancel').focus();
  });
}

function bindConfirmDialog() {
  const dialog = $('#confirmDialog');
  const settle = (value) => {
    const resolve = state.confirmResolve;
    state.confirmResolve = null;
    if (dialog.open) dialog.close();
    resolve?.(value);
  };
  $('#confirmOk').addEventListener('click', () => settle(true));
  $('#confirmCancel').addEventListener('click', () => settle(false));
  dialog.addEventListener('close', () => {
    if (state.confirmResolve) {
      const resolve = state.confirmResolve;
      state.confirmResolve = null;
      resolve(false);
    }
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) settle(false);
  });
}

/* ---------- 状态与草稿持久化 ---------- */

function isDirty() {
  return hashData(state.data) !== state.baselineHash;
}

function saveBaseline() {
  try {
    localStorage.setItem(STORAGE_KEYS.baseline, JSON.stringify({ hash: state.baselineHash, savedAt: new Date().toISOString() }));
  } catch { /* 无痕模式等场景下忽略 */ }
}

function writeDraftToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(state.data));
    return true;
  } catch (err) {
    console.error(err);
    toast('浏览器存储空间不足或被禁用，草稿未能保存。请先导出备份。', 'error', 6000);
    return false;
  }
}

function persistDraft() {
  writeDraftToStorage();
  syncUI();
}

function syncUI() {
  const stats = computeStats(state.data);
  const dirty = isDirty();
  const demoCount = countDemoRecords(state.data);
  const hasDemo = demoCount > 0;

  // 顶部栏与问候
  const profile = state.data.profile;
  $('#adminBrandName').textContent = `${profile.siteName}工作台`;
  document.title = `${profile.siteName} · 馆主工作台`;
  const hour = new Date().getHours();
  const greet = hour < 5 ? '夜深了' : hour < 11 ? '早上好' : hour < 13 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  $('#adminGreeting').textContent = `${greet}，${profile.ownerName || '馆主'}。`;

  $('#quickRecords').textContent = String(stats.total);
  $('#quickWins').textContent = String(stats.wins);
  const quickPending = $('#quickPending');
  quickPending.classList.remove('is-dirty', 'is-synced');
  quickPending.textContent = dirty ? '未发布' : '已同步';
  quickPending.classList.add(dirty ? 'is-dirty' : 'is-synced');

  const saveState = $('#saveState');
  saveState.classList.remove('is-dirty', 'is-synced', 'is-error');
  if (dirty) {
    saveState.classList.add('is-dirty');
    $('#saveStateText').textContent = hasDemo ? '演示草稿已保存 · 不可发布' : '草稿已自动保存 · 有未发布修改';
  } else {
    saveState.classList.add('is-synced');
    $('#saveStateText').textContent = '草稿已保存 · 与线上一致';
  }

  const alert = $('#demoDraftAlert');
  alert.hidden = !hasDemo;
  if (hasDemo) {
    $('#demoDraftText').textContent = `当前草稿包含 ${demoCount} 条演示数据，仅供预览；发布真实战绩前请先清除演示数据（会保留你录入的真实战绩）。`;
  }

  updatePublishUI();
}

/* ---------- Tabs ---------- */

function setActiveTab(tab, { focus = false } = {}) {
  if (!['records', 'publish', 'profile'].includes(tab)) tab = 'records';
  state.activeTab = tab;
  for (const btn of $$('.admin-tab')) {
    const on = btn.dataset.tab === tab;
    btn.setAttribute('aria-selected', String(on));
    btn.tabIndex = on ? 0 : -1;
    if (on && focus) btn.focus();
  }
  for (const panel of $$('.admin-panel')) {
    panel.hidden = panel.id !== `panel-${tab}`;
  }
  if (tab === 'publish') updatePublishUI();
  if (tab === 'profile') updateProfilePreview(readProfileForm());
}

function bindTabs() {
  const tablist = $('.admin-tabs');
  tablist.addEventListener('click', (event) => {
    const btn = event.target.closest('.admin-tab');
    if (btn) setActiveTab(btn.dataset.tab);
  });
  tablist.addEventListener('keydown', (event) => {
    const tabs = $$('.admin-tab');
    const current = tabs.findIndex((b) => b.dataset.tab === state.activeTab);
    let next = -1;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      event.preventDefault();
      setActiveTab(tabs[next].dataset.tab, { focus: true });
    }
  });
}

/* ---------- 表单初始化 ---------- */

const GUESS_RULES = [
  [/麻将/, 'mahjong'],
  [/掼蛋|斗地主|扑克|升级|跑得快|炸金花|德州|二十一点|桥牌|UNO/i, 'poker'],
  [/卡坦|璀璨|阿瓦隆|大富翁|狼人杀|剧本杀|三国杀|现代艺术|富饶之城|桌游|拼图|积木/i, 'boardgame'],
  [/王者|英雄联盟|LOL|无畏契约|CS2|CSGO|马里奥|双人成行|原神|守望|DOTA|电子游戏/i, 'video'],
  [/飞镖|台球|象棋|围棋|五子棋/i, 'other'],
];

function guessCategory(name) {
  const text = String(name ?? '').trim();
  if (!text) return null;
  for (const [re, key] of GUESS_RULES) if (re.test(text)) return key;
  return null;
}

function initFormOptions() {
  $('#f-category').innerHTML = `<option value="">请选择类别</option>${CATEGORY_ORDER.map((key) => `<option value="${key}">${categoryMeta(key).label}</option>`).join('')}`;
  $('#gamePresets').innerHTML = GAME_PRESETS.map((g) => `<option value="${escapeHtml(g)}"></option>`).join('');
  $('#adminCategoryFilter').innerHTML = `<option value="all">全部类别</option>${CATEGORY_ORDER.map((key) => `<option value="${key}">${categoryMeta(key).label}</option>`).join('')}`;
}

function clearFormErrors() {
  const form = $('#recordForm');
  for (const el of $$('.field-error', form)) { el.hidden = true; el.textContent = ''; }
  for (const el of $$('.field.has-error', form)) el.classList.remove('has-error');
  for (const el of $$('[aria-invalid="true"]', form)) el.removeAttribute('aria-invalid');
  const banner = $('#formError');
  banner.hidden = true;
  banner.textContent = '';
}

function showFormErrors(errors) {
  const form = $('#recordForm');
  if (errors.opponents) renderOpponentResultRows({ markMissing: true });
  for (const [key, message] of Object.entries(errors)) {
    const errEl = document.getElementById(`err-${key}`);
    if (errEl) { errEl.textContent = message; errEl.hidden = false; }
    const field = form.querySelector(`[data-field="${key}"]`);
    if (field) {
      field.classList.add('has-error');
      const input = field.querySelector('input:not([type="radio"]), select, textarea');
      if (input) input.setAttribute('aria-invalid', 'true');
    }
  }
  const banner = $('#formError');
  banner.textContent = '还有几项需要补充或修正，请检查下方标红的字段。';
  banner.hidden = false;
}

function opponentKey(name) {
  return String(name ?? '').trim().toLocaleLowerCase('zh-CN');
}

function getOpponentNamesFromInput() {
  return parseList($('#f-opponents').value);
}

/** 根据“对手”输入框里的名字，为每个人渲染一行必选的胜 / 平 / 负 */
function renderOpponentResultRows({ markMissing = false } = {}) {
  const names = getOpponentNamesFromInput();
  const activeKeys = new Set(names.map(opponentKey));
  for (const key of [...state.opponentResultsDraft.keys()]) {
    if (!activeKeys.has(key)) state.opponentResultsDraft.delete(key);
  }
  const container = $('#opponentResults');
  container.hidden = names.length === 0;
  if (!names.length) {
    container.innerHTML = '';
    updateDerivedResultUI();
    return;
  }
  container.innerHTML = names.map((name, i) => {
    const key = opponentKey(name);
    const selected = state.opponentResultsDraft.get(key) || '';
    const missing = markMissing && !selected;
    const group = `opp-result-${i}`;
    return `
      <div class="opponent-result-row${missing ? ' is-missing' : ''}" data-key="${escapeHtml(key)}">
        <div class="opponent-result-name">
          <span class="opponent-index" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <span class="opponent-name-text">${escapeHtml(name)}</span>
        </div>
        <div class="opponent-result-options" role="radiogroup" aria-label="对${escapeHtml(name)}的战绩（必选）">
          ${['win', 'draw', 'loss'].map((res) => `
            <label class="opp-option opp-${res}">
              <input type="radio" name="${group}" value="${res}"${selected === res ? ' checked' : ''}>
              <span>${resultLabel(res)}</span>
            </label>`).join('')}
        </div>
      </div>
    `;
  }).join('');
  updateDerivedResultUI();
}

/** 有对手时隐藏手动整场结果，实时显示每个人的选择与自动汇总结果 */
function updateDerivedResultUI() {
  const names = getOpponentNamesFromInput();
  const segmented = $('#resultSegmented');
  const derived = $('#derivedResult');
  if (!names.length) {
    segmented.hidden = false;
    derived.hidden = true;
    derived.innerHTML = '';
    derived.classList.remove('is-pending');
    return;
  }
  segmented.hidden = true;
  derived.hidden = false;
  const parts = names.map((name) => ({ name, result: state.opponentResultsDraft.get(opponentKey(name)) || '' }));
  const missing = parts.filter((p) => !p.result);
  derived.classList.toggle('is-pending', missing.length > 0);
  if (missing.length) {
    derived.innerHTML = `<span class="derived-label">本场综合结果</span><span class="derived-badge">待补齐 ${missing.length} 人</span><span class="derived-detail">还未选择战绩：${missing.map((m) => escapeHtml(m.name)).join('、')}</span>`;
    return;
  }
  const wins = parts.filter((p) => p.result === 'win').length;
  const draws = parts.filter((p) => p.result === 'draw').length;
  const losses = parts.filter((p) => p.result === 'loss').length;
  const overall = deriveOverallResult(parts);
  derived.innerHTML = `<span class="derived-label">本场综合结果</span><span class="derived-badge result-${overall}">${resultLabel(overall)}</span><span class="derived-detail">${wins} 胜 ${draws} 平 ${losses} 负 · 已为 <b>${parts.length}</b> 位对手分别记录战绩</span>`;
}

function updateStoryCount() {
  $('#storyCount').textContent = String($('#f-story').value.length);
}

function updateFormMode() {
  const editing = Boolean(state.editingId);
  const form = $('#recordForm');
  form.classList.toggle('is-editing', editing);
  $('#formStep').textContent = editing ? 'EDIT ENTRY · 修订战绩' : 'NEW ENTRY · 新战绩';
  $('#formTitle').textContent = editing ? '修订战绩' : '记一场胜利';
  $('#saveRecordBtn').innerHTML = `${icon('save')}${editing ? '保存修改' : '收入荣耀馆'}`;
  $('#cancelEditBtn').hidden = !editing;
}

function fillForm(record = null) {
  const form = $('#recordForm');
  state.editingId = record?.id ?? null;
  state.categoryTouched = false;
  $('#f-game').value = record?.game ?? '';
  $('#f-category').value = record?.category ?? '';
  $('#f-date').value = record?.date ?? todayISO();
  const result = record?.result ?? 'win';
  for (const radio of $$('input[name="result"]', form)) radio.checked = radio.value === result;
  $('#f-score').value = record?.score ?? '';
  const names = record?.opponents ?? [];
  const draftMap = new Map();
  if (record) {
    if (Array.isArray(record.opponentResults) && record.opponentResults.length === names.length) {
      for (const item of record.opponentResults) draftMap.set(opponentKey(item.name), item.result);
    } else {
      // 理论上 normalizeData 已迁移旧记录；这里再兜底一层
      for (const name of names) draftMap.set(opponentKey(name), record.result);
    }
  }
  state.opponentResultsDraft = draftMap;
  $('#f-opponents').value = names.join('、');
  $('#f-duration').value = record?.duration ?? '';
  $('#f-tags').value = (record?.tags ?? []).join('、');
  $('#f-title').value = record?.title ?? '';
  $('#f-story').value = record?.story ?? '';
  $('#f-featured').checked = Boolean(record?.featured);
  clearFormErrors();
  renderOpponentResultRows();
  updateStoryCount();
  updateFormMode();
}

function readForm() {
  const form = $('#recordForm');
  const opponents = getOpponentNamesFromInput();
  const opponentResults = opponents.map((name) => ({ name, result: state.opponentResultsDraft.get(opponentKey(name)) || '' }));
  return {
    game: $('#f-game').value,
    category: $('#f-category').value,
    date: $('#f-date').value,
    result: form.querySelector('input[name="result"]:checked')?.value ?? '',
    score: $('#f-score').value,
    opponents,
    opponentResults,
    duration: $('#f-duration').value,
    tags: $('#f-tags').value,
    title: $('#f-title').value,
    story: $('#f-story').value,
    featured: $('#f-featured').checked,
  };
}

function recordTitle(record) {
  return record.title || `${record.game} · ${resultLabel(record.result)}`;
}

/* ---------- 列表渲染与操作 ---------- */

function getFilteredRecords() {
  const q = state.search.trim().toLocaleLowerCase('zh-CN');
  const cat = state.filterCategory;
  return sortRecordsDesc(state.data.records).filter((r) => {
    if (cat !== 'all' && r.category !== cat) return false;
    if (!q) return true;
    const haystack = [r.game, r.title, r.story, r.score, ...r.opponents, ...r.tags, resultLabel(r.result), categoryMeta(r.category).label]
      .join(' ').toLocaleLowerCase('zh-CN');
    return haystack.includes(q);
  });
}

function recordItemHtml(r, index) {
  const key = Object.hasOwn(CATEGORIES, r.category) ? r.category : 'other';
  const meta = categoryMeta(key);
  const editing = state.editingId === r.id;
  const tags = [];
  if (r.featured) tags.push(`<span class="ar-flag is-featured">${icon('star')}封神</span>`);
  if (r.demo === true) tags.push('<span class="ar-flag is-demo">演示</span>');
  return `
    <article class="admin-record cat-${key}${editing ? ' is-editing' : ''}" data-id="${escapeHtml(r.id)}" style="animation-delay:${Math.min(index, 8) * 26}ms" aria-label="${escapeHtml(r.game)} · ${escapeHtml(recordTitle(r))}">
      <div class="ar-result result-${r.result}" aria-label="结果：${resultLabel(r.result)}">${resultLabel(r.result)}</div>
      <div class="ar-body">
        <div class="ar-top">
          <span class="ar-game">${escapeHtml(r.game)}</span>
          <span class="ar-cat cat-${key}">${meta.label}</span>
          ${tags.join('')}
          <time class="ar-date" datetime="${escapeHtml(r.date)}">${formatDots(r.date)}</time>
        </div>
        <p class="ar-title${r.title ? '' : ' is-untitled'}">${escapeHtml(recordTitle(r))}</p>
        <div class="ar-meta">
          ${r.score ? `<span><strong>${escapeHtml(r.score)}</strong></span>` : ''}
          ${r.opponents.length ? `<span>对手：${escapeHtml(r.opponents.map((name) => {
            const res = r.opponentResults?.find((x) => opponentKey(x.name) === opponentKey(name))?.result;
            return `${name}（${res ? resultLabel(res) : '未填'}）`;
          }).join('、'))}</span>` : ''}
          ${r.duration ? `<span>用时 ${formatDuration(r.duration)}</span>` : ''}
        </div>
      </div>
      <div class="ar-actions">
        <button class="icon-btn${r.featured ? ' is-on' : ''}" type="button" data-action="feature" title="${r.featured ? '取消封神时刻' : '设为封神时刻'}" aria-label="${r.featured ? '取消封神时刻' : '设为封神时刻'}">${icon('star-line')}</button>
        <button class="icon-btn" type="button" data-action="edit" title="编辑这场战绩" aria-label="编辑「${escapeHtml(r.game)}」战绩">${icon('edit')}</button>
        <button class="icon-btn" type="button" data-action="delete" title="删除这场战绩" aria-label="删除「${escapeHtml(r.game)}」战绩">${icon('trash')}</button>
      </div>
    </article>
  `;
}

function renderRecordList() {
  const list = $('#adminRecordsList');
  const all = sortRecordsDesc(state.data.records);
  const filtered = getFilteredRecords();
  const countEl = $('#listCount');
  if (filtered.length === all.length) countEl.textContent = `共 ${all.length} 场战绩 · 按日期从新到旧`;
  else countEl.textContent = `找到 ${filtered.length} 场 · 共 ${all.length} 场`;

  if (!all.length) {
    list.innerHTML = `
      <div class="list-empty">
        <div class="empty-ico">${icon('trophy')}</div>
        <b>荣耀馆还没开张</b>
        在右侧（手机上是上方）记下第一场胜利。也可以先载入演示数据，看看最终的展馆效果。
        <div><button class="btn btn-ghost btn-sm" type="button" id="emptyLoadDemoBtn">${icon('sparkle')}载入演示数据预览</button></div>
      </div>
    `;
    $('#emptyLoadDemoBtn')?.addEventListener('click', loadDemoToDraft);
    return;
  }
  if (!filtered.length) {
    list.innerHTML = `
      <div class="list-empty">
        <div class="empty-ico">${icon('search')}</div>
        <b>没有找到匹配的战绩</b>
        换个关键词，或者清空搜索与类别筛选再试试。
        <div><button class="btn btn-ghost btn-sm" type="button" id="clearFiltersBtn">${icon('refresh')}清空搜索与筛选</button></div>
      </div>
    `;
    $('#clearFiltersBtn')?.addEventListener('click', clearFilters);
    return;
  }
  list.innerHTML = filtered.map((r, i) => recordItemHtml(r, i)).join('');
}

function clearFilters() {
  state.search = '';
  state.filterCategory = 'all';
  $('#adminSearch').value = '';
  $('#adminCategoryFilter').value = 'all';
  renderRecordList();
  $('#adminSearch').focus();
}

function focusForm() {
  const form = $('#recordForm');
  const behavior = state.reducedMotion ? 'auto' : 'smooth';
  form.scrollIntoView({ behavior, block: 'start' });
  window.setTimeout(() => $('#f-game').focus({ preventScroll: true }), state.reducedMotion ? 0 : 280);
}

function startNewRecord() {
  fillForm(null);
  renderRecordList();
  focusForm();
}

function startEdit(id) {
  const record = state.data.records.find((r) => r.id === id);
  if (!record) return;
  fillForm(record);
  renderRecordList();
  focusForm();
}

function cancelEdit() {
  if (!state.editingId) return;
  fillForm(null);
  renderRecordList();
}

async function deleteRecord(id) {
  const record = state.data.records.find((r) => r.id === id);
  if (!record) return;
  const ok = await askConfirm({
    title: '删除这场战绩？',
    message: `即将从本机草稿中删除「${record.game} · ${recordTitle(record)}」（${formatDots(record.date)}）。\n线上已发布版本不受影响，直到你再次发布。`,
    confirmText: '确认删除',
    danger: true,
  });
  if (!ok) return;
  state.data.records = state.data.records.filter((r) => r.id !== id);
  if (state.editingId === id) { fillForm(null); }
  persistDraft();
  renderRecordList();
  toast('已从本机草稿删除这场战绩。');
}

function toggleFeatured(id) {
  const record = state.data.records.find((r) => r.id === id);
  if (!record) return;
  record.featured = !record.featured;
  record.updatedAt = new Date().toISOString();
  if (state.editingId === id) $('#f-featured').checked = record.featured;
  persistDraft();
  renderRecordList();
  toast(record.featured ? '已设为封神时刻，发布后会在首页重点展示。' : '已取消封神时刻。', 'ok');
}

function handleSaveRecord(event) {
  event.preventDefault();
  clearFormErrors();
  const { value, errors, valid } = validateRecordInput(readForm());
  if (!valid) {
    showFormErrors(errors);
    const firstKey = Object.keys(errors)[0];
    if (firstKey === 'opponents') {
      ($('#recordForm .opponent-result-row.is-missing input[type="radio"]') ?? $('#f-opponents'))?.focus();
    } else {
      const field = $(`#recordForm [data-field="${firstKey}"]`);
      (field?.querySelector('input:not([type="radio"]), select, textarea') ?? $('#recordForm'))?.focus();
    }
    return;
  }
  const now = new Date().toISOString();
  if (state.editingId) {
    const index = state.data.records.findIndex((r) => r.id === state.editingId);
    if (index < 0) {
      toast('要修改的战绩已经不在草稿里了，请重新选择。', 'error');
      fillForm(null);
      renderRecordList();
      return;
    }
    const previous = state.data.records[index];
    state.data.records[index] = { ...previous, ...value, updatedAt: now };
    state.editingId = null;
    fillForm(null);
    persistDraft();
    renderRecordList();
    toast(`「${value.game}」战绩已更新，记得发布后才会同步到公网。`, 'ok');
  } else {
    const record = { id: makeId(), ...value, createdAt: now, updatedAt: now };
    state.data.records.push(record);
    fillForm(null);
    persistDraft();
    renderRecordList();
    toast(`「${value.game}」已收入草稿，目前共 ${state.data.records.length} 场。`, 'ok');
  }
  $('#f-game').focus({ preventScroll: true });
}

/* ---------- 铭牌 ---------- */

const PROFILE_FIELDS = ['siteName', 'ownerName', 'ownerTitle', 'motto', 'established', 'footerNote'];

function fillProfileForm(profile = state.data.profile) {
  for (const key of PROFILE_FIELDS) {
    const input = document.getElementById(`p-${key}`);
    if (input) input.value = profile[key] ?? '';
  }
  clearProfileErrors();
  updateProfilePreview(profile);
}

function readProfileForm() {
  const out = {};
  for (const key of PROFILE_FIELDS) out[key] = document.getElementById(`p-${key}`)?.value ?? '';
  return out;
}

function clearProfileErrors() {
  for (const key of PROFILE_FIELDS) {
    const err = document.getElementById(`err-profile-${key}`);
    if (err) { err.hidden = true; err.textContent = ''; }
    const input = document.getElementById(`p-${key}`);
    input?.removeAttribute('aria-invalid');
  }
}

function updateProfilePreview(profile) {
  const site = String(profile.siteName ?? '').trim() || '常胜阁';
  $('#ppTitle').textContent = site;
  $('#ppOwner').textContent = ownerLine({
    ownerName: String(profile.ownerName ?? '').trim() || DEFAULT_PROFILE.ownerName,
    ownerTitle: String(profile.ownerTitle ?? '').trim() || DEFAULT_PROFILE.ownerTitle,
  });
  $('#ppMotto').textContent = `“${String(profile.motto ?? '').trim() || DEFAULT_PROFILE.motto}”`;
  $('#ppNote').textContent = String(profile.footerNote ?? '').trim() || DEFAULT_PROFILE.footerNote;
  $('#ppEst').textContent = String(profile.established ?? '').trim() || DEFAULT_PROFILE.established;
  $('#ppSeal').textContent = '胜';
  $('#ppTitle').style.fontSize = Array.from(site).length > 7 ? '2.35rem' : '';
}

function handleSaveProfile(event) {
  event.preventDefault();
  clearProfileErrors();
  const { value, errors, valid } = validateProfileInput(readProfileForm());
  if (!valid) {
    for (const [key, message] of Object.entries(errors)) {
      const err = document.getElementById(`err-profile-${key}`);
      if (err) { err.textContent = message; err.hidden = false; }
      document.getElementById(`p-${key}`)?.setAttribute('aria-invalid', 'true');
    }
    toast('请先修正铭牌里标红的字段。', 'error');
    const firstKey = Object.keys(errors)[0];
    document.getElementById(`p-${firstKey}`)?.focus();
    return;
  }
  state.data.profile = value;
  persistDraft();
  fillProfileForm(value);
  toast('馆主铭牌已保存到草稿，发布后会在公网展馆生效。', 'ok');
}

/* ---------- 演示 / 备份 / 清空 ---------- */

async function loadDemoToDraft() {
  const current = state.data.records;
  if (current.length) {
    const hasReal = current.some((r) => r.demo !== true);
    const ok = await askConfirm({
      title: '载入演示数据？',
      message: hasReal
        ? '当前草稿里有你亲自录入的真实战绩，载入演示数据会替换整份草稿（不影响线上已发布版本）。\n建议先取消并导出备份。'
        : '当前草稿将被演示数据替换（不影响线上已发布版本）。演示数据仅供预览，不能发布到公网。',
      confirmText: '载入演示数据',
    });
    if (!ok) return;
  }
  try {
    const res = await fetch(`data/demo.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const demo = normalizeData(await res.json());
    demo.records = demo.records.map((r) => ({ ...r, demo: true }));
    demo.profile = { ...DEFAULT_PROFILE, ...demo.profile };
    state.data = demo;
    fillProfileForm(demo.profile);
    fillForm(null);
    persistDraft();
    renderRecordList();
    setActiveTab('records');
    toast(`已载入 ${demo.records.length} 条演示战绩，仅供预览，不能直接发布。`, 'ok', 4500);
  } catch (err) {
    console.error(err);
    toast(`演示数据读取失败：${err.message}`, 'error');
  }
}

async function clearDemoFromDraft() {
  if (!hasDemoRecords(state.data)) return;
  const count = countDemoRecords(state.data);
  const ok = await askConfirm({
    title: '清除演示数据？',
    message: `将移除草稿中的 ${count} 条演示战绩，只保留你亲自录入的真实战绩。\n线上已发布版本不受影响。`,
    confirmText: '清除演示数据',
    danger: true,
  });
  if (!ok) return;
  const editing = state.data.records.find((r) => r.id === state.editingId);
  state.data.records = state.data.records.filter((r) => r.demo !== true);
  if (editing?.demo === true) fillForm(null);
  persistDraft();
  renderRecordList();
  toast('演示数据已清除。', 'ok');
}

function exportBackup() {
  try {
    const blob = new Blob([`${JSON.stringify(state.data, null, 2)}\n`], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.data.profile.siteName || '常胜阁'}-战绩草稿备份-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('草稿备份已导出（不包含任何令牌）。', 'ok');
  } catch (err) {
    console.error(err);
    toast('导出失败，请重试或检查浏览器下载权限。', 'error');
  }
}

async function handleImportFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast('备份文件超过 2 MB，无法导入。请确认选择的是本工具导出的 JSON 备份。', 'error');
    return;
  }
  let imported;
  try {
    imported = normalizeData(JSON.parse(await file.text()));
  } catch (err) {
    toast(`导入失败：${err.message || '文件不是有效的 JSON 战绩档案'}`, 'error', 5000);
    return;
  }
  const ok = await askConfirm({
    title: '导入这份备份？',
    message: `备份包含 ${imported.records.length} 条战绩${hasDemoRecords(imported) ? '（其中含演示数据，发布前需要清除）' : ''}。\n导入后将替换当前草稿；线上版本不受影响。`,
    confirmText: '导入并替换草稿',
  });
  if (!ok) return;
  state.data = imported;
  fillForm(null);
  fillProfileForm(imported.profile);
  persistDraft();
  renderRecordList();
  setActiveTab('records');
  toast(`已导入 ${imported.records.length} 条战绩到本机草稿。`, 'ok');
}

async function clearDraft() {
  const ok = await askConfirm({
    title: '清空本机草稿？',
    message: '将移除草稿中的全部战绩（包括真实记录与演示数据），展馆铭牌也会恢复默认文字。\n线上已发布版本不受影响，但本机草稿无法撤销——建议先导出备份。',
    confirmText: '确认清空草稿',
    danger: true,
  });
  if (!ok) return;
  state.data = emptyData();
  fillForm(null);
  fillProfileForm(state.data.profile);
  persistDraft();
  renderRecordList();
  setActiveTab('records');
  toast('本机草稿已清空，线上版本不受影响。');
}

/* ---------- 发布配置与令牌 ---------- */

function loadConfig() {
  const raw = readJSON(STORAGE_KEYS.config);
  return {
    repo: typeof raw?.repo === 'string' && raw.repo ? raw.repo : DEFAULT_PUBLISH.repo,
    branch: typeof raw?.branch === 'string' && raw.branch ? raw.branch : DEFAULT_PUBLISH.branch,
    remember: Boolean(raw?.remember),
  };
}

function getStoredToken() {
  try {
    return localStorage.getItem(STORAGE_KEYS.tokenLocal) || sessionStorage.getItem(STORAGE_KEYS.tokenSession) || '';
  } catch {
    return '';
  }
}

function saveConfigAndToken(cfg, token) {
  try {
    const remember = $('#rememberToken').checked;
    localStorage.setItem(STORAGE_KEYS.config, JSON.stringify({ repo: cfg.repo, branch: cfg.branch, remember }));
    localStorage.removeItem(STORAGE_KEYS.tokenLocal);
    sessionStorage.removeItem(STORAGE_KEYS.tokenSession);
    if (token) {
      if (remember) localStorage.setItem(STORAGE_KEYS.tokenLocal, token);
      else sessionStorage.setItem(STORAGE_KEYS.tokenSession, token);
    }
  } catch (err) {
    console.warn('浏览器不允许保存发布配置', err);
  }
}

function forgetToken() {
  try {
    localStorage.removeItem(STORAGE_KEYS.tokenLocal);
    sessionStorage.removeItem(STORAGE_KEYS.tokenSession);
  } catch { /* ignore */ }
  $('#publishToken').value = '';
  toast('已清除本机保存的发布令牌。', 'ok');
}

function initPublishSettings() {
  const cfg = loadConfig();
  $('#publishRepo').value = cfg.repo;
  $('#publishBranch').value = cfg.branch;
  $('#rememberToken').checked = cfg.remember;
  $('#publishToken').value = getStoredToken();
  const canonical = ($('link[rel="canonical"]')?.href || 'https://larbert.github.io/victory-hall/').replace(/\/?$/, '/');
  $('#publicLink').href = canonical;
  const urlText = $('#publicUrlText');
  urlText.href = canonical;
  urlText.textContent = canonical.replace(/^https?:\/\//, '');
}

function readPublishConfig() {
  const repo = $('#publishRepo').value.trim();
  const branch = $('#publishBranch').value.trim();
  const errRepo = $('#err-repo');
  const errBranch = $('#err-branch');
  errRepo.hidden = true;
  errBranch.hidden = true;
  let valid = true;
  const m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(repo);
  if (!m) {
    errRepo.textContent = '请填写 owner/repo 格式，例如 larbert/victory-hall';
    errRepo.hidden = false;
    $('#publishRepo').setAttribute('aria-invalid', 'true');
    valid = false;
  } else {
    $('#publishRepo').removeAttribute('aria-invalid');
  }
  if (!branch || !/^[A-Za-z0-9._\/-]+$/.test(branch) || branch.startsWith('/') || branch.endsWith('/')) {
    errBranch.textContent = '请填写有效的分支名，例如 main';
    errBranch.hidden = false;
    $('#publishBranch').setAttribute('aria-invalid', 'true');
    valid = false;
  } else {
    $('#publishBranch').removeAttribute('aria-invalid');
  }
  return { valid, repo, branch, owner: m?.[1] ?? '', name: m?.[2] ?? '' };
}

/* ---------- 发布状态 UI ---------- */

function setPublishing(busy) {
  state.publishing = busy;
  const btn = $('#publishBtn');
  btn.innerHTML = busy ? `${icon('refresh')}发布中…` : `${icon('upload')}发布到线上`;
  btn.disabled = busy || hasDemoRecords(state.data);
  $('#pullBtn').disabled = busy;
}

function updatePublishUI() {
  const stats = computeStats(state.data);
  const dirty = isDirty();
  const demoCount = countDemoRecords(state.data);
  const hasDemo = demoCount > 0;

  const notice = $('#publishDemoNotice');
  notice.hidden = !hasDemo;

  const status = $('#publishStatus');
  const title = $('#publishStateTitle');
  const detail = $('#publishStateDetail');
  status.classList.remove('is-dirty', 'is-synced');
  if (hasDemo) {
    status.classList.add('is-dirty');
    title.textContent = '草稿包含演示数据，暂不可发布';
    detail.textContent = `共 ${stats.total} 场，其中 ${demoCount} 场为演示数据。清除演示数据后才能发布真实战绩。`;
  } else if (dirty) {
    status.classList.add('is-dirty');
    title.textContent = '有尚未发布的本地改动';
    detail.textContent = `草稿共 ${stats.total} 场（${stats.wins} 胜）。点击“发布到线上”后，朋友们才会看到这些更新。`;
  } else {
    status.classList.add('is-synced');
    title.textContent = '草稿与线上版本一致';
    detail.textContent = state.publishedAvailable
      ? `共 ${stats.total} 场战绩已与公网同步。`
      : `共 ${stats.total} 场战绩，草稿状态已保存。若公网还没更新，请直接点击发布。`;
  }
  if (!state.publishing) {
    const btn = $('#publishBtn');
    btn.disabled = hasDemo;
  }
}

function logPublish(message, level = 'info') {
  const log = $('#publishLog');
  log.hidden = false;
  const line = document.createElement('div');
  if (level === 'ok') line.className = 'log-ok';
  else if (level === 'error') line.className = 'log-error';
  const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  line.innerHTML = `<span style="color:#6f6556">[${time}]</span> ${message}`;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}

/* ---------- GitHub API ---------- */

async function fetchPublished() {
  const res = await fetch(`data/records.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`读取线上档案失败（HTTP ${res.status}）`);
  return normalizeData(await res.json());
}

function mapGithubError(status, apiMessage) {
  if (status === 401) return '令牌无效或已过期，请重新生成并粘贴 Fine-grained token。';
  if (status === 403) {
    if (/rate limit/i.test(apiMessage || '')) return 'GitHub API 请求过于频繁，请稍等几分钟后再试。';
    return '令牌权限不足：请确认令牌已授权访问该仓库，且 Contents 权限为 Read and write。';
  }
  if (status === 404) return '找不到仓库或无权访问：请确认仓库名、分支名正确，且令牌已勾选该仓库。';
  if (status === 409) return '线上数据文件刚刚被其他操作更新，请重试。';
  if (status === 422) return `GitHub 拒绝了本次提交：${apiMessage || '数据校验失败'}`;
  return `GitHub API 错误（${status}）：${apiMessage || '未知错误'}`;
}

async function githubFetch(token, url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      cache: 'no-store',
    });
  } catch {
    throw new Error('无法连接 GitHub（api.github.com）。请检查网络或代理后重试。');
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-json */ }
  if (!res.ok) {
    const error = new Error(mapGithubError(res.status, data?.message));
    error.status = res.status;
    error.apiMessage = data?.message;
    throw error;
  }
  return data;
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function dataFileApi(owner, repo, filePath = 'data/records.json') {
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
}

async function publishToGithub() {
  if (state.publishing) return;
  clearFormErrors();
  const cfg = readPublishConfig();
  if (!cfg.valid) {
    setActiveTab('publish');
    toast('请先修正仓库名或分支名。', 'error');
    return;
  }
  const token = $('#publishToken').value.trim();
  if (!token) {
    toast('请先填写 GitHub 发布令牌；展开上方说明可以查看获取步骤。', 'error', 4500);
    $('#publishToken').focus();
    return;
  }
  if (hasDemoRecords(state.data)) {
    toast('当前草稿含演示数据，不能发布到公网。请先清除演示数据。', 'error', 4500);
    return;
  }
  let payloadData;
  try {
    payloadData = normalizeData({ ...state.data, updatedAt: new Date().toISOString() });
  } catch (err) {
    toast(`草稿校验失败：${err.message}`, 'error');
    return;
  }

  saveConfigAndToken(cfg, token);
  setActiveTab('publish');
  state.publishing = true;
  setPublishing(true);
  const apiBase = dataFileApi(cfg.owner, cfg.name);
  const branch = cfg.branch;
  logPublish(`开始发布：${escapeHtml(cfg.repo)} @ ${escapeHtml(branch)} · ${payloadData.records.length} 条战绩`);

  try {
    let done = false;
    for (let attempt = 0; attempt < 2 && !done; attempt += 1) {
      let sha = null;
      logPublish(attempt === 0 ? '读取线上当前版本…' : '检测到版本冲突，重新读取最新版本并重试…');
      try {
        const existing = await githubFetch(token, `${apiBase}?ref=${encodeURIComponent(branch)}`);
        sha = existing?.sha || null;
      } catch (err) {
        if (err.status === 404) sha = null;
        else throw err;
      }
      logPublish('写入战绩档案…');
      const body = {
        message: `chore(victory-hall): publish ${payloadData.records.length} records`,
        content: utf8ToBase64(`${JSON.stringify(payloadData, null, 2)}\n`),
        branch,
      };
      if (sha) body.sha = sha;
      try {
        const result = await githubFetch(token, apiBase, { method: 'PUT', body: JSON.stringify(body) });
        done = true;
        state.data = payloadData;
        state.baselineHash = hashData(payloadData);
        state.publishedAvailable = true;
        saveBaseline();
        writeDraftToStorage();
        const shaShort = result?.commit?.sha ? result.commit.sha.slice(0, 7) : '';
        const commitUrl = result?.commit?.html_url;
        const commitHtml = commitUrl ? ` <a href="${escapeHtml(commitUrl)}" target="_blank" rel="noopener">查看提交 ↗</a>` : '';
        logPublish(`发布成功${shaShort ? ` · 提交 ${escapeHtml(shaShort)}` : ''}。GitHub Pages 通常会在 1–2 分钟内生效。${commitHtml}`, 'ok');
        toast('发布成功！公网展馆将在 1–2 分钟内更新。', 'ok', 5000);
      } catch (err) {
        if (err.status === 409 && attempt === 0) continue;
        throw err;
      }
    }
  } catch (err) {
    logPublish(`发布失败：${escapeHtml(err.message)}`, 'error');
    toast(`发布失败：${err.message}`, 'error', 6000);
  } finally {
    state.publishing = false;
    setPublishing(false);
    syncUI();
  }
}

async function pullOnline() {
  if (state.publishing) return;
  const ok = await askConfirm({
    title: '用线上版本覆盖草稿？',
    message: '将重新读取公开展馆当前发布的版本，并覆盖本机草稿中所有尚未发布的修改。\n这个操作无法撤销，建议先导出备份。',
    confirmText: '覆盖本机草稿',
    danger: true,
  });
  if (!ok) return;
  try {
    const remote = await fetchPublished();
    state.data = remote;
    state.publishedAvailable = true;
    state.baselineHash = hashData(remote);
    saveBaseline();
    fillForm(null);
    fillProfileForm(remote.profile);
    writeDraftToStorage();
    syncUI();
    renderRecordList();
    toast('已恢复为线上版本，草稿与公网一致。', 'ok');
  } catch (err) {
    console.error(err);
    toast(`拉取线上版本失败：${err.message}`, 'error', 5000);
  }
}

/* ---------- 事件绑定 ---------- */

function bindFormEvents() {
  const form = $('#recordForm');
  form.addEventListener('submit', handleSaveRecord);
  $('#f-story').addEventListener('input', updateStoryCount);
  $('#f-opponents').addEventListener('input', () => {
    renderOpponentResultRows();
  });
  $('#opponentResults').addEventListener('change', (event) => {
    const input = event.target.closest('input[type="radio"]');
    if (!input) return;
    const row = input.closest('.opponent-result-row');
    const key = row?.dataset.key;
    if (!key) return;
    state.opponentResultsDraft.set(key, input.value);
    row.classList.remove('is-missing');
    const field = input.closest('.field[data-field]');
    field?.classList.remove('has-error');
    const err = $('#err-opponents');
    if (err) { err.hidden = true; err.textContent = ''; }
    const banner = $('#formError');
    if (banner) banner.hidden = true;
    updateDerivedResultUI();
  });
  $('#f-category').addEventListener('change', () => { state.categoryTouched = true; });
  $('#f-game').addEventListener('input', (event) => {
    if (state.editingId || state.categoryTouched) return;
    const guess = guessCategory(event.target.value);
    if (guess) $('#f-category').value = guess;
  });
  form.addEventListener('input', (event) => {
    const field = event.target.closest('.field[data-field]');
    if (field) {
      field.classList.remove('has-error');
      event.target.removeAttribute('aria-invalid');
      const err = field.querySelector('.field-error');
      if (err) { err.hidden = true; err.textContent = ''; }
    }
    const banner = $('#formError');
    banner.hidden = true;
  });
  form.addEventListener('change', (event) => {
    const field = event.target.closest('.field[data-field]');
    if (field) {
      field.classList.remove('has-error');
      const err = field.querySelector('.field-error');
      if (err) { err.hidden = true; err.textContent = ''; }
    }
  });
  $('#cancelEditBtn').addEventListener('click', () => {
    cancelEdit();
    $('#addRecordBtn').focus();
  });
  $('#addRecordBtn').addEventListener('click', startNewRecord);
}

function bindListEvents() {
  $('#adminSearch').addEventListener('input', (event) => {
    state.search = event.target.value;
    renderRecordList();
  });
  $('#adminCategoryFilter').addEventListener('change', (event) => {
    state.filterCategory = event.target.value;
    renderRecordList();
  });
  $('#adminRecordsList').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const item = btn.closest('.admin-record');
    const id = item?.dataset.id;
    if (!id) return;
    const action = btn.dataset.action;
    if (action === 'edit') startEdit(id);
    else if (action === 'delete') deleteRecord(id);
    else if (action === 'feature') toggleFeatured(id);
  });
  $('#clearDemoBtn').addEventListener('click', clearDemoFromDraft);
}

function bindPublishAndBackup() {
  $('#publishBtn').addEventListener('click', publishToGithub);
  $('#pullBtn').addEventListener('click', pullOnline);
  $('#restoreOnlineBtn').addEventListener('click', pullOnline);
  $('#forgetTokenBtn').addEventListener('click', forgetToken);
  $('#toggleTokenBtn').addEventListener('click', () => {
    const input = $('#publishToken');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('#toggleTokenBtn').setAttribute('aria-label', show ? '隐藏令牌' : '显示令牌');
    $('#toggleTokenBtn').innerHTML = icon(show ? 'eyeOff' : 'eye');
  });
  $('#exportBtn').addEventListener('click', exportBackup);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', handleImportFile);
  $('#loadDemoBtn').addEventListener('click', loadDemoToDraft);
  $('#clearDraftBtn').addEventListener('click', clearDraft);
  for (const id of ['publishRepo', 'publishBranch', 'publishToken']) {
    document.getElementById(id).addEventListener('input', () => {
      const err = id === 'publishRepo' ? $('#err-repo') : id === 'publishBranch' ? $('#err-branch') : null;
      if (err) err.hidden = true;
      document.getElementById(id).removeAttribute('aria-invalid');
    });
  }
  $('#publishToken').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); publishToGithub(); }
  });
}

function bindProfileEvents() {
  const form = $('#profileForm');
  form.addEventListener('submit', handleSaveProfile);
  form.addEventListener('input', (event) => {
    const key = event.target.id?.replace(/^p-/, '');
    const err = document.getElementById(`err-profile-${key}`);
    if (err) { err.hidden = true; err.textContent = ''; }
    event.target.removeAttribute('aria-invalid');
    updateProfilePreview(readProfileForm());
  });
  $('#profileResetBtn').addEventListener('click', () => {
    fillProfileForm(DEFAULT_PROFILE);
    toast('已恢复默认文字。点击“保存铭牌到草稿”后才会生效。');
  });
}

/* ---------- 启动 ---------- */

async function init() {
  state.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  hydrateIcons();
  initFormOptions();
  bindTabs();
  bindConfirmDialog();
  bindFormEvents();
  bindListEvents();
  bindPublishAndBackup();
  bindProfileEvents();
  initPublishSettings();

  let published = null;
  try {
    published = await fetchPublished();
    state.publishedAvailable = true;
  } catch (err) {
    console.warn('读取线上版本失败，使用本机草稿继续。', err);
  }

  let draft = null;
  let draftCorrupted = false;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draft);
    if (raw) draft = normalizeData(JSON.parse(raw));
  } catch (err) {
    console.warn('本机草稿解析失败', err);
    draftCorrupted = true;
  }

  const storedBaseline = readJSON(STORAGE_KEYS.baseline);
  if (published) state.baselineHash = hashData(published);
  else if (typeof storedBaseline?.hash === 'string') state.baselineHash = storedBaseline.hash;
  else state.baselineHash = hashData(emptyData());

  state.data = draft ?? published ?? emptyData();
  fillProfileForm(state.data.profile);
  fillForm(null);
  syncUI();
  renderRecordList();
  const initialTab = location.hash.replace('#', '');
  setActiveTab(['records', 'publish', 'profile'].includes(initialTab) ? initialTab : 'records');
  if (draftCorrupted) toast('本机草稿无法解析，已暂时使用线上版本；下次保存会覆盖损坏的草稿。', 'error', 5000);

  window.__victoryAdmin = {
    getState: () => ({
      records: state.data.records.length,
      dirty: isDirty(),
      editingId: state.editingId,
      activeTab: state.activeTab,
      demoCount: countDemoRecords(state.data),
      baselineHash: state.baselineHash,
      stats: computeStats(state.data),
    }),
    loadDemoToDraft,
    publishToGithub,
    pullOnline,
    clearDemoFromDraft,
    exportBackup,
  };
}

init();
