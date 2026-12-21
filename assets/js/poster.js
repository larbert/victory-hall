/* 常胜阁 · 炫耀海报生成器（Canvas，纯本地渲染，1080 × 1440 PNG） */
import qrcode from '../vendor/qrcode.mjs';
import {
  CATEGORIES, categoryMeta, computeStats, formatDots, formatDateTime,
  normalizeData, resultLabel,
} from './core.js';

export const POSTER_W = 1080;
export const POSTER_H = 1440;

const F_DISPLAY = '"ZCOOL XiaoWei", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif';
const F_BODY = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const F_LATIN = '"Cinzel", "Times New Roman", Georgia, serif';

const C = {
  bg: '#070605',
  gold: '#d9ac5f',
  goldBright: '#f4d993',
  goldPale: '#fbf0d2',
  cream: '#f6e7c2',
  deep: '#9d6f2f',
  dark: '#5e431f',
  text: '#e8dcc5',
  soft: '#c8b89d',
  muted: '#9a8a71',
  faint: '#786547',
  ink: '#0a0806',
};

const SAMPLE_TEXT = '常胜阁馆主常胜将军牌桌会散场战绩不会官方战绩公报荣耀认证当前连胜巅峰总胜场胜率最长连胜手下败将封神时刻战果对手扫码查看完整战绩点开链接逐场验明正身馆主亲笔童叟无欺胜平负场万次麻将扑克桌游电子游戏其他壹贰叁肆伍陆柒捌玖拾';

/* ---------- 基础绘制工具 ---------- */

function font(ctx, weight, size, family) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function measureSpaced(ctx, text, spacing) {
  const chars = [...String(text)];
  let width = 0;
  for (const ch of chars) width += ctx.measureText(ch).width + spacing;
  return Math.max(0, width - spacing);
}

/** 手动画字距，避免依赖 ctx.letterSpacing 的浏览器支持 */
function spacedText(ctx, text, x, y, spacing = 0, align = 'left', stroke = false) {
  const chars = [...String(text)];
  const total = measureSpaced(ctx, text, spacing);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const ch of chars) {
    if (stroke) ctx.strokeText(ch, cursor, y);
    else ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  return total;
}

function fitText(ctx, text, maxWidth, weight, family, startSize, minSize = 18) {
  let size = startSize;
  while (size > minSize) {
    font(ctx, weight, size, family);
    if (ctx.measureText(String(text)).width <= maxWidth) break;
    size -= 2;
  }
  font(ctx, weight, size, family);
  return size;
}

