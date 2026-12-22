#!/usr/bin/env node
/* 零依赖数据与核心逻辑自检：npm run validate */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROFILE, computeStats, emptyData, formatPercent, formatDuration,
  hashData, hasDemoRecords, normalizeData, normalizeRecord, parseISODate, validateRecordInput, validateProfileInput,
  CATEGORY_ORDER, CATEGORIES, parseList, formatDots, opponentStanding, parseScoreBreakdown, deriveOverallResult,
} from '../assets/js/core.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const checks = [];
const check = (name, fn) => { fn(); checks.push(name); };

/* ---------- 演示数据 ---------- */
const demo = normalizeData(readJSON('data/demo.json'));
const demoStats = computeStats(demo);
check('样例数据的全部战绩均带演示标记', () => {
  assert.equal(demo.records.length, 23);
  assert.equal(demo.records.every((r) => r.demo === true), true);
  assert.equal(hasDemoRecords(demo), true);
});
check('演示统计与海报/页面文案一致', () => {
  assert.deepEqual(
    { total: demoStats.total, wins: demoStats.wins, draws: demoStats.draws, losses: demoStats.losses },
    { total: 23, wins: 20, draws: 1, losses: 2 },
  );
  assert.equal(demoStats.winRateText, '87%');
  assert.equal(demoStats.currentStreak, 12);
  assert.equal(demoStats.bestStreak, 12);
  assert.equal(demoStats.gamesCount, 9);
  assert.equal(demoStats.opponentsCount, 7);
  assert.equal(demoStats.defeatedCount, 7);
  assert.equal(demoStats.unbeatenCount, 1);
  assert.equal(demoStats.aheadCount, 7);
  assert.equal(demoStats.totalDuration, 2411);
  assert.equal(formatDuration(demoStats.totalDuration), '40 小时 11 分');
  assert.deepEqual(demoStats.featured.map((r) => r.id), ['demo-23', 'demo-15', 'demo-03']);
});
check('每场演示战绩字段完整、日期合法、ID 唯一', () => {
  assert.equal(new Set(demo.records.map((r) => r.id)).size, demo.records.length);
  assert.equal(new Set(demo.records.map((r) => r.date)).size, demo.records.length);
  for (const r of demo.records) {
    assert.ok(parseISODate(r.date), `日期无效：${r.date}`);
    assert.ok(Object.hasOwn(CATEGORIES, r.category), `类别无效：${r.category}`);
    assert.ok(['win', 'draw', 'loss'].includes(r.result));
    assert.ok(r.score && r.title && r.story && r.opponents.length && r.tags.length && r.duration > 0);
    assert.equal(new Set(r.opponents.map((x) => x.toLowerCase())).size, r.opponents.length, '同一场对手应去重');
    assert.equal(r.opponentResults.length, r.opponents.length, '每位对手都必须有自己的战绩');
    assert.deepEqual(r.opponentResults.map((x) => x.name), r.opponents, '对手战绩名字与顺序应与对手列表一致');
    assert.ok(r.opponentResults.every((x) => ['win', 'draw', 'loss'].includes(x.result)));
    assert.equal(r.result, deriveOverallResult(r.opponentResults), '整场结果应与逐对手战绩汇总一致');
  }
});
check('演示数据分布覆盖桌游、麻将、扑克与其他', () => {
  assert.equal(demoStats.categories.map((c) => c.key).sort().join(','), [...CATEGORY_ORDER].filter((k) => ['boardgame', 'mahjong', 'poker', 'other'].includes(k)).sort().join(','));
  assert.deepEqual(demoStats.games.slice(0, 4).map((g) => `${g.game}:${g.wins}`), ['麻将:4', '卡坦岛:3', '德州扑克:3', '掼蛋:3']);
  assert.equal(demoStats.games.find((g) => g.game === '大富翁').quote, '从哪里跌倒，就从哪里买街');
});
check('演示数据逐对手战绩：胜 / 平 / 负、胜率、近期状态与标签', () => {
  const rows = demoStats.opponents.map((o) => `${o.name}:${o.wins}胜${o.draws}平${o.losses}负`);
  assert.deepEqual(rows.slice(0, 3), ['老张:10胜1平1负', '阿伟:9胜0平2负', '小雨:8胜1平0负']);
  assert.equal(rows[6], '大鹏:6胜0平1负');
  assert.deepEqual([...rows.slice(3, 6)].sort(), ['小陈:7胜0平1负', '老王:7胜0平1负', '阿杰:7胜0平1负'].sort());
  const rain = demoStats.opponents.find((o) => o.name === '小雨');
  assert.deepEqual(
    { total: rain.total, rateText: rain.rateText, currentStreak: rain.currentStreak, bestStreak: rain.bestStreak, lastGame: rain.lastGame, lastPlayed: rain.lastPlayed, form: rain.form },
    { total: 9, rateText: '88.9%', currentStreak: 3, bestStreak: 5, lastGame: '掼蛋', lastPlayed: '2026-11-15', form: ['win', 'win', 'win', 'draw', 'win'] },
  );
  assert.equal(opponentStanding(rain).label, '保持不败');
  // 排序：胜场降序 → 负场升序 → 胜率降序
  assert.equal(demoStats.opponents[0].name, '老张');
  assert.equal(demoStats.opponents[1].name, '阿伟');
  const wei = demoStats.opponents.find((o) => o.name === '阿伟');
  assert.equal(wei.losses, 2);
  assert.equal(wei.currentStreak, 6);
  assert.equal(opponentStanding(wei).label, '占据上风');
});
check('演示数据战果与对手：人数符合游戏规则，数字比分与对手顺序一一对应', () => {
  const expectedOpponentCount = { 麻将: 3, 斗地主: 2, 掼蛋: 2, 德州扑克: 4, 飞镖: 1, 卡坦岛: 3, 璀璨宝石: 2, 现代艺术: 3, 大富翁: 3 };
  for (const r of demo.records) {
    assert.equal(r.opponents.length, expectedOpponentCount[r.game], `${r.id} ${r.game} 对手人数`);
    // 形如「资产 3,120 : 8,450 : 6,200 : 5,400」「10 : 7 : 6 : 4」「筹码 4,200 : 0 : 0 : 0 : 0」的数字序列
    const seq = /^(?:资产|成交额|筹码)?\s*([\d,]+(?:\s*[:：]\s*[\d,]+)+)$/.exec(r.score);
    if (seq) {
      const values = seq[1].split(/\s*[:：]\s*/);
      assert.equal(values.length, r.opponents.length + 1, `${r.id} 比分数字个数应为“我 + 每位对手”：${r.score}`);
    }
  }
  assert.equal(demo.records.find((r) => r.id === 'demo-23').score, '筹码 4,200 : 0 : 0 : 0 : 0');
  assert.deepEqual(demo.records.find((r) => r.id === 'demo-23').opponents, ['老王', '大鹏', '阿杰', '小陈']);
  assert.equal(demo.records.find((r) => r.id === 'demo-06').score, '筹码 0 : 1,200 : 800 : 600 : 400');
  assert.equal(demo.records.find((r) => r.id === 'demo-10').score, '10 : 8 : 7 : 5');
  assert.equal(demo.records.find((r) => r.id === 'demo-08').game, '现代艺术');
  assert.ok(demoStats.games.some((g) => g.game === '现代艺术'));
});

