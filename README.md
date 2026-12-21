# 常胜阁 · 荣耀战绩馆

> 牌桌会散场，战绩不会。

一个可以光明正大炫耀战绩的私人暗金荣耀馆：麻将、掼蛋、斗地主、德州扑克、桌游、电子游戏……不限游戏，手动录入，自动统计，生成带二维码的炫耀海报，并通过 GitHub Pages 获得一个任何设备都能打开的公网链接。

![常胜阁 · 暗金荣耀馆](assets/img/og-cover.png)

**在线展馆**：<https://larbert.github.io/victory-hall/>  
**演示效果**（虚构样例，明确标注“演示数据”）：<https://larbert.github.io/victory-hall/?demo=1>  
**馆主工作台**：<https://larbert.github.io/victory-hall/admin.html>

> 线上初始档案为空馆，不包含任何虚构战绩。`?demo=1` 的 23 场样例只用于展示效果，全部带演示标记，工作台会禁止发布演示数据。

---

## 它能做什么

- **不限游戏的通用战绩馆**：内置 麻将 / 扑克 / 桌游 / 电子游戏 / 其他 五个类别；任意游戏名都能录入，类别会自动识别（如“麻将”→麻将、“掼蛋/斗地主/德州扑克”→扑克、“卡坦岛/璀璨宝石”→桌游），也可以手动修改。
- **手动录入，自动算账**：录一场战绩只需填游戏、类别、日期、胜负；比分、对手、用时、标签、一句话战报、高光详情都是选填。自动统计总胜场、胜率、当前连胜、最长连胜、各游戏战绩、手下败将名录。
- **真实优先**：胜 / 平 / 负都会计入胜率，平局和失利会打断连胜；不替馆主编造任何真实战绩。
- **暗金荣耀馆视觉**：黑漆底、黄铜金、Art Deco 徽章纹样、自托管站酷小薇 + Cinzel 字体；电脑、平板、手机全响应式，320px 宽也不横向溢出。
- **可炫耀的分享能力**：
  - 生成 **1080 × 1440 PNG 战绩海报**：当前连胜徽章、四项核心数据、封神时刻、战绩二维码、馆主铭牌；
  - 一键复制公开展馆链接，微信 / QQ / 小红书 / X / 短信都能发；
  - 完善 Open Graph / Twitter Card 元信息与 1200 × 630 分享封面，支持卡片预览的平台会直接显示暗金封面；
  - 微信等不解析卡片的平台，直接发海报或让对方扫码即可。
- **馆主工作台**：新增、编辑、删除、搜索、按类别筛选、一键封神；本机草稿自动保存；本机预览与公开展馆严格隔离。
- **一键发布 + 备份**：在浏览器内把草稿发布到 GitHub 仓库（Fine-grained token，仅需单仓库 Contents 读写权限），GitHub Pages 1–2 分钟自动更新；支持导出 / 导入 JSON 备份、清空草稿、用线上版本覆盖草稿。
- **零运行时依赖**：纯静态 HTML + CSS + ES Modules，无框架、无构建步骤、无第三方运行时请求；字体和二维码库全部自托管。

---

## 快速本地预览

需要 Node.js ≥ 18（仅用于本地静态服务器与自检脚本）。

```powershell
npm start
```

然后打开：

- 真实展馆（空馆）：<http://127.0.0.1:4173/>
- 演示效果：<http://127.0.0.1:4173/?demo=1>
- 馆主工作台：<http://127.0.0.1:4173/admin.html>

> 请不要直接双击 `index.html` 以 `file://` 打开：浏览器会阻止读取同目录下的 `data/*.json`。用 `npm start`、任意静态服务器，或直接访问线上地址。

运行数据与核心逻辑自检：

```powershell
npm run validate   # 等同于 npm test
```

---

## 馆主使用指南

### 1. 录入战绩

1. 打开 <https://larbert.github.io/victory-hall/admin.html>（或从展馆页脚点“馆主入口”）。
2. 在右侧（手机上是上方）的“记一场胜利”表单填写：

   | 字段 | 必填 | 说明 |
   | --- | --- | --- |
   | 游戏名称 | 是 | 最多 24 字；输入时自动推断类别，可手动改 |
   | 类别 | 是 | 麻将 / 扑克 / 桌游 / 电子游戏 / 其他 |
   | 对局日期 | 是 | 默认当天；使用日期选择器 |
   | 本场结果 | 是 | 胜 / 平 / 负 |
   | 战果 / 比分 | 否 | 自由文本，如 `筹码 4,200 : 0`、`过 A · 3 : 1`、`净胜 86 分` |
   | 对手 | 否 | 用顿号、逗号或分号分隔；自动去重；进入“手下败将”名录 |
   | 用时（分钟） | 否 | 1–1440 的整数 |
   | 标签 | 否 | 最多 10 个，逗号 / 顿号分隔 |
   | 一句话战报 | 否 | 最多 60 字，作为卡片标题 |
   | 高光详情 | 否 | 最多 600 字 |
   | 设为封神时刻 | 否 | 勾选后优先在首页“封神时刻”展示；首页重点展示最近加冕的 3 场，不足时由近期高光补位 |