function ellipsize(ctx, text, maxWidth) {
  const s = String(text);
  if (ctx.measureText(s).width <= maxWidth) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

/** 中英混排折行：优先按语义块（连续英文/数字）换行，最多 maxLines 行 */
function wrapText(ctx, text, maxWidth, maxLines = 2) {
  const tokens = String(text).match(/[A-Za-z0-9][A-Za-z0-9,.%:+\-]*|\s+|[\s\S]/gu) ?? [];
  const lines = [];
  let line = '';
  const flush = () => {
    if (line.trim()) lines.push(line.trim());
    line = '';
  };
  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (line && !line.endsWith(' ')) line += ' ';
      continue;
    }
    const candidate = line + token;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      if (ctx.measureText(candidate).width > maxWidth && !line) {
        // 单个超长 token 按字符断开
        for (const ch of token) {
          if (ctx.measureText(line + ch).width > maxWidth && line) { flush(); }
          line += ch;
        }
      } else {
        line = candidate;
      }
    } else {
      flush();
      line = token;
    }
  }
  flush();
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(ctx, kept[maxLines - 1], maxWidth).replace(/…?$/, '…');
  return kept;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function diamond(ctx, cx, cy, r, fill, stroke = null, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function horizontalRule(ctx, x1, x2, y, alpha = 0.25, centerGap = false) {
  ctx.save();
  if (centerGap) {
    const mid = (x1 + x2) / 2;
    const g1 = ctx.createLinearGradient(x1, 0, mid - 16, 0);
    g1.addColorStop(0, 'rgba(226,188,106,0)');
    g1.addColorStop(1, `rgba(226,188,106,${alpha})`);
    ctx.strokeStyle = g1;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(mid - 22, y); ctx.stroke();
    const g2 = ctx.createLinearGradient(mid + 16, 0, x2, 0);
    g2.addColorStop(0, `rgba(226,188,106,${alpha})`);
    g2.addColorStop(1, 'rgba(226,188,106,0)');
    ctx.strokeStyle = g2;
    ctx.beginPath(); ctx.moveTo(mid + 22, y); ctx.lineTo(x2, y); ctx.stroke();
    diamond(ctx, mid, y, 6, C.gold);
    diamond(ctx, mid - 20, y, 3, C.deep);
    diamond(ctx, mid + 20, y, 3, C.deep);
  } else {
    ctx.strokeStyle = `rgba(226,188,106,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- 背景与边框 ---------- */

function drawBackground(ctx) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // 顶部右侧的暗金烛光
  let g = ctx.createRadialGradient(840, 190, 20, 840, 190, 790);
  g.addColorStop(0, 'rgba(214,164,78,0.27)');
  g.addColorStop(0.38, 'rgba(180,125,48,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // 底部暖光，托起二维码和落款
  g = ctx.createRadialGradient(180, 1300, 20, 180, 1300, 520);
  g.addColorStop(0, 'rgba(147,98,37,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // 极细的斜纹肌理
  ctx.save();
  ctx.strokeStyle = 'rgba(226,188,106,0.027)';
  ctx.lineWidth = 1;
  for (let i = -POSTER_H; i < POSTER_W + POSTER_H; i += 46) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + POSTER_H, POSTER_H);
    ctx.stroke();
  }
  ctx.restore();

  // 背景同心弧线
  ctx.save();
  ctx.strokeStyle = 'rgba(226,188,106,0.055)';
  for (const r of [250, 320, 390, 460]) {
    ctx.lineWidth = r === 320 ? 1.6 : 1;
    ctx.beginPath();
    ctx.arc(940, 80, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 黑金双层边框
  const grad = ctx.createLinearGradient(0, 0, POSTER_W, POSTER_H);
  grad.addColorStop(0, '#7f5b28');
  grad.addColorStop(0.24, '#e0b867');
  grad.addColorStop(0.5, '#7b592a');
  grad.addColorStop(0.76, '#d8ad5d');
  grad.addColorStop(1, '#6b4a21');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(34, 34, POSTER_W - 68, POSTER_H - 68);
  ctx.strokeStyle = 'rgba(226,188,106,0.26)';
  ctx.lineWidth = 1;
  ctx.strokeRect(45, 45, POSTER_W - 90, POSTER_H - 90);

  // 四角装饰性小菱形
  ctx.save();
  for (const [x, y] of [[34, 34], [POSTER_W - 34, 34], [34, POSTER_H - 34], [POSTER_W - 34, POSTER_H - 34]]) {
    diamond(ctx, x, y, 9, C.ink, C.gold, 1.5);
    diamond(ctx, x, y, 3.6, C.gold);
  }
  ctx.restore();
  // 上下边框中点的小装饰
  diamond(ctx, POSTER_W / 2, 34, 6, C.gold);
  diamond(ctx, POSTER_W / 2, POSTER_H - 34, 6, C.gold);
}

/* ---------- 页头 ---------- */

function drawHeader(ctx, profile, updatedText) {
  const x = 84;
  const top = 68;
  const seal = 86;

  // 印章
  const sg = ctx.createLinearGradient(x, top, x + seal, top + seal);
  sg.addColorStop(0, '#241a0d');
  sg.addColorStop(1, '#0b0806');
  roundRect(ctx, x, top, seal, seal, 4);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = C.deep;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,188,106,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, top + 6, seal - 12, seal - 12);
  font(ctx, 400, 54, F_DISPLAY);
  ctx.fillStyle = C.goldBright;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('胜', x + seal / 2, top + seal / 2 + 2);

  // 站名
  const site = Array.from(profile.siteName || '常胜阁').slice(0, 12).join('');
  font(ctx, 400, 60, F_DISPLAY);
  ctx.fillStyle = C.goldPale;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillText(site, x + seal + 24, top + 50);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  font(ctx, 600, 17, F_LATIN);
  ctx.fillStyle = C.deep;
  spacedText(ctx, 'THE VICTORY HALL', x + seal + 26, top + 82, 4.2, 'left');

  // 右上角：建馆年份与更新时间
  font(ctx, 600, 25, F_LATIN);
  ctx.fillStyle = C.gold;
  spacedText(ctx, `EST. ${profile.established || '2026'}`, 996, top + 34, 2.8, 'right');
  font(ctx, 500, 22, F_BODY);
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.fillText(updatedText, 996, top + 74);
  ctx.textAlign = 'left';

  horizontalRule(ctx, 84, 996, 196, 0.36, true);
}

/* ---------- 中央连胜徽章 ---------- */

function drawMedallion(ctx, { cx, cy, label, value, unit }) {
  ctx.save();

  // 外发光
  let glow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 286);
  glow.addColorStop(0, 'rgba(226,188,106,0.22)');
  glow.addColorStop(0.52, 'rgba(226,188,106,0.065)');
  glow.addColorStop(1, 'rgba(226,188,106,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 286, 0, Math.PI * 2); ctx.fill();

  const ringGrad = ctx.createLinearGradient(cx - 200, cy - 200, cx + 200, cy + 200);
  ringGrad.addColorStop(0, '#7e5d2c');
  ringGrad.addColorStop(0.27, '#f3d48e');
  ringGrad.addColorStop(0.5, '#a77a39');
  ringGrad.addColorStop(0.75, '#e5bb6b');
  ringGrad.addColorStop(1, '#6b4c24');

  // 外围放射刻度
  for (let i = 0; i < 72; i += 1) {
    const a = (i * 5 - 90) * Math.PI / 180;
    const major = i % 6 === 0;
    const r1 = 194;
    const r2 = major ? 214 : 205;
    ctx.strokeStyle = major ? 'rgba(236,200,126,0.62)' : 'rgba(226,188,106,0.28)';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // 外环与内环
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, 188, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,188,106,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 180, 0, Math.PI * 2); ctx.stroke();

  // 内核
  const core = ctx.createRadialGradient(cx - 42, cy - 56, 6, cx, cy, 180);
  core.addColorStop(0, '#2a2013');
  core.addColorStop(0.52, '#15100a');
  core.addColorStop(1, '#090705');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(cx, cy, 166, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx, cy, 166, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,188,106,0.32)';
  ctx.lineWidth = 1;
  ctx.setLineDash([1.5, 6.5]);
  ctx.beginPath(); ctx.arc(cx, cy, 158, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // 环外小菱形点缀
  for (const deg of [-90, -30, 30, 90, 150, 210]) {
    const a = deg * Math.PI / 180;
    diamond(ctx, cx + Math.cos(a) * 188, cy + Math.sin(a) * 188, 5.4, '#17110a', C.gold, 1.5);
    diamond(ctx, cx + Math.cos(a) * 188, cy + Math.sin(a) * 188, 1.8, C.goldBright);
  }

  // 皇冠
  ctx.save();
  const cyTop = cy;
  ctx.beginPath();
  ctx.moveTo(cx - 44, cyTop - 104);
  ctx.lineTo(cx - 44, cyTop - 130);
  ctx.lineTo(cx - 22, cyTop - 115);
  ctx.lineTo(cx, cyTop - 140);
  ctx.lineTo(cx + 22, cyTop - 115);
  ctx.lineTo(cx + 44, cyTop - 130);
  ctx.lineTo(cx + 44, cyTop - 104);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226,188,106,0.12)';
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,188,106,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - 46, cyTop - 100); ctx.lineTo(cx + 46, cyTop - 100); ctx.stroke();
  diamond(ctx, cx, cyTop - 143, 4.2, C.goldBright);
  diamond(ctx, cx - 44, cyTop - 133, 2.6, C.gold);
  diamond(ctx, cx + 44, cyTop - 133, 2.6, C.gold);
  ctx.restore();

  // 顶部说明文字
  font(ctx, 500, 28, F_BODY);
  ctx.fillStyle = C.gold;
  spacedText(ctx, label, cx, cy - 66, 9, 'center');

  // 大数字
  const str = String(value);
  const size = str.length <= 2 ? 168 : str.length === 3 ? 134 : 102;
  font(ctx, 600, size, F_LATIN);
  const grad = ctx.createLinearGradient(0, cy - 52, 0, cy + 80);
  grad.addColorStop(0, '#fff8e6');
  grad.addColorStop(0.42, '#f8e0a4');
  grad.addColorStop(0.78, '#d5a34f');
  grad.addColorStop(1, '#a87533');
  ctx.fillStyle = grad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(244,217,147,0.32)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 4;
  ctx.fillText(str, cx, cy + 74);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // 单位
  font(ctx, 500, 27, F_BODY);
  ctx.fillStyle = C.soft;
  spacedText(ctx, unit, cx, cy + 108, 8, 'center');

  // 底部铭文
  font(ctx, 600, 16, F_LATIN);
  ctx.fillStyle = '#8d6d3b';
  spacedText(ctx, 'VICTORY HALL', cx, cy + 148, 5.4, 'center');

  ctx.restore();
}

/* ---------- 数据行 ---------- */

function drawStats(ctx, stats) {
  const items = [
    { value: String(stats.wins), label: '总胜场' },
    { value: stats.winRateText, label: '胜率' },
    { value: String(stats.bestStreak), label: '最长连胜' },
    { value: String(stats.opponentsCount), label: '手下败将' },
  ];
  const centers = [198, 426, 654, 882];
  const baseY = 846;
  const grad = ctx.createLinearGradient(0, baseY - 62, 0, baseY + 6);
  grad.addColorStop(0, '#fff4d5');
  grad.addColorStop(0.5, '#f1d08a');
  grad.addColorStop(1, '#c8954b');

  ctx.save();
  for (let i = 1; i < 4; i += 1) {
    ctx.strokeStyle = 'rgba(226,188,106,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(84 + i * 228, baseY - 52);
    ctx.lineTo(84 + i * 228, baseY + 36);
    ctx.stroke();
  }
  items.forEach((item, i) => {
    const x = centers[i];
    fitText(ctx, item.value, 198, 600, F_LATIN, 62, 30);
    ctx.fillStyle = grad;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(item.value, x, baseY);
    font(ctx, 400, 27, F_DISPLAY);
    ctx.fillStyle = '#c9b99d';
    spacedText(ctx, item.label, x, baseY + 40, 4, 'center');
  });
  ctx.restore();
}

/* ---------- 封神时刻 ---------- */

function drawFeatured(ctx, stats) {
  const top = 960;
  const left = 84;
  const right = 996;
  const width = right - left;
  const record = stats.featured[0] ?? stats.records.find((r) => r.result === 'win') ?? stats.records[0] ?? null;

  // 小标题
  font(ctx, 400, 27, F_DISPLAY);
  ctx.fillStyle = C.gold;
  diamond(ctx, left + 7, top - 9, 5, C.gold);
  spacedText(ctx, '封神时刻', left + 26, top, 5, 'left');
  font(ctx, 600, 15, F_LATIN);
  ctx.fillStyle = C.dark;
  spacedText(ctx, 'SIGNATURE VICTORY', right, top - 1, 4, 'right');
  horizontalRule(ctx, left, right, top + 16, 0.18, false);

  if (!record) return;

  // 淡淡的大字水印
  ctx.save();
  ctx.translate(930, 1100);
  ctx.rotate(-0.12);
  font(ctx, 400, 170, F_DISPLAY);
  ctx.fillStyle = 'rgba(226,188,106,0.05)';
  ctx.textAlign = 'center';
  ctx.fillText('胜', 0, 0);
  ctx.restore();

  // 标题（最多两行）
  const title = record.title || `${record.game} · ${resultLabel(record.result)}`;
  font(ctx, 400, 46, F_DISPLAY);
  const lines = wrapText(ctx, title, width - 24, 2);
  ctx.fillStyle = '#f8ebce';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    if (i === 1) ctx.fillStyle = '#edd093';
    ctx.fillText(line, left, top + 66 + i * 50);
  });

  // 比分 / 战果
  const metaY = top + 158;
  font(ctx, 500, 23, F_BODY);
  ctx.fillStyle = C.deep;
  ctx.textAlign = 'left';
  ctx.fillText('战果', left, metaY);
  const scoreText = record.score || `${record.game} · ${resultLabel(record.result)} · ${record.date}`;
  fitText(ctx, scoreText, width - 90, 400, F_DISPLAY, 34, 24);
  ctx.fillStyle = C.goldBright;
  ctx.fillText(ellipsize(ctx, scoreText, width - 90), left + 76, metaY + 1);

  // 对手 / 标签
  const detailY = metaY + 40;
  font(ctx, 500, 23, F_BODY);
  ctx.fillStyle = C.deep;
  ctx.fillText('对手', left, detailY);
  let detail = '';
  if (record.opponents?.length) detail = record.opponents.join('、');
  else if (record.tags?.length) detail = record.tags.map((t) => `#${t}`).join('  ');
  else detail = `${categoryMeta(record.category).label} · ${formatDots(record.date)}`;
  font(ctx, 400, 27, F_BODY);
  ctx.fillStyle = '#c4b499';
  ctx.fillText(ellipsize(ctx, detail, width - 84), left + 76, detailY + 1);
}

/* ---------- 页脚与二维码 ---------- */

function drawQR(ctx, x, y, size, url) {
  ctx.save();
  // 米白底 + 暗金细边，保证扫码识别率
  roundRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = '#f7edd5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(226,188,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const quiet = 2;
    const cell = size / (n + quiet * 2);
    ctx.fillStyle = '#0b0806';
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(x + (col + quiet) * cell, y + (row + quiet) * cell, Math.ceil(cell * 0.96), Math.ceil(cell * 0.96));
        }
      }
    }
  } catch {
    font(ctx, 500, 20, F_BODY);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.fillText('二维码生成失败', x + size / 2, y + size / 2);
  }
  ctx.restore();
}

