# Digient Desktop 桌面 App

Digient Desktop 使用 Tauri 封装本地 Web UI 与 Agent 服务，支持 Mac（Apple Silicon）、Windows x64 和 Linux x64。由于应用包含本地 API 和 AgentSession，安装包会携带 Next.js standalone 服务与当前平台的 Node.js runtime；打开 App 时服务自动启动，退出 App 时自动停止，无需另开终端或安装 Node.js。

## 要求

- macOS 11 或更新版本（Apple Silicon）、Windows 10/11 x64，或安装了 WebKitGTK 4.1 与 GTK 3 的 Linux x64 发行版
- 构建时使用 Node.js 22.19 或更新的 22.x 版本，与项目 CI 保持一致
- Rust 1.85 或更新版本
- macOS 使用 Xcode Command Line Tools；Windows 使用 Microsoft C++ Build Tools；Linux 使用 GTK/WebKitGTK 开发包

## 开发模式

```bash
npm ci
npm run desktop:dev
```

这个命令会启动现有的 Next.js dev server，并用原生窗口打开。它不会生成 standalone 服务或修改日常开发使用的 `.next/`。

### 产品图标

桌面应用和托盘使用 [`src-tauri/icons/`](../src-tauri/icons/) 中的产品图标。Windows 可执行文件在构建时嵌入 `icon.ico`。[`src-tauri/build.rs`](../src-tauri/build.rs) 监测整个图标目录的变更。替换资源后，重新运行 `npm run desktop:dev` 触发原生构建，仅刷新 Web 页面不会更新可执行文件中的图标。

如果任务栏仍显示旧图标，先检查新生成的可执行文件。若文件已显示新图标，再检查固定的快捷方式是否仍指向旧版本。正式安装包需要重新构建才能包含新资源。

用户可以在[外观设置](appearance.zh-CN.md)中更换应用内的界面图标。此操作不修改上述构建资源。

## 构建本机安装包

```bash
npm ci
npm run desktop:build
```

本地构建使用 `src-tauri/tauri.local.conf.json`，只生成供手动安装的应用和安装包，无需设置 `TAURI_SIGNING_PRIVATE_KEY`。正式发布仍通过 [发布工作流](../.github/workflows/release.yml) 生成并签名自动更新包。

构建脚本会：

1. 在 `.next-desktop/` 生成隔离的 Next.js standalone build。
2. 将服务端资源与当前平台架构的 Node runtime 暂存给 Tauri。
3. 在 macOS 生成 `.app` 和 `.dmg`，在 Windows x64 生成 NSIS `-setup.exe`，在 Linux x64 生成 `.deb`。

Linux 安装包依赖 WebKitGTK 4.1 和 GTK 3 运行库；Node runtime 已包含在安装包中，用户无需另行安装 Node.js。

桌面构建启用独立 Webpack worker 与内存优化，避免自定义 Webpack 配置关闭默认 worker 后将编译内存集中在主进程。网络环境需要代理时，给构建进程设置 `HTTPS_PROXY`、`HTTP_PROXY`，并通过 `NO_PROXY=localhost,127.0.0.1,::1` 保持本地服务直连；Node 不会自动继承 Windows 系统代理。

Windows 上项目与用户目录位于不同盘符时，不能只依赖 `outputFileTracingRoot` 阻止扫描用户目录。文件访问和路径展示代码都应通过 `lib/user-home.ts` 的 `userHome()` 解析主目录；直接对 `homedir()` 的结果做字符串处理也可能触发 Next 文件追踪器递归扫描。可运行 `node --max-old-space-size=256 --test scripts/home-tracing.test.mjs` 在临时目录中验证这一边界，无需构建应用。worker 与内存优化不能替代此修复。

默认产物位于：

```text
src-tauri/target/release/bundle/macos/Digient Desktop.app
src-tauri/target/release/bundle/dmg/Digient Desktop_<version>_<arch>.dmg
src-tauri/target/release/bundle/nsis/Digient Desktop_<version>_x64-setup.exe
src-tauri/target/release/bundle/deb/digient-desktop_<version>_amd64.deb
```

