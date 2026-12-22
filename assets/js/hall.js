/* 常胜阁 · 公共展馆交互 */
import {
  STORAGE_KEYS, CATEGORIES, CATEGORY_ORDER, RESULTS,
  escapeHtml, categoryMeta, resultLabel, formatDots, formatDayParts,
  formatMonthDay, formatDuration, formatCount, formatDateTime, formatPercent,
  normalizeData, emptyData, computeStats, hasDemoRecords, todayISO, parseISODate, opponentStanding, parseScoreBreakdown,
} from './core.js';
import { icon, categoryIcon } from './icons.js';
import { renderPoster } from './poster.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  mode: 'public',
  data: null,
  stats: null,
  filter: 'all',
  visibleCount: 6,
  posterBlob: null,
  posterFile: null,
  posterUrl: null,
  revealObserver: null,
  reducedMotion: false,
};

/* ---------- 基础 UI ---------- */

function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconDone === '1') return;
    el.innerHTML = icon(el.dataset.icon);
    el.dataset.iconDone = '1';
  });
}

function toast(message, type = 'info') {
  const region = $('#toastRegion');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast${type === 'error' ? ' is-error' : type === 'ok' ? ' is-ok' : ''}`;
  el.innerHTML = `${icon(type === 'error' ? 'info' : type === 'ok' ? 'check-circle' : 'sparkle')}<span>${escapeHtml(message)}</span>`;
  region.appendChild(el);
  window.setTimeout(() => {
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 320);
  }, 3400);
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function getPublicUrl() {
  const canonical = $('link[rel="canonical"]')?.href;
  const url = canonical || new URL('./', location.href).href;
  return url.endsWith('/') ? url : `${url}/`;
}

async function handleCopyLink() {
  const url = getPublicUrl();
  const ok = await copyText(url);
  if (ok) toast('展馆链接已复制，去甩给朋友吧。', 'ok');
  else window.prompt('浏览器没有允许自动复制，请手动复制展馆链接：', url);
}

/* ---------- 入场动效 ---------- */

function prepareReveal(root = document) {
  const els = $$('.reveal:not([data-reveal-bound])', root);
  if (!els.length) return;
  if (state.reducedMotion || !('IntersectionObserver' in window)) {
    els.forEach((el) => {
      el.dataset.revealBound = '1';
      el.classList.add('is-visible');
    });
    return;
  }
  document.documentElement.classList.add('motion-ready');
  if (!state.revealObserver) {
    state.revealObserver = new IntersectionObserver((entries, obs) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.06, rootMargin: '0px 0px -5% 0px' });
  }
  els.forEach((el) => {
    el.dataset.revealBound = '1';
    state.revealObserver.observe(el);
  });
}

function revealAll() {
  $$('.reveal').forEach((el) => {
    el.dataset.revealBound = '1';
    el.classList.add('is-visible');
  });
  document.documentElement.classList.remove('motion-ready');
  window.dispatchEvent(new Event('resize'));
}

/* ---------- 星尘与导航 ---------- */

function initDust() {
  const field = $('#dustField');
  if (!field || state.reducedMotion) return;
  const count = window.innerWidth < 720 ? 11 : 19;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'dust';
    const size = 1.6 + Math.random() * 3.2;
    dot.style.left = `${4 + Math.random() * 92}%`;
    dot.style.setProperty('--size', `${size.toFixed(1)}px`);
    dot.style.setProperty('--dur', `${16 + Math.random() * 20}s`);
    dot.style.setProperty('--delay', `${-Math.random() * 28}s`);
    dot.style.setProperty('--drift', `${(Math.random() * 130 - 65).toFixed(0)}px`);
    dot.style.setProperty('--alpha', `${(0.22 + Math.random() * 0.45).toFixed(2)}`);
    frag.appendChild(dot);
  }
  field.appendChild(frag);
}

function setMenu(open) {
  const nav = $('#siteNav');
  const btn = $('#menuToggle');
  if (!nav || !btn) return;
  nav.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
}

function initHeader() {
  const header = $('#siteHeader');
  const nav = $('#siteNav');
  const btn = $('#menuToggle');
  const progress = $('#scrollProgress');
  const links = $$('a[href^="#"]', nav);

  const onScroll = () => {
    const y = window.scrollY || window.pageYOffset;
    header.classList.toggle('is-scrolled', y > 24);
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progress) progress.style.width = `${Math.min(100, Math.max(0, (y / max) * 100))}%`;

    const probe = y + window.innerHeight * 0.36;
    let activeId = '';
    for (const a of links) {
      if (a.hidden) continue;
      const id = a.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      if (section && !section.hidden && section.offsetTop <= probe) activeId = id;
    }
    for (const a of links) a.classList.toggle('is-active', a.getAttribute('href').slice(1) === activeId);
  };

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => { ticking = false; onScroll(); });
  }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  btn?.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (!nav.classList.contains('is-open')) return;
    if (header.contains(event.target)) return;
    setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      btn.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1020) setMenu(false);
  }, { passive: true });
}

/* ---------- 模式横幅 ---------- */

function syncBannerHeight() {
  const banner = $('#modeBanner');
  const height = banner && !banner.hidden ? banner.offsetHeight : 0;
  document.documentElement.style.setProperty('--banner-h', `${height}px`);
}

function setupModeBanner(mode) {
  const banner = $('#modeBanner');
  if (!banner) return;
  if (mode === 'demo') {
    banner.className = 'mode-banner';
    banner.innerHTML = '<strong>演示数据</strong><span>以下战绩均为虚构示例，仅用于展示效果</span><a href="./">查看真实展馆</a>';
    banner.hidden = false;
    document.body.classList.add('has-banner');
  } else if (mode === 'preview') {
    banner.className = 'mode-banner is-preview';
    banner.innerHTML = '<strong>本机预览</strong><span>改动只保存在这台设备，尚未发布到公网</span><a href="admin.html">返回工作台</a>';
    banner.hidden = false;
    document.body.classList.add('has-banner');
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
    document.body.classList.remove('has-banner');
  }
  syncBannerHeight();
  window.requestAnimationFrame(syncBannerHeight);
  if (document.fonts?.ready) document.fonts.ready.then(syncBannerHeight).catch(() => {});
  window.addEventListener('resize', syncBannerHeight, { passive: true });
}

/* ---------- 数据读取 ---------- */

async function loadData() {
  const params = new URLSearchParams(location.search);
  let mode = 'public';
  if (params.get('preview') === '1') mode = 'preview';
  else if (params.get('demo') === '1') mode = 'demo';

  if (mode === 'preview') {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEYS.draft); } catch { /* storage unavailable */ }
    const data = raw ? normalizeData(JSON.parse(raw)) : emptyData();
    return { mode, data };
  }

  const file = mode === 'demo' ? 'data/demo.json' : 'data/records.json';
  const res = await fetch(`${file}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`读取档案失败（HTTP ${res.status}）`);
  let data = normalizeData(await res.json());
  if (mode === 'public' && hasDemoRecords(data)) {
    // 安全兜底：演示战绩绝不出现在真实展馆
    data = { ...data, records: data.records.filter((r) => r.demo !== true) };
  }
  return { mode, data };
}

