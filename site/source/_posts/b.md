---
title: 我把 B 站的「观看历史 + 收藏」做成了一个纯前端数据看板
slug: 我把-B-站的「观看历史-+-收藏」做成了一个纯前端数据看板
permalink: 2026/12/16/我把-B-站的「观看历史-+-收藏」做成了一个纯前端数据看板/
date: '2026-12-16 19:31:16'
updated: '2026-12-16 19:38:44'
tags:
  - 记录
  - 技术
categories:
  - [技术]
  - [开发]
  - [灵感记录]
cover: /uploads/2026/12/123-eed4906ac57a3d94.png
top: false
description: >-
  一个从「投币看板」翻车开始、最后落在 localStorage 和 MV3 扩展上的个人项目手记。

  项目：Bili Insight · https://github.com/YiMiaoSL/bili-insight · MIT · 纯前端 /
  Local-first

  非官方个人工具，与哔哩哔哩官方无关联、无合作、无授权；不提供任何 B 站内容资源，只读取你自己的账号数据用于本地分析。
published: true
---

# 我把 B 站的「观看历史 + 收藏」做成了一个纯前端数据看板

> 一个从「投币看板」翻车开始、最后落在 localStorage 和 MV3 扩展上的个人项目手记。
>
> 项目：**Bili Insight** · <https://github.com/YiMiaoSL/bili-insight> · MIT · 纯前端 / Local-first
>
> 非官方个人工具，与哔哩哔哩官方无关联、无合作、无授权；不提供任何 B 站内容资源，只读取你自己的账号数据用于本地分析。

---

有一天我突然好奇：我在 B 站这几年到底看了些什么？收藏夹里囤的几百个视频，有哪些真的看完了？哪个 UP 主占了我最多的时间？

于是想做一个「个人互动视频记录分析网站」。最初的目标很具体——**重点展示我投币过的视频、完成过三连的视频**，按时间、标签、UP 主统计，配上好看的图表。

一天做下来，这个目标被现实改了两次，最后长成了完全不同的样子。这篇文章记录的就是这个过程，以及过程中踩过的那些坑。

## 一、起因：一个做不出来的「投币看板」

项目刚开始是按 v1 需求设计的：`Interaction` 模型里带 `like / coin / fav / view`、`is_triple`、`triple_time`、`coin_count`，页面上有投币数、三连数、互动深度环形图，甚至 PRD、架构图、类图、时序图都画好了。

然后去查数据接口，撞上了一堵墙：

| 想分析的数据       | 实际能拿到什么                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| 点赞 / 投币 / 三连 | APP 端 `likearc` / `coinarc` 只有**最近 20 条**窗口，掉出窗口就找不回来，没有历史列表接口                |
| 收藏           | `/x/v3/fav/folder/created/list-all` + `/x/v3/fav/resource/list` 稳定，可翻页取**全量** |
| 观看历史         | `/x/web-interface/history/cursor` 可取**近约 90 天 / 最多约 1200 条**                  |

结论很干脆：20 条窗口撑不起任何「长期台账」，投币与三连没办法成为分析主体。与其在一个拿不到的数据上堆功能，不如**彻底重构**。

于是 v1 的投币 / 三连模型、页面、图表全部移除，改成「**观看历史 + 收藏夹**」双记录模型。四份 v1 文档没有删掉，而是在顶部加了醒目的「⚠️ 已废弃（v1 历史文档）」标注，指向新的 `docs/REFACTOR-v2.md`——留着它们，是为了提醒自己这个决定是怎么来的。

> **教训一：先验证数据可得性，再设计数据模型。** 接口的能力边界就是产品的能力边界，PRD 写得再漂亮也拗不过一个 20 条的窗口。

## 二、数据模型 v2：两条记录撑起全部分析

重构后类型集中在 `src/types/index.ts`，核心就四块：

- `ViewRecord { bvid, view_time, progress(0~100), device, source, snapshot_ts }`
- `FavoriteRecord { bvid, fav_time, folder_id, source, snapshot_ts }`
- `FavoriteFolder { id, name, total }`
- `Video`（含 `tname` 分区名）与 `Uploader`