3. 提交后战绩立即写入**本机草稿**并出现在左侧列表，同时在浏览器 `localStorage` 中自动保存。刷新、关掉再打开都还在。
4. 想先看效果，点右上角“本机预览”（`?preview=1`）——绿色横幅会提示“仅本机预览”。未发布前，朋友打开公网地址看不到草稿。

### 2. 发布到公网

公开展馆读取的是仓库里的 `data/records.json`。在“发布与备份”页签中操作：

1. **创建发布令牌**（只需做一次，令牌到期后重新生成）：打开 GitHub 的 [Fine-grained personal access token 创建页](https://github.com/settings/personal-access-tokens/new)。
   - Token name：`victory-hall-publisher`
   - Expiration：自选（例如 90 天）
   - Repository access：**Only select repositories**，只勾选 `larbert/victory-hall`
   - Permissions → Repository permissions → **Contents = Read and write**；其他权限保持 No access
   - Generate token，复制生成的 `github_pat_…`（只显示一次）
2. 回到工作台“发布与备份”，粘贴令牌；公用电脑不要勾选“在这台设备上记住令牌”。
3. 点 **发布到线上**。工作台会先读取线上文件版本，再把草稿写入 `data/records.json`；如果遇到并发冲突会自动重试一次。
4. 看到绿色日志与“发布成功”提示后，通常 **1–2 分钟** GitHub Pages 自动生效。刷新公网地址即可看到新战绩。

**令牌放在哪里？**

- 只保存在当前浏览器的 `localStorage`（勾选记住）或 `sessionStorage`（不勾选，关闭标签页即失效）；
- 只发送给 `api.github.com`，提交时作为 `Authorization: Bearer …` 请求头；
- 不会写入源码、`data/records.json`、导出的备份或公开页面；
- “清除已保存的令牌”按钮可随时删除本机保存的令牌。

**安全边界（请知悉）**

- 本站是纯静态站点，没有后端账号体系；`admin.html` 谁都能打开，但没有你的令牌就无法向 GitHub 写入，最多只能改自己浏览器里的本机草稿。
- 令牌拥有该仓库 `Contents` 写权限，请勿在公用电脑勾选记住，也不要发到群里或提交进仓库。
- 公开展馆内容对所有拿到链接的人可见——炫耀就要大声，但别把不想公开的真实姓名、地址写进战绩。

### 3. 演示数据、备份与恢复

- **载入演示数据**：在“发布与备份”或空列表里点击载入 23 条样例战绩。每条都带 `demo: true` 标记；工作台顶部会出现金色提示条，发布页禁用“发布到线上”，代码层也会再次阻止。点“清除演示数据”会移除演示条目，只保留你亲自录入的真实战绩。
- **导出草稿备份**：下载 `展馆名-战绩草稿备份-日期.json`，包含当前草稿的完整资料与战绩（不含令牌）。
- **导入备份**：选择 JSON 备份，确认后替换当前草稿；非法 JSON / 超过 2 MB / 字段无效会被拒绝并说明原因。
- **清空本机草稿**：仅清空当前浏览器草稿并把铭牌恢复默认，不影响线上已发布版本；操作前有二次确认。
- **拉取线上版本 / 用线上版本覆盖草稿**：从公开展馆重新读取 `data/records.json` 覆盖本机草稿（会丢失未发布的本地改动，有确认弹窗）。

> 草稿只存在当前浏览器里。换电脑、换浏览器或清理站点数据前，请先“发布到线上”或“导出草稿备份”。

### 4. 修改馆主铭牌

“馆主铭牌”页签可以修改：展馆名称、建馆年份、馆主称呼、头衔、座右铭、页脚宣言。右侧是实时效果预览；点“保存铭牌到草稿”后写入草稿，发布到线上后公网生效。

默认铭牌：`常胜阁` / `馆主 · 常胜将军` / `牌桌会散场，战绩不会。`

---

## 海报与跨平台分享

- 点击“生成炫耀海报”或页头“分享战绩”，在 1 秒左右生成 **1080 × 1440 PNG**。可下载高清原图；支持 Web Share Level 2 的设备（多数手机浏览器）会出现“系统分享海报”。
- 海报内容：馆主印章与展馆名、`称呼 · 头衔`、当前连胜（若当前无连胜则显示巅峰连胜/总胜场）、总胜场 / 胜率 / 最长连胜 / 手下败将、最新封神时刻（标题、战果、对手）、指向公开展馆的二维码。
- 二维码用 `qrcode-generator`（MIT，已内嵌于 `assets/vendor/qrcode.mjs`）在浏览器本地生成，不请求任何外部二维码服务。
- 各平台建议：
  - 微信 / QQ 群、朋友圈：发海报原图，或发链接后补一张海报；
  - 小红书 / 抖音 / 微博 / X：发海报或链接，页面带暗金分享封面；
  - 短信 / Telegram / Discord / Slack：直接发公网链接或海报。
- 部分平台或网络环境不解析 Open Graph，或访问 GitHub Pages 较慢；海报离线可看，是最稳的“任意平台”载体。

---

## 数据格式

`data/records.json` 是公开展馆读取的唯一数据源；`data/demo.json` 是示例数据。结构：

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-20T14:30:00.000Z",
  "profile": {
    "siteName": "常胜阁",
    "ownerName": "馆主",
    "ownerTitle": "常胜将军",
    "motto": "牌桌会散场，战绩不会。",
    "established": "2026",
    "footerNote": "本站战绩由馆主本人手工录入 · 如有不服，牌桌上见。"
  },
  "records": [
    {
      "id": "rec_xxx",
      "game": "掼蛋",
      "category": "poker",
      "date": "2026-12-13",
      "result": "win",
      "score": "过 A · 3 : 2",
      "opponents": ["老张", "小雨", "阿伟", "大鹏"],
      "duration": 82,
      "title": "决胜局剩一张，硬是跑掉",
      "story": "最后一局手里只剩一张单牌……",
      "tags": ["惊天偷跑", "过A"],
      "featured": false,
      "createdAt": "2026-12-13T12:00:00.000Z",
      "updatedAt": "2026-12-13T12:00:00.000Z"
    }
  ]
}
```

- `category` 取值：`mahjong` / `poker` / `boardgame` / `video` / `other`
- `result` 取值：`win` / `draw` / `loss`
- 只有教程 / 演示档案才允许 `demo: true`；发布逻辑会拒绝任何含演示标记的草稿
- 时间戳由程序生成；`updatedAt` 不参与草稿同步指纹计算
- 手改 JSON 时请保持合法格式；`npm run validate` 会检查演示数据与核心规则，工作台导入时也会做完整字段校验

### 统计口径

| 指标 | 口径 |
| --- | --- |
| 总胜场 | `result === "win"` 的记录数 |
| 胜率 | 胜场 ÷ 全部已记录场次（含平、负）；为空显示 `—`；保留到最多 1 位小数并去掉多余的 `.0` |
| 当前连胜 | 从最新一场往回数，连续为“胜”的场次；遇到平/负停止 |
| 最长连胜 | 按日期从早到晚排列后，连续为“胜”的最大长度 |
| 各游戏战绩 | 以游戏名（忽略大小写与首尾空格）聚合；单项游戏的最长连胜只看该游戏自己的出场序列 |
| 手下败将 | 只统计结果为“胜”的记录里填写的对手；同一场重复名字去重，按败北次数降序；同次数按名称排序 |
| 累计征战时长 | 所有填写了“用时”的记录分钟数之和 |

---

## 部署与维护

当前公网地址：<https://larbert.github.io/victory-hall/>  
仓库：<https://github.com/larbert/victory-hall>（公开仓库；GitHub Pages 从 `main` 分支根目录发布）

### 日常更新战绩

不需要改代码、不需要推 Git：馆主工作台 → 发布与备份 → 发布到线上。只有 `data/records.json` 会被更新，GitHub Pages 自动重新部署。

### 修改代码或样式后部署

```powershell
npm run deploy -- "feat: 更新展馆样式"
```

脚本会先运行数据 / 核心自检，再 `git add -A`、提交并推送到 `origin main`。需要本机已配置 Git 与 SSH 推送权限（本机 `larbert` 的 GitHub SSH key 已可用）。

### 换成自己的仓库 / 域名

本项目当前绑定 `larbert/victory-hall`。若要改名或迁移：

1. 全局搜索并替换以下文件里的 `larbert.github.io/victory-hall`：`index.html`（canonical、og:url、og:image、twitter:image）、`admin.html`（canonical 与页头线上链接）、`404.html`（资源路径与返回链接）、`assets/js/poster.js` 的默认 URL；
2. 工作台“发布与备份”里的仓库名、分支可改（默认 `larbert/victory-hall` / `main`），保存后会记住；
3. 确认新仓库 Settings → Pages：Source = Deploy from a branch，Branch = `main`，目录 `/ (root)`；
4. 若使用自定义域名，把 canonical / OG 地址换成你的 https 域名并重新生成 `assets/img/og-cover.png` 即可（封面为静态品牌图，不含个人数据）。

### GitHub Pages 结构说明

- 站点是纯静态文件，没有重写规则；`404.html` 用于不存在的路径，引导回展馆。
- `.nojekyll` 让 GitHub Pages 直接原样发布静态文件，不经过 Jekyll。
- `data/records.json` 与 `data/demo.json` 是公开静态文件，任何人可读；不要往里写敏感信息。
- `admin.html` 页面不会被搜索引擎索引（`noindex`），但这不等于访问控制；真正的写入防线是馆主浏览器里的令牌。

---

## 项目结构

```text
.
├─ index.html                  公开展馆（暗金荣耀馆）
├─ admin.html                  馆主工作台
├─ 404.html                    走失页面
├─ site.webmanifest            可添加到主屏幕的应用清单
├─ data/
│  ├─ records.json             公开展馆数据（初始为空）
│  └─ demo.json                23 场演示数据（全部标 demo）
├─ assets/
│  ├─ css/
│  │  ├─ fonts.css             自托管字体声明
│  │  ├─ base.css              设计变量、按钮、对话框、Toast 等
│  │  ├─ hall.css              展馆布局与响应式
│  │  └─ admin.css             工作台布局与响应式
│  ├─ js/
│  │  ├─ core.js               数据模型、校验、统计、指纹（浏览器/Node 共用）
│  │  ├─ icons.js              内联 SVG 图标
│  │  ├─ hall.js               公开展馆渲染与交互
│  │  ├─ poster.js             Canvas 海报渲染（1080×1440）
│  │  └─ admin.js              草稿、表单、备份、GitHub 发布
│  ├─ vendor/qrcode.mjs        MIT 二维码生成器
│  ├─ fonts/                   站酷小薇、Cinzel、Cormorant Garamond（SIL OFL）
│  └─ img/                     favicon、应用图标、OG 封面
├─ scripts/
│  ├─ serve.mjs                零依赖本地预览服务器
│  ├─ validate-data.mjs        数据 / 核心逻辑 / 静态完整性的零依赖自检
│  └─ deploy.mjs               代码更新：自检 → commit → push
├─ package.json
└─ .gitignore                  忽略 .tmp、output、node_modules 等
```

---

## 质量验证

- `npm run validate`：16 项通过（演示数据完整性、统计口径、表单/铭牌校验、脏数据拒绝、指纹、静态资源完整性、源码无令牌泄漏扫描）。
- 浏览器端到端验证（本机 Chrome + Playwright，仅测试时使用，不随站点发布）：21 项通过，覆盖：
  - 空馆不伪造战绩、演示模式数据正确、筛选与分页加载、复制链接、海报生成与 PNG 下载；
  - 移动端导航、320 / 360 / 390 / 430 / 768 / 1024 / 1440px 无横向溢出；
  - 必填校验、非法用时拦截、新增 / 编辑 / 删除 / 封神开关、搜索与类别筛选；
  - 刷新保留草稿、本机预览与公开页隔离、铭牌预览与保存、导出与导入备份、清空草稿；
  - 缺失令牌提示、演示数据禁止发布与一键清除、全程无 JS 运行错误。
- 海报实际导出 1080 × 1440 PNG；设计预览与演示海报见 `output/victory-hall/`（本地交付预览，不纳入仓库）。
- 海报二维码经 `jsQR` 实际解码验证，内容为 `https://larbert.github.io/victory-hall/`。
- 使用 axe-core 对展馆演示页（桌面 / 手机）、空馆、工作台（桌面 / 手机）做 WCAG 2 A/AA 与最佳实践扫描：**0 项违规**；公开页加载约 1.8 MB，全部为本站自托管资源，无任何外部运行时请求。
- 真实发布链路验证：在工作台录入一条临时战绩 → 发布到 GitHub → 等 Pages 自动重建 → 公网实际展示该战绩 → 在工作台删除并再次发布 → 公网恢复空馆。测试战绩已移除，线上不保留任何虚构或测试战绩。

---

## 第三方资源与许可

| 资源 | 用途 | 许可 |
| --- | --- | --- |
| ZCOOL XiaoWei（站酷小薇）via Fontsource | 中文标题 / 展示字 | SIL Open Font License 1.1 |
| Cinzel via Fontsource | 西文装饰字、数字 | SIL Open Font License 1.1 |
| Cormorant Garamond via Fontsource | 引号、衬线点缀 | SIL Open Font License 1.1 |
| qrcode-generator | 海报二维码本地生成 | MIT |

字体许可原文位于 `assets/fonts/licenses/`，二维码库许可见 `assets/vendor/qrcode-LICENSE.txt`。

---

## 最后的提醒

战绩可以炫，牌品不能丢。赢了记得说“承让”，输了记得请下一局——反正记录都在，来日方长。
