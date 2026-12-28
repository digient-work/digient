# 产品命名：Digient Works

> 定名日期：2026-12-27
> 项目：digient-work/digient

## 一、定名

| 项 | 值 |
|---|---|
| 英文名 | **Digient Works** |
| 产品全称 | Digient Works: Desktop & Web |
| 中文名 | **数码体** |
| 出处 | 特德·姜《软件体的生命周期》（*The Lifecycle of Software Objects*）中的 "digient" |
| 词源 | digital + sentient，指被"养大"的、具备学习与情感能力的数字生命体 |
| 文档标题彩蛋 | 《软件体的生命周期》 |

## 二、命名写法

| 场景 | 写法 |
|---|---|
| 产品全称 | Digient Works |
| 命令行 | `digient`（别名 `dg`） |
| npm 主包 | `digient` |
| 生态包 | `@digient/*` |
| GitHub 组织 | `digient-work` |
| 仓库 | `digient-work/digient` |
| 发布者署名 | Digient Work |
| 数据目录 | `%APPDATA%\Digient` |

## 三、网址

digient.work

## 四、代码库改名建议

| 位置 | 现值 | 拟改为 |
|---|---|---|
| `package.json` → `name` | `@agegr/pi-web` | 待定（如 `digient` 或 `@digient/desktop`） |
| `package.json` → `bin` | `pi-web` | `digient` |
| `src-tauri/tauri.conf.json` → `productName` | `Pi Agent` | `Digient Works` |
| `src-tauri/tauri.conf.json` → `identifier` | `com.abcwyc.pi-agent` | `work.digient.digient-works` |
| `Casks/pi-agent.rb` | pi-agent | `digient.rb` |
| 依赖 `@earendil-works/pi-agent-core` | 上游包 | **不改**（不是自己的） |
