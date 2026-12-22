/* 常胜阁 · 核心数据模型（公共展馆与馆主工作台共用，无任何第三方依赖） */

export const STORAGE_KEYS = {
  draft: 'victoryHall.draft.v1',
  baseline: 'victoryHall.baseline.v1',
  config: 'victoryHall.publishConfig.v1',
  tokenLocal: 'victoryHall.publishToken.local.v1',
  tokenSession: 'victoryHall.publishToken.session.v1',
};

export const CATEGORY_ORDER = ['mahjong', 'poker', 'boardgame', 'video', 'other'];

export const CATEGORIES = {
  mahjong: { label: '麻将', en: 'MAHJONG', tone: 'jade' },
  poker: { label: '扑克', en: 'POKER', tone: 'crimson' },
  boardgame: { label: '桌游', en: 'BOARD GAMES', tone: 'amber' },
  video: { label: '电子游戏', en: 'VIDEO GAMES', tone: 'azure' },
  other: { label: '其他', en: 'OTHERS', tone: 'violet' },
};

export const RESULTS = {
  win: { label: '胜', name: '胜利', en: 'VICTORY' },
  draw: { label: '平', name: '平局', en: 'DRAW' },
  loss: { label: '负', name: '失利', en: 'DEFEAT' },
};

export const DEFAULT_PROFILE = Object.freeze({
  siteName: '常胜阁',
  ownerName: '馆主',
  ownerTitle: '常胜将军',
  motto: '牌桌会散场，战绩不会。',
  established: '2026',
  footerNote: '本站战绩由馆主本人手工录入 · 如有不服，牌桌上见。',
});

export const PROFILE_LIMITS = {
  siteName: 12,
  ownerName: 12,
  ownerTitle: 16,
  motto: 40,
  established: 12,
  footerNote: 60,
};

export const FIELD_LIMITS = {
  game: 24,
  score: 48,
  title: 60,
  story: 600,
  duration: 1440,
  opponents: 16,
  opponentLength: 20,
  tags: 10,
  tagLength: 14,
  records: 5000,
};

export const GAME_PRESETS = [
  '麻将', '掼蛋', '斗地主', '德州扑克', '升级', '跑得快', '炸金花',
  '卡坦岛', '璀璨宝石', '阿瓦隆', '大富翁', '狼人杀', '剧本杀', 'UNO', '现代艺术', '富饶之城',
  '王者荣耀', '英雄联盟', '无畏契约', 'CS2', '马里奥赛车', '双人成行',
  '飞镖', '台球', '象棋', '围棋', '五子棋', '其他',
];