由此派生出 `VideoVM`，把同一个视频的观看与收藏聚合成 `viewCount / maxProgress / avgProgress / favTime / folderId / status`（已收藏 / 仅观看）。

几个设计决定，后来都被证明是对的：

|                                 |                      |                                                                                                                                    |
| ------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **去重键用业务语义，不用数组下标。** 观看是 \`bvid | view_time`，收藏是 `bvid | folder_id`，同键按「更新」处理、`snapshot_ts\` 大者胜。这意味着重复导入同一份文件是幂等的，分次导入增量文件也不会重复计数。因为历史接口只回溯约 90 天，**长期台账 = 定期采集 + 增量合并导入**，这条路完全依赖去重键的可靠性。 |

**主分类维度用 B 站分区 `tname`，而不是标签。** 收藏夹接口根本不返回标签数据，所以 `dataset.tags` 恒为空。为此补了一份 `src/lib/partition.ts`，把 159 条 tid → 分区名的静态映射整理成 22 个主分区 / 157 个分区名的 `categoryOfTname`，雷达图的归一化基准也改用它，并排除「其他」类以免把图拉歪。

**存储用 `localStorage`，key 定为 `bili_insight_dataset_v2`**，与 v1 数据隔离；首次打开自动载入内置演示数据（50 视频 / 12 UP 主 / 20 分区 / 5 收藏夹 / 约 150 观看 / 约 60 收藏），clone 下来就能看到完整界面；**第一次导入真实数据时自动替换演示数据**。

**所有统计都是现算的。** 趋势、24 小时分布、完成度、分区分布、UP 主排行、收藏夹分布、热力图，全部在 `src/lib/analytics.ts` 里基于已存数据实时聚合。所以统计口径的 bug，改完代码**刷新页面就好，不用重新采集**——这个性质在后面救了很多次。

## 三、数据怎么来：从 CORS 到 CSP 的一条弯路

这是整个项目技术含量最高、也最折腾的部分。

最先试的是最直觉的「方式三：Cookie 直连」——站点里填 UID 和 Cookie，前端直接 `fetch` B 站接口。结果几乎必然失败：**浏览器 CORS 拦截**，跨域请求发不出去。失败时界面直接提示「请改用方式二在 B 站页面内采集」，Cookie 只用于本次请求、不写入 localStorage、不上报。这条路保留下来只作为对照，不推荐。

真正的突破口是**同源采集**：在你自己已登录的 `bilibili.com` 页面上下文里跑脚本，同源无 CORS、Cookie 自动带上。最终形成两条并行的采集路径，导出的 JSON 结构完全一致，可互相替换：

| 路径                                  | 产物                                | 适合         |
| ----------------------------------- | --------------------------------- | ---------- |
| **方式二 A · 控制台脚本**（导入页一键复制，F12 粘贴运行） | `bili-history-fav.json`           | 零安装，临时用一次  |
| **方式二 B · MV3 浏览器扩展**（推荐）           | `bili-insight-YYYYMMDD-HHMM.json` | 一键点击、有进度界面 |

扩展的架构是这样的：

```
popup.js  ──chrome.scripting.executeScript({ world: 'MAIN' })──▶  collector-main.js
   ▲                                                                    │
   │                                                         postMessage 桥接
   │                                                                    ▼
background.js (storage.session 缓存进度)  ◀────  content.js（消息桥）  ◀──────┘
   │
   └──▶ popup 进度 UI ／ 浏览器下载 JSON 到本地