/* ---------- 正式数据必须为空 ---------- */
const published = normalizeData(readJSON('data/records.json'));
check('线上初始档案为空且不含虚构战绩', () => {
  assert.equal(published.records.length, 0);
  assert.equal(hasDemoRecords(published), false);
  assert.deepEqual(published.profile, { ...DEFAULT_PROFILE });
});

/* ---------- 统计规则 ---------- */
let seq = 0;
const mk = (date, result, game = '测试游戏', opponents = [], extra = {}) => ({
  id: `t-${++seq}`, game, category: 'boardgame', date, result, score: '1 : 0', opponents, tags: [], title: '', story: '', duration: null,
  featured: false, createdAt: `${date}T12:00:00.000Z`, updatedAt: `${date}T12:00:00.000Z`, ...extra,
});
check('连胜、胜率、平局与失利统计', () => {
  const records = [
    mk('2026-01-01', 'loss', 'A', ['甲']),
    mk('2026-01-02', 'win', 'A', ['甲', '乙']),
    mk('2026-01-03', 'win', 'B', ['乙']),
    mk('2026-01-04', 'loss', 'A', ['甲']),
    mk('2026-01-05', 'win', 'A', ['乙']),
    mk('2026-01-06', 'win', 'A', ['乙']),
    mk('2026-01-07', 'win', 'B', ['丙']),
    mk('2026-01-08', 'draw', 'B', ['丙']),
    mk('2026-01-09', 'win', 'A', ['乙']),
    mk('2026-01-10', 'win', 'A', ['乙']),
    mk('2026-01-11', 'win', 'A', ['乙']),
    mk('2026-01-12', 'win', 'A', ['乙']),
  ];
  const s = computeStats(normalizeData({ records, profile: DEFAULT_PROFILE }));
  assert.equal(s.total, 12);
  assert.equal(s.wins, 9);
  assert.equal(s.draws, 1);
  assert.equal(s.losses, 2);
  assert.equal(s.winRateText, '75%');
  assert.equal(s.currentStreak, 4);
  assert.equal(s.bestStreak, 4);
  assert.equal(s.opponentsCount, 3);
  assert.equal(s.defeatedCount, 3);
  assert.equal(s.unbeatenCount, 2);
  assert.equal(s.aheadCount, 2);
  // 逐对手统计：乙 8 胜 0 平 0 负；丙 1 胜 1 平 0 负；甲 1 胜 0 平 2 负
  assert.deepEqual(s.opponents.map((o) => `${o.name}:${o.wins}胜${o.draws}平${o.losses}负`), ['乙:8胜0平0负', '丙:1胜1平0负', '甲:1胜0平2负']);
  const yi = s.opponents.find((o) => o.name === '乙');
  assert.deepEqual({ total: yi.total, rateText: yi.rateText, currentStreak: yi.currentStreak, bestStreak: yi.bestStreak, form: yi.form }, { total: 8, rateText: '100%', currentStreak: 8, bestStreak: 8, form: ['win', 'win', 'win', 'win', 'win'] });
  const jia = s.opponents.find((o) => o.name === '甲');
  assert.deepEqual({ total: jia.total, rateText: jia.rateText, currentStreak: jia.currentStreak, bestStreak: jia.bestStreak, form: jia.form, lastResult: jia.lastResult }, { total: 3, rateText: '33.3%', currentStreak: 0, bestStreak: 1, form: ['loss', 'win', 'loss'], lastResult: 'loss' });
  const bing = s.opponents.find((o) => o.name === '丙');
  assert.deepEqual({ total: bing.total, rateText: bing.rateText, currentStreak: bing.currentStreak, bestStreak: bing.bestStreak, form: bing.form, lastResult: bing.lastResult }, { total: 2, rateText: '50%', currentStreak: 0, bestStreak: 1, form: ['draw', 'win'], lastResult: 'draw' });
  // 单项游戏的连胜只统计该游戏自己的出场记录，不被其他游戏穿插打断
  assert.equal(s.games.find((g) => g.game === 'A').bestStreak, 6);
  assert.equal(s.games.find((g) => g.game === 'B').bestStreak, 2);
});
check('逐对手统计覆盖全胜、全负、平局、多对手与重复名字', () => {
  const records = [
    mk('2026-02-01', 'win', '麻将', ['阿明', '阿强']),
    mk('2026-02-02', 'loss', '麻将', ['阿明', '阿强']),
    mk('2026-02-03', 'win', '麻将', ['阿明']),
    mk('2026-02-04', 'win', '麻将', ['阿强', '阿强']),
    mk('2026-02-05', 'draw', '麻将', ['阿强', '小美']),
    mk('2026-02-06', 'loss', '麻将', ['小美']),
    mk('2026-02-07', 'loss', '麻将', ['小美']),
  ];
  const s = computeStats(normalizeData({ records, profile: DEFAULT_PROFILE }));
  assert.equal(s.opponentsCount, 3);
  assert.equal(s.defeatedCount, 2);
  assert.equal(s.unbeatenCount, 0);
  assert.equal(s.aheadCount, 2);
  assert.deepEqual(s.opponents.map((o) => `${o.name}:${o.wins}胜${o.draws}平${o.losses}负:${o.rateText}`), ['阿明:2胜0平1负:66.7%', '阿强:2胜1平1负:50%', '小美:0胜1平2负:0%']);
  const ming = s.opponents.find((o) => o.name === '阿明');
  assert.deepEqual({ currentStreak: ming.currentStreak, bestStreak: ming.bestStreak, form: ming.form, lastPlayed: ming.lastPlayed, lastResult: ming.lastResult }, { currentStreak: 1, bestStreak: 1, form: ['win', 'loss', 'win'], lastPlayed: '2026-02-03', lastResult: 'win' });
  const qiang = s.opponents.find((o) => o.name === '阿强');
  assert.deepEqual({ total: qiang.total, currentStreak: qiang.currentStreak, bestStreak: qiang.bestStreak, form: qiang.form, lastResult: qiang.lastResult }, { total: 4, currentStreak: 0, bestStreak: 1, form: ['draw', 'win', 'loss', 'win'], lastResult: 'draw' });
  // 同一场里重复写同一名字（即使绕过 normalize）也只计一次
  const dup = computeStats({ records: [{ ...mk('2026-03-01', 'win', '桌游', ['甲', '甲', '甲']), opponents: ['甲', '甲', '甲'] }] });
  assert.equal(dup.opponents.length, 1);
  assert.equal(dup.opponents[0].wins, 1);
  assert.equal(dup.opponents[0].total, 1);
});
check('单场内每位对手可分别取胜 / 平 / 负，整场与逐对手统计各按自己的战绩计算', () => {
  const records = [
    { ...mk('2026-04-01', 'win', '桌游', ['甲', '乙', '丙']), result: 'win', opponentResults: [{ name: '甲', result: 'win' }, { name: '乙', result: 'draw' }, { name: '丙', result: 'loss' }] },
    { ...mk('2026-04-02', 'win', '桌游', ['甲', '乙']), result: 'win', opponentResults: [{ name: '甲', result: 'draw' }, { name: '乙', result: 'win' }] },
  ];
  const n = normalizeData({ records, profile: DEFAULT_PROFILE });
  assert.equal(n.records[0].result, 'draw'); // 1 胜 1 平 1 负 → 胜负相同，本场综合为平
  assert.equal(n.records[1].result, 'win'); // 1 胜 1 平 → 胜场多于负场，本场综合为胜
  assert.deepEqual(n.records[0].opponentResults, [{ name: '甲', result: 'win' }, { name: '乙', result: 'draw' }, { name: '丙', result: 'loss' }]);
  const s = computeStats(n);
  assert.deepEqual({ total: s.total, wins: s.wins, draws: s.draws, losses: s.losses }, { total: 2, wins: 1, draws: 1, losses: 0 });
  assert.deepEqual(s.opponents.map((o) => `${o.name}:${o.wins}胜${o.draws}平${o.losses}负:${o.rateText}`), ['甲:1胜1平0负:50%', '乙:1胜1平0负:50%', '丙:0胜0平1负:0%']);
  assert.equal(s.opponentsCount, 3);
  assert.equal(s.defeatedCount, 2);
  assert.equal(s.unbeatenCount, 2);
  assert.equal(s.aheadCount, 2);
  const jia = s.opponents.find((o) => o.name === '甲');
  assert.deepEqual({ form: jia.form, currentStreak: jia.currentStreak, bestStreak: jia.bestStreak }, { form: ['draw', 'win'], currentStreak: 0, bestStreak: 1 });
  const yi = s.opponents.find((o) => o.name === '乙');
  assert.deepEqual({ form: yi.form, currentStreak: yi.currentStreak, bestStreak: yi.bestStreak }, { form: ['win', 'draw'], currentStreak: 1, bestStreak: 1 });
  const bing = s.opponents.find((o) => o.name === '丙');
  assert.deepEqual({ form: bing.form, currentStreak: bing.currentStreak, bestStreak: bing.bestStreak, lastResult: bing.lastResult }, { form: ['loss'], currentStreak: 0, bestStreak: 0, lastResult: 'loss' });
  // 只改某位对手的战绩，草稿指纹也必须变化
  const changed = { ...n, records: n.records.map((r, i) => (i === 0 ? { ...r, opponentResults: r.opponentResults.map((x) => (x.name === '乙' ? { ...x, result: 'win' } : x)) } : r)) };
  assert.notEqual(hashData(n), hashData(changed));
});
check('整体结果汇总规则：胜场多则胜、负场多则负、否则平', () => {
  assert.equal(deriveOverallResult([{ result: 'win' }]), 'win');
  assert.equal(deriveOverallResult([{ result: 'draw' }]), 'draw');
  assert.equal(deriveOverallResult([{ result: 'loss' }]), 'loss');
  assert.equal(deriveOverallResult([{ result: 'win' }, { result: 'win' }, { result: 'loss' }]), 'win');
  assert.equal(deriveOverallResult([{ result: 'win' }, { result: 'loss' }]), 'draw');
  assert.equal(deriveOverallResult([{ result: 'win' }, { result: 'draw' }]), 'win');
  assert.equal(deriveOverallResult([{ result: 'draw' }, { result: 'draw' }]), 'draw');
  assert.equal(deriveOverallResult([{ result: 'loss' }, { result: 'draw' }]), 'loss');
  assert.equal(deriveOverallResult([{ result: 'win' }, { result: 'loss' }, { result: 'loss' }]), 'loss');
});
check('对手局面标签覆盖全部七种情况', () => {
  assert.equal(opponentStanding({ wins: 10, draws: 0, losses: 0 }).label, '全胜压制');
  assert.equal(opponentStanding({ wins: 4, draws: 2, losses: 0 }).label, '保持不败');
  assert.equal(opponentStanding({ wins: 5, draws: 0, losses: 2 }).label, '占据上风');
  assert.equal(opponentStanding({ wins: 3, draws: 0, losses: 3 }).label, '势均力敌');
  assert.equal(opponentStanding({ wins: 2, draws: 0, losses: 4 }).label, '暂时落后');
  assert.equal(opponentStanding({ wins: 0, draws: 1, losses: 2 }).label, '待雪前耻');
  assert.equal(opponentStanding({ wins: 0, draws: 2, losses: 0 }).label, '难分高下');
  assert.equal(opponentStanding({ wins: 0, draws: 0, losses: 0 }).label, '尚未交手');
});
check('数字比分可拆成「我 / 每位对手」对应关系，不误拆团队或累计战果', () => {
  const a = parseScoreBreakdown({ score: '10 : 7 : 6 : 4', opponents: ['阿伟', '小陈', '小雨'] });
  assert.equal(a.prefix, '');
  assert.deepEqual(a.entries.map((e) => `${e.label}=${e.value}${e.isMe ? '*' : ''}`), ['我=10*', '阿伟=7', '小陈=6', '小雨=4']);
  const b = parseScoreBreakdown({ score: '筹码 4,200 : 0 : 0 : 0 : 0', opponents: ['老王', '大鹏', '阿杰', '小陈'] });
  assert.equal(b.prefix, '筹码');
  assert.deepEqual(b.entries.map((e) => `${e.label}:${e.value}`), ['我:4,200', '老王:0', '大鹏:0', '阿杰:0', '小陈:0']);
  const c = parseScoreBreakdown({ score: '成交额 486 : 412 : 375 : 320', opponents: ['阿伟', '小陈', '小雨'] });
  assert.equal(c.prefix, '成交额');
  assert.equal(c.entries.length, 4);
  // 个数对不上、不是纯数字序列、没有对手时都不自动拆分，避免把文字/团队局分误标成个人比分
  assert.equal(parseScoreBreakdown({ score: '10 : 8 : 7', opponents: ['甲', '乙', '丙'] }), null);
  assert.equal(parseScoreBreakdown({ score: '过 A · 3 : 1', opponents: ['老张', '小雨'] }), null);
  assert.equal(parseScoreBreakdown({ score: '501 · 3 : 1', opponents: ['阿杰'] }), null);
  assert.equal(parseScoreBreakdown({ score: '自摸 3 把 · 净胜 86 分', opponents: ['老张', '老王', '大鹏'] }), null);
  assert.equal(parseScoreBreakdown({ score: '15 : 11 : 9', opponents: [] }), null);
  // 演示数据中所有可拆分的数字比分都应与对手顺序一致
  const breakdowns = demo.records.map((r) => ({ id: r.id, b: parseScoreBreakdown(r) })).filter((x) => x.b);
  assert.equal(breakdowns.length, 12);
  for (const { id, b } of breakdowns) {
    const r = demo.records.find((x) => x.id === id);
    assert.equal(b.entries.length, r.opponents.length + 1, id);
  }
});
check('空数据的胜率与连胜不会除零或报错', () => {
  const s = computeStats(emptyData());
  assert.equal(s.total, 0);
  assert.equal(s.winRateText, '—');
  assert.equal(s.currentStreak, 0);
  assert.equal(s.bestStreak, 0);
  assert.deepEqual(s.games, []);
  assert.deepEqual(s.opponents, []);
  assert.equal(s.opponentsCount, 0);
  assert.equal(s.defeatedCount, 0);
  assert.equal(s.unbeatenCount, 0);
  assert.equal(s.aheadCount, 0);
  assert.equal(formatPercent(1, 3), '33.3%');
  assert.equal(formatPercent(2, 3), '66.7%');
  assert.equal(formatPercent(100, 100), '100%');
});
check('日期解析拒绝非法日期', () => {
  assert.equal(parseISODate('2026-02-29'), null);
  assert.ok(parseISODate('2028-02-29'));
  assert.equal(parseISODate('2026-13-01'), null);
  assert.equal(parseISODate('2026/12/01'), null);
  assert.equal(formatDots('2026-12-20'), '2026.12.20');
});