/* ---------- 基础资料渲染 ---------- */

function ownerLine(profile) {
  if (!profile.ownerTitle || profile.ownerName === profile.ownerTitle) return profile.ownerName;
  return `${profile.ownerName} · ${profile.ownerTitle}`;
}

function renderProfile(profile, stats) {
  const siteName = profile.siteName || '常胜阁';
  document.title = `${siteName} · 荣耀战绩馆`;
  $('#brandName').textContent = siteName;
  $('#footerBrandName').textContent = siteName;

  const title = $('#heroTitle');
  title.textContent = siteName;
  title.classList.remove('is-len-4', 'is-len-5', 'is-len-6', 'is-long');
  const len = Array.from(siteName).length;
  if (len === 4) title.classList.add('is-len-4');
  else if (len === 5) title.classList.add('is-len-5');
  else if (len === 6) title.classList.add('is-len-6');
  else if (len > 6) title.classList.add('is-long');

  $('#heroOwner').textContent = ownerLine(profile);
  $('#heroEstablished').textContent = profile.established || '2026';
  $('#heroMotto').textContent = profile.motto || '';
  $('#footerMotto').textContent = `“${profile.motto || ''}”`;
  $('#footerNote').textContent = profile.footerNote || '';

  const hasRecords = stats.total > 0;
  const summary = $('#heroSummary');
  if (hasRecords) {
    summary.innerHTML = `已收录 <b>${stats.total}</b> 场征战 · 横跨 <b>${stats.categoriesCount}</b> 个类别 · 击败 <b>${stats.defeatedCount}</b> 位对手`;
  } else {
    summary.textContent = '新馆启幕 · 等待第一场胜利入馆';
  }

  if (stats.updatedAt) $('#footerUpdated').textContent = `档案最近更新：${formatDateTime(stats.updatedAt)}`;
  else if (hasRecords) $('#footerUpdated').textContent = '档案已收录，等待馆主发布下一次更新';
  else $('#footerUpdated').textContent = '档案尚未启用 · 等待第一场胜利';

  const year = new Date().getFullYear();
  $('#footerCopyright').textContent = `© ${year} ${siteName} · 保留所有胜利的解释权`;
  $('#footerAdminLink').setAttribute('href', state.mode === 'preview' ? 'admin.html' : 'admin.html');
}

function renderEmblem(stats) {
  const emblem = $('#heroEmblem');
  const labelEl = $('#emblemLabel');
  const numEl = $('#emblemNumber');
  const unitEl = $('#emblemUnit');
  let label;
  let value;
  let unit;
  let empty = false;
  if (stats.total === 0) {
    label = '荣耀启幕';
    value = '—';
    unit = '虚位以待';
    empty = true;
  } else if (stats.currentStreak > 0) {
    label = '当前连胜';
    value = String(stats.currentStreak);
    unit = '场';
  } else if (stats.bestStreak > 0) {
    label = '巅峰连胜';
    value = String(stats.bestStreak);
    unit = '场';
  } else {
    label = '总胜场';
    value = String(stats.wins);
    unit = '场';
  }
  labelEl.textContent = label;
  numEl.textContent = value;
  unitEl.textContent = unit;
  numEl.classList.toggle('is-empty', empty);
  emblem.dataset.digits = String(Array.from(value).length);
  const svg = emblem.querySelector('svg');
  if (svg) svg.setAttribute('aria-label', empty ? '荣耀徽章：荣耀启幕，虚位以待' : `荣耀徽章：${label} ${value} ${unit}`);
}