```

关键在 `world: 'MAIN'`：把采集脚本注入页面**主世界**，绕开 B 站页面的 CSP。此外还有 1.2 秒/页限速防风控、8 分钟超时保护、10 秒无响应看门狗，以及 `background` 用 `storage.session` 缓存状态，让弹窗关掉再打开也能恢复进度显示。

扩展的 `manifest.json` 只申请 `storage`、`tabs`、`activeTab`、`scripting` 四项权限和本机 B 站相关主机权限，采集结果通过浏览器下载能力落到本地文件，**不向任何第三方服务器发送一个字节**。

## 四、界面与图表：能看、能筛、能下钻

前端是 Vite 5 + React 18 + TypeScript（`strict: true`）+ React Router 6（`HashRouter`），UI 用 MUI 5 + Emotion + Tailwind CSS 3，图表用 Recharts 2，CSV 解析用 PapaParse，时间处理用 dayjs。8 个页面：

| 路由                              | 看什么                                               |
| ------------------------------- | ------------------------------------------------- |
| `/videos`（首页落这里）                | 概览卡片 + 筛选面板 + 视频列表，可搜索、排序、下钻                      |
| `/videos/:bvid`                 | 单视频的观看 / 收藏明细                                     |
| `/import`                       | 三种采集方式的向导、校验与合并预览                                 |
| `/analytics`                    | 时间趋势（日/周/月）、24 小时分布、观看完成度、分区分布、UP 主排行、收藏夹分布、时段热力图 |
| `/folders`、`/tags`、`/uploaders` | 收藏夹 / 分区 / UP 主三个专项视角                             |
| `/settings`                     | 数据源信息、导出 JSON 备份、重置演示数据、清空、暗色主题                   |

导入不是「传上去就完事」：会先做结构校验，给出问题清单（按行号列出原因）和「新增 / 更新 / 跳过」的合并预计结果，确认后才入库。筛选模型由 `src/lib/filter.ts` 统一提供，列表与统计页共用一套，并可通过 URL query 把下钻条件带到目标页。

拿真实数据跑通之后，图表的可读性问题集中暴露，做了一轮针对性调整：收藏夹分布改成 **Top 10 + 其他**的水平条形图（原来饼图被几十个收藏夹挤成糊）；UP 主排行副标题明确为「观看 + 收藏热度」；趋势图加截断提示；雷达与空态加明确的空数据文案；分区分布把「未分类」固定排末尾；标签分布卡片只在真有标签时渲染——既然接口决定了标签恒空，就别摆一张永远是 0 的图。

> **教训二：演示数据和真实数据的形状往往不一样。** 用固定种子的演示数据调出来的图表，一上真实数据就可能崩。图表必须按「长尾、空值、极端值」来设计，而不是按「好看」来设计。

## 五、踩坑实录

这一节大概是全文最有用的部分，按修复顺序记：

1. **进度条卡在「启动」不动**（扩展 v1.0.0 → v1.0.1）  
   内联脚本被 B 站 CSP 拦截，根本没执行。改用 `chrome.scripting.executeScript` 注入 MAIN world，加 10 秒看门狗给出明确提示。
2. **`folders is not iterable`**（v1.0.2）  
   `/x/v3/fav/folder/created/list-all` 返回的是 `data: { count, list }`，不是数组。兼容数组与 `data.list`，补 `type=2` 参数，并给收藏分页异常响应加兜底结束判定。
3. **观看历史为 0、完成度恒为 0**（v1.0.3，最痛的一个）  
   旧代码按顶层 `bvid` / `owner` / `tname` 读，而真实结构是 `history.bvid`、`author_mid/author_name/author_face`、`tag_name`、`view_at`；游标也不是单个值，而是 `max` / `view_at` / `business` **三元组**。全部改正，并补了分区 `tname` 反查：上限 600 条、并发 3、遇 412 立即停止但**保留已采到的数据**。同时把「观看只统计 `view`、收藏只统计 `fav`」的口径分开。  
   ⚠️ 旧版导出的 JSON 里缺的观看记录**无法事后补齐**，只能重新采集。
4. **完成态统计全是 0**  
   采集结束消息发的是 `stats`，后台和弹窗读的是 `counters`。统一为 done 同时发两者，后台兼容并保存 `note`。
5. **分区 / 标签全 0、雷达图坏掉**  
   根因是 `dataset.tags` 恒空 + 没有 tid→分区名映射。新增 `partition.ts` 静态映射，雷达改用 `categoryOfTname` 并排除「其他」，标签卡片加条件渲染。
6. **导入新 JSON 把旧分区抹成空**  
   新导出文件里 `tname` 可能有空字段，直接覆盖会把已补全的分区冲掉。改成字段级互补（`isBlank` / `fillMissing`），只填缺失、不覆盖非空。
7. **弹窗默认端口 5173，本地服务却是 4173**  
   改 `SITE_DEFAULT` 为 `http://127.0.0.1:4173/#/import`，并自动迁移用户已保存的旧 5173 值。