/* ---------- 校验规则 ---------- */
const baseInput = { game: '掼蛋', category: 'poker', date: '2026-12-20', result: 'loss', score: '过 A · 3 : 1', opponents: '老张、阿伟, 小陈，老张', opponentResults: [{ name: '老张', result: 'win' }, { name: '阿伟', result: 'draw' }, { name: '小陈', result: 'loss' }], duration: '80', tags: '零封、过A', title: '头游', story: '', featured: true };
check('合法表单输入通过校验并清洗列表', () => {
  const { valid, value } = validateRecordInput(baseInput);
  assert.equal(valid, true);
  assert.deepEqual(value.opponents, ['老张', '阿伟', '小陈']);
  assert.deepEqual(value.opponentResults, [{ name: '老张', result: 'win' }, { name: '阿伟', result: 'draw' }, { name: '小陈', result: 'loss' }]);
  assert.equal(value.result, 'draw'); // 1 胜 1 平 1 负；整场结果由逐对手战绩自动汇总，忽略调用方传入的旧 result
  assert.deepEqual(value.tags, ['零封', '过A']);
  assert.equal(value.duration, 80);
  assert.equal(value.featured, true);
});
check('有对手时每位对手都必须单独选择战绩，缺一个都不能保存', () => {
  const missingAll = validateRecordInput({ ...baseInput, opponentResults: [] });
  assert.equal(missingAll.valid, false);
  assert.match(missingAll.errors.opponents, /请为每位对手选择战绩/);
  for (const name of ['老张', '阿伟', '小陈']) assert.match(missingAll.errors.opponents, new RegExp(name));
  const missingOne = validateRecordInput({ ...baseInput, opponentResults: [{ name: '老张', result: 'win' }, { name: '阿伟', result: '' }, { name: '小陈', result: 'loss' }] });
  assert.equal(missingOne.valid, false);
  assert.match(missingOne.errors.opponents, /阿伟/);
  assert.doesNotMatch(missingOne.errors.opponents, /老张|小陈/);
  // 单对手：该对手的战绩就是本场结果
  const single = validateRecordInput({ ...baseInput, opponents: '老张', opponentResults: [{ name: '老张', result: 'loss' }] });
  assert.equal(single.valid, true);
  assert.equal(single.value.result, 'loss');
  assert.deepEqual(single.value.opponentResults, [{ name: '老张', result: 'loss' }]);
  // 无对手（单人记录）：整场结果手动选择
  const soloWin = validateRecordInput({ ...baseInput, opponents: '', opponentResults: [], result: 'win' });
  assert.equal(soloWin.valid, true);
  assert.equal(soloWin.value.result, 'win');
  assert.deepEqual(soloWin.value.opponents, []);
  assert.deepEqual(soloWin.value.opponentResults, []);
  const soloBad = validateRecordInput({ ...baseInput, opponents: '', opponentResults: [], result: 'meh' });
  assert.equal(soloBad.valid, false);
  assert.ok(soloBad.errors.result);
});
check('非法输入被逐项拦截', () => {
  const bad = validateRecordInput({ ...baseInput, game: ' ', category: 'nope', date: '2026-02-30', duration: '0', opponents: Array.from({ length: 20 }, (_, i) => `对手${i}`).join('、'), opponentResults: [] });
  assert.equal(bad.valid, false);
  for (const key of ['game', 'category', 'date', 'duration', 'opponents']) assert.ok(bad.errors[key], `应报 ${key} 错误`);
  assert.equal(validateRecordInput({ ...baseInput, duration: '12.5' }).valid, false);
  assert.equal(validateRecordInput({ ...baseInput, duration: '1441' }).valid, false);
  assert.equal(validateRecordInput({ ...baseInput, title: '长'.repeat(61) }).valid, false);
  assert.equal(validateRecordInput({ ...baseInput, duration: '', featured: false }).valid, true);
});
check('铭牌字段校验与长度上限', () => {
  assert.equal(validateProfileInput({ ...DEFAULT_PROFILE }).valid, true);
  assert.equal(validateProfileInput({ ...DEFAULT_PROFILE, siteName: '' }).valid, false);
  assert.equal(validateProfileInput({ ...DEFAULT_PROFILE, motto: '字'.repeat(41) }).valid, false);
  assert.equal(validateProfileInput({ ...DEFAULT_PROFILE, established: '<script>' }).valid, false);
});
check('重复 ID 自动修复、演示标记仅在显式标记时保留', () => {
  const raw = { records: [{ ...mk('2026-01-01', 'win'), id: 'same' }, { ...mk('2026-01-02', 'win'), id: 'same' }] };
  const n = normalizeData(raw);
  assert.notEqual(n.records[0].id, n.records[1].id);
  assert.equal(n.records.every((r) => r.demo === undefined), true);
  const marked = normalizeRecord({ ...mk('2026-01-01', 'win'), demo: true });
  assert.equal(marked.demo, true);
  assert.equal(normalizeRecord({ ...mk('2026-01-01', 'win'), demo: 'yes' }).demo, undefined);
});
check('脏数据被 normalizeData 明确拒绝', () => {
  assert.throws(() => normalizeData(null));
  assert.throws(() => normalizeData({ records: 'oops' }));
  assert.throws(() => normalizeData({ records: [{ game: '', date: '2026-01-01', result: 'win' }] }));
  assert.throws(() => normalizeData({ records: [{ game: 'x', date: 'bad', result: 'win' }] }));
  assert.throws(() => normalizeData({ records: [{ game: 'x', date: '2026-01-01', result: 'win', duration: 99999 }] }));
  const base = { game: 'x', date: '2026-01-01', category: 'boardgame', score: '', tags: [], title: '', story: '' };
  // 显式提供了 opponentResults，就必须与对手名单一一对应；缺人 / 多人 / 无效结果 / 重复都拒绝
  assert.throws(() => normalizeData({ records: [{ ...base, result: 'win', opponents: ['甲', '乙'], opponentResults: [{ name: '甲', result: 'win' }] }] }), /必须为每位对手各填一个战绩/);
  assert.throws(() => normalizeData({ records: [{ ...base, result: 'win', opponents: ['甲'], opponentResults: [{ name: '甲', result: 'win' }, { name: '乙', result: 'loss' }] }] }), /必须为每位对手各填一个战绩/);
  assert.throws(() => normalizeData({ records: [{ ...base, result: 'win', opponents: ['甲'], opponentResults: [{ name: '甲', result: '' }] }] }), /未填写或无效/);
  assert.throws(() => normalizeData({ records: [{ ...base, result: 'win', opponents: ['甲', '乙'], opponentResults: [{ name: '甲', result: 'win' }, { name: '甲', result: 'draw' }] }] }), /重复对手/);
  assert.throws(() => normalizeData({ records: [{ ...base, result: 'win', opponents: ['甲'], opponentResults: 'oops' }] }), /格式无效/);
});
check('旧版记录（无 opponentResults）自动迁移为每位对手继承原整场战绩', () => {
  const legacy = normalizeRecord({ ...mk('2026-01-01', 'draw', '麻将', ['老张', '阿伟', '小陈']) });
  assert.deepEqual(legacy.opponentResults, [{ name: '老张', result: 'draw' }, { name: '阿伟', result: 'draw' }, { name: '小陈', result: 'draw' }]);
  assert.equal(legacy.result, 'draw');
  const solo = normalizeRecord({ ...mk('2026-01-02', 'loss', '单人游戏', []) });
  assert.deepEqual(solo.opponentResults, []);
  assert.equal(solo.result, 'loss');
});
check('草稿指纹忽略 updatedAt，但能识别内容变化', () => {
  const a = emptyData();
  const b = { ...a, updatedAt: '2026-12-22T00:00:00.000Z' };
  assert.equal(hashData(a), hashData(b));
  const c = { ...a, records: [mk('2026-01-01', 'win')] };
  assert.notEqual(hashData(a), hashData(c));
  const d = { ...c, records: c.records.map((r) => ({ ...r })) };
  assert.equal(hashData(c), hashData(d));
  assert.deepEqual(parseList('A, a，B；C、 '), ['A', 'B', 'C']);
});

