# 产品命名：Digient Works

> 定名日期：2026-12-27
> 项目：digient-work/digient

## 一、定名

| 项 | 值 |
|---|---|
| 英文名 | **Digient Works** |
| 产品全称 | Digient Works |
| 中文名 | **数码体** |
| 出处 | 特德·姜《软件体的生命周期》（*The Lifecycle of Software Objects*）中的 "digient" |
| 词源 | digital + sentient，指被"养大"的、具备学习与情感能力的数字生命体 |
| 文档标题彩蛋 | 《软件体的生命周期》 |

## 二、命名写法

| 场景 | 写法 |
|---|---|
| 产品名称 | Digient Works |
| 桌面端 | Digient Desktop |
| 服务端 | Digient Web |
| 命令行 | `digient`（别名 `dg`） |
| npm 主包 | `digient` |
| 生态包 | `@digient/*` |
| GitHub 组织 | `digient-work` |
| 仓库 | `digient-work/digient` |
| 发布者署名 | Digient Work |
| Windows 桌面偏好目录 | `%APPDATA%\Digient` |

## 三、网址

digient.work

## 四、实现与兼容性

- 桌面应用标识为 `work.digient.digient-works`，Homebrew 配方为 `Casks/digient.rb`。
- 保留 pi SDK 的包名、`PI_WEB_*` 环境变量和已有会话、配置路径。桌面偏好使用新目录，不自动搬迁旧版数据。
- 开发分支为 [digient-work/digient](https://github.com/digient-work/digient) 的 `main`，详见[项目来源与许可声明](../NOTICE.md)。