8. **扩展分发包与源码不同步**  
   曾经存在两份扩展副本，改了源码忘了重打包 zip。删掉冗余目录，以 `browser-extension/` 为唯一源码，重打包 `bili-insight-extension.zip`；`vite.config.ts` 里加一个 `copy-extension-zip` 插件，build 时把根 zip 复制进 `dist/`，站内「下载扩展包」按钮直接可用。
9. **本地服务 stop 失效、端口被静默换掉**  
   bat 里 `%ERRORLEVEL%` 读到的是过期退出码，改 `setlocal EnableDelayedExpansion` + `!ERRORLEVEL!`；start 先清理失效 PID；端口问题引出另一个事实核查：`npm run dev` / `preview` **没有设 `strictPort`**，被占用时 Vite 会自动改用下一个可用端口（实测 4173 被占会跳到 4175），所以文档里写「被占用即报错」是错的。修的是文档措辞，而不是去改 `vite.config.ts` 的默认行为。
10. **Windows 下测试跑不起来**  
    Vitest 的 EPERM 用 `vitest run --no-file-parallelism` 解决；最终 6 个测试文件 / **84 条用例**全部通过。

> **教训三：分清「统计口径的 bug」和「数据本身的缺失」。** 前者刷新页面就能修好，后者只能重采。排查时先问一句「是算法错了，还是数据压根没采到」，能省下大量时间。

## 六、工程化与开源收尾

**本地服务脚本**。为了方便反复测试扩展导出的 JSON，做了 `local-service.bat` + `scripts/local-service.mjs`（纯 Node 内置模块、零新依赖）：双击默认 `start`，另支持 `stop` / `restart` / `status` / `-h`。PID 记在 `.runtime/local-service.pid`、日志在 `.runtime/local-service.log`，均已被 `.gitignore` 忽略。几个刻意的设计：

- `--strictPort`：端口被占用就明确报错，不静默换端口；
- **精确停止**：只终止 PID 文件记录的进程树（Windows 用 `taskkill /PID <pid> /T /F`），绝不按端口或模糊进程名批量杀 `node`；
- 启动后 HTTP 探测确认可用才输出地址，超时自动清理刚起的进程；
- PID 文件损坏 / 进程已退出时自动自愈，`status` 只做只读诊断。

**质量三件套**：`npm run typecheck && npm test && npm run build`，加 84 条 Vitest 用例覆盖导入、合并、筛选、统计、存储、演示数据。重构后原有测试全废，索性按 v2 模型重写了一轮，顺手修出时间戳、UP 主覆盖、空桶、分区收藏、时间范围校验等一批真实缺陷。

**开源准备**：补齐 `README.md`、`LICENSE`（MIT）、`CONTRIBUTING.md`、`CHANGELOG.md`、`docs/SETUP.md`、`docs/USAGE.md`、`docs/PUBLISHING.md`，把 61 个文件里的本机绝对路径和个人标识扫了一遍，统一成通用表达；`package.json` 补 `license` / `description` / `keywords` / `engines.node >= 18` / 仓库元数据；提交信息统一 `type: 摘要` 风格。

**CI 与 Pages**：`.github/workflows/deploy.yml` 在 push 到 `main` 时跑 `npm ci` → typecheck → test → build → 部署 Pages。因为 `HashRouter` 的路由都在 `#` 后面，Pages 上不需要额外的 SPA 重写规则；但部署在 `https://<user>.github.io/<repo>/` 子路径下需要 `base`，所以 `vite.config.ts` 用 `GITHUB_PAGES` 环境变量来切换：`base: process.env.GITHUB_PAGES ? '/bili-insight/' : '/'`，本地开发仍是根路径。