function drawFooter(ctx, stats, url) {
  ctx.save();
  const left = 84;
  const right = 996;
  const lineY = 1182;
  horizontalRule(ctx, left, right, lineY, 0.3, false);

  const qrX = left;
  const qrY = 1204;
  const qrSize = 176;
  drawQR(ctx, qrX, qrY, qrSize, url);

  const tx = qrX + qrSize + 38;
  font(ctx, 400, 41, F_DISPLAY);
  ctx.fillStyle = C.cream;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('扫码查看完整战绩', tx, 1260);

  font(ctx, 400, 27, F_DISPLAY);
  ctx.fillStyle = '#b6a487';
  ctx.fillText('点开链接，逐场验明正身。', tx, 1304);

  font(ctx, 500, 22, F_LATIN);
  ctx.fillStyle = C.gold;
  const displayUrl = String(url).replace(/^https?:\/\//, '').replace(/\/$/, '');
  ctx.fillText(ellipsize(ctx, displayUrl, right - tx), tx, 1346);

  font(ctx, 600, 13, F_LATIN);
  ctx.fillStyle = '#7a6545';
  spacedText(ctx, 'OBSIDIAN & GOLD · HANDCRAFTED VICTORY RECORD', tx, 1378, 1.9, 'left');

  // 右下角小印记
  const stampX = right - 16;
  const stampY = 1332;
  ctx.strokeStyle = 'rgba(226,188,106,0.42)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(stampX - 58, stampY - 58, 58, 58);
  ctx.strokeStyle = 'rgba(226,188,106,0.2)';
  ctx.strokeRect(stampX - 51, stampY - 51, 44, 44);
  font(ctx, 400, 34, F_DISPLAY);
  ctx.fillStyle = 'rgba(226,188,106,0.78)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('胜', stampX - 29, stampY - 28);
  ctx.restore();
}

/* ---------- 字体加载 ---------- */

async function ensureFonts(textSample) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const chars = SAMPLE_TEXT + textSample;
  try {
    await Promise.all([
      document.fonts.load(`400 46px "ZCOOL XiaoWei"`, chars),
      document.fonts.load('600 100px "Cinzel"', '0123456789%'),
      document.fonts.load('500 22px "Cinzel"', 'EST. VICTORY HALL 0123456789'),
      document.fonts.load('400 27px "PingFang SC"', '总胜场'),
    ]);
    await document.fonts.ready;
  } catch { /* 字体不可用时退回系统字体，不阻断出图 */ }
}

