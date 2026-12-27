# 产品命名：Digient

> 定名日期：2026-12-27
> 项目：pi-agent-desktop（Pi Agent 桌面端）

## 一、定名

| 项 | 值 |
|---|---|
| 英文名 | **Digient** |
| 产品全称 | Digient Desktop |
| 中文名 | **数码体** |
| 出处 | 特德·姜《软件体的生命周期》（*The Lifecycle of Software Objects*）中的 "digient" |
| 词源 | digital + sentient，指被"养大"的、具备学习与情感能力的数字生命体 |
| tagline 候选 | 「养出来的数字生命」／"a digital entity that grows" |
| 文档标题彩蛋 | 《软件体的生命周期》 |

命名理由：这个词本身是为 AI 造出来的，语义精准；拼写唯一、搜索不易被淹没；念作 DIJ-ee-ent。

## 二、命名写法

| 场景 | 写法 |
|---|---|
| 产品全称 | Digient Desktop |
| 命令行 | `digient`（别名 `dg`） |
| npm 主包 | `digient` |
| 生态包 | `@digient/*` |
| GitHub 组织 | `digient-works`（备选 `digientlabs`） |
| 仓库 | `digient-works/digient` |
| 发布者署名 | Earendil Works（保留，与产品名形成两层体系） |
| 数据目录 | `%APPDATA%\Digient` |

## 三、可用性核查（2026-12-27）

### 域名（RDAP 查询，已绕过本机 DNS 劫持）

| 域名 | 状态 |
|---|---|
| digient.com | 已注册 —— 解析到阿里云香港 IP 47.241.7.5，HTTP 502、SSL 握手失败，疑似挂掉或停放 |
| digient.ai | 已注册（停放页） |
| digient.tech | 已注册（无 DNS 记录） |
| digient.org | 已注册且活跃 —— Digient Collective，阿姆斯特丹实验音乐小厂牌，2026-03 仍在发片 |
| digient.dev | **空** ✅ |
| digient.app | **空** ✅ |
| digient.io | **空** ✅ |
| digient.sh | **空** ✅ |
| digient.works | **空** ✅ |
| digient.co | **空** ✅ |

### npm

全部 404，可直接注册：

- `digient`
- `digient-cli`
- `digient-desktop`
- `digient-agent`
- `digient-ai`
- `digientai`

### GitHub

| 名称 | 状态 |
|---|---|
| 用户 `digient` | 已占 —— 2011 年注册，0 仓库，2020-11 后无更新（休眠）。用户名与组织名共用命名空间，故组织 `digient` 建不了 |
| `digient-works` | **空** ✅ |
| `digientlabs` | **空** ✅ |
| `digient-cli` / `digient-desktop` / `digient-agent` / `digient-ai` / `digientai` | 均**空** ✅ |

### 撞名情况（均非硬伤）

| 对象 | 说明 |
|---|---|
| Digient Technologies | iGaming 行业的软件外包公司，同名、不同赛道，声量小 |
| Digient Mobile | 2018 年一款手游的发行商，已基本无活动 |
| Digient Collective | digient.org 的实验音乐厂牌，活跃 |
| 商标 | 未查。建议在 CNIPA 查第 9 类（软件）、第 42 类（技术服务）；海外查 USPTO |

## 四、抢注清单

- [ ] npm 注册 `digient`（裸名，最优先，任何账号都可占用）
- [ ] npm 注册 `digient-cli`、`digient-desktop`
- [x] 建 npm 组织 `@digient-work`
- [ ] 注册域名 `digient.dev`（首选，开发者向）
- [ ] 注册域名 `digient.app`
- [x] 注册域名 `digient.work`
- [x] 建 GitHub 组织 `digient-works`
- [x] CNIPA 商标检索（第 9 类 / 第 42 类）
- [x] `.com` 不必等，现主已半死不活

## 五、代码库改名影响面（待办）

| 位置 | 现值 | 拟改为 |
|---|---|---|
| `package.json` → `name` | `@agegr/pi-web` | 待定（如 `digient` 或 `@digient/desktop`） |
| `package.json` → `bin` | `pi-web` | `digient` |
| `src-tauri/tauri.conf.json` → `productName` | `Pi Agent` | `Digient` |
| `src-tauri/tauri.conf.json` → `identifier` | `com.abcwyc.pi-agent` | 见下方注意 |
| `Casks/pi-agent.rb` | pi-agent | `digient.rb` |
| 依赖 `@earendil-works/pi-agent-core` | 上游包 | **不改**（不是自己的） |

⚠️ `identifier` 改动会影响应用数据目录与更新器的关联，已发布用户升级时可能丢本地数据；建议只在首发前改，或改时做迁移。

⚠️ 顺带保留：发布者署名 Earendil Works 与产品名 Digient 不冲突，可以继续用。