## 七、隐私、边界与已知限制

**Local-first 是硬约束**：没有后端、没有 API 中转、没有数据库、没有第三方统计脚本，也没有遥测。导入的文件只在浏览器内存与 `localStorage` 里流转；换浏览器 / 换设备 / 清理站点数据都会丢数据，请用设置页「导出 JSON 备份」。

这些是 B 站接口本身的能力边界，不是项目的 bug，写在这里也写进了 README：

- **不采集点赞 / 投币 / 三连**（APP 端仅最近 20 条窗口，无历史列表接口）；
- **观看历史只覆盖近约 90 天 / 约 1200 条**，想长期留存请定期采集并合并导入；
- **收藏夹可分页全量采集**，但越大越慢，内置限速与超时保护；
- **收藏夹没有标签**，主分类维度是分区 `tname`，标签相关视图显示为空属正常；
- **风控 HTTP 412 / 业务码 -412**：分区补全上限 600 条、并发 3、遇 412 立即停止但保留数据，此时部分视频显示「未分类」，稍后重试可补齐；
- **完成度依赖 `progress` 字段**，B 站未返回时统计会有偏差；
- **`localStorage` 约 5 MB 上限**，数万条记录后建议导出备份并清空；
- **方式三 Cookie 直连不可靠**（CORS），**仅适配 Chromium 内核浏览器**装扩展；
- **≤ v1.0.2 的旧扩展导出的文件无法补回观看记录**，请使用 v1.0.3。

## 八、五分钟跑起来

需要 Node.js ≥ 18（实测 22.x）与 npm。

```bash
npm ci
npm run build
```

Windows 直接双击 `local-service.bat`，或在任意系统 `npm run preview`，打开 <http://127.0.0.1:4173/#/import>（注意 `#`，用的是 `HashRouter`）。接着：

1. 导入页「方式二 → B」下载扩展包，解压后在 `chrome://extensions` 打开开发者模式 →「加载已解压的扩展程序」→ 选**含 `manifest.json` 的文件夹**（别直接选 zip）；
2. 登录 bilibili.com，点扩展图标 →「开始采集」，等进度走完，下载目录得到 `bili-insight-YYYYMMDD-HHMM.json`，**确认统计里「观看数」> 0**；
3. 回到导入页用「方式一」上传 → 校验预览 → 入库，图表即刻生成。

不想装扩展？用「方式二 → A」复制控制台脚本，在 B 站页面 F12 粘贴运行，会下载 `bili-history-fav.json`，导入方式完全一样。

## 九、写在最后

一天下来，最大的收获不是那些图表，而是两个观念：

**数据边界决定产品形态。** 一开始想做的「投币 / 三连看板」在接口面前完全不成立，及时换成「观看历史 + 收藏」并彻底重构，比硬凑功能要划算得多。四份废弃的 v1 文档留在仓库里，就是这条经验的地标。

**统计可以迭代，数据必须一次采对。** 所有聚合都在前端现算，所以口径错了刷新就好；但采集脚本漏掉的历史记录，事后一行都补不回来。这也解释了为什么在扩展上反复迭代到 v1.0.3、并把「重新加载扩展 + 刷新 B 站页面」写进每一份排错文档。

项目已经以 MIT 开源，README、环境准备、完整使用教程、发布指南、变更记录都在仓库里。如果你也想看看自己这些年在 B 站到底看了什么，欢迎 clone 下来跑一遍；遇到接口又变了，也欢迎提 issue 或 PR。

> 再强调一次：这是个人非官方工具，与哔哩哔哩官方无关。请合理使用并遵守 B 站用户协议，因过度请求导致的账号风控或限制由使用者自行承担；也**不要**把导出的 JSON（含个人观看偏好）、Cookie 或 `SESSDATA` 提交到仓库或 issue 里。

---

*2026-12-16 · Bili Insight contributors · MIT*