/* ---------- 基础工具 ---------- */

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function makeId(prefix = 'rec') {
  try {
    if (globalThis.crypto?.randomUUID) return `${prefix}_${crypto.randomUUID()}`;
  } catch { /* fall through */ }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function parseList(text) {
  if (Array.isArray(text)) text = text.join('、');
  const seen = new Set();
  const out = [];
  for (const part of String(text ?? '').split(/[,，、;；\n]+/)) {
    const value = part.trim().replace(/\s+/g, ' ');
    if (!value) continue;
    const key = value.toLocaleLowerCase('zh-CN');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

export function parseISODate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1970 || year > 2100) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d;
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateLong(iso) {
  const d = parseISODate(iso);
  if (!d) return String(iso ?? '');
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export function formatMonthDay(iso) {
  const d = parseISODate(iso);
  if (!d) return String(iso ?? '');
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDots(iso) {
  const d = parseISODate(iso);
  if (!d) return String(iso ?? '');
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDayParts(iso) {
  const d = parseISODate(iso);
  if (!d) return { day: '--', month: '----.--', year: '----' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: `${String(d.getMonth() + 1).padStart(2, '0')} 月`,
    year: String(d.getFullYear()),
    monthYear: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`,
  };
}

export function formatDateTime(isoOrDate) {
  if (!isoOrDate) return '—';
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDuration(minutes) {
  if (minutes == null || minutes === '' || !Number.isFinite(Number(minutes))) return '';
  const total = Math.max(0, Math.round(Number(minutes)));
  if (total === 0) return '0 分钟';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h} 小时 ${m} 分`;
  if (h) return `${h} 小时`;
  return `${m} 分钟`;
}

export function formatPercent(wins, total) {
  if (!total) return '—';
  const value = (wins / total) * 100;
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatCount(n) {
  return Number(n || 0).toLocaleString('zh-CN');
}

export function resultLabel(result) {
  return RESULTS[result]?.label ?? '胜';
}

export function categoryMeta(category) {
  return CATEGORIES[category] ?? CATEGORIES.other;
}

/* ---------- 规范化 ---------- */

function cleanText(value, fallback = '', max = 100) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return fallback;
  return text.slice(0, max);
}

export function normalizeProfile(raw = {}) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const key of Object.keys(DEFAULT_PROFILE)) {
    out[key] = cleanText(p[key], DEFAULT_PROFILE[key], PROFILE_LIMITS[key]);
  }
  return out;
}

function normalizeStringArray(value, maxItems, maxLength) {
  const arr = Array.isArray(value) ? value : parseList(value);
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const text = typeof item === 'string' ? item.trim().replace(/\s+/g, ' ').slice(0, maxLength) : '';
    if (!text) continue;
    const key = text.toLocaleLowerCase('zh-CN');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * 一场对多位对手时，按“胜场多→胜、负场多→负、否则平”汇总本场综合结果。
 * 单对手时自然等于该对手的战绩；无对手的记录请直接指定整场结果。
 */
export function deriveOverallResult(opponentResults = []) {
  let wins = 0;
  let losses = 0;
  for (const item of opponentResults) {
    const result = typeof item === 'string' ? item : item?.result;
    if (result === 'win') wins += 1;
    else if (result === 'loss') losses += 1;
  }
  if (wins > losses) return 'win';
  if (wins < losses) return 'loss';
  return 'draw';
}

export function normalizeRecord(raw, index = 0, { allowDemo = true } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`第 ${index + 1} 条战绩不是有效对象`);
  }
  const game = typeof raw.game === 'string' ? raw.game.trim() : '';
  if (!game) throw new Error(`第 ${index + 1} 条战绩缺少游戏名称`);
  const date = String(raw.date ?? '').trim();
  if (!parseISODate(date)) throw new Error(`第 ${index + 1} 条战绩的日期无效`);
  const opponents = normalizeStringArray(raw.opponents, FIELD_LIMITS.opponents, FIELD_LIMITS.opponentLength);
  let opponentResults;
  let result;
  if (raw.opponentResults !== undefined) {
    if (!Array.isArray(raw.opponentResults)) throw new Error(`第 ${index + 1} 条战绩的对手战绩格式无效`);
    const resultMap = new Map();
    for (const item of raw.opponentResults) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`第 ${index + 1} 条战绩的对手战绩格式无效`);
      const itemName = typeof item.name === 'string' ? item.name.trim() : '';
      if (!itemName || !Object.hasOwn(RESULTS, item.result)) throw new Error(`第 ${index + 1} 条战绩存在未填写或无效的对手战绩`);
      const key = itemName.toLocaleLowerCase('zh-CN');
      if (resultMap.has(key)) throw new Error(`第 ${index + 1} 条战绩的对手战绩有重复对手：${itemName}`);
      resultMap.set(key, item.result);
    }
    if (resultMap.size !== opponents.length) throw new Error(`第 ${index + 1} 条战绩必须为每位对手各填一个战绩`);
    opponentResults = opponents.map((name) => {
      const itemResult = resultMap.get(name.toLocaleLowerCase('zh-CN'));
      if (!itemResult) throw new Error(`第 ${index + 1} 条战绩缺少对手「${name}」的战绩`);
      return { name, result: itemResult };
    });
    if (opponents.length > 0) {
      // 有对手时，整场结果始终由每位对手各自的战绩汇总，避免两处口径打架
      result = deriveOverallResult(opponentResults);
    } else {
      result = raw.result;
      if (!Object.hasOwn(RESULTS, result)) throw new Error(`第 ${index + 1} 条战绩的结果无效`);
    }
  } else {
    // 兼容旧版数据：旧记录只有一个整场结果，迁移为对所列每位对手都是该结果
    result = raw.result;
    if (!Object.hasOwn(RESULTS, result)) throw new Error(`第 ${index + 1} 条战绩的结果无效`);
    opponentResults = opponents.map((name) => ({ name, result }));
  }
  const category = Object.hasOwn(CATEGORIES, raw.category) ? raw.category : 'other';
  let duration = null;
  if (raw.duration !== null && raw.duration !== undefined && raw.duration !== '') {
    const n = Number(raw.duration);
    if (!Number.isFinite(n) || n < 1 || n > FIELD_LIMITS.duration) {
      throw new Error(`第 ${index + 1} 条战绩的用时无效`);
    }
    duration = Math.round(n);
  }
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? raw.createdAt
    : `${date}T12:00:00`;
  const record = {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : makeId(),
    game: game.slice(0, FIELD_LIMITS.game),
    category,
    date,
    result,
    score: cleanText(raw.score, '', FIELD_LIMITS.score),
    opponents,
    opponentResults,
    duration,
    title: cleanText(raw.title, '', FIELD_LIMITS.title),
    story: cleanText(raw.story, '', FIELD_LIMITS.story),
    tags: normalizeStringArray(raw.tags, FIELD_LIMITS.tags, FIELD_LIMITS.tagLength),
    featured: Boolean(raw.featured),
    createdAt,
    updatedAt: typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : createdAt,
  };
  if (allowDemo && raw.demo === true) record.demo = true;
  return record;
}

export function normalizeData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('数据文件不是有效的战绩档案');
  if (!Array.isArray(raw.records)) throw new Error('数据文件缺少 records 列表');
  if (raw.records.length > FIELD_LIMITS.records) throw new Error(`战绩数量超过上限（${FIELD_LIMITS.records} 条）`);
  const seenIds = new Set();
  const records = raw.records.map((r, i) => {
    const rec = normalizeRecord(r, i);
    if (seenIds.has(rec.id)) rec.id = makeId();
    seenIds.add(rec.id);
    return rec;
  });
  const updatedAt = typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : null;
  return { schemaVersion: 1, profile: normalizeProfile(raw.profile), records, updatedAt };
}

