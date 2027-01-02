# Digient Desktop GitHub 发版操作手册

适用于 [digient-work/digient](https://github.com/digient-work/digient) 的 `main` 分支。正式发布需要维护者手动运行 [Publish signed desktop release](https://github.com/digient-work/digient/actions/workflows/release.yml)。三个平台构建成功后，工作流会自动公开正式版并设为 Latest，无需再次确认。

只想试装时，运行 [Desktop test build](https://github.com/digient-work/digient/actions/workflows/desktop-test-build.yml)。仅部署 Web 时，参阅 [Web 私有部署](release.md)。

## 1. 确认要发布的版本

在仓库根目录打开 PowerShell。以下命令按顺序逐条执行，任何一步失败都应先排查再继续。命令行查询需要已登录的 GitHub CLI，也可直接打开 [Releases](https://github.com/digient-work/digient/releases) 查看。

```powershell
git status -sb
git remote get-url origin
npm run sync
node -p "require('./src-tauri/digient-desktop-package.json').version"
gh release list --repo digient-work/digient --limit 10
```

确认分支为 `main`，跟踪 `origin/main`，远端指向 `digient-work/digient`。若有未提交的改动，先确认哪些属于本次发布。Actions 只构建远端提交。

| 查到的情况 | 下一步 |
|---|---|
| 首次发布，或本地桌面版本已高于最新稳定版，且目标标签未使用 | 保留版本号，直接进入第 3 步 |
| 当前版本已正式发布 | 进入第 2 步，选择更高版本 |
| 有同版本草稿、同名标签或正在运行的发布任务 | 先核对对应的 Actions 记录，按第 6 步处理 |

首次使用该仓库发布时，确认维护者能运行 Actions，并在 [Actions Secrets](https://github.com/digient-work/digient/settings/secrets/actions) 核对以下名称。沿用项目已有密钥，缺失时按[签名密钥保管与故障处理](desktop-updates.md)核对备份。

- `DIGIENT_TAURI_SIGNING_PRIVATE_KEY`
- `DIGIENT_TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
- `DIGIENT_TAURI_UPDATER_PUBLIC_KEY`

## 2. 按需升版

下文以从 `1.0.1` 升到 `1.0.2` 为例。请换成实际目标版本，命令参数不带 `v`。

```powershell
npm run version:desktop -- 1.0.2
```

桌面安装包内包含 Web 服务。两个组件独立编号，只有 Web 也要升版时才执行下面的命令，版本号可与桌面端不同。

```powershell
npm run version:web -- 1.0.2
```

脚本会同步更新组件清单。GitHub 标签取桌面版本，例如 `v1.0.2`。

## 3. 校验并推送

在 `docs/releases/` 新增与标签同名的 Markdown 文件，例如 `v1.0.6.md`。在“## 变更说明”下用项目符号列出本版实际变化，并按需说明升级操作。保留指向对应标签的许可证与第三方声明链接。工作流将使用整份文件作为 GitHub Release 正文，缺少本版说明会阻止发布。

执行 `node scripts/update-doc-index.mjs` 和 `node scripts/update-doc-index.mjs --check`，将说明和 `docs/INDEX.md` 与版本文件一起暂存。

```powershell
npm run release:verify
npm test
npx tsc --noEmit
git diff --check
git status --short
```

联网校验会比较最新稳定版。无法访问 GitHub 时，可用 `npm run release:verify -- --offline` 排查本地清单问题，恢复连接后再做在线校验。

如有升版，先暂存桌面版本文件。若没有版本变更且代码已提交，跳过暂存和提交。

```powershell
git add -- src-tauri/digient-desktop-package.json src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/resources/component-versions.json
# 仅在 Web 也升版时执行下一行
git add -- package.json package-lock.json
git diff --cached
git commit -m "release: Digient Desktop v1.0.2"
```

确认暂存内容只包含计划发布的变更后再提交。推送并记下提交哈希，便于核对构建来源。

```powershell
git push origin main
git rev-parse HEAD
git ls-remote origin refs/heads/main
```

两个哈希应一致。推送不会触发正式发布，无需手动创建标签或 Release。

## 4. 手动触发一次

**网页操作**　打开 [正式发布工作流](https://github.com/digient-work/digient/actions/workflows/release.yml)，点击 **Run workflow**，选择分支 **main**，再点击 **Run workflow** 确认。打开新任务，核对提交哈希。

**命令行操作**　如果已经在网页触发，请跳过第一条命令。第二条用于查看最近任务及其提交哈希。

```powershell
gh workflow run release.yml --repo digient-work/digient --ref main
gh run list --repo digient-work/digient --workflow release.yml --limit 3 --json databaseId,headSha,status,conclusion,url
```

## 5. 验收正式版

- [ ] 核对公开 Release 的变更说明与发布提交中的对应版本文件一致。

- [ ] 在 [Releases](https://github.com/digient-work/digient/releases) 确认目标版本标为 Latest，标签指向预期提交。
- [ ] 核对三份安装包，分别为 Windows x64 的 `.exe`、Linux x64 的 `.deb` 和 macOS Apple Silicon 的 `.dmg`。
- [ ] 检查 [latest.json](https://github.com/digient-work/digient/releases/latest/download/latest.json) 的版本、各平台下载地址和签名。核对 [component-versions.json](https://github.com/digient-work/digient/releases/latest/download/component-versions.json) 与发布提交中的组件清单一致。
- [ ] 在目标系统安装、启动并核对版本。有启用更新的旧版时，再验证从旧版升级。记录未实测的平台。
- [ ] 检查 Homebrew 任务是否成功回写 `Casks/digient.rb`。下次开发前运行 `npm run sync` 同步该提交。

## 6. 失败后如何处理

**先查看 Releases，再决定是否重跑。** 工作流最后一步失败时，安装包可能已经公开。

| 现象 | 处理方式 |
|---|---|
| 找不到 Run workflow | 确认当前仓库、Actions 是否启用，以及账号是否有运行工作流的权限 |
| 签名或版本校验失败 | 查看失败步骤，分别核对原密钥配置、桌面版本和组件清单。不要在日志中打印密钥 |
| 某个平台失败，只有草稿 | 不要手动发布。临时故障可在原任务重跑失败的作业。若修改过源码，先核对草稿和标签，避免混用不同提交的附件，再从修复后的 main 发起完整构建 |
| 三个平台成功，但清单上传或发布失败 | 检查 `manifest` 日志、草稿附件和写入权限。确认尚未公开后，再重跑失败的作业 |
| 已正式发布，仅 Homebrew 失败 | 不要重复发布。按[签名发布文档](desktop-updates.md)使用已发布的 Apple Silicon DMG 的摘要修复配方 |
| 正式版已公开，发现应用缺陷 | 在 main 修复并发布更高的桌面版本，保留已发布版本的标签和构建记录 |

具体任务和构建目标以 [release.yml](../.github/workflows/release.yml) 为准。
