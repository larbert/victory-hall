#!/usr/bin/env node
/* 代码更新部署助手：先自检，再提交并推送到 GitHub（需要本机 git 与 SSH 推送权限）。
 * 日常更新战绩不需要跑它——直接在馆主工作台的“发布与备份”里一键发布即可。
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, inherit = true) => spawnSync(cmd, args, { cwd: root, stdio: inherit ? 'inherit' : 'pipe', encoding: 'utf8', shell: process.platform === 'win32' });

const validate = run(process.execPath, [path.join(root, 'scripts', 'validate-data.mjs')]);
if (validate.status !== 0) {
  console.error('自检未通过，已停止部署。');
  process.exit(validate.status || 1);
}

const status = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
if (status.status !== 0) {
  console.error('未找到可用的 git 仓库，请先在项目目录初始化并关联远程仓库。');
  process.exit(1);
}
if (!status.stdout.trim()) {
  console.log('工作区没有未提交的改动，无需部署。');
  process.exit(0);
}

const message = process.argv.slice(2).join(' ').trim() || `chore: update victory hall (${new Date().toISOString().slice(0, 10)})`;
for (const args of [['add', '-A'], ['commit', '-m', message], ['push', 'origin', 'HEAD:main']]) {
  const res = run('git', args);
  if (res.status !== 0) {
    console.error(`git ${args.join(' ')} 失败，部署中止。`);
    process.exit(res.status || 1);
  }
}
console.log('已推送到 GitHub。GitHub Pages 通常会在 1–2 分钟内更新。');