export function emptyData() {
  return { schemaVersion: 1, profile: { ...DEFAULT_PROFILE }, records: [], updatedAt: null };
}

export function sortRecordsDesc(records) {
  return [...records].sort((a, b) => {
    const dateCmp = String(b.date).localeCompare(String(a.date));
    if (dateCmp) return dateCmp;
    const createdCmp = String(b.createdAt).localeCompare(String(a.createdAt));
    if (createdCmp) return createdCmp;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function sortRecordsAsc(records) {
  return [...records].sort((a, b) => {
    const dateCmp = String(a.date).localeCompare(String(b.date));
    if (dateCmp) return dateCmp;
    const createdCmp = String(a.createdAt).localeCompare(String(b.createdAt));
    if (createdCmp) return createdCmp;
    return String(a.id).localeCompare(String(b.id));
  });
}

/* ---------- 校验 ---------- */

export function validateRecordInput(input) {
  const errors = {};
  const game = String(input.game ?? '').trim();
  if (!game) errors.game = '请填写游戏名称';
  else if (game.length > FIELD_LIMITS.game) errors.game = `游戏名称最多 ${FIELD_LIMITS.game} 个字`;

  const category = input.category;
  if (!Object.hasOwn(CATEGORIES, category)) errors.category = '请选择有效类别';

  const date = String(input.date ?? '').trim();
  if (!date) errors.date = '请选择对局日期';
  else if (!parseISODate(date)) errors.date = '日期格式无效';

  const score = String(input.score ?? '').trim();
  if (score.length > FIELD_LIMITS.score) errors.score = `战果/比分最多 ${FIELD_LIMITS.score} 个字`;

  const opponents = parseList(input.opponents);
  if (opponents.length > FIELD_LIMITS.opponents) errors.opponents = `最多填写 ${FIELD_LIMITS.opponents} 位对手`;
  else if (opponents.some((o) => o.length > FIELD_LIMITS.opponentLength)) errors.opponents = `单个对手名最多 ${FIELD_LIMITS.opponentLength} 个字`;

  // 有对手时：必须为名单里的每一位各选一个胜 / 平 / 负，整体结果由各自战绩汇总
  let opponentResults = [];
  let result = input.result;
  if (opponents.length > 0) {
    const resultMap = new Map();
    if (Array.isArray(input.opponentResults)) {
      for (const item of input.opponentResults) {
        if (!item || typeof item !== 'object') continue;
        const itemName = typeof item.name === 'string' ? item.name.trim() : '';
        if (!itemName || !Object.hasOwn(RESULTS, item.result)) continue;
        resultMap.set(itemName.toLocaleLowerCase('zh-CN'), item.result);
      }
    }
    const missing = [];
    opponentResults = opponents.map((name) => {
      const itemResult = resultMap.get(name.toLocaleLowerCase('zh-CN'));
      if (!itemResult) missing.push(name);
      return { name, result: itemResult || '' };
    });
    if (missing.length) {
      if (!errors.opponents) errors.opponents = `请为每位对手选择战绩，还差：${missing.join('、')}`;
    } else {
      result = deriveOverallResult(opponentResults);
    }
  } else if (!Object.hasOwn(RESULTS, result)) {
    errors.result = '请选择本场结果';
  }

  let duration = null;
  const durationRaw = String(input.duration ?? '').trim();
  if (durationRaw !== '') {
    if (!/^\d+$/.test(durationRaw)) errors.duration = '用时请填写整数分钟';
    else {
      const n = Number(durationRaw);
      if (n < 1 || n > FIELD_LIMITS.duration) errors.duration = `用时需在 1–${FIELD_LIMITS.duration} 分钟之间`;
      else duration = n;
    }
  }

  const title = String(input.title ?? '').trim();
  if (title.length > FIELD_LIMITS.title) errors.title = `一句话战报最多 ${FIELD_LIMITS.title} 个字`;

  const story = String(input.story ?? '').trim();
  if (story.length > FIELD_LIMITS.story) errors.story = `高光详情最多 ${FIELD_LIMITS.story} 个字`;

  const tags = parseList(input.tags);
  if (tags.length > FIELD_LIMITS.tags) errors.tags = `最多填写 ${FIELD_LIMITS.tags} 个标签`;
  else if (tags.some((t) => t.length > FIELD_LIMITS.tagLength)) errors.tags = `单个标签最多 ${FIELD_LIMITS.tagLength} 个字`;

  const value = {
    game,
    category,
    date,
    result,
    score,
    opponents,
    opponentResults,
    duration,
    title,
    story,
    tags,
    featured: Boolean(input.featured),
  };
  return { errors, value, valid: Object.keys(errors).length === 0 };
}

/** 校验并更新馆主铭牌；返回 {value, errors, valid} */
export function validateProfileInput(input) {
  const errors = {};
  const value = {};
  for (const key of Object.keys(DEFAULT_PROFILE)) {
    const raw = String(input[key] ?? '').trim();
    if (!raw) {
      errors[key] = '此项不能为空';
      value[key] = DEFAULT_PROFILE[key];
    } else if (raw.length > PROFILE_LIMITS[key]) {
      errors[key] = `最多 ${PROFILE_LIMITS[key]} 个字`;
      value[key] = raw.slice(0, PROFILE_LIMITS[key]);
    } else {
      value[key] = raw;
    }
  }
  if (value.established && !/^[0-9A-Za-z.\-年月日 ]+$/.test(value.established)) {
    errors.established = '建馆年份请使用数字，如 2026';
  }
  return { value, errors, valid: Object.keys(errors).length === 0 };
}

/* ---------- 统计 ---------- */

export function computeStats(data) {
  const records = Array.isArray(data?.records) ? data.records : [];
  const sorted = sortRecordsDesc(records);
  const chronological = sortRecordsAsc(records);

  const totals = { total: records.length, wins: 0, draws: 0, losses: 0 };
  let running = 0;
  let bestStreak = 0;
  for (const r of chronological) {
    if (r.result === 'win') {
      totals.wins += 1;
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      if (r.result === 'draw') totals.draws += 1;
      else totals.losses += 1;
      running = 0;
    }
  }
  let currentStreak = 0;
  for (const r of sorted) {
    if (r.result === 'win') currentStreak += 1;
    else break;
  }

  const gamesMap = new Map();
  const categoryMap = new Map();
  for (const r of chronological) {
    const key = r.game.toLocaleLowerCase('zh-CN');
    let g = gamesMap.get(key);
    if (!g) {
      g = {
        key, game: r.game, category: r.category,
        total: 0, wins: 0, draws: 0, losses: 0,
        running: 0, currentStreak: 0, bestStreak: 0,
        lastPlayed: r.date, firstPlayed: r.date, quote: '', quoteRecord: null,
      };
      gamesMap.set(key, g);
    }
    g.category = r.category;
    g.game = r.game;
    g.total += 1;
    g.lastPlayed = r.date;
    if (r.result === 'win') {
      g.wins += 1;
      g.running += 1;
      if (g.running > g.bestStreak) g.bestStreak = g.running;
      if (r.title) {
        g.quote = r.title;
        g.quoteRecord = r;
      }
    } else {
      if (r.result === 'draw') g.draws += 1;
      else g.losses += 1;
      g.running = 0;
    }
    const c = categoryMap.get(r.category) ?? { key: r.category, total: 0, wins: 0 };
    c.total += 1;
    if (r.result === 'win') c.wins += 1;
    categoryMap.set(r.category, c);
  }
  for (const g of gamesMap.values()) {
    g.winRate = g.total ? g.wins / g.total : 0;
    g.rateText = formatPercent(g.wins, g.total);
    // 当前连胜：按该游戏自己的时间线从最近一场倒推
    g.currentStreak = 0;
  }
  for (const r of sorted) {
    const g = gamesMap.get(r.game.toLocaleLowerCase('zh-CN'));
    if (!g || g._csDone) continue;
    if (r.result === 'win') g.currentStreak += 1;
    else { g._csDone = true; }
  }
  const games = [...gamesMap.values()]
    .map(({ running, _csDone, ...rest }) => rest)
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || b.total - a.total || a.game.localeCompare(b.game, 'zh-CN'));

  const opponentsMap = new Map();
  for (const r of chronological) {
    const seenInRecord = new Set();
    const perRecordResults = new Map((r.opponentResults ?? []).map((item) => [item.name.toLocaleLowerCase('zh-CN'), item.result]));
    for (const name of r.opponents) {
      const key = name.toLocaleLowerCase('zh-CN');
      if (seenInRecord.has(key)) continue;
      seenInRecord.add(key);
      const opponentResult = perRecordResults.get(key) ?? r.result;
      let o = opponentsMap.get(key);
      if (!o) {
        o = {
          key, name, wins: 0, draws: 0, losses: 0, total: 0,
          currentStreak: 0, bestStreak: 0, running: 0,
          firstPlayed: r.date, lastPlayed: r.date,
          lastGame: r.game, lastResult: r.result,
          form: [],
        };
        opponentsMap.set(key, o);
      }
      o.name = name;
      o.total += 1;
      o.lastPlayed = r.date;
      o.lastGame = r.game;
      o.lastResult = opponentResult;
      if (opponentResult === 'win') {
        o.wins += 1;
        o.running += 1;
        if (o.running > o.bestStreak) o.bestStreak = o.running;
      } else {
        if (opponentResult === 'draw') o.draws += 1;
        else o.losses += 1;
        o.running = 0;
      }
    }
  }
  for (const o of opponentsMap.values()) {
    o.winRate = o.total ? o.wins / o.total : 0;
    o.rateText = formatPercent(o.wins, o.total);
    o.currentStreak = 0;
    o.form = [];
  }
  // 近期状态（从新到旧，最多 5 场）与当前连胜：只看这位对手自己的交手序列
  for (const r of sorted) {
    const seenInRecord = new Set();
    const perRecordResults = new Map((r.opponentResults ?? []).map((item) => [item.name.toLocaleLowerCase('zh-CN'), item.result]));
    for (const name of r.opponents) {
      const key = name.toLocaleLowerCase('zh-CN');
      if (seenInRecord.has(key)) continue;
      seenInRecord.add(key);
      const o = opponentsMap.get(key);
      if (!o) continue;
      const opponentResult = perRecordResults.get(key) ?? r.result;
      if (o.form.length < 5) o.form.push(opponentResult);
      if (!o._csDone) {
        if (opponentResult === 'win') o.currentStreak += 1;
        else o._csDone = true;
      }
    }
  }
  const opponents = [...opponentsMap.values()]
    .map(({ running, _csDone, ...rest }) => rest)
    .sort((a, b) => b.wins - a.wins || a.losses - b.losses || b.winRate - a.winRate || b.total - a.total || a.name.localeCompare(b.name, 'zh-CN'));

  const categories = CATEGORY_ORDER
    .map((key) => ({ key, ...(categoryMap.get(key) ?? { total: 0, wins: 0 }), ...categoryMeta(key) }))
    .filter((c) => c.total > 0);

  const totalDuration = records.reduce((sum, r) => sum + (r.duration || 0), 0);
  const featured = sorted.filter((r) => r.featured);
  const winRate = totals.total ? totals.wins / totals.total : 0;
  const winRateText = formatPercent(totals.wins, totals.total);
  const defeatedCount = opponents.filter((o) => o.wins > 0).length;
  const unbeatenCount = opponents.filter((o) => o.losses === 0).length;
  const aheadCount = opponents.filter((o) => o.wins > o.losses).length;

  const form = sorted.slice(0, 10).map((r) => r.result);

  return {
    records: sorted,
    chronological,
    ...totals,
    winRate,
    winRateText,
    currentStreak,
    bestStreak,
    games,
    gamesCount: games.length,
    categoriesCount: categories.length,
    categories,
    opponents,
    opponentsCount: opponents.length,
    defeatedCount,
    unbeatenCount,
    aheadCount,
    totalDuration,
    featured,
    form,
    updatedAt: data?.updatedAt ?? null,
  };
}

/** 对某位对手的交手局面标签（供展馆、工作台等 UI 共用） */
export function opponentStanding({ wins = 0, draws = 0, losses = 0 } = {}) {
  const total = wins + draws + losses;
  if (!total) return { key: 'none', label: '尚未交手' };
  if (wins > 0 && losses === 0 && draws === 0) return { key: 'perfect', label: '全胜压制' };
  if (wins > 0 && losses === 0) return { key: 'unbeaten', label: '保持不败' };
  if (wins === 0 && losses === 0) return { key: 'drawn', label: '难分高下' };
  if (wins === 0) return { key: 'winless', label: '待雪前耻' };
  if (wins > losses) return { key: 'ahead', label: '占据上风' };
  if (wins === losses) return { key: 'even', label: '势均力敌' };
  return { key: 'behind', label: '暂时落后' };
}

/**
 * 把「我的成绩 : 对手1成绩 : 对手2成绩 …」形式的数字比分拆成逐人对应关系。
 * 只有数字个数恰好等于“1 + 对手人数”、且格式为纯数字序列时才返回拆分，
 * 避免把「过 A · 3 : 1」「501 · 3 : 1」等局分/总分误判为逐人比分。
 */
export function parseScoreBreakdown(record) {
  const raw = String(record?.score ?? '').trim();
  const m = /^(资产|成交额|筹码|积分|奖金)?\s*([\d,]+(?:\s*[:：]\s*[\d,]+)+)$/.exec(raw);
  if (!m) return null;
  const values = m[2].split(/\s*[:：]\s*/);
  const opponents = Array.isArray(record?.opponents) ? record.opponents : [];
  if (values.length !== opponents.length + 1) return null;
  return {
    prefix: m[1] || '',
    entries: values.map((value, i) => ({ label: i === 0 ? '我' : opponents[i - 1], value, isMe: i === 0 })),
  };
}

/* ---------- 指纹：比较草稿与已发布版本，忽略 updatedAt ---------- */

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function hashData(data) {
  const normalized = normalizeData({
    schemaVersion: 1,
    profile: data?.profile,
    records: data?.records ?? [],
  });
  const canonical = {
    profile: normalized.profile,
    records: [...normalized.records]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => {
        const { updatedAt, ...rest } = r;
        return rest;
      }),
  };
  return fnv1a(JSON.stringify(canonical));
}

export function hasDemoRecords(data) {
  return Boolean(data?.records?.some((r) => r.demo === true));
}

export function countDemoRecords(data) {
  return (data?.records ?? []).filter((r) => r.demo === true).length;
}

export function profileInitial(profile) {
  const name = String(profile?.ownerName || profile?.siteName || '胜').trim();
  return name.slice(0, 1) || '胜';
}