/* ---------- 荣耀总览 ---------- */

function renderStats(stats) {
  const topGame = stats.games[0];
  const cards = [
    {
      index: '01', icon: 'trophy', value: formatCount(stats.wins), unit: '场', label: '总胜场',
      note: `胜率 <b>${stats.winRateText}</b> · 共 ${stats.total} 场`,
      color: '#f1cf88', border: 'rgba(241,207,136,.28)', glow: 'rgba(241,207,136,.14)',
      bar: Math.max(0, Math.min(100, stats.total ? (stats.wins / stats.total) * 100 : 0)),
    },
    {
      index: '02', icon: 'flame', value: formatCount(stats.bestStreak), unit: '场', label: '最长连胜',
      note: stats.currentStreak > 0 ? `当前 <b>${stats.currentStreak}</b> 连胜，仍在继续`
        : stats.bestStreak > 0 ? '历史最佳，等待再次刷新' : '尚未开启连胜纪录',
      color: '#e9a15b', border: 'rgba(233,161,91,.28)', glow: 'rgba(233,161,91,.13)',
    },
    {
      index: '03', icon: 'dice', value: formatCount(stats.gamesCount), unit: '款', label: '征战游戏',
      note: topGame ? `王牌项目：<b>${escapeHtml(topGame.game)}</b> · ${topGame.wins} 胜` : '等待第一块版图',
      color: '#e2b35a', border: 'rgba(226,179,90,.28)', glow: 'rgba(226,179,90,.14)',
    },
    {
      index: '04', icon: 'users', value: formatCount(stats.defeatedCount), unit: '位', label: '击败对手',
      note: stats.opponentsCount > 0
        ? `共交手 <b>${stats.opponentsCount}</b> 位 · 保持不败 <b>${stats.unbeatenCount}</b> 位`
        : '对手名录等待补充',
      color: '#d7b892', border: 'rgba(215,184,146,.28)', glow: 'rgba(215,184,146,.12)',
    },
  ];
  $('#statsGrid').innerHTML = cards.map((c, i) => `
    <article class="stat-card reveal" style="--delay:${i * 80}ms; --stat-color:${c.color}; --stat-border:${c.border}; --stat-glow:${c.glow};">
      <div class="stat-top">
        <span class="stat-index">${c.index}</span>
        <span class="stat-icon">${icon(c.icon)}</span>
      </div>
      <div class="stat-value">
        <span class="stat-num">${c.value}</span>
        <span class="stat-unit">${c.unit}</span>
      </div>
      <h3 class="stat-label">${c.label}</h3>
      <p class="stat-note">${c.note}</p>
      ${typeof c.bar === 'number' ? `<div class="stat-bar" aria-hidden="true"><span style="--bar:${c.bar.toFixed(1)}%"></span></div>` : ''}
    </article>
  `).join('');
}

/* ---------- 封神时刻 ---------- */

function recordTitle(record) {
  return record.title || `${record.game} · ${resultLabel(record.result)}`;
}

function opponentResultFor(record, name) {
  const key = String(name ?? '').toLocaleLowerCase('zh-CN');
  const found = record?.opponentResults?.find((x) => String(x.name).toLocaleLowerCase('zh-CN') === key)?.result;
  return found && Object.hasOwn(RESULTS, found) ? found : (record?.result || 'win');
}

function breakdownAria(breakdown, label, record) {
  const parts = breakdown.entries.map((e) => (e.isMe ? `${e.label} ${e.value}` : `${e.label} ${e.value}（${resultLabel(opponentResultFor(record, e.label))}）`));
  return `${label}${breakdown.prefix ? ` · ${breakdown.prefix}` : ''}：${parts.join('，')}`;
}

function scorePartsHtml(breakdown, record) {
  return `<div class="score-parts">${breakdown.entries.map((e) => {
    if (e.isMe) return `<span class="score-part is-me"><em>${escapeHtml(e.label)}</em><b>${escapeHtml(e.value)}</b></span>`;
    const res = opponentResultFor(record, e.label);
    return `<span class="score-part result-${res}"><em>${escapeHtml(e.label)}</em><b>${escapeHtml(e.value)}</b><span class="score-part-result">${resultLabel(res)}</span></span>`;
  }).join('')}</div>`;
}

function opponentChipsHtml(record) {
  return (record.opponents ?? []).map((name) => {
    const res = opponentResultFor(record, name);
    return `<span class="person-chip result-${res}">${escapeHtml(name)}<i class="chip-result">${resultLabel(res)}</i></span>`;
  }).join('');
}