构建结果是当前机器架构的原生应用：Apple Silicon 构建 `aarch64` DMG，Linux x64 构建 `.deb`，Windows x64 构建 NSIS `-setup.exe`。正式流水线仅发布 Apple Silicon 版 macOS 安装包，打包前用 `lipo` 确认内置 Node 的架构与目标一致。发布给其他用户前，macOS 应使用 Apple Developer ID 签名并公证，Windows 应使用 Authenticode 证书签名；本地开发和测试不要求平台代码签名。

正式发布使用 Digient 专属密钥签署更新包。桌面端会自动检查新版本，可在「设置 → 常规」中安装签名更新。详见[桌面升级与发布说明](desktop-updates.md)。

## 桌面内置 Pi 扩展

打开项目，在「设置 → 插件 → 内置扩展」查看随桌面端分发的版本和开关。开关对新建的受信任项目主会话生效，已有会话可重启 Digient 后使用新设置。非项目聊天、纯聊天模式、侧对话和子代理不会自动加载这组扩展。单独部署的 Web 服务不读取桌面内置包。

| 扩展 | 初始状态 | 使用说明 |
|---|---|---|
| `wait-input` | 开启 | 注册 `wait_input`，用于多步交互提问 |
| `pi-notify` | 开启 | 扩展只会在 Pi 终端界面发送通知。桌面通知仍由应用处理 |
| `@kismet2496/pi-feishu-bridge` | 关闭 | 可在连接页面启用并配置飞书 |
| `@wechatbot/pi-agent` | 关闭 | 可在连接页面启用并登录微信 |
| `billion-context` | 关闭 | 按需启用上下文管理 |
| `pi-knowledge` | 关闭 | 需要知识库时启用。模型文件、索引和个人配置不随扩展分发 |

已在 Pi 中配置的同名 npm 包优先，包括用户显式停用的包。内置开关单独保存在 Pi 用户目录下的 `digient-bundled-extensions.json`，默认目录为 `~/.pi/agent`。内置包跟随桌面版本升级，不会写入用户的 npm 包目录。扩展可执行本地代码，启用前请确认其行为和数据访问范围。

### 维护扩展清单

在 [扩展清单](../config/bundled-extensions/package.json) 的 `dependencies` 中用包名作键，按下表填写来源。需要默认加载的包名同时加入 `enabledByDefault`。

| 来源 | 依赖值示例 |
|---|---|
| npm | `1.1.0`，只接受精确版本 |
| GitHub | `github:owner/repo#0123456789abcdef0123456789abcdef01234567`，固定完整提交哈希 |
| 本地 | `file:../../extensions/my-extension`，相对于清单目录，源码需随项目提交 |

三个来源都要提供同名的 npm 包和 `package.json` 中的 `pi.extensions` 入口文件数组。使用可直接加载的 JS 或 TS 文件。打包时禁用常规安装脚本，按需重建 SQLite 和 tree-sitter 原生模块。GitHub 和本地包应自带入口所需的构建结果。不要把凭据、用户配置或依赖个人目录的路径写进包中。

修改清单后，在仓库根目录更新独立锁文件，再做桌面验证。

```powershell
npm install --prefix config/bundled-extensions --package-lock-only --ignore-scripts --legacy-peer-deps --install-links
npm run desktop:prepare
npm run desktop:verify
```

提交清单与同目录的 `package-lock.json`。正式发布和测试构建均用目标平台的 Node 加载所有入口并检查原生依赖。检查使用临时用户目录，不登录账号。桌面交付包排除 `pi-cursor-sdk`、`@cursor/sdk` 及其平台二进制包，打包扫描发现这些依赖时会停止构建。用户仍可按需自行安装扩展。

## 运行日志

在桌面设置中打开日志目录，先查 `desktop.log` 中的启动、退出和端口记录，再按同一时间段查看 `server.log`。提交问题前脱敏用户路径、会话内容和凭据。Windows 下 `%APPDATA%\Digient` 保存桌面偏好和版本标记，Pi 会话与凭据仍保存在原有 Agent 目录。排障不要清空这两个目录。

macOS 内置服务的标准输出与错误日志位于：

```text
~/Library/Logs/work.digient.digient-works/server.log
```

App 会把登录 shell 的 `PATH` 传给内置服务，以便从 Finder 启动时仍能找到用户通过 Homebrew、nvm、Volta 等方式安装的命令行工具。