/* ---------- 静态站点完整性 ---------- */
check('入口页面与分享元信息引用的静态资源存在', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="((?:assets|data|site\.webmanifest)[^"#?]*)/g)].map((m) => m[1]);
  assert.ok(refs.length >= 8, `入口页面静态资源引用数量异常：${refs.length}`);
  for (const ref of new Set(refs)) assert.ok(fs.existsSync(path.join(root, ref)), `缺少资源：${ref}`);
  for (const rel of ['assets/css/fonts.css', 'assets/css/base.css', 'assets/css/hall.css', 'assets/css/admin.css', 'assets/js/core.js', 'assets/js/icons.js', 'assets/js/hall.js', 'assets/js/admin.js', 'assets/js/poster.js', 'assets/vendor/qrcode.mjs', 'assets/img/og-cover.png', 'assets/img/icon-192.png', 'assets/img/icon-512.png', 'assets/img/apple-touch-icon.png', 'assets/img/favicon.svg', 'data/demo.json', 'data/records.json', 'admin.html', '404.html', 'site.webmanifest', '.nojekyll']) {
    assert.ok(fs.existsSync(path.join(root, rel)), `缺少文件：${rel}`);
  }
  assert.match(html, /property="og:image" content="https:\/\/larbert\.github\.io\/victory-hall\/assets\/img\/og-cover\.png"/);
  assert.match(html, /rel="canonical" href="https:\/\/larbert\.github\.io\/victory-hall\/"/);
});
check('源码、数据与静态资源中不含形似真实令牌的密钥', () => {
  const skip = new Set(['.git', '.tmp', 'output', 'node_modules']);
  const patterns = [/github_pat_[A-Za-z0-9_]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----/];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(?:js|mjs|html|css|json|md|txt|svg|webmanifest)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        for (const re of patterns) assert.equal(re.test(text), false, `疑似密钥出现在 ${path.relative(root, full)}`);
      }
    }
  };
  walk(root);
});

console.log(`✔ 数据与核心逻辑自检通过：${checks.length} 项`);
for (const c of checks) console.log(`  · ${c}`);
console.log('\n演示数据：23 场（20 胜 / 1 平 / 2 负）· 胜率 87% · 当前与最长连胜 12 · 9 款游戏 · 7 位对手');
console.log('线上初始档案：0 场，等待馆主录入真实战绩。');