function pickSpotlights(stats) {
  const records = stats.records;
  if (!records.length) return { main: null, side: [] };
  const featured = stats.featured;
  let main;
  let side;
  if (featured.length) {
    main = featured[0];
    side = featured.slice(1, 3);
  } else {
    const wins = records.filter((r) => r.result === 'win');
    const pool = wins.length ? wins : records;
    main = pool[0];
    side = pool.slice(1, 3);
  }
  if (side.length < 2) {
    const used = new Set([main.id, ...side.map((r) => r.id)]);
    const fillers = [...records.filter((r) => r.result === 'win'), ...records.filter((r) => r.result !== 'win')];
    for (const r of fillers) {
      if (side.length >= 2) break;
      if (used.has(r.id)) continue;
      used.add(r.id);
      side.push({ ...r, _filler: true });
    }
  }
  return { main, side };
}

function renderFeatured(stats) {
  const layout = $('#featuredLayout');
  const { main, side } = pickSpotlights(stats);
  if (!main) return;
  const cat = categoryMeta(main.category);
  const catKey = Object.hasOwn(CATEGORIES, main.category) ? main.category : 'other';
  const mainIsFeatured = Boolean(main.featured);
  const mainTag = mainIsFeatured ? '封神时刻' : '最新高光';
  const mainScore = main.score || RESULTS[main.result]?.name || '';
  const mainBreakdown = parseScoreBreakdown(main);
  const mainHtml = `
    <article class="featured-main reveal cat-${catKey}" aria-label="${mainIsFeatured ? '封神时刻' : '最新高光'}：${escapeHtml(recordTitle(main))}">
      <div class="featured-watermark" aria-hidden="true">${icon(categoryIcon(main.category))}</div>
      <div class="featured-top">
        <span class="featured-tag${mainIsFeatured ? '' : ' is-recent'}">${icon(mainIsFeatured ? 'star' : 'sparkle')}${mainTag}</span>
        <time class="featured-date" datetime="${escapeHtml(main.date)}">${formatDots(main.date)}</time>
      </div>
      <div class="featured-body">
        <div class="featured-pills">
          <span class="cat-pill cat-${catKey}">${icon(categoryIcon(main.category))}${cat.label}</span>
          <span class="featured-game-label">${escapeHtml(main.game)}</span>
        </div>
        <h3 class="featured-title">${escapeHtml(recordTitle(main))}</h3>
        ${main.story ? `<p class="featured-story">${escapeHtml(main.story)}</p>` : ''}
        <div class="featured-result-row">
          ${mainBreakdown ? `
          <div class="featured-score featured-score-breakdown" role="group" aria-label="${escapeHtml(breakdownAria(mainBreakdown, '战果', main))}">
            <span class="featured-score-label">战果${mainBreakdown.prefix ? ` · ${escapeHtml(mainBreakdown.prefix)}` : ''}</span>
            ${scorePartsHtml(mainBreakdown, main)}
          </div>` : `
          <div class="featured-score">
            <span class="featured-score-label">${main.score ? '战果' : '结果'}</span>
            <b>${escapeHtml(mainScore)}</b>
          </div>`}
          ${main.opponents?.length && !mainBreakdown ? `
            <div class="featured-opponents">
              <span class="fo-label">对手</span>
              <div class="person-chips">${opponentChipsHtml(main)}</div>
            </div>` : ''}
        </div>
        ${main.tags?.length ? `<div class="featured-tags">${main.tags.map((t) => `<span>#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
      </div>
    </article>
  `;

  const sideHtml = side.map((r, i) => {
    const meta = categoryMeta(r.category);
    const key = Object.hasOwn(CATEGORIES, r.category) ? r.category : 'other';
    return `
      <article class="featured-mini reveal cat-${key}" style="--delay:${120 + i * 100}ms">
        <div class="mini-head">
          <span class="mini-cat">${icon(categoryIcon(r.category))}${meta.label}</span>
          <time class="mini-date" datetime="${escapeHtml(r.date)}">${formatDots(r.date)}</time>
        </div>
        <div>
          <h3 class="mini-title">${escapeHtml(recordTitle(r))}</h3>
          ${r.story ? `<p class="mini-story">${escapeHtml(r.story)}</p>` : ''}
        </div>
        <div class="mini-foot">
          <span class="mini-score">${escapeHtml(r.score || RESULTS[r.result]?.name || '')}</span>
          <span class="mini-game">${escapeHtml(r.game)}</span>
        </div>
      </article>
    `;
  }).join('');

  layout.classList.toggle('no-side', side.length === 0);
  layout.innerHTML = `${mainHtml}<div class="featured-side">${sideHtml}</div>`;
}

/* ---------- 战绩版图 ---------- */

function renderGames(stats) {
  const grid = $('#gamesGrid');
  grid.innerHTML = stats.games.map((g, i) => {
    const meta = categoryMeta(g.category);
    const key = Object.hasOwn(CATEGORIES, g.category) ? g.category : 'other';
    const pct = Math.max(0, Math.min(100, g.winRate * 100));
    const isTop = i === 0 && g.wins > 0;
    return `
      <article class="game-card reveal cat-${key}" style="--delay:${Math.min(i, 5) * 70}ms">
        <div class="game-card-top">
          <span class="game-glyph" aria-hidden="true">${icon(categoryIcon(g.category))}</span>
          <div class="game-heading">
            <h3 class="game-name">${escapeHtml(g.game)}</h3>
            <p class="game-cat">${meta.en} · ${meta.label}</p>
          </div>
          ${isTop ? `<span class="game-badge">${icon('crown')}王牌</span>` : ''}
        </div>
        <div class="game-record">
          <div class="game-wins"><span class="num">${formatCount(g.wins)}</span><span class="unit">胜</span></div>
          <div class="game-rate"><span>胜率</span><b>${g.rateText}</b></div>
        </div>
        <div class="game-bar" aria-hidden="true"><span style="--pct:${pct.toFixed(1)}%"></span></div>
        <dl class="game-meta">
          <div><dt>总场次</dt><dd><span class="num">${g.total}</span> 场</dd></div>
          <div><dt>最长连胜</dt><dd><span class="num">${g.bestStreak}</span> 场</dd></div>
          <div><dt>最近出战</dt><dd><span class="num">${formatMonthDay(g.lastPlayed)}</span></dd></div>
        </dl>
        <p class="game-quote${g.quote ? '' : ' is-empty'}"${g.quote ? '' : ' aria-hidden="true"'}>${escapeHtml(g.quote || '暂无高光标题')}</p>
      </article>
    `;
  }).join('');
  const description = $('#gamesDesc');
  if (description) {
    description.textContent = `不挑战场，只挑胜利。${stats.gamesCount} 款游戏、${stats.categoriesCount} 个类别，每一块版图都有名字。`;
  }
}

/* ---------- 战报长廊 ---------- */

function renderTimelineFilters(stats) {
  const chips = [{ key: 'all', label: '全部', count: stats.total }];
  for (const key of CATEGORY_ORDER) {
    const count = stats.records.filter((r) => r.category === key).length;
    if (count > 0) chips.push({ key, label: categoryMeta(key).label, count });
  }
  $('#timelineFilters').innerHTML = chips.map((c) => `
    <button class="filter-chip${state.filter === c.key ? ' is-active' : ''}" type="button" data-filter="${c.key}" aria-pressed="${state.filter === c.key}">
      ${c.label}<span class="chip-count">${c.count}</span>
    </button>
  `).join('');
}

function timelineItemHtml(r, index, animate) {
  const cat = categoryMeta(r.category);
  const key = Object.hasOwn(CATEGORIES, r.category) ? r.category : 'other';
  const parts = formatDayParts(r.date);
  const metaBlocks = [];
  const breakdown = parseScoreBreakdown(r);
  if (breakdown) {
    const label = r.result === 'win' ? '战果' : '比分';
    metaBlocks.push(`<div class="tl-score tl-score-board" role="group" aria-label="${escapeHtml(breakdownAria(breakdown, label, r))}"><span class="tl-score-label">${label}${breakdown.prefix ? ` · ${escapeHtml(breakdown.prefix)}` : ''}</span>${scorePartsHtml(breakdown, r)}</div>`);
  } else if (r.score) {
    metaBlocks.push(`<div class="tl-score"><span class="tl-score-label">${r.result === 'win' ? '战果' : '比分'}</span><b>${escapeHtml(r.score)}</b></div>`);
    if (r.opponents?.length) {
      metaBlocks.push(`<div class="tl-opponents"><span class="tl-opponents-label">对手</span><div class="person-chips">${opponentChipsHtml(r)}</div></div>`);
    }
  } else if (r.opponents?.length) {
    metaBlocks.push(`<div class="tl-opponents"><span class="tl-opponents-label">对手</span><div class="person-chips">${opponentChipsHtml(r)}</div></div>`);
  }
  if (r.duration) {
    metaBlocks.push(`<div class="tl-duration"><span class="tl-duration-label">${icon('clock')}用时</span><b>${formatDuration(r.duration)}</b></div>`);
  }
  return `
    <article class="timeline-item result-${r.result}${animate ? ' reveal' : ''}"${animate ? ` style="--delay:${Math.min(index, 5) * 60}ms"` : ''}>
      <time class="tl-date" datetime="${escapeHtml(r.date)}" aria-label="${escapeHtml(formatDots(r.date))}">
        <span class="tl-day">${parts.day}</span>
        <span class="tl-month">${parts.monthYear}</span>
      </time>
      <div class="tl-node" aria-hidden="true"><span></span></div>
      <div class="tl-card">
        <div class="tl-head">
          <div class="tl-tags">
            <span class="cat-pill cat-${key}">${icon(categoryIcon(r.category))}${cat.label}</span>
            ${r.featured ? `<span class="gold-tag">${icon('star')}封神时刻</span>` : ''}
          </div>
          <span class="result-seal result-${r.result}" aria-label="本场结果：${resultLabel(r.result)}">${resultLabel(r.result)}</span>
        </div>
        <div class="tl-title-row">
          <h3 class="tl-title">${escapeHtml(recordTitle(r))}</h3>
          <span class="tl-game">${escapeHtml(r.game)}</span>
        </div>
        ${r.story ? `<p class="tl-story">${escapeHtml(r.story)}</p>` : ''}
        ${metaBlocks.length ? `<div class="tl-meta">${metaBlocks.join('')}</div>` : ''}
        ${r.tags?.length ? `<div class="tl-hashtags">${r.tags.map((t) => `<span>#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
      </div>
    </article>
  `;
}

function renderTimeline(animate = false) {
  const stats = state.stats;
  const list = $('#timelineList');
  const filters = $('#timelineFilters');
  for (const btn of $$('.filter-chip', filters)) {
    const on = btn.dataset.filter === state.filter;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  const filtered = state.filter === 'all' ? stats.records : stats.records.filter((r) => r.category === state.filter);
  const visible = filtered.slice(0, state.visibleCount);
  if (!visible.length) {
    list.innerHTML = '<div class="timeline-empty">这一类别的战绩还在路上，先去别的版图逛逛吧。</div>';
  } else {
    list.innerHTML = visible.map((r, i) => timelineItemHtml(r, i, animate)).join('');
  }
  const wrap = $('#timelineMoreWrap');
  const remaining = filtered.length - visible.length;
  wrap.hidden = remaining <= 0;
  if (remaining > 0) {
    $('#timelineMoreBtn').innerHTML = `展开更多战报（还有 ${remaining} 场）${icon('arrow-down')}`;
  }
  if (animate) prepareReveal(list);
}

/* ---------- 对手战绩（逐对手胜 / 平 / 负） ---------- */

function renderRivals(stats) {
  const section = $('#rivals');
  if (!stats.opponents.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  $('#rivalsBigNum').textContent = String(stats.opponentsCount);
  $('#rivalsUnbeaten').textContent = String(stats.unbeatenCount);
  $('#rivalsAhead').textContent = String(stats.aheadCount);
  $('#rivalsList').innerHTML = stats.opponents.map((o, i) => {
    const standing = opponentStanding(o);
    const pct = Math.max(0, Math.min(100, o.winRate * 100));
    const formHtml = o.form.map((res) => `<span class="form-chip result-${res}" title="${RESULTS[res]?.name || ''}">${RESULTS[res]?.label || '—'}</span>`).join('');
    const name = escapeHtml(o.name);
    return `
      <li class="rival-row reveal" style="--delay:${Math.min(i, 6) * 55}ms">
        <div class="rival-head">
          <span class="rival-rank" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <div class="rival-id">
            <h3 class="rival-name">${i === 0 && o.wins > 0 ? icon('crown') : ''}<span>${name}</span></h3>
            <span class="rival-title is-${standing.key}">${standing.label}</span>
          </div>
          <div class="rival-rate"><span>胜率</span><b>${o.rateText}</b></div>
        </div>
        <div class="rival-tally" role="group" aria-label="对阵${name}的战绩：${o.wins} 胜 ${o.draws} 平 ${o.losses} 负">
          <div class="tally-item tally-win"><b>${o.wins}</b><span>胜</span></div>
          <span class="tally-sep" aria-hidden="true">·</span>
          <div class="tally-item tally-draw"><b>${o.draws}</b><span>平</span></div>
          <span class="tally-sep" aria-hidden="true">·</span>
          <div class="tally-item tally-loss"><b>${o.losses}</b><span>负</span></div>
          <div class="rival-bar" aria-hidden="true"><span style="--pct:${pct.toFixed(1)}%"></span></div>
        </div>
        <div class="rival-foot">
          <div class="rival-form" aria-label="近期 ${o.form.length} 场交手，从新到旧"><span class="rival-form-label">近期</span>${formHtml}</div>
          <span class="rival-last">最近交手 · ${escapeHtml(o.lastGame)} · ${formatDots(o.lastPlayed)}</span>
        </div>
      </li>
    `;
  }).join('');
}

/* ---------- 海报 ---------- */

async function renderMiniPoster() {
  const mini = $('#posterMini');
  if (!mini || !state.data) return;
  try {
    await renderPoster(mini, state.data, { pixelWidth: 540, url: getPublicUrl() });
  } catch (err) {
    console.error('海报预览失败', err);
    const holder = mini.parentElement;
    if (holder) holder.innerHTML = '<div class="poster-mock-fallback">海报预览暂时不可用<br>点击“生成炫耀海报”重试</div>';
  }
}

function setupPosterDialog() {
  const dialog = $('#posterDialog');
  if (!dialog) return;
  const img = $('#posterPreviewImg');
  const loading = $('#posterLoading');
  const downloadBtn = $('#downloadPosterBtn');
  const shareBtn = $('#sharePosterBtn');

  const cleanup = () => {
    if (state.posterUrl) {
      URL.revokeObjectURL(state.posterUrl);
      state.posterUrl = null;
    }
    state.posterBlob = null;
    state.posterFile = null;
    img.removeAttribute('src');
    img.hidden = true;
    loading.hidden = false;
    loading.textContent = '正在把胜利装进画框……';
    downloadBtn.disabled = true;
    shareBtn.hidden = true;
  };

  async function openPoster() {
    if (!state.data || !state.stats || state.stats.total === 0) {
      toast('还没有可展示的战绩，先去录入一场胜利吧。');
      return;
    }
    cleanup();
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    try {
      const canvas = document.createElement('canvas');
      await renderPoster(canvas, state.data, { pixelWidth: 1080, url: getPublicUrl() });
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('海报导出失败'))), 'image/png');
      });
      state.posterBlob = blob;
      state.posterUrl = URL.createObjectURL(blob);
      img.src = state.posterUrl;
      img.hidden = false;
      loading.hidden = true;
      downloadBtn.disabled = false;
      const siteName = state.data.profile.siteName || '常胜阁';
      const file = new File([blob], `${siteName}-荣耀战绩海报-${todayISO()}.png`, { type: 'image/png' });
      state.posterFile = file;
      if (navigator.canShare && navigator.canShare({ files: [file] })) shareBtn.hidden = false;
    } catch (err) {
      console.error('海报生成失败', err);
      loading.hidden = false;
      loading.textContent = '海报生成遇到问题，请关闭弹窗后重试。';
    }
  }

  function downloadPoster() {
    if (!state.posterBlob) return;
    const url = URL.createObjectURL(state.posterBlob);
    const a = document.createElement('a');
    const siteName = state.data?.profile?.siteName || '常胜阁';
    a.href = url;
    a.download = `${siteName}-荣耀战绩海报-${todayISO()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('高清海报已开始下载，去发到群里吧。', 'ok');
  }

  async function sharePoster() {
    if (!state.posterFile) return;
    try {
      await navigator.share({
        files: [state.posterFile],
        title: `${state.data?.profile?.siteName || '常胜阁'} · 荣耀战绩馆`,
        text: state.data?.profile?.motto || '牌桌会散场，战绩不会。',
      });
    } catch (err) {
      if (err?.name !== 'AbortError') toast('系统分享不可用，请下载海报后发送。', 'error');
    }
  }

  $('#headerShareBtn')?.addEventListener('click', openPoster);
  $('#heroShareBtn')?.addEventListener('click', openPoster);
  $('#posterBtn')?.addEventListener('click', openPoster);
  $('#posterDialogClose')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', cleanup);
  downloadBtn.addEventListener('click', downloadPoster);
  shareBtn.addEventListener('click', sharePoster);
  $('#copyPosterLinkBtn').addEventListener('click', handleCopyLink);
  $('#copyLinkBtn').addEventListener('click', handleCopyLink);

  // 供测试/调试使用
  state.openPoster = openPoster;
}

/* ---------- 空馆 / 错误 ---------- */

function setupEmpty(stats) {
  const empty = $('#emptyState');
  empty.hidden = false;
  const adminLink = $('#emptyAdminLink');
  const demoLink = $('#emptyDemoLink');
  if (state.mode === 'preview') {
    $('#emptyTitle').textContent = '草稿还是空的';
    $('#emptyText').textContent = '还没有战绩被写进这份草稿。回到工作台，记下第一场胜利，这里就会立刻亮起来。';
    adminLink.innerHTML = `${icon('edit')}返回工作台继续录入`;
    adminLink.setAttribute('href', 'admin.html');
    demoLink.hidden = false;
    demoLink.setAttribute('href', '?demo=1');
  } else {
    $('#emptyTitle').textContent = '荣耀馆虚位以待';
    $('#emptyText').textContent = '馆主尚未录入真实战绩。无论是麻将桌上的自摸、牌局里的绝杀，还是桌游桌上的翻盘，都值得被郑重收藏。';
    adminLink.innerHTML = `${icon('edit')}馆主入口 · 录入第一场胜利`;
    adminLink.setAttribute('href', 'admin.html');
    demoLink.hidden = false;
    demoLink.setAttribute('href', '?demo=1');
  }
}

function renderLoadError(error) {
  for (const id of ['overview', 'featured', 'games', 'timeline', 'rivals', 'share']) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }
  $('#heroActions').hidden = true;
  $('#heroSummary').textContent = '档案暂时无法翻阅';
  $('#footerUpdated').textContent = '档案读取失败';
  const empty = $('#emptyState');
  empty.hidden = false;
  const card = $('.empty-card', empty);
  const isFile = location.protocol === 'file:';
  const detail = isFile
    ? '当前是直接双击打开本地文件，浏览器不允许读取同目录下的战绩档案。请运行本地预览服务（npm start），或直接访问线上展馆。'
    : `读取档案时出了点问题：${error?.message || '未知错误'}。请检查网络后重试。`;
  card.innerHTML = `
    <div class="empty-emblem" aria-hidden="true">${icon('info')}</div>
    <p class="eyebrow">THE ARCHIVE IS CLOSED</p>
    <h2>展馆暂时无法开门</h2>
    <p class="empty-lead">别担心，你的战绩没有丢。</p>
    <p class="empty-text">${escapeHtml(detail)}</p>
    <div class="empty-actions">
      <button class="btn btn-gold btn-lg" type="button" id="errorRetryBtn">${icon('refresh')}重新加载</button>
      <a class="btn btn-ghost btn-lg" href="admin.html">${icon('edit')}进入馆主工作台</a>
    </div>
  `;
  card.classList.add('is-visible');
  state.revealObserver?.disconnect();
  document.documentElement.classList.remove('motion-ready');
  $('#errorRetryBtn')?.addEventListener('click', () => location.reload());
  setupNavVisibility();
}

function setupNavVisibility() {
  const nav = $('#siteNav');
  if (!nav) return;
  let visible = 0;
  for (const a of $$('a[href^="#"]', nav)) {
    const target = document.querySelector(a.getAttribute('href'));
    const on = Boolean(target && !target.hidden);
    a.hidden = !on;
    if (on) visible += 1;
  }
  const menuBtn = $('#menuToggle');
  if (menuBtn) menuBtn.hidden = visible === 0;
  const headerShare = $('#headerShareBtn');
  if (headerShare) headerShare.hidden = !(state.stats && state.stats.total > 0);
  if (visible === 0) setMenu(false);
}

/* ---------- 总渲染 ---------- */

function renderAll() {
  const stats = state.stats;
  const hasRecords = stats.total > 0;
  renderProfile(state.data.profile, stats);
  renderEmblem(stats);

  for (const id of ['overview', 'featured', 'games', 'timeline', 'share']) {
    const el = document.getElementById(id);
    if (el) el.hidden = !hasRecords;
  }
  const rivals = $('#rivals');
  if (rivals) rivals.hidden = true;
  const empty = $('#emptyState');
  if (empty) empty.hidden = true;

  $('#heroActions').hidden = !hasRecords;

  if (hasRecords) {
    state.filter = 'all';
    state.visibleCount = 6;
    renderStats(stats);
    renderFeatured(stats);
    renderGames(stats);
    renderTimelineFilters(stats);
    renderTimeline(true);
    renderRivals(stats);
    $('#overviewDesc').textContent = `数字不会说谎。${stats.total} 场征战、${stats.wins} 场胜利，它们只负责记录，馆主是怎么一场一场赢下来的。`;
    $('#featuredTitle').parentElement.querySelector('.section-desc').textContent = stats.featured.length
      ? '有些牌局值得被反复提起。馆主亲自加冕的封神时刻，都在这里。'
      : '有些牌局值得被反复提起。比如这一场。';
    $('#gamesDesc').textContent = `不挑战场，只挑胜利。${stats.gamesCount} 款游戏、${stats.categoriesCount} 个类别，每一块版图都有名字。`;
  } else {
    setupEmpty(stats);
  }

  setupNavVisibility();
  window.requestAnimationFrame(() => {
    prepareReveal(document);
    syncBannerHeight();
    window.dispatchEvent(new Event('resize'));
  });
  if (hasRecords) {
    window.setTimeout(() => { renderMiniPoster(); }, 30);
  }
}

/* ---------- 启动 ---------- */

async function init() {
  const params = new URLSearchParams(location.search);
  state.reducedMotion = params.get('motion') === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  hydrateIcons();
  initDust();
  initHeader();
  setupPosterDialog();
  prepareReveal();

  $('#timelineFilters')?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-filter]');
    if (!btn) return;
    state.filter = btn.dataset.filter;
    state.visibleCount = 6;
    renderTimeline(false);
  });
  $('#timelineMoreBtn')?.addEventListener('click', () => {
    state.visibleCount += 6;
    renderTimeline(false);
    const firstNew = $$('.timeline-item')[state.visibleCount - 6];
    firstNew?.scrollIntoView({ behavior: state.reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  });

  try {
    const { mode, data } = await loadData();
    state.mode = mode;
    state.data = data;
    state.stats = computeStats(data);
    setupModeBanner(mode);
    renderAll();
  } catch (err) {
    console.error(err);
    state.stats = computeStats(emptyData());
    renderLoadError(err);
  }
}

window.__victoryHall = {
  revealAll,
  getState: () => ({
    mode: state.mode,
    filter: state.filter,
    visibleCount: state.visibleCount,
    total: state.stats?.total ?? 0,
    stats: state.stats ? {
      wins: state.stats.wins, total: state.stats.total, draws: state.stats.draws, losses: state.stats.losses,
      currentStreak: state.stats.currentStreak, bestStreak: state.stats.bestStreak,
      gamesCount: state.stats.gamesCount, opponentsCount: state.stats.opponentsCount,
      defeatedCount: state.stats.defeatedCount, unbeatenCount: state.stats.unbeatenCount, aheadCount: state.stats.aheadCount,
      winRateText: state.stats.winRateText, totalDuration: state.stats.totalDuration,
      opponents: state.stats.opponents.map((o) => ({
        name: o.name, wins: o.wins, draws: o.draws, losses: o.losses, total: o.total, rateText: o.rateText,
        currentStreak: o.currentStreak, bestStreak: o.bestStreak, form: o.form, lastGame: o.lastGame, lastPlayed: o.lastPlayed,
      })),
    } : null,
  }),
  openPoster: () => state.openPoster?.(),
};

init();
