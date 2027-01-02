# Digient Works（数码体）

[English](./README.md) | **简体中文** | [文档索引](./docs/INDEX.md)

**Digient Desktop** 是适用于 macOS、Windows 和 Linux 的桌面应用。**Digient Web** 提供浏览器界面和服务端运行环境。两者基于 [pi](https://github.com/earendil-works/pi) 构建。服务端 npm 包名为 `digient`，命令为 `digient` 或 `dg`。

桌面端与服务端都从 1.0.0 起独立维护版本。桌面安装包内置对应的 Web 服务。Digient Web 支持源码和 [GHCR 公开镜像](./docs/ghcr-deployment.zh-CN.md) 部署。详见[版本管理与部署](./docs/release.md)。

## 主要功能

- 按项目浏览和继续历史 Pi 会话，无需查找终端历史或 `.jsonl` 文件。侧边栏另有「对话」，用于项目之外的会话。
- 在桌面窗口或浏览器中与 Agent 实时对话，查看思考、工具调用、上下文用量、成本和压缩状态。
- 从历史消息继续分支，或将会话 Fork 为独立会话。
- 管理模型、OAuth/API Key、自定义模型配置、Skills、Plugins、MCP 和子代理。
- 在侧边栏切换 Git worktree，浏览项目文件，并打开工作区终端。
- 定时任务：按计划（每小时、每天、每周、自定义 cron 或仅一次）在新会话里运行保存好的提示词。App 运行期间（窗口收起到托盘也算）就会执行，默认只读工具，睡眠错过的运行会补跑一次，成功或失败都会通知你。
- 预览源码、Diff、Markdown、图片、音频、PDF 和 DOCX 等文件，并查看对话中的产物以及 HTML / SVG 预览。
- 桌面端可连接远程 Digient Web 工作区。
- [自定义外观与界面图标](./docs/appearance.zh-CN.md)，可开启毛玻璃、选择幻彩效果，为浅色和深色模式分别导入 GNOME 图标主题，也可手动调整对话输入框高度，并保存常用语。
- 支持深色模式、会话自动命名、完成提示音和运行状态恢复。界面提供 English、简体中文和繁體中文。

![Digient Desktop 浅色模式界面](./docs/screenshots/pi-agent-light.webp)

![Digient Desktop 深色模式界面](./docs/screenshots/pi-agent-dark.webp)

**[部署指南](./docs/deployment.md) · [运维手册](./docs/operations.md) · [桌面发布](./docs/desktop-updates.md) · [外观说明](./docs/appearance.zh-CN.md)**

项目仓库：[digient-work/digient](https://github.com/digient-work/digient)

## 安装与使用

### 安装桌面 App

从 [GitHub Releases](https://github.com/digient-work/digient/releases) 下载安装包，或按[桌面构建指南](./docs/desktop.zh-CN.md)从源码构建。macOS 用户也可使用 Homebrew 安装。

- Mac：Apple Silicon 下载 `aarch64.dmg`，打开后将 App 拖入 `Applications`。
- 使用 [Homebrew](https://brew.sh) 的 Mac：从本仓库的 tap 安装。tap 通过仓库地址添加，第一条命令只需执行一次：

  ```bash
  brew tap digient-work/digient https://github.com/digient-work/digient
  brew install --cask digient-work/digient/digient
  ```

  `brew upgrade --cask digient` 可升级桌面应用，查看详情可用 `brew info --cask digient`。`brew uninstall --cask --zap digient` 会删除 App 及其窗口状态，但不会删除与 pi CLI 共用的 `~/.pi`。
- Linux x64：下载 `.deb` 包，用发行版自带的包管理器安装。
- Windows x64：下载名称以 `x64-setup.exe` 结尾的安装程序并运行。安装器会在需要时安装 Microsoft WebView2。

正式 Release 支持运行 macOS 11 或更高版本的 Mac（Apple Silicon）、Windows 10/11 x64，以及使用 WebKitGTK 4.1 和 GTK 3 的 Linux x64 发行版。桌面包内包含运行 Digient Desktop 所需的 Next.js 服务、Node.js runtime 和当前版本的 Pi SDK，打开 App 时会自动启动本地服务，不需要用户另开终端、安装 Node.js 或单独启动 Web Server。

> 安装 Digient Desktop 后，可以直接使用 App 中的 Digient Desktop 功能；但它不会在系统全局安装 `pi` 命令。如果还需要在终端中使用 Pi CLI，请按照 [pi 项目](https://github.com/earendil-works/pi) 的说明单独安装。

> **macOS 首次打开被拦截**：macOS 版本目前没有 Apple Developer ID 签名和公证，首次打开时 Gatekeeper 可能提示“无法验证开发者”或“已损坏，无法打开”（通过 Homebrew 安装也一样）。可以在「系统设置 › 隐私与安全性」中点「仍要打开」，或在终端执行：
>
> ```bash
> xattr -dr com.apple.quarantine "/Applications/Digient Desktop.app"
> ```

首次启用签名自动升级前，旧的无 updater 版本需要手动安装一次新的签名 App。此后即可在设置中完成升级。

### 部署 Digient Web

Digient Web 仅供私有部署，根包保留 `private: true`，不发布 npm 包。可在 Linux x86-64 主机上[直接使用 GHCR 公开镜像](./docs/ghcr-deployment.zh-CN.md)，或按[部署指南](./docs/deployment.md)从源码或 Compose 部署。单实例适合一个可信用户；需要每人一套凭据、会话和工作区时，使用[多租户部署](./docs/tenant-deployment.md)。桌面端随后可通过[远程工作区](./docs/remote-workspaces.md)连接这些实例。

### 使用现有 Pi 数据

Digient Desktop 默认读取 Pi 的本地数据目录：

```text
~/.pi/agent/
```

其中会话通常保存在：

```text
~/.pi/agent/sessions/<encoded-cwd>/<timestamp>_<uuid>.jsonl
```

如果电脑上已经使用过 Pi，安装 App 后可以继续浏览原有会话、模型和认证配置。可以通过 `PI_CODING_AGENT_DIR` 指向其他 Pi agent 数据目录。

模型密钥和会话数据保留在用户电脑上；文件浏览 API 仅允许访问当前会话、所选项目和显式授权的工作目录。

## 版本检查与升级

桌面安装包通过 [GitHub Releases](https://github.com/digient-work/digient/releases) 发布。桌面端会自动检查新版本，可在「设置 → 常规」中安装签名更新。Web 服务的升级方式见[容器发版与升级](./docs/web-release.zh-CN.md)。

## HTTP 代理

在 **设置 › 常规 › 网络代理** 中打开开关，填入 `http://127.0.0.1:7890` 这样的地址，本应用的出站请求就会经由 HTTP(S) 代理发出：模型 API、模型列表、登录鉴权、更新检查，以及之后由 Agent 或终端启动的命令。其他软件保持直连，不需要开启 TUN 模式。修改立即生效；`localhost` 和 `127.0.0.1` 始终不走代理；**测试连接** 会直接告诉你代理是否可用。设置保存在 `~/.pi/agent/pi-web/settings.json` 的 `networkProxy` 中。

开关关闭时，仍然使用标准的 `HTTP_PROXY`、`HTTPS_PROXY` 和 `NO_PROXY` 环境变量，其次是 pi `settings.json` 里的 `httpProxy`。例如从终端启动开发服务时：

```bash
HTTP_PROXY=http://127.0.0.1:7890 \
HTTPS_PROXY=http://127.0.0.1:7890 \
NO_PROXY=localhost,127.0.0.1 \
npm run dev
```

## 错误报告与使用情况

默认不上传遥测。仅当管理员配置了 PI_WEB_TELEMETRY_URL 且用户允许时才发送报告。

启用上传后，报告包括以下内容。

- **错误**：服务端和页面中未被捕获的错误，包括错误类型、错误信息的第一行、调用栈、发生位置（路由模式或页面名），以及当天的次数和首次、末次发生时间。路径只保留应用自身的文件（`node_modules/…`、`.next/…`、`<app>/…`）；其余路径、家目录、URL 查询参数、邮箱地址以及任何像密钥或令牌的内容，在保存前都会被替换掉。
- **功能使用次数**：按天统计，例如 `cmd.prompt: 12`、`session.new.project: 2`、`page.tasks: 1`、`settings.mcp: 1`。
- 一个随机安装 ID（在本机生成，不关联任何账号或设备序列号）、应用版本、操作系统与 CPU 架构，以及是桌面版还是 Web 服务。

绝不发送：对话、提示词、回复、文件名或文件内容、项目名、模型名、API 密钥，以及你的 IP 地址（接收端不保存）。

待发送的报告保存在 `~/.pi/agent/pi-web/telemetry.json`（最多 14 天），关闭开关会立即删除。在环境变量中设置 `DO_NOT_TRACK=1` 或 `PI_WEB_TELEMETRY=0` 可在该机器上关闭；`CI` 环境下也会自动关闭。

## 本地开发

### 环境要求

- macOS 11+（Apple Silicon）、Windows 10/11 x64，或使用 WebKitGTK 4.1 和 GTK 3 的 Linux x64
- Node.js 22.19 或更新的 22.x
- npm
- Rust 1.85+
- macOS：Xcode Command Line Tools
- Windows：Microsoft C++ Build Tools 与 WebView2
- Linux：GTK/WebKitGTK 开发包

### 启动 Web 开发服务器

```bash
npm install
npm run dev
```

开发服务器运行在 [http://localhost:30141](http://localhost:30141)，不会自动打开浏览器。`npm run web` 启动同一个 loopback 服务器，并在就绪后用桌面浏览器打开 `http://127.0.0.1:30141`。在 WSL 中打开的是 Windows 浏览器。见 [Web profile](./docs/web-profile.md)。

日常开发期间不要运行 `next build` 或 `npm run build`。这些命令会写入 `.next/`，可能干扰正在运行的开发服务器；正式构建由桌面准备脚本或 CI 完成。

### 网络暴露（局域网）

`npm run dev` 和 `npm start` 只监听 `127.0.0.1`。`npm run dev:lan`、`npm run start:lan` 与 `digient -H 0.0.0.0` 会监听所有网卡。Digient Web 能以你的身份执行 shell 命令（终端标签和 agent 自身工具）并读取文件，因此**任何能访问该端口的人都拥有同样的权限**。使用局域网模式前请先设置密码：

```bash
PI_WEB_PASSWORD='换成足够长的口令' npm run dev:lan
```

设置 `PI_WEB_PASSWORD` 后，浏览器首次访问需要输入密码，连续失败会被限流。连接仍是明文 HTTP，请放在 HTTPS 或可信 VPN 之后；如需用 IP 以外的域名访问，用 `PI_WEB_ALLOWED_HOSTS`（逗号分隔）放行。未设密码时，启动器拒绝监听非回环地址；在可信网络上可以设 `PI_WEB_ALLOW_UNAUTHENTICATED=1` 强制启动，启动时会打印警告。桌面 App 不受影响：它只绑定回环地址，并用每进程 token 认证 WebView。

### 启动桌面开发模式

```bash
npm run desktop:dev
```

该命令会启动现有 Next.js 开发服务器，并使用 Tauri 原生窗口打开页面，不生成安装包。

### 常用检查

```bash
# Node 测试（含组件、脚本和示例测试）
npm test

# TypeScript
node_modules/.bin/tsc --noEmit

# ESLint 与品牌保护测试
npm run lint

# 与 pi-web 上游的偏离度：区分「样式类」与「结构类」改动
npm run drift

# Rust/Tauri
cargo fmt --check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings

# 校验组件清单和版本
npm run release:verify -- --offline
```

离线校验检查本地版本和已安装依赖。联网校验另行检查本项目的最新桌面版本。

## 桌面打包

```bash
npm run desktop:build
```

桌面构建流程会：

1. 在隔离目录中生成 Next.js standalone 服务。
2. 打包当前架构的 Node.js runtime。
3. 将服务和运行时作为 Tauri Resources 放入 App。
4. 为 Apple Silicon Mac 生成 `.app`、`.dmg` 和 updater 产物；在 Windows x64 上生成 NSIS `-setup.exe` 和 updater 产物；在 Linux x64 上生成 `.deb` 包。

Linux 安装包需要 WebKitGTK 4.1 和 GTK 3 运行库。包内已包含 Node.js runtime，用户无需另行安装 Node.js。

本地构建默认不注册生产 updater，不能接受正式更新。正式 Release 必须通过 GitHub Actions 注入 updater 公钥，并使用对应私钥签名。

## 开发分支

开发在 [digient-work/digient](https://github.com/digient-work/digient) 的 `main` 分支进行，项目独立维护。

## 项目结构

```text
app/
  api/                  Next.js API：Agent、会话、模型、文件和更新检查
components/             页面、聊天、侧边栏、设置和版本提醒
hooks/                  会话流、音频、拖放、主题等客户端状态
lib/                    AgentSession、HTTP 代理、会话读取、文件安全和升级逻辑
scripts/                桌面打包、组件版本管理和 Release 校验脚本
src-tauri/
  capabilities/         Tauri 权限配置
  resources/            桌面资源与组件版本清单
  src/                  桌面窗口、本地服务和 updater 注册
.github/workflows/      持续集成与手动桌面发布
instrumentation.ts     Next.js 服务端 HTTP 代理初始化
```

## 相关文档

- [独立维护 Pi SDK](./docs/fork-sync.zh-CN.md)
- [桌面升级与发布说明](./docs/desktop-updates.md)
- [桌面 App 构建](./docs/desktop.zh-CN.md)
- [外观与界面图标](./docs/appearance.zh-CN.md)
- [GHCR 公开镜像部署](./docs/ghcr-deployment.zh-CN.md)
- [远程工作区](./docs/remote-workspaces.md)
- [Git Worktree 使用说明](./docs/worktrees.zh-CN.md)
- [Pi Session 与项目架构说明](./AGENTS.md)

## 署名与许可证

本项目基于 [abcwyc/pi-agent-desktop](https://github.com/abcwyc/pi-agent-desktop) 0.9.4 独立开发，沿用 [MIT 许可证](./LICENSE)。详见[项目来源与许可声明](./NOTICE.md)。