/* ---------- 对外接口 ---------- */

export async function renderPoster(canvas, data, options = {}) {
  const normalized = normalizeData(data);
  const stats = computeStats(normalized);
  const profile = normalized.profile;
  const url = options.url || 'https://larbert.github.io/victory-hall/';
  const featured = stats.featured[0] ?? stats.records.find((r) => r.result === 'win') ?? stats.records[0] ?? null;
  const sample = [
    profile.siteName, profile.ownerName, profile.ownerTitle, profile.motto,
    featured?.game, featured?.title, featured?.score, (featured?.opponents ?? []).join(''),
    (featured?.tags ?? []).join(''),
  ].join('');
  await ensureFonts(sample);

  const pixelWidth = options.pixelWidth || POSTER_W;
  const scale = pixelWidth / POSTER_W;
  canvas.width = Math.round(POSTER_W * scale);
  canvas.height = Math.round(POSTER_H * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, POSTER_W, POSTER_H);

  drawBackground(ctx);

  const updatedDate = stats.updatedAt ? new Date(stats.updatedAt) : new Date();
  const updatedText = `战绩更新 · ${formatDots(
    `${updatedDate.getFullYear()}-${String(updatedDate.getMonth() + 1).padStart(2, '0')}-${String(updatedDate.getDate()).padStart(2, '0')}`,
  )}`;
  drawHeader(ctx, profile, updatedText);

  // 认证小字
  font(ctx, 600, 18, F_LATIN);
  ctx.fillStyle = '#a17c40';
  const cert = profile.ownerName === profile.ownerTitle ? profile.ownerName : `${profile.ownerName} · ${profile.ownerTitle}`;
  ctx.save();
  font(ctx, 400, 54, F_DISPLAY);
  const certSize = fitText(ctx, cert, 820, 400, F_DISPLAY, 54, 32);
  ctx.fillStyle = C.goldPale;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  ctx.fillText(cert, POSTER_W / 2, 314);
  ctx.restore();
  ctx.save();
  font(ctx, 600, 17, F_LATIN);
  ctx.fillStyle = '#9b773c';
  spacedText(ctx, 'OFFICIAL VICTORY REPORT', POSTER_W / 2, 258, 6.2, 'center');
  ctx.restore();
  // 两侧短线
  horizontalRule(ctx, 240, 408, 252, 0.25, false);
  horizontalRule(ctx, 672, 840, 252, 0.25, false);

  // 徽章：当前连胜 > 巅峰连胜 > 总胜场
  let label;
  let value;
  if (stats.total === 0) { label = '荣耀启程'; value = '0'; }
  else if (stats.currentStreak > 0) { label = '当前连胜'; value = String(stats.currentStreak); }
  else if (stats.bestStreak > 0) { label = '巅峰连胜'; value = String(stats.bestStreak); }
  else { label = '总胜场'; value = String(stats.wins); }
  drawMedallion(ctx, { cx: 540, cy: 560, label, value, unit: '场' });

  drawStats(ctx, stats);
  drawFeatured(ctx, stats);
  drawFooter(ctx, stats, url);
  return { canvas, width: canvas.width, height: canvas.height, url };
}

export async function createPosterBlob(data, options = {}) {
  const canvas = document.createElement('canvas');
  await renderPoster(canvas, data, { ...options, pixelWidth: options.pixelWidth || POSTER_W });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('海报生成失败，请重试'));
    }, 'image/png');
  });
}
